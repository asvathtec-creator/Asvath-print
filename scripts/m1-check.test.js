import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSummary, checkHealth, injectSummary, START_MARK, END_MARK } from './m1-check.js';

const data = (over = {}) => ({
  health: { ok: true, detail: 'HTTPS 200' },
  computers: 1, agents: 1, activeAgents: 1, printJobs: 5, printers: 2,
  jobsWithoutPages: 0, jobsWithoutUser: 1, duplicateKeys: 0,
  perComputer: [{ hostname: 'PC-01', count: 5, first: '2026-01-01T10:00:00.000Z', last: '2026-01-01T11:00:00.000Z' }],
  ...over,
});

test('resumo: tudo OK quando os critérios técnicos passam', () => {
  const r = buildSummary(data());
  assert.equal(r.allOk, true);
  assert.match(r.markdown, /\| Impressões gravadas \(PrintJob\) \| OK \| 5 \|/);
  assert.match(r.markdown, /PC-01/);
});

test('resumo: falha com zero impressões, duplicados ou health em falha', () => {
  assert.equal(buildSummary(data({ printJobs: 0 })).allOk, false);
  assert.equal(buildSummary(data({ duplicateKeys: 2 })).allOk, false);
  assert.equal(buildSummary(data({ health: { ok: false, detail: 'x' } })).allOk, false);
  assert.equal(buildSummary(data({ activeAgents: 0 })).allOk, false);
});

test('injeta entre marcadores, substitui execução anterior e acrescenta se não existirem', () => {
  const doc = `# Fecho\n\n${START_MARK}\nantigo\n${END_MARK}\n\nresto`;
  const out = injectSummary(doc, 'novo');
  assert.ok(out.includes('novo') && !out.includes('antigo') && out.includes('resto'));
  assert.ok(injectSummary('# sem marcadores', 'x').includes(START_MARK));
  assert.equal(injectSummary(out, 'novo').split(START_MARK).length, 2, 'não duplica o bloco');
});

test('health: exige HTTPS, aceita ok, recusa db em erro e falhas de rede', async () => {
  const reply = (status, body) => async () => ({ status, json: async () => body });
  assert.equal((await checkHealth('http://x.com', reply(200, {}))).ok, false);
  assert.equal((await checkHealth('', reply(200, {}))).ok, false);
  assert.equal((await checkHealth('https://x.com', reply(200, { status: 'ok', db: 'ok' }))).ok, true);
  assert.equal((await checkHealth('https://x.com', reply(503, { status: 'degraded', db: 'error' }))).ok, false);
  assert.equal((await checkHealth('https://x.com', async () => { throw new Error('rede'); })).ok, false);
});

test('o resumo nunca contém segredos (não recebe DATABASE_URL)', () => {
  const md = buildSummary(data()).markdown;
  assert.ok(!/postgres/i.test(md) && !/asv_/.test(md));
});
