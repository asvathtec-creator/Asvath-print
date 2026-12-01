// Permissões validadas NO SERVIDOR: um VIEWER nunca vê nem chama as rotas de ADMIN, seja qual for o método.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createMemoryRepository } from '../src/repositories/memoryRepository.js';
import { createUser } from '../src/services/userService.js';
import { generateToken, hashToken } from '../src/lib/token.js';

let createApp;
let skip = false;
try {
  ({ createApp } = await import('../src/app.js'));
} catch (error) {
  skip = `Express/helmet não instalados (${error.code ?? error.message}). Correr "npm install".`;
}

const PW = 'palavra-passe-longa';
const FAST = { hashParams: { N: 1024, r: 8, p: 1 } };

async function boot() {
  const repo = createMemoryRepository();
  const admin = await createUser(repo, { email: 'admin@asvath.pt', name: 'Admin', role: 'ADMIN', password: PW }, FAST);
  const viewer = await createUser(repo, { email: 'viewer@asvath.pt', name: 'Leitor', role: 'VIEWER', password: PW }, FAST);
  const app = createApp({ repo, config: { maxBodyKb: 4, storeRawEvent: false, corsOrigins: [] } });
  const server = createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const call = (path, { token, method = 'GET', body } = {}) =>
    fetch(`${url}/api/v1${path}`, {
      method,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  const login = async (email) => (await (await call('/auth/login', { method: 'POST', body: { email, password: PW } })).json());
  return { repo, admin, viewer, call, login, stop: () => new Promise((r) => server.close(r)) };
}

test('permissões (servidor): VIEWER recebe 403 em TODAS as rotas de administração e nada é alterado', { skip }, async () => {
  const w = await boot();
  try {
    const { token } = await w.login('viewer@asvath.pt');
    const adminRoutes = [
      ['GET', '/users'],
      ['POST', '/users', { email: 'x@asvath.pt', name: 'X', role: 'ADMIN', password: PW }],
      ['PATCH', `/users/${w.admin.id}`, { role: 'VIEWER', active: false, name: 'Hackeado' }],
      ['PATCH', `/users/${w.viewer.id}`, { role: 'ADMIN' }], // tentativa de se promover a si próprio
      ['POST', `/users/${w.admin.id}/reset-password`, { password: 'outra-palavra-passe' }],
      ['POST', `/users/${w.viewer.id}/reset-password`, { password: 'outra-palavra-passe' }],
    ];
    for (const [method, path, body] of adminRoutes) {
      const res = await w.call(path, { token, method, body });
      assert.equal(res.status, 403, `${method} ${path}`);
      const json = await res.json();
      assert.equal(json.error.code, 'FORBIDDEN', `${method} ${path}`);
      assert.doesNotMatch(JSON.stringify(json), /palavra|hash|stack|prisma/i, 'sem detalhes internos');
    }
    // nada mudou: o administrador continua administrador/ativo/com o mesmo nome; o viewer continua viewer; e não foi criado ninguém
    const users = await w.repo.listUsers();
    assert.equal(users.length, 2);
    const a = users.find((u) => u.id === w.admin.id);
    const v = users.find((u) => u.id === w.viewer.id);
    assert.deepEqual([a.role, a.active, a.name], ['ADMIN', true, 'Admin']);
    assert.equal(v.role, 'VIEWER');
    // a palavra-passe do admin continua a funcionar
    assert.ok((await w.login('admin@asvath.pt')).token);
  } finally { await w.stop(); }
});

test('permissões (servidor): sem sessão => 401, e um token de agente não abre as rotas de administração', { skip }, async () => {
  const w = await boot();
  try {
    for (const [method, path] of [['GET', '/users'], ['POST', '/users'], ['PATCH', `/users/${w.admin.id}`], ['POST', `/users/${w.admin.id}/reset-password`]]) {
      assert.equal((await w.call(path, { method })).status, 401, `${method} ${path} sem token`);
      assert.equal((await w.call(path, { method, token: 'lixo' })).status, 401, `${method} ${path} token inválido`);
    }
    const agentToken = generateToken();
    await w.repo.createComputerAndAgent({ hostname: 'PC-01', name: 'Agente', tokenHash: hashToken(agentToken) });
    assert.equal((await w.call('/users', { token: agentToken })).status, 401, 'token de agente');
  } finally { await w.stop(); }
});

test('permissões (servidor): o ADMIN continua a conseguir usar as rotas de administração', { skip }, async () => {
  const w = await boot();
  try {
    const { token } = await w.login('admin@asvath.pt');
    assert.equal((await w.call('/users', { token })).status, 200);
    assert.equal((await w.call(`/users/${w.viewer.id}`, { token, method: 'PATCH', body: { name: 'Leitor 2' } })).status, 200);
    assert.equal((await w.repo.findUserById(w.viewer.id)).name, 'Leitor 2');
  } finally { await w.stop(); }
});
