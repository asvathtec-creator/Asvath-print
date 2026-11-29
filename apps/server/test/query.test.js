import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../src/repositories/memoryRepository.js';
import { buildReport, reportToCsv } from '../src/services/reportService.js';
import { agentStatus, groupBy, presentJob, summary, timeline, totals } from '../src/services/statsService.js';
import { presentAgent } from '../src/services/statsService.js';

/** Base sintética: 6 trabalhos, 2 sem páginas, 1 sem utilizador. */
function build() {
  const repo = createMemoryRepository();
  const j = (o) => repo._seedJob(o);
  j({ hostname: 'PC-01', printerName: 'P1', windowsUser: 'ana', documentName: 'Orçamento vinil', pages: 10, printedAt: new Date('2026-11-02T09:00:00Z') });
  j({ hostname: 'PC-01', printerName: 'P1', windowsUser: 'ana', documentName: 'Cartaz A3', pages: null, printedAt: new Date('2026-11-02T15:00:00Z') });
  j({ hostname: 'PC-01', printerName: 'P2', windowsUser: 'bruno', documentName: 'Fatura', pages: 4, printedAt: new Date('2026-11-04T10:00:00Z') });
  j({ hostname: 'PC-02', printerName: 'P3', windowsUser: null, documentName: 'Relatório "final"; v2', pages: 6, printedAt: new Date('2026-11-04T11:00:00Z') });
  j({ hostname: 'PC-02', printerName: 'P3', windowsUser: 'ANA', documentName: 'Menu', pages: null, printedAt: new Date('2026-11-09T08:00:00Z') });
  j({ hostname: 'DEMO-PC-01', printerName: 'P9', windowsUser: 'demo.ana', documentName: 'DEMO - x', pages: 2, printedAt: new Date('2026-11-09T09:00:00Z') });
  return repo;
}
const all = async (repo, f = {}) => repo.jobRows(f, 1000);

test('totais: páginas só onde existem e trabalhos sem páginas contados à parte', async () => {
  const t = totals(await all(build()));
  assert.deepEqual(t, { jobs: 6, pages: 22, jobsWithPages: 4, jobsWithoutPages: 2 });
});

test('histórico: paginação, total e ordenação estável', async () => {
  const repo = build();
  const p1 = await repo.listJobs({}, { skip: 0, take: 4 });
  const p2 = await repo.listJobs({}, { skip: 4, take: 4 });
  assert.equal(p1.total, 6);
  assert.equal(p1.items.length, 4);
  assert.equal(p2.items.length, 2);
  const ids = [...p1.items, ...p2.items].map((x) => x.id);
  assert.equal(new Set(ids).size, 6, 'sem repetidos entre páginas');
  const dates = p1.items.map((x) => +new Date(x.printedAt));
  assert.deepEqual(dates, [...dates].sort((a, b) => b - a), 'mais recentes primeiro');
});

test('histórico: ordenar por páginas põe os nulos no fim, nos dois sentidos', async () => {
  const repo = build();
  for (const sortDir of ['asc', 'desc']) {
    const { items } = await repo.listJobs({}, { sortBy: 'pages', sortDir, take: 10 });
    const tail = items.slice(-2).map((x) => x.pages);
    assert.deepEqual(tail, [null, null], sortDir);
  }
});

test('histórico: filtros por período, computador, impressora, utilizador (sem maiúsculas) e texto', async () => {
  const repo = build();
  const pc1 = (await repo.listComputers()).find((c) => c.hostname === 'PC-01').id;
  const p3 = (await repo.listPrinters()).find((p) => p.name === 'P3').id;
  const count = async (f) => (await repo.listJobs(f, { take: 100 })).total;
  assert.equal(await count({ from: new Date('2026-11-04T00:00:00Z'), to: new Date('2026-11-04T23:59:59Z') }), 2);
  assert.equal(await count({ computerId: pc1 }), 3);
  assert.equal(await count({ printerId: p3 }), 2);
  assert.equal(await count({ windowsUser: 'ana' }), 3, 'ana, ana, ANA');
  assert.equal(await count({ q: 'VINIL' }), 1);
  assert.equal(await count({ q: 'vinil', computerId: pc1, windowsUser: 'ana' }), 1);
  assert.equal(await count({ q: "'; DROP TABLE" }), 0);
});

test('por utilizador: "sem utilizador" é um grupo à parte (null) e páginas ausentes não somam como 0 escondido', async () => {
  const groups = groupBy(await all(build()), 'user');
  const none = groups.find((g) => g.id === null);
  assert.equal(none.jobs, 1);
  assert.equal(none.label, null);
  const ana = groups.find((g) => g.id === 'ana');
  assert.deepEqual({ jobs: ana.jobs, pages: ana.pages, jobsWithoutPages: ana.jobsWithoutPages }, { jobs: 2, pages: 10, jobsWithoutPages: 1 });
});

test('por computador e por impressora', async () => {
  const rows = await all(build());
  const byPc = groupBy(rows, 'computer');
  assert.deepEqual(byPc.map((g) => [g.label, g.jobs]).sort(), [['DEMO-PC-01', 1], ['PC-01', 3], ['PC-02', 2]]);
  const byPrinter = groupBy(rows, 'printer');
  assert.equal(byPrinter.find((g) => g.label === 'P3').jobs, 2);
});

test('evolução por dia preenche os dias sem trabalhos e respeita o fuso horário', async () => {
  const rows = await all(build());
  const days = timeline(rows, 'day', 'UTC');
  assert.equal(days[0].period, '2026-11-02');
  assert.equal(days.at(-1).period, '2026-11-09');
  assert.equal(days.length, 8);
  assert.equal(days.find((d) => d.period === '2026-11-03').jobs, 0);
  assert.equal(days.find((d) => d.period === '2026-11-02').jobsWithoutPages, 1);
  const weeks = timeline(rows, 'week', 'UTC');
  assert.deepEqual(weeks.map((w) => [w.period, w.jobs]), [['2026-11-02', 4], ['2026-11-09', 2]]);
  assert.deepEqual(timeline([], 'day', 'UTC'), []);
  assert.equal(timeline(rows, 'month', 'UTC')[0].jobs, 6);
});

test('estado do agente: ligado, inativo, nunca comunicou e desativado (limiar configurável)', () => {
  const now = new Date('2026-11-29T12:00:00Z');
  const c = { now, inactiveAfterSeconds: 300 };
  assert.equal(agentStatus({ active: true, lastSeenAt: new Date('2026-11-29T11:57:00Z') }, c), 'connected');
  assert.equal(agentStatus({ active: true, lastSeenAt: new Date('2026-11-29T11:50:00Z') }, c), 'inactive');
  assert.equal(agentStatus({ active: true, lastSeenAt: null }, c), 'inactive');
  assert.equal(agentStatus({ active: false, lastSeenAt: now }, c), 'disabled');
  assert.equal(agentStatus({ active: true, lastSeenAt: new Date('2026-11-29T11:50:00Z') }, { now, inactiveAfterSeconds: 3600 }), 'connected');
  const p = presentAgent({ id: 'a', name: 'n', computerId: 'c', hostname: 'DEMO-PC-01', active: true, lastSeenAt: null, createdAt: now }, c);
  assert.equal(p.synthetic, true);
  assert.equal(p.version, null);
  assert.equal(p.lastSeenAt, null);
});

test('resumo: contagens, computadores ativos, impressoras, dados de exemplo e recentes', async () => {
  const repo = build();
  const now = new Date('2026-11-29T12:00:00Z');
  repo._setLastSeen((await repo.listAgents()).find((a) => a.hostname === 'PC-01').id, new Date('2026-11-29T11:59:00Z'));
  const agents = await repo.listAgents(); // depois de atualizar a última comunicação
  const s = summary({
    rows: await all(repo),
    agents: agents.map((a) => presentAgent(a, { now, inactiveAfterSeconds: 300 })),
    printersCount: (await repo.listPrinters()).length,
    recent: await repo.recentJobs(3),
  });
  assert.equal(s.jobs, 6);
  assert.equal(s.pages, 22);
  assert.equal(s.jobsWithoutPages, 2);
  assert.equal(s.activeComputers, 1);
  assert.equal(s.printers, 4);
  assert.equal(s.demoJobs, 1);
  assert.equal(s.recent.length, 3);
  assert.equal(await repo.hasDemoData(), true);
});

test('apresentação de um trabalho: campos ausentes ficam null (nunca undefined) e BigInt grande vira texto', () => {
  const base = { id: 'x', printedAt: new Date(), receivedAt: new Date(), computerId: 'c', hostname: 'PC', printerId: 'p', printerName: 'P', documentName: 'd', status: 'completed' };
  const j = presentJob({ ...base, windowsUser: undefined, pages: undefined, copies: undefined, sizeBytes: undefined });
  assert.deepEqual([j.windowsUser, j.pages, j.copies, j.sizeBytes], [null, null, null, null]);
  assert.equal(presentJob({ ...base, sizeBytes: 5n * 1024n ** 4n }).sizeBytes, 5 * 1024 ** 4);
  assert.equal(presentJob({ ...base, sizeBytes: 2n ** 70n }).sizeBytes, String(2n ** 70n));
  assert.doesNotThrow(() => JSON.stringify(presentJob({ ...base, sizeBytes: 2n ** 70n })));
});

test('relatório agrupado por dia: totais coerentes e CSV com cabeçalhos em português', async () => {
  const rows = await all(build());
  const report = buildReport({ rows, groupBy: 'day', tz: 'UTC', now: new Date('2026-11-29T12:00:00Z') });
  assert.deepEqual(report.totals, { jobs: 6, pages: 22, jobsWithoutPages: 2 });
  assert.equal(report.rows.reduce((n, r) => n + r.jobs, 0), 6);
  const csv = reportToCsv(report);
  assert.ok(csv.startsWith('\uFEFFDia;Trabalhos;Páginas (só onde existem);Trabalhos sem páginas\r\n'));
  assert.ok(csv.includes('2026-11-02;2;10;1'));
});

test('relatório de detalhe em CSV: acentos, aspas, ponto e vírgula, fórmulas e campos ausentes vazios', async () => {
  const repo = build();
  repo._seedJob({ hostname: 'PC-03', printerName: 'P4', windowsUser: 'carla', documentName: '=1+1', pages: 1, printedAt: new Date('2026-11-10T10:00:00Z') });
  repo._seedJob({ hostname: 'PC-03', printerName: 'P4', windowsUser: 'carla', documentName: 'Linha 1\nLinha 2 — ação', pages: 1, printedAt: new Date('2026-11-10T11:00:00Z') });
  const report = buildReport({ rows: await all(repo), groupBy: 'none', tz: 'Africa/Luanda' });
  const csv = reportToCsv(report);
  assert.ok(csv.includes('"Relatório ""final""; v2"'));
  assert.ok(csv.includes("'=1+1"));
  assert.ok(csv.includes('"Linha 1\nLinha 2 — ação"'));
  assert.ok(csv.includes('Dados de exemplo'));
  const demoLine = csv.split('\r\n').find((l) => l.includes('DEMO - x'));
  assert.ok(demoLine.endsWith(';sim'));
  const noUser = csv.split('\r\n').find((l) => l.includes('Relatório'));
  assert.ok(noUser.includes('PC-02;P3;;'), 'sem utilizador => célula vazia');
  assert.equal(report.rows.length, 8);
  assert.equal(report.truncated, false);
});

test('relatório por utilizador usa null para "sem utilizador" e agrupa sem maiúsculas distintas entre grupos diferentes', async () => {
  const report = buildReport({ rows: await all(build()), groupBy: 'user', tz: 'UTC' });
  assert.ok(report.rows.some((r) => r.group === null && r.jobs === 1));
  assert.match(reportToCsv(report), /\r\n;1;6;0\r\n/);
});
