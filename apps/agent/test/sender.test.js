import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSender } from '../src/sender.js';

const TOKEN = 'asv_' + 'A'.repeat(43);
const mk = (impl) => createSender({ eventsUrl: 'https://x/api/v1/events/print-jobs', heartbeatUrl: 'https://x/hb', token: TOKEN, fetchImpl: impl });
const reply = (status, body) => async () => ({ status, ok: status < 300, json: async () => { if (body === undefined) throw new Error('sem json'); return body; } });
const evs = [{ eventKey: 'a' }, { eventKey: 'b' }];

test('201/200 com resultados => ok', async () => {
  const r = await mk(reply(201, { results: [{ status: 'created' }, { status: 'duplicate' }] })).send(evs);
  assert.equal(r.outcome, 'ok');
});

test('envia Bearer, JSON e lista', async () => {
  let seen;
  await mk(async (url, init) => { seen = { url, init }; return reply(201, { results: [{}, {}] })(); }).send(evs);
  assert.equal(seen.init.headers.authorization, `Bearer ${TOKEN}`);
  assert.deepEqual(JSON.parse(seen.init.body), evs);
});

test('400 com resultados por evento => ok (o ciclo marca os inválidos)', async () => {
  const r = await mk(reply(400, { results: [{ status: 'invalid' }, { status: 'invalid' }] })).send(evs);
  assert.equal(r.outcome, 'ok');
});

test('400 sem resultados e 413 => bad_request', async () => {
  assert.equal((await mk(reply(400, { error: { message: 'x' } })).send(evs)).outcome, 'bad_request');
  assert.equal((await mk(reply(413, {})).send(evs)).outcome, 'bad_request');
});

test('401/403 => auth; 5xx e 429 => retry; 404 => config_error', async () => {
  assert.equal((await mk(reply(401, {})).send(evs)).outcome, 'auth');
  assert.equal((await mk(reply(403, {})).send(evs)).outcome, 'auth');
  assert.equal((await mk(reply(500, {})).send(evs)).outcome, 'retry');
  assert.equal((await mk(reply(503)).send(evs)).outcome, 'retry');
  assert.equal((await mk(reply(429, {})).send(evs)).outcome, 'retry');
  assert.equal((await mk(reply(404, {})).send(evs)).outcome, 'config_error');
});

test('erro de rede => retry sem lançar; o token não aparece no motivo', async () => {
  const r = await mk(async () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } }); }).send(evs);
  assert.equal(r.outcome, 'retry');
  assert.ok(!JSON.stringify(r).includes(TOKEN));
});

test('resposta 200 com número de resultados errado => retry', async () => {
  assert.equal((await mk(reply(200, { results: [{}] })).send(evs)).outcome, 'retry');
  assert.equal((await mk(reply(200, {})).send(evs)).outcome, 'retry');
});

test('heartbeat: true/false sem lançar', async () => {
  assert.equal(await mk(reply(200, {})).heartbeat(), true);
  assert.equal(await mk(async () => { throw new Error('x'); }).heartbeat(), false);
});
