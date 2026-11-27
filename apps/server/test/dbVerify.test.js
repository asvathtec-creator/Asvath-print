import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSteps, describeDb, runSteps } from '../scripts/db-verify.js';

const DEV = 'postgresql://asvath:SEGREDO@127.0.0.1:5432/asvath_print_dev';
const TEST = 'postgresql://asvath:SEGREDO@127.0.0.1:5432/asvath_print_test';

test('todos os passos apontam à base de TESTES (DIRECT_URL substituído), nunca à de desenvolvimento', () => {
  const plan = buildSteps({ DATABASE_URL: DEV, DIRECT_URL: DEV, DATABASE_URL_TEST: TEST });
  assert.equal(plan.ok, true);
  assert.equal(plan.steps.length, 4);
  for (const step of plan.steps) {
    assert.equal(step.env.DIRECT_URL, TEST, step.name);
    assert.equal(step.env.DATABASE_URL_TEST, TEST, step.name);
  }
  assert.deepEqual(plan.steps.map((s) => s.args[1]), ['db:generate', 'db:migrate:deploy', 'db:diff', 'test:integration']);
});

test('recusa se DATABASE_URL_TEST faltar, for igual à principal ou for remota sem "test"', () => {
  assert.equal(buildSteps({ DATABASE_URL: DEV }).ok, false);
  assert.equal(buildSteps({ DATABASE_URL: DEV, DATABASE_URL_TEST: DEV }).ok, false);
  assert.equal(buildSteps({ DATABASE_URL_TEST: 'postgresql://u:p@ep-x.neon.tech/neondb' }).ok, false);
});

test('a descrição da base de dados nunca mostra a palavra-passe', () => {
  assert.equal(describeDb(TEST), '127.0.0.1:5432/asvath_print_test');
  assert.ok(!describeDb(TEST).includes('SEGREDO'));
  const plan = buildSteps({ DATABASE_URL_TEST: TEST });
  assert.ok(!JSON.stringify({ target: plan.target }).includes('SEGREDO'));
});

test('runSteps: executa por ordem e pára no primeiro passo que falha', () => {
  const plan = buildSteps({ DATABASE_URL: DEV, DATABASE_URL_TEST: TEST });
  const calls = [];
  const spawn = (cmd, args) => {
    calls.push(args[1]);
    return { status: args[1] === 'db:migrate:deploy' ? 1 : 0 };
  };
  const logs = [];
  const results = runSteps(plan.steps, { spawn, log: (m) => logs.push(m) });
  assert.deepEqual(calls, ['db:generate', 'db:migrate:deploy']);
  assert.deepEqual(results.map((r) => r.ok), [true, false]);
  assert.ok(logs.join('\n').includes('npm run db:up'), 'mostra a dica');
});

test('runSteps: tudo OK devolve todos os passos como OK', () => {
  const plan = buildSteps({ DATABASE_URL: DEV, DATABASE_URL_TEST: TEST });
  const results = runSteps(plan.steps, { spawn: () => ({ status: 0 }), log: () => {} });
  assert.equal(results.length, 4);
  assert.ok(results.every((r) => r.ok));
});

test('o código 2 do migrate diff (há diferenças) conta como falha', () => {
  const plan = buildSteps({ DATABASE_URL: DEV, DATABASE_URL_TEST: TEST });
  const results = runSteps(plan.steps, { spawn: (c, a) => ({ status: a[1] === 'db:diff' ? 2 : 0 }), log: () => {} });
  assert.equal(results.at(-1).ok, false);
  assert.equal(results.length, 3);
});
