import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanChildEnv, parseTestSummary, stripAnsi } from '../testkit/testOutput.js';

const ESC = '\u001B';

// Amostra no formato TAP do Node 22 (capturada de uma execução real neste projeto).
const TAP = `ok 8 - campos opcionais do PrintJob aceitam NULL e os obrigatórios não
1..8
# tests 8
# suites 0
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 41.5
`;

// Amostra no formato spec com cor ANSI, como descrito no Node 26.13 do Windows (construída à mão: SINTÉTICA).
const SPEC_ANSI = [
  `${ESC}[32m✔ campos opcionais (0.2ms)${ESC}[39m`,
  `${ESC}[34mℹ ${ESC}[39mtests 8`,
  `${ESC}[34mℹ ${ESC}[39msuites 0`,
  `${ESC}[34mℹ ${ESC}[39mpass 8`,
  `${ESC}[34mℹ ${ESC}[39mfail 0`,
  `${ESC}[34mℹ ${ESC}[39mcancelled 0`,
  `${ESC}[34mℹ ${ESC}[39mskipped 0`,
  `${ESC}[34mℹ ${ESC}[39mtodo 0`,
  `${ESC}[34mℹ ${ESC}[39mduration_ms 35.2`,
].join('\r\n');

test('TAP (Node 22): lê as contagens', () => {
  assert.deepEqual(parseTestSummary(TAP), { tests: 8, suites: 0, pass: 8, fail: 0, cancelled: 0, skipped: 0, todo: 0 });
});

test('spec com cor ANSI e CRLF (Node 26 no Windows): lê as contagens', () => {
  const s = parseTestSummary(SPEC_ANSI);
  assert.equal(s.tests, 8);
  assert.equal(s.pass, 8);
  assert.equal(s.fail, 0);
  assert.equal(s.skipped, 0);
});

test('spec sem cor: "ℹ pass 8"', () => {
  assert.equal(parseTestSummary('ℹ tests 3\nℹ pass 2\nℹ fail 1\n').fail, 1);
});

test('contagens com falhas e saltados são lidas corretamente', () => {
  const s = parseTestSummary('# tests 10\n# pass 7\n# fail 2\n# skipped 1\n');
  assert.deepEqual([s.tests, s.pass, s.fail, s.skipped], [10, 7, 2, 1]);
});

test('texto que apenas se parece com um resumo não conta (ex.: nome de teste com "pass 8")', () => {
  assert.deepEqual(parseTestSummary('ok 1 - teste que faz pass 8 vezes\n  # pass 8 dentro de indentação de erro: x\n'), {});
  assert.deepEqual(parseTestSummary(''), {});
});

test('stripAnsi remove cores, cursor e sequências OSC', () => {
  assert.equal(stripAnsi(`${ESC}[1;31mErro${ESC}[0m ${ESC}[2K${ESC}]8;;http://x${'\u0007'}link`), 'Erro link');
  assert.equal(stripAnsi('sem códigos'), 'sem códigos');
});

test('cleanChildEnv remove contexto e cores herdados e aplica extras', () => {
  const env = cleanChildEnv({ NO_COLOR: '1' }, { PATH: 'x', FORCE_COLOR: '1', NODE_TEST_CONTEXT: 'child', NODE_DISABLE_COLORS: '1' });
  assert.deepEqual(env, { PATH: 'x', NO_COLOR: '1' });
});
