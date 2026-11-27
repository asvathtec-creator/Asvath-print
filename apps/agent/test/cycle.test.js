import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCycle } from '../src/cycle.js';
import { freshState } from '../src/state.js';
import { fakeBackend, fakeReader, loadFixture, memoryLogger, testConfig } from './helpers.js';

function harness(fixture = loadFixture(), cfg = {}) {
  const state = freshState();
  const logger = memoryLogger();
  const reader = fakeReader(fixture);
  const sender = fakeBackend();
  const saved = [];
  const run = (over = {}) =>
    runCycle({ reader, sender, state, saveState: (s) => saved.push(s.lastRecordId), config: testConfig(cfg), logger, ...over });
  return { state, logger, reader, sender, saved, run, fixture };
}

test('ciclo normal: envia tudo e só então avança o ponto de leitura', async () => {
  const h = harness();
  const r = await h.run();
  assert.equal(r.status, 'sent');
  assert.equal(r.created, 3);
  assert.equal(h.state.lastRecordId, 103);
  assert.equal(h.sender.stored.size, 3);
});

test('backend indisponível: NÃO avança o ponto de leitura; no ciclo seguinte envia sem duplicar', async () => {
  const h = harness();
  h.sender.failNext = ['retry'];
  const r1 = await h.run();
  assert.equal(r1.status, 'send_retry');
  assert.equal(h.state.lastRecordId, 0);
  assert.equal(h.sender.stored.size, 0);
  assert.ok(h.logger.lines.some((l) => l.level === 'error'));

  const r2 = await h.run();
  assert.equal(r2.status, 'sent');
  assert.equal(h.state.lastRecordId, 103);
  assert.equal(h.sender.stored.size, 3);
});

test('REINÍCIO a meio: sem perda e sem duplicados (estado guardado entre execuções)', async () => {
  const fx = loadFixture();
  const sender = fakeBackend();
  const persisted = { current: null };
  const saveState = (s) => { persisted.current = structuredClone(s); };

  // Execução 1: lote de 2; o segundo lote falha (rede) a meio.
  let state = freshState();
  const cfg = testConfig({ batchSize: 2 });
  sender.failNext = [undefined, 'retry'];
  const r1 = await runCycle({ reader: fakeReader(fx), sender, state, saveState, config: cfg, logger: memoryLogger() });
  assert.equal(r1.status, 'send_retry');
  assert.equal(persisted.current.lastRecordId, 102);
  assert.equal(sender.stored.size, 2);

  // "Reinício": novo processo, estado lido do que foi guardado.
  state = structuredClone(persisted.current);
  const reader2 = fakeReader(fx);
  const r2 = await runCycle({ reader: reader2, sender, state, saveState, config: cfg, logger: memoryLogger() });
  assert.equal(r2.status, 'sent');
  assert.equal(reader2.calls[0].afterRecordId, 102, 'retoma do ponto guardado');
  assert.equal(sender.stored.size, 3, 'nenhum evento perdido');
  assert.equal(r2.duplicate, 0, 'nenhum reenvio desnecessário');
});

test('reenvio do mesmo lote (resposta perdida): o backend responde duplicado e o agente segue', async () => {
  const h = harness();
  await h.run();
  h.state.lastRecordId = 0; // simula perda do estado
  const r = await h.run();
  assert.equal(r.duplicate, 3);
  assert.equal(r.created, 0);
  assert.equal(h.sender.stored.size, 3);
});

test('401: não avança e não entra em ciclo de rejeição', async () => {
  const h = harness();
  h.sender.failNext = ['auth'];
  const r = await h.run();
  assert.equal(r.status, 'auth_error');
  assert.equal(h.state.lastRecordId, 0);
  assert.equal(h.state.rejected.length, 0);
});

test('evento rejeitado pelo backend (validação): fica registado e o ponto avança (sem ciclo infinito)', async () => {
  const h = harness();
  h.sender.rejectKeys = new Set([...h.fixture.events.map((e) => `PC-SINTETICO:${e.recordId}`)].map((p) => p)); // prefixo não bate: ver abaixo
  // as chaves reais têm sufixo de tempo; rejeitar por prefixo:
  const original = h.sender.send;
  h.sender.send = async (events) => {
    h.sender.rejectKeys = new Set(events.filter((e) => e.eventKey.startsWith('PC-SINTETICO:102:')).map((e) => e.eventKey));
    return original(events);
  };
  const r = await h.run();
  assert.equal(r.rejected, 1);
  assert.equal(r.created, 2);
  assert.equal(h.state.lastRecordId, 103);
  assert.equal(h.state.rejected[0].recordId, 102);
});

test('lote recusado sem detalhe (400/413): isola evento a evento', async () => {
  const h = harness();
  h.sender.failNext = ['bad_request'];
  const r = await h.run();
  assert.equal(r.status, 'sent');
  assert.equal(r.created, 3);
  assert.equal(h.state.lastRecordId, 103);
  assert.equal(h.sender.requests, 4); // 1 lote recusado + 3 individuais
});

test('mapeamento suspeito: RECUSA enviar e não avança', async () => {
  const fx = loadFixture();
  for (const e of fx.events) e.properties[4].value = 'Nome que não é impressora';
  const h = harness(fx);
  const r = await h.run();
  assert.equal(r.status, 'mapping_blocked');
  assert.equal(h.sender.requests, 0);
  assert.equal(h.state.lastRecordId, 0);
  assert.ok(h.logger.lines.some((l) => /NÃO VALIDADO/.test(l.msg)));
});

test('evento sem impressora é rejeitado localmente e não impede os outros', async () => {
  const fx = loadFixture();
  fx.events[1].properties = fx.events[1].properties.filter((p) => p.index !== 4);
  const h = harness(fx);
  const r = await h.run();
  assert.equal(r.status, 'sent');
  assert.equal(r.created, 2);
  assert.equal(r.rejected, 1);
  assert.equal(h.state.lastRecordId, 103);
});

test('sem eventos novos: ciclo ocioso', async () => {
  const h = harness();
  h.state.lastRecordId = 103;
  h.state.initialized = true;
  const r = await h.run();
  assert.equal(r.status, 'idle');
  assert.equal(h.sender.requests, 0);
});

test('erro de leitura do PowerShell: regista e não avança', async () => {
  const h = harness();
  const r = await h.run({ reader: { read: async () => ({ ok: false, error: 'canal não encontrado' }) } });
  assert.equal(r.status, 'read_error');
  assert.equal(h.state.lastRecordId, 0);
});

test('registo limpo (RecordId voltou atrás): reinicia o ponto de leitura', async () => {
  const h = harness();
  h.state.lastRecordId = 9000;
  h.state.initialized = true;
  const r = await h.run({ reader: { read: async () => ({ ...loadFixture(), events: [], logLatestRecordId: 10 }) } });
  assert.equal(r.status, 'log_reset');
  assert.equal(h.state.lastRecordId, 0);
});

test('primeira execução com backfill 0: aponta ao fim do registo e não envia histórico', async () => {
  const h = harness(loadFixture(), { backfillHours: 0 });
  const r = await h.run();
  assert.equal(r.status, 'initialized');
  assert.equal(h.state.lastRecordId, 105);
  assert.equal(h.sender.requests, 0);
});

test('o log nunca contém o nome do documento nem o utilizador', async () => {
  const fx = loadFixture();
  const h = harness(fx);
  h.sender.failNext = ['retry'];
  await h.run();
  h.sender.rejectKeys = new Set();
  const dump = JSON.stringify(h.logger.lines);
  assert.ok(!dump.includes('Relatório de Vendas'));
  assert.ok(!dump.includes('utilizador.teste'));
});

test('lotes respeitam o batchSize', async () => {
  const h = harness(loadFixture(), { batchSize: 1 });
  await h.run();
  assert.equal(h.sender.requests, 3);
});
