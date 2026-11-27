import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authenticateAgent } from '../src/services/authService.js';
import { generateToken, hashToken, safeEqualHex } from '../src/lib/token.js';
import { setup } from '../testkit/factory.js';

test('token gerado tem o formato esperado e é diferente de cada vez', () => {
  const a = generateToken();
  const b = generateToken();
  assert.match(a, /^asv_[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a, b);
});

test('hash é SHA-256 hex e a comparação é segura', () => {
  const h = hashToken('x');
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(safeEqualHex(h, h), true);
  assert.equal(safeEqualHex(h, hashToken('y')), false);
  assert.equal(safeEqualHex(h, 'abc'), false);
  assert.equal(safeEqualHex(undefined, h), false);
});

test('token certo autentica e devolve computador e agente', async () => {
  const { repo, token, agent } = await setup();
  const r = await authenticateAgent(repo, `Bearer ${token}`);
  assert.equal(r.ok, true);
  assert.deepEqual(r.agent, agent);
});

test('sem cabeçalho, formato errado ou token errado => recusado', async () => {
  const { repo, token } = await setup();
  const outro = generateToken();
  for (const header of [undefined, '', 'Basic abc', `Bearer`, `Bearer ${outro}`, `Bearer ${token}x`, `Bearer curto`, token]) {
    const r = await authenticateAgent(repo, header);
    assert.equal(r.ok, false, `deveria recusar: ${header}`);
  }
});

test('agente inativo é recusado', async () => {
  const { repo, token, agent } = await setup();
  repo._setActive(agent.id, false);
  const r = await authenticateAgent(repo, `Bearer ${token}`);
  assert.equal(r.ok, false);
});

test('a mensagem de recusa é igual em todos os casos (não revela se o token existe)', async () => {
  const { repo, token, agent } = await setup();
  const errado = await authenticateAgent(repo, `Bearer ${generateToken()}`);
  repo._setActive(agent.id, false);
  const inativo = await authenticateAgent(repo, `Bearer ${token}`);
  assert.equal(errado.message, inativo.message);
});

test('na base de dados fica apenas o hash, nunca o token', async () => {
  const { repo, token } = await setup();
  const dump = JSON.stringify(repo._snapshot());
  assert.ok(!dump.includes(token));
  assert.ok(dump.includes(hashToken(token)));
});
