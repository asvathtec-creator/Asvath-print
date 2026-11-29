// Testes HTTP da Fase 2 (Express). Só correm com "express" instalado (npm install); sem ele ficam SALTADOS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createMemoryRepository } from '../src/repositories/memoryRepository.js';
import { createUser } from '../src/services/userService.js';
import { setup, makeEvent } from '../testkit/factory.js';

let createApp;
let skip = false;
try {
  ({ createApp } = await import('../src/app.js'));
} catch (error) {
  skip = `Express/helmet não instalados (${error.code ?? error.message}). Correr "npm install".`;
}

const PW = 'palavra-passe-longa';
const FAST = { hashParams: { N: 1024, r: 8, p: 1 } };

async function start(repo, config = {}) {
  const app = createApp({ repo, config: { maxBodyKb: 4, storeRawEvent: false, corsOrigins: ['http://localhost:4200'], ...config } });
  const server = createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const call = (path, { token, method = 'GET', body, headers = {} } = {}) =>
    fetch(`${url}/api/v1${path}`, {
      method,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  const login = async (email, password = PW) => (await (await call('/auth/login', { method: 'POST', body: { email, password } })).json());
  return { server, url, call, login, stop: () => new Promise((r) => server.close(r)) };
}
async function world() {
  const repo = createMemoryRepository();
  await createUser(repo, { email: 'admin@asvath.pt', name: 'Admin', role: 'ADMIN', password: PW }, FAST);
  await createUser(repo, { email: 'viewer@asvath.pt', name: 'Leitor', role: 'VIEWER', password: PW }, FAST);
  for (let i = 0; i < 30; i += 1) repo._seedJob({ hostname: 'PC-01', printerName: 'P1', documentName: `Doc ${i}`, pages: i % 3 === 0 ? null : i, printedAt: new Date(Date.UTC(2026, 10, 1 + (i % 20), 10)) });
  repo._seedJob({ hostname: 'DEMO-PC-01', printerName: 'DEMO - P', documentName: 'DEMO - a', pages: 1 });
  return repo;
}

test('HTTP: rotas de consulta sem sessão => 401; com sessão => 200', { skip }, async () => {
  const repo = await world();
  const s = await start(repo);
  try {
    for (const path of ['/print-jobs', '/stats/summary', '/computers', '/printers', '/agents', '/reports/print-jobs', '/users', '/auth/me']) {
      assert.equal((await s.call(path)).status, 401, path);
    }
    const { token } = await s.login('viewer@asvath.pt');
    for (const path of ['/print-jobs', '/stats/summary', '/stats/by-user', '/stats/by-computer', '/stats/by-printer', '/stats/timeline', '/computers', '/printers', '/agents', '/reports/print-jobs', '/meta', '/auth/me']) {
      assert.equal((await s.call(path, { token })).status, 200, path);
    }
  } finally { await s.stop(); }
});

test('HTTP: VIEWER não acede a /users (403); ADMIN sim; a regra de auto-desativação aplica-se', { skip }, async () => {
  const repo = await world();
  const s = await start(repo);
  try {
    const viewer = await s.login('viewer@asvath.pt');
    assert.equal((await s.call('/users', { token: viewer.token })).status, 403);
    assert.equal((await s.call('/users', { token: viewer.token, method: 'POST', body: { email: 'x@y.pt', name: 'X', role: 'ADMIN', password: PW } })).status, 403);
    const admin = await s.login('admin@asvath.pt');
    const list = await (await s.call('/users', { token: admin.token })).json();
    assert.equal(list.items.length, 2);
    assert.ok(list.items.every((u) => !('passwordHash' in u)));
    assert.equal((await s.call(`/users/${admin.user.id}`, { token: admin.token, method: 'PATCH', body: { active: false } })).status, 409);
    const created = await s.call('/users', { token: admin.token, method: 'POST', body: { email: 'novo@asvath.pt', name: 'Novo', role: 'VIEWER', password: PW } });
    assert.equal(created.status, 201);
    assert.equal((await s.call('/users', { token: admin.token, method: 'POST', body: { email: 'novo@asvath.pt', name: 'Novo', role: 'VIEWER', password: PW } })).status, 409);
  } finally { await s.stop(); }
});

test('HTTP: tokens de agente e de utilizador não se misturam', { skip }, async () => {
  const repo = await world();
  const agent = await setup({ hostname: 'PC-77' });
  const s = await start(agent.repo);
  const s2 = await start(repo);
  try {
    assert.equal((await s.call('/print-jobs', { token: agent.token })).status, 401, 'token de agente na consulta');
    const { token: userToken } = await s2.login('admin@asvath.pt');
    const post = await fetch(`${s2.url}/api/v1/events/print-jobs`, { method: 'POST', headers: { authorization: `Bearer ${userToken}`, 'content-type': 'application/json' }, body: JSON.stringify(makeEvent()) });
    assert.equal(post.status, 401, 'token de utilizador na ingestão');
    const hb = await fetch(`${s2.url}/api/v1/agents/heartbeat`, { method: 'POST', headers: { authorization: `Bearer ${userToken}` } });
    assert.equal(hb.status, 401);
    assert.equal((await s2.call('/nao-existe', { token: userToken })).status, 404);
  } finally { await s.stop(); await s2.stop(); }
});

test('HTTP: login (mensagem igual), limitação de tentativas (429) e logout', { skip }, async () => {
  const repo = await world();
  const s = await start(repo, { loginMaxAttempts: 3 });
  try {
    const bad = async (email, password) => s.call('/auth/login', { method: 'POST', body: { email, password } });
    const a = await bad('naoexiste@asvath.pt', PW);
    const b = await bad('admin@asvath.pt', 'errada-errada');
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.deepEqual(await a.json(), await b.json());
    // O limite (3) conta falhas por IP+email. A tentativa com um email inexistente (a) conta para OUTRA chave,
    // por isso são precisas 3 falhas contra admin@ (b + 2 seguintes) para a 4.ª tentativa, mesmo certa, ser bloqueada.
    await bad('admin@asvath.pt', 'errada-errada');
    await bad('admin@asvath.pt', 'errada-errada');
    const blocked = await bad('admin@asvath.pt', PW);
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);
    const { token } = await s.login('viewer@asvath.pt');
    assert.equal((await s.call('/auth/logout', { token, method: 'POST' })).status, 204);
    assert.equal((await s.call('/auth/me', { token })).status, 401);
  } finally { await s.stop(); }
});

test('HTTP: histórico com paginação, filtros, limites e validação', { skip }, async () => {
  const repo = await world();
  const s = await start(repo);
  try {
    const { token } = await s.login('viewer@asvath.pt');
    const p1 = await (await s.call('/print-jobs?page=1&pageSize=10', { token })).json();
    assert.equal(p1.total, 31);
    assert.equal(p1.items.length, 10);
    assert.equal(p1.totalPages, 4);
    const p4 = await (await s.call('/print-jobs?page=4&pageSize=10', { token })).json();
    assert.equal(p4.items.length, 1);
    assert.equal((await s.call('/print-jobs?pageSize=101', { token })).status, 400);
    assert.equal((await s.call('/print-jobs?from=2026-11-01', { token })).status, 400);
    assert.equal((await s.call('/print-jobs?foo=1', { token })).status, 400);
    assert.equal((await s.call('/print-jobs/nao-uuid', { token })).status, 400);
    assert.equal((await s.call('/print-jobs/00000000-0000-4000-8000-000000000000', { token })).status, 404);
    const q = await (await s.call('/print-jobs?q=doc%2012', { token })).json();
    assert.equal(q.total, 1);
    const one = await (await s.call(`/print-jobs/${q.items[0].id}`, { token })).json();
    assert.equal(one.documentName, 'Doc 12');
  } finally { await s.stop(); }
});

test('HTTP: estatísticas mostram trabalhos sem páginas e a marca de dados de exemplo', { skip }, async () => {
  const repo = await world();
  const s = await start(repo);
  try {
    const { token } = await s.login('viewer@asvath.pt');
    const sum = await (await s.call('/stats/summary', { token })).json();
    assert.equal(sum.jobs, 31);
    assert.equal(sum.jobsWithoutPages, 10);
    assert.equal(sum.demoJobs, 1);
    assert.equal((await (await s.call('/meta', { token })).json()).demoData, true);
    const pcs = await (await s.call('/computers', { token })).json();
    assert.ok(pcs.items.find((c) => c.hostname === 'DEMO-PC-01').synthetic);
    assert.equal(pcs.items.find((c) => c.hostname === 'PC-01').synthetic, false);
  } finally { await s.stop(); }
});

test('HTTP: relatório CSV com BOM, cabeçalhos e nome de ficheiro; JSON de pré-visualização', { skip }, async () => {
  const repo = await world();
  const s = await start(repo);
  try {
    const { token } = await s.login('viewer@asvath.pt');
    const res = await s.call('/reports/print-jobs?groupBy=none&format=csv', { token });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/csv; charset=utf-8/);
    assert.match(res.headers.get('content-disposition'), /attachment; filename="relatorio-impressoes-none-\d{4}-\d{2}-\d{2}\.csv"/);
    const bytes = new Uint8Array(await res.arrayBuffer());
    assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf], 'BOM UTF-8');
    const json = await (await s.call('/reports/print-jobs?groupBy=day', { token })).json();
    assert.equal(json.totals.jobs, 31);
    assert.equal(json._all, undefined);
    assert.equal((await s.call('/reports/print-jobs?groupBy=lixo', { token })).status, 400);
  } finally { await s.stop(); }
});

test('HTTP: CORS só para as origens configuradas', { skip }, async () => {
  const repo = await world();
  const s = await start(repo);
  try {
    const ok = await fetch(`${s.url}/health`, { headers: { origin: 'http://localhost:4200' } });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:4200');
    const other = await fetch(`${s.url}/health`, { headers: { origin: 'http://evil.example' } });
    assert.equal(other.headers.get('access-control-allow-origin'), null);
    const pre = await fetch(`${s.url}/api/v1/print-jobs`, { method: 'OPTIONS', headers: { origin: 'http://localhost:4200', 'access-control-request-method': 'GET' } });
    assert.equal(pre.status, 204);
    const preBad = await fetch(`${s.url}/api/v1/print-jobs`, { method: 'OPTIONS', headers: { origin: 'http://evil.example', 'access-control-request-method': 'GET' } });
    assert.equal(preBad.status, 403);
    const none = await fetch(`${s.url}/health`);
    assert.equal(none.headers.get('access-control-allow-origin'), null);
  } finally { await s.stop(); }
});
