import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadAgentConfig } from '../src/config.js';

const TOKEN = 'asv_' + 'B'.repeat(43);
const good = { AGENT_BACKEND_URL: 'https://api.exemplo.up.railway.app', AGENT_TOKEN: TOKEN };

test('configuração válida e URLs derivados', () => {
  const c = loadAgentConfig({ ...good, AGENT_HOSTNAME: 'pc-01' });
  assert.equal(c.hostname, 'PC-01');
  assert.equal(c.eventsUrl, 'https://api.exemplo.up.railway.app/api/v1/events/print-jobs');
  assert.equal(c.pollIntervalMs, 30000);
  assert.equal(c.batchSize, 50);
});

test('HTTP só é aceite para localhost', () => {
  assert.throws(() => loadAgentConfig({ ...good, AGENT_BACKEND_URL: 'http://api.exemplo.com' }), /HTTPS/);
  assert.equal(loadAgentConfig({ ...good, AGENT_BACKEND_URL: 'http://localhost:3000' }).eventsUrl, 'http://localhost:3000/api/v1/events/print-jobs');
});

test('falta de URL ou token falha com mensagem clara, sem mostrar o token', () => {
  assert.throws(() => loadAgentConfig({}), /AGENT_BACKEND_URL em falta[\s\S]*AGENT_TOKEN em falta/);
  try { loadAgentConfig({ ...good, AGENT_TOKEN: 'segredo-invalido' }); assert.fail(); } catch (e) { assert.ok(!e.message.includes('segredo-invalido')); }
});

test('dry-run/inspect não exigem URL nem token', () => {
  assert.doesNotThrow(() => loadAgentConfig({}, { need: 'none' }));
});

test('limites do intervalo e do tamanho do lote', () => {
  assert.throws(() => loadAgentConfig({ ...good, AGENT_POLL_INTERVAL_SECONDS: '1' }), /INTERVAL/);
  assert.throws(() => loadAgentConfig({ ...good, AGENT_BATCH_SIZE: '51' }), /BATCH/);
  assert.throws(() => loadAgentConfig({ ...good, AGENT_INITIAL_BACKFILL_HOURS: '-1' }), /BACKFILL/);
});
