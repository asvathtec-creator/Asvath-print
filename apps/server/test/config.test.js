import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';

const base = { DATABASE_URL: 'postgresql://u:p@host-pooler.neon.tech/db?sslmode=require' };

test('configuração válida com valores por omissão', () => {
  const c = loadConfig(base);
  assert.equal(c.port, 3000);
  assert.equal(c.maxBodyKb, 256);
  assert.equal(c.storeRawEvent, false);
});

test('falha cedo se DATABASE_URL faltar ou for inválida', () => {
  assert.throws(() => loadConfig({}), /DATABASE_URL em falta/);
  assert.throws(() => loadConfig({ DATABASE_URL: 'mysql://x' }), /DATABASE_URL inválida/);
});

test('a mensagem de erro não revela o valor da DATABASE_URL', () => {
  try {
    loadConfig({ DATABASE_URL: 'mysql://segredo:segredo@x' });
    assert.fail('deveria falhar');
  } catch (e) {
    assert.ok(!e.message.includes('segredo'));
  }
});

test('PORT, MAX_BODY_KB e STORE_RAW_EVENT são validados', () => {
  assert.throws(() => loadConfig({ ...base, PORT: 'abc' }), /PORT inválida/);
  assert.throws(() => loadConfig({ ...base, PORT: '70000' }), /PORT inválida/);
  assert.throws(() => loadConfig({ ...base, MAX_BODY_KB: '0' }), /MAX_BODY_KB/);
  assert.throws(() => loadConfig({ ...base, STORE_RAW_EVENT: 'sim' }), /STORE_RAW_EVENT/);
  assert.equal(loadConfig({ ...base, PORT: '8080', STORE_RAW_EVENT: 'true' }).storeRawEvent, true);
});
