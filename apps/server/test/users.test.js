import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateToken } from '../src/lib/token.js';
import { createLoginLimiter } from '../src/lib/rateLimit.js';
import { authenticateAgent } from '../src/services/authService.js';
import { createUser, generateUserToken, login, resetPasswordByAdmin, updateUserByAdmin } from '../src/services/userService.js';
import { requireRole, requireUser } from '../src/middlewares/userAuth.js';
import { createMemoryRepository } from '../src/repositories/memoryRepository.js';
import { setup } from '../testkit/factory.js';

const FAST = { hashParams: { N: 1024, r: 8, p: 1 } };
const PW = 'palavra-passe-longa';

async function world() {
  const repo = createMemoryRepository();
  const admin = await createUser(repo, { email: 'Admin@Asvath.pt', name: 'Admin', role: 'ADMIN', password: PW }, FAST);
  const viewer = await createUser(repo, { email: 'viewer@asvath.pt', name: 'Leitor', role: 'VIEWER', password: PW }, FAST);
  const limiter = createLoginLimiter({ max: 5, windowMs: 60_000 });
  const doLogin = (email, password, ip = '10.0.0.1', now) => login({ repo, limiter, body: { email, password }, ip, ttlHours: 12, now });
  return { repo, admin, viewer, limiter, doLogin };
}
const rejects = (promise, status, code) => assert.rejects(promise, (e) => e.status === status && (!code || e.code === code));
const fakeRes = () => {
  const res = { headers: {}, set(k, v) { this.headers[k] = v; return this; }, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  return res;
};

test('criar utilizador: email em minúsculas, hash (não texto) e duplicado => 409', async () => {
  const { repo, admin } = await world();
  assert.equal(admin.email, 'admin@asvath.pt');
  const stored = await repo.findUserByEmail('admin@asvath.pt');
  assert.ok(stored.passwordHash.startsWith('scrypt$') && !stored.passwordHash.includes(PW));
  await rejects(createUser(repo, { email: 'ADMIN@asvath.pt', name: 'X', role: 'VIEWER', password: PW }, FAST), 409, 'EMAIL_IN_USE');
  await rejects(createUser(repo, { email: 'sem-arroba', name: 'X', role: 'VIEWER', password: PW }, FAST), 400);
  await rejects(createUser(repo, { email: 'a@b.pt', name: 'X', role: 'SUPERUSER', password: PW }, FAST), 400);
  await rejects(createUser(repo, { email: 'a@b.pt', name: 'X', role: 'ADMIN', password: 'curta' }, FAST), 400);
});

test('login certo devolve token de sessão, expiração e utilizador (sem hash)', async () => {
  const { doLogin, repo } = await world();
  const now = new Date('2026-11-29T10:00:00Z');
  const r = await doLogin('ADMIN@asvath.pt', PW, '10.0.0.1', now);
  assert.match(r.token, /^usr_[A-Za-z0-9_-]{43}$/);
  assert.equal(r.expiresAt, '2026-11-29T22:00:00.000Z');
  assert.equal(r.user.role, 'ADMIN');
  assert.equal(r.user.passwordHash, undefined);
  assert.equal((await repo.findUserByEmail('admin@asvath.pt')).lastLoginAt.toISOString(), now.toISOString());
});

test('login errado: mesma mensagem para email inexistente, palavra-passe errada e utilizador inativo', async () => {
  const { doLogin, repo, viewer } = await world();
  await repo.updateUser(viewer.id, { active: false });
  const messages = [];
  for (const [email, pw] of [['nao@existe.pt', PW], ['admin@asvath.pt', 'errada-errada'], ['viewer@asvath.pt', PW]]) {
    try {
      await doLogin(email, pw);
      assert.fail('deveria falhar');
    } catch (e) {
      assert.equal(e.status, 401);
      messages.push(`${e.code}|${e.message}`);
    }
  }
  assert.equal(new Set(messages).size, 1, `mensagens diferentes: ${messages.join(' // ')}`);
  await rejects(doLogin('', ''), 400);
});

test('limitação de tentativas: à 6.ª tentativa => 429 com Retry-After, mesmo com a palavra-passe certa', async () => {
  const { doLogin } = await world();
  for (let i = 0; i < 5; i += 1) await rejects(doLogin('admin@asvath.pt', 'errada-errada'), 401);
  await rejects(doLogin('admin@asvath.pt', PW), 429, 'TOO_MANY_ATTEMPTS');
  try { await doLogin('admin@asvath.pt', PW); } catch (e) { assert.ok(e.extra.retryAfterSeconds > 0); }
  const other = await doLogin('viewer@asvath.pt', PW, '10.0.0.2');
  assert.ok(other.token, 'outro IP/email não é afetado');
});

test('middleware requireUser: sessão válida passa; sem token, errado, expirada ou conta inativa => 401', async () => {
  const { doLogin, repo, viewer } = await world();
  const t0 = new Date('2026-11-29T10:00:00Z');
  const { token } = await doLogin('viewer@asvath.pt', PW, '10.0.0.1', t0);
  const run = async (header, now = t0) => {
    const req = { headers: header ? { authorization: header } : {} };
    const res = fakeRes();
    let nextCalled = false;
    await requireUser(repo, { now: () => now })(req, res, () => { nextCalled = true; });
    return { req, res, nextCalled };
  };
  const ok = await run(`Bearer ${token}`);
  assert.equal(ok.nextCalled, true);
  assert.equal(ok.req.user.role, 'VIEWER');
  for (const h of [undefined, 'Bearer', `Bearer ${token}x`, `Bearer ${generateUserToken()}`, token]) {
    const r = await run(h);
    assert.equal(r.res.statusCode, 401, String(h));
    assert.equal(r.nextCalled, false);
  }
  assert.equal((await run(`Bearer ${token}`, new Date('2026-11-30T10:00:01Z'))).res.statusCode, 401, 'expirada');
  await repo.updateUser(viewer.id, { active: false });
  assert.equal((await run(`Bearer ${token}`)).res.statusCode, 401, 'conta desativada');
});

test('terminar sessão invalida o token', async () => {
  const { doLogin, repo } = await world();
  const { token } = await doLogin('admin@asvath.pt', PW);
  const { hashToken } = await import('../src/lib/token.js');
  await repo.deleteSession(hashToken(token));
  const res = fakeRes();
  await requireUser(repo)({ headers: { authorization: `Bearer ${token}` } }, res, () => assert.fail('não deveria passar'));
  assert.equal(res.statusCode, 401);
});

test('isolamento: token de agente nunca autentica como utilizador e token de utilizador nunca como agente', async () => {
  const { doLogin, repo } = await world();
  const { token: userToken } = await doLogin('admin@asvath.pt', PW);
  const agentSetup = await setup();
  // agente -> API de utilizadores
  const res = fakeRes();
  await requireUser(agentSetup.repo)({ headers: { authorization: `Bearer ${agentSetup.token}` } }, res, () => assert.fail('agente não pode consultar'));
  assert.equal(res.statusCode, 401);
  // utilizador -> API de agentes
  const r = await authenticateAgent(repo, `Bearer ${userToken}`);
  assert.equal(r.ok, false);
  assert.notEqual(generateToken().slice(0, 4), generateUserToken().slice(0, 4));
});

test('permissões: VIEWER recebe 403 em rotas de ADMIN; ADMIN passa', async () => {
  const guard = requireRole('ADMIN');
  const v = fakeRes();
  guard({ user: { role: 'VIEWER' } }, v, () => assert.fail('viewer não pode'));
  assert.equal(v.statusCode, 403);
  const none = fakeRes();
  guard({}, none, () => assert.fail('sem utilizador não pode'));
  assert.equal(none.statusCode, 403);
  let ok = false;
  guard({ user: { role: 'ADMIN' } }, fakeRes(), () => { ok = true; });
  assert.equal(ok, true);
});

test('regra de não auto-desativação e de não mudar o próprio papel', async () => {
  const { repo, admin, viewer } = await world();
  const actor = { id: admin.id, role: 'ADMIN' };
  await rejects(updateUserByAdmin(repo, actor, admin.id, { active: false }), 409, 'SELF_DEACTIVATION');
  await rejects(updateUserByAdmin(repo, actor, admin.id, { role: 'VIEWER' }), 409, 'SELF_ROLE_CHANGE');
  assert.equal((await repo.findUserById(admin.id)).active, true);
  assert.equal((await repo.findUserById(admin.id)).role, 'ADMIN');
  // o próprio nome ou o mesmo papel são permitidos
  assert.equal((await updateUserByAdmin(repo, actor, admin.id, { name: 'Novo Nome', role: 'ADMIN' })).name, 'Novo Nome');
  // sobre outros utilizadores, tudo permitido; campos desconhecidos e vazios não
  assert.equal((await updateUserByAdmin(repo, actor, viewer.id, { role: 'ADMIN' })).role, 'ADMIN');
  assert.equal((await updateUserByAdmin(repo, actor, viewer.id, { active: false })).active, false);
  await rejects(updateUserByAdmin(repo, actor, viewer.id, { passwordHash: 'x' }), 400);
  await rejects(updateUserByAdmin(repo, actor, viewer.id, {}), 400);
  await rejects(updateUserByAdmin(repo, actor, 'a'.repeat(8) + '-0000-0000-0000-' + 'b'.repeat(12), { active: true }), 404);
});

test('desativar ou mudar o papel termina as sessões do utilizador; repor palavra-passe também', async () => {
  const { repo, admin, viewer, doLogin } = await world();
  const actor = { id: admin.id, role: 'ADMIN' };
  const sessionWorks = async (token) => {
    const res = fakeRes();
    let ok = false;
    await requireUser(repo)({ headers: { authorization: `Bearer ${token}` } }, res, () => { ok = true; });
    return ok;
  };
  let { token } = await doLogin('viewer@asvath.pt', PW);
  assert.equal(await sessionWorks(token), true);
  await updateUserByAdmin(repo, actor, viewer.id, { role: 'ADMIN' });
  assert.equal(await sessionWorks(token), false);

  ({ token } = await doLogin('viewer@asvath.pt', PW));
  await resetPasswordByAdmin(repo, viewer.id, { password: 'nova-palavra-passe' }, FAST);
  assert.equal(await sessionWorks(token), false);
  await rejects(doLogin('viewer@asvath.pt', PW), 401);
  assert.ok((await doLogin('viewer@asvath.pt', 'nova-palavra-passe')).token);
  await rejects(resetPasswordByAdmin(repo, viewer.id, { password: 'curta' }, FAST), 400);
});

test('listar utilizadores nunca devolve o hash', async () => {
  const { repo } = await world();
  const list = await repo.listUsers();
  assert.equal(list.length, 2);
  assert.ok(list.every((u) => u.passwordHash === undefined));
});
