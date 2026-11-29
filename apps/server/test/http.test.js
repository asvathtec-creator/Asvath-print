// Testes ao nível HTTP (Express). Só correm se o "express" estiver instalado (npm install).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { makeEvent, setup } from '../testkit/factory.js';

let createApp;
let skipReason = false;
try {
  ({ createApp } = await import('../src/app.js'));
} catch (error) {
  skipReason = `Express/helmet não instalados (${error.code ?? error.message}). Correr "npm install".`;
}

async function start(repo, overrides = {}) {
  const app = createApp({ repo, config: { maxBodyKb: 4, storeRawEvent: false, ...overrides } });
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}
const stop = (server) => new Promise((resolve) => server.close(resolve));

test('GET /health devolve ok com a BD a responder', { skip: skipReason }, async () => {
  const { repo } = await setup();
  const { server, url } = await start(repo);
  try {
    const res = await fetch(`${url}/health`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).db, 'ok');
  } finally { await stop(server); }
});

test('GET /health devolve 503 se a BD falhar', { skip: skipReason }, async () => {
  const { repo } = await setup();
  repo.ping = async () => { throw new Error('sem ligação'); };
  const { server, url } = await start(repo);
  try {
    const res = await fetch(`${url}/health`);
    assert.equal(res.status, 503);
  } finally { await stop(server); }
});

test('sem credencial => 401; token errado => 401', { skip: skipReason }, async () => {
  const { repo } = await setup();
  const { server, url } = await start(repo);
  try {
    const a = await fetch(`${url}/api/v1/events/print-jobs`, { method: 'POST' });
    assert.equal(a.status, 401);
    const b = await fetch(`${url}/api/v1/events/print-jobs`, {
      method: 'POST',
      headers: { authorization: 'Bearer asv_' + 'x'.repeat(43), 'content-type': 'application/json' },
      body: JSON.stringify(makeEvent()),
    });
    assert.equal(b.status, 401);
    assert.equal((await b.json()).error.code, 'UNAUTHORIZED');
    assert.equal(repo._snapshot().jobs.length, 0);
  } finally { await stop(server); }
});

test('201, depois 200 (duplicado), 400 (inválido), 413 (grande), JSON inválido => 400', { skip: skipReason }, async () => {
  const { repo, token } = await setup();
  const { server, url } = await start(repo);
  const post = (body, raw = false) =>
    fetch(`${url}/api/v1/events/print-jobs`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: raw ? body : JSON.stringify(body),
    });
  try {
    assert.equal((await post(makeEvent())).status, 201);
    assert.equal((await post(makeEvent())).status, 200);
    assert.equal((await post({ eventKey: 'PC-01:9:9' })).status, 400);
    assert.equal((await post('{ nao é json', true)).status, 400);
    assert.equal((await post({ ...makeEvent(), documentName: 'x'.repeat(10_000) })).status, 413);
    assert.equal(repo._snapshot().jobs.length, 1);
  } finally { await stop(server); }
});

test('heartbeat e rota inexistente', { skip: skipReason }, async () => {
  const { repo, token } = await setup();
  const { server, url } = await start(repo);
  try {
    const hb = await fetch(`${url}/api/v1/agents/heartbeat`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
    assert.equal(hb.status, 200);
    // Desde a Fase 2 tudo o que não é /events nem /agents/heartbeat em /api/v1 exige SESSÃO DE UTILIZADOR (usr_...).
    // Um token de agente (asv_...) numa rota inexistente é por isso 401 (autenticação antes do 404, sem revelar que rotas existem).
    // O 404 de uma rota inexistente COM sessão válida está coberto em phase2.http.test.js ("tokens de agente e de utilizador não se misturam").
    const nf = await fetch(`${url}/api/v1/nao-existe`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal(nf.status, 401);
    const hdr = await fetch(`${url}/health`);
    assert.equal(hdr.headers.get('access-control-allow-origin'), null, 'sem CORS aberto');
    assert.equal(hdr.headers.get('x-powered-by'), null);
  } finally { await stop(server); }
});
