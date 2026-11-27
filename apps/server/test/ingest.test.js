import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ingestPrintJobs } from '../src/services/eventService.js';
import { makeEvent, setup } from '../testkit/factory.js';

test('evento novo => 201 e 1 registo', async () => {
  const { repo, agent } = await setup();
  const r = await ingestPrintJobs({ repo, agent, body: makeEvent() });
  assert.equal(r.status, 201);
  assert.equal(r.body.results[0].status, 'created');
  assert.equal(repo._snapshot().jobs.length, 1);
});

test('IDEMPOTÊNCIA: o mesmo evento duas vezes => um único registo (201 e depois 200)', async () => {
  const { repo, agent } = await setup();
  const first = await ingestPrintJobs({ repo, agent, body: makeEvent() });
  const second = await ingestPrintJobs({ repo, agent, body: makeEvent() });
  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(second.body.results[0].status, 'duplicate');
  assert.equal(repo._snapshot().jobs.length, 1);
});

test('IDEMPOTÊNCIA: dois pedidos simultâneos com o mesmo eventKey => um registo, sem erro', async () => {
  const { repo, agent } = await setup();
  const [a, b] = await Promise.all([
    ingestPrintJobs({ repo, agent, body: makeEvent() }),
    ingestPrintJobs({ repo, agent, body: makeEvent() }),
  ]);
  assert.equal(repo._snapshot().jobs.length, 1);
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
});

test('lote: resultado por evento e duplicado dentro do próprio lote', async () => {
  const { repo, agent } = await setup();
  const body = [
    makeEvent({ eventKey: 'PC-01:1:1' }),
    makeEvent({ eventKey: 'PC-01:2:2' }),
    makeEvent({ eventKey: 'PC-01:1:1' }),
  ];
  const r = await ingestPrintJobs({ repo, agent, body });
  assert.equal(r.status, 201);
  assert.deepEqual(r.body.results.map((x) => x.status), ['created', 'created', 'duplicate']);
  assert.deepEqual(r.body.summary, { total: 3, created: 2, duplicate: 1, invalid: 0 });
  assert.equal(repo._snapshot().jobs.length, 2);
});

test('lote misto: válidos gravados, inválido assinalado (201)', async () => {
  const { repo, agent } = await setup();
  const body = [makeEvent({ eventKey: 'PC-01:1:1' }), makeEvent({ eventKey: 'PC-01:2:2', pages: 'três' })];
  const r = await ingestPrintJobs({ repo, agent, body });
  assert.equal(r.status, 201);
  assert.equal(r.body.results[1].status, 'invalid');
  assert.equal(r.body.results[1].errors[0].field, 'pages');
  assert.equal(repo._snapshot().jobs.length, 1);
});

test('payload inválido => 400 com mensagem clara e nenhum registo', async () => {
  const { repo, agent } = await setup();
  for (const body of [undefined, null, 'texto', 42, [], {}, { eventKey: 'PC-01:1:1' }]) {
    const r = await ingestPrintJobs({ repo, agent, body });
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.body.error.code, 'VALIDATION_ERROR');
  }
  assert.equal(repo._snapshot().jobs.length, 0);
});

test('mais de 50 eventos => 400', async () => {
  const { repo, agent } = await setup();
  const body = Array.from({ length: 51 }, (_, i) => makeEvent({ eventKey: `PC-01:${i}:1` }));
  const r = await ingestPrintJobs({ repo, agent, body });
  assert.equal(r.status, 400);
  assert.equal(repo._snapshot().jobs.length, 0);
});

test('criação automática de impressora e reutilização', async () => {
  const { repo, agent } = await setup();
  await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: 'PC-01:1:1', printerName: 'HP A' }) });
  await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: 'PC-01:2:2', printerName: 'HP A' }) });
  await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: 'PC-01:3:3', printerName: 'Epson B' }) });
  const snap = repo._snapshot();
  assert.equal(snap.printers.length, 2);
  assert.deepEqual(snap.printers.map((p) => p.name).sort(), ['Epson B', 'HP A']);
  assert.ok(snap.printers.every((p) => p.computerId === agent.computerId));
  assert.equal(snap.jobs.length, 3);
});

test('mesma impressora em dois computadores => duas impressoras distintas', async () => {
  const a = await setup({ hostname: 'PC-01' });
  const agentB = {
    ...a.agent,
    id: 'outro',
    computerId: 'outro-computador',
    hostname: 'PC-02',
  };
  await ingestPrintJobs({ repo: a.repo, agent: a.agent, body: makeEvent({ eventKey: 'PC-01:1:1', printerName: 'HP A' }) });
  await ingestPrintJobs({ repo: a.repo, agent: agentB, body: makeEvent({ eventKey: 'PC-02:1:1', printerName: 'HP A' }) });
  assert.equal(a.repo._snapshot().printers.length, 2);
});

test('computador e agente vêm da credencial; o corpo não os pode definir', async () => {
  const { repo, agent } = await setup();
  const r = await ingestPrintJobs({ repo, agent, body: makeEvent({ computerId: 'x', agentId: 'y' }) });
  assert.equal(r.status, 400);
  const ok = await ingestPrintJobs({ repo, agent, body: makeEvent() });
  assert.equal(ok.status, 201);
  const job = repo._snapshot().jobs[0];
  assert.equal(job.agentId, agent.id);
  assert.equal(job.computerId, agent.computerId);
});

test('eventKey de outro computador é recusado (impede ocupar chaves alheias)', async () => {
  const { repo, agent } = await setup({ hostname: 'PC-01' });
  const r = await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: 'PC-99:1:1' }) });
  assert.equal(r.status, 400);
  assert.equal(r.body.results[0].errors[0].field, 'eventKey');
  assert.equal(repo._snapshot().jobs.length, 0);
});

test('opcionais ausentes ficam null (nada é inventado)', async () => {
  const { repo, agent } = await setup();
  await ingestPrintJobs({
    repo,
    agent,
    body: { eventKey: 'PC-01:5:5', printedAt: '2026-01-01T10:00:00Z', printerName: 'P', documentName: 'D', status: 'completed' },
  });
  const job = repo._snapshot().jobs[0];
  assert.equal(job.windowsUser, null);
  assert.equal(job.pages, null);
  assert.equal(job.copies, null);
  assert.equal(job.sizeBytes, null);
  assert.equal(job.rawEvent, null);
});

test('rawEvent só é guardado se o servidor o permitir', async () => {
  const { repo, agent } = await setup();
  const raw = { properties: [1, 2, 3] };
  await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: 'PC-01:1:1', rawEvent: raw }), storeRawEvent: false });
  await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: 'PC-01:2:2', rawEvent: raw }), storeRawEvent: true });
  const jobs = repo._snapshot().jobs;
  assert.equal(jobs.find((j) => j.eventKey === 'PC-01:1:1').rawEvent, null);
  assert.deepEqual(jobs.find((j) => j.eventKey === 'PC-01:2:2').rawEvent, raw);
});

test('lastSeenAt é atualizado após receção', async () => {
  const { repo, agent } = await setup();
  await ingestPrintJobs({ repo, agent, body: makeEvent() });
  assert.ok(repo._snapshot().agents[0].lastSeenAt instanceof Date);
});
