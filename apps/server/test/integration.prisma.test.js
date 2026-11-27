// Teste de integração com PostgreSQL REAL. Só corre se DATABASE_URL_TEST existir.
// Executar com:  npm run db:verify  (aplica as migrações à base de testes e corre este ficheiro com tsx).
// Segurança: recusa-se a correr fora de uma base de dados claramente de teste (ver src/db/safety.js).
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { checkTestDatabase } from '../src/db/safety.js';
import { generateToken, hashToken } from '../src/lib/token.js';
import { createPrismaRepository, isUniqueViolation } from '../src/repositories/prismaRepository.js';
import { ingestPrintJobs } from '../src/services/eventService.js';
import { makeEvent } from '../testkit/factory.js';

const url = process.env.DATABASE_URL_TEST;
const skip = url ? false : 'DATABASE_URL_TEST não definida (teste de integração por executar; use npm run db:verify).';

describe('PostgreSQL real (Prisma)', { skip }, () => {
  let prisma;
  let repo;
  const prefix = `TESTE-INT-${Date.now()}`;
  let seq = 0;

  const newAgent = async () => {
    const hostname = `${prefix}-${++seq}`;
    const created = await repo.createComputerAndAgent({ hostname, name: 'integração', tokenHash: hashToken(generateToken()) });
    return { hostname, agent: { id: created.agentId, computerId: created.computerId, hostname }, ...created };
  };
  const count = (model, where) => prisma[model].count({ where });

  before(async () => {
    const guard = checkTestDatabase(url, process.env.DATABASE_URL ?? '');
    assert.ok(guard.ok, `base de dados recusada: ${guard.reason}`);
    const { createPrismaClient } = await import('../src/db/prismaClient.js');
    prisma = await createPrismaClient(url);
    repo = createPrismaRepository(prisma);
    try {
      await repo.ping();
    } catch (error) {
      assert.fail(`sem ligação à base de dados de testes (${error.code ?? error.name}). Arranque-a (npm run db:up) e aplique as migrações (npm run db:verify).`);
    }
  });

  after(async () => {
    if (!prisma) return;
    const computers = await prisma.computer.findMany({ where: { hostname: { startsWith: prefix } }, select: { id: true } });
    const ids = computers.map((c) => c.id);
    await prisma.printJob.deleteMany({ where: { computerId: { in: ids } } });
    await prisma.printer.deleteMany({ where: { computerId: { in: ids } } });
    await prisma.agent.deleteMany({ where: { computerId: { in: ids } } });
    await prisma.computer.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  test('estrutura REAL da base de dados corresponde à migração (tabelas, tipos, índices, FKs)', async () => {
    const cols = await prisma.$queryRaw`
      SELECT table_name, column_name, data_type, is_nullable
      FROM information_schema.columns WHERE table_schema = 'public'`;
    const col = (t, c) => cols.find((x) => x.table_name === t && x.column_name === c);
    assert.equal(col('PrintJob', 'sizeBytes').data_type, 'bigint');
    assert.equal(col('PrintJob', 'rawEvent').data_type, 'jsonb');
    assert.equal(col('PrintJob', 'printedAt').data_type, 'timestamp without time zone');
    assert.equal(col('PrintJob', 'eventKey').is_nullable, 'NO');
    assert.equal(col('PrintJob', 'pages').is_nullable, 'YES');
    assert.equal(col('Agent', 'active').data_type, 'boolean');
    for (const t of ['Computer', 'Agent', 'Printer', 'PrintJob']) assert.ok(cols.some((x) => x.table_name === t), `tabela ${t}`);

    const idx = await prisma.$queryRaw`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'`;
    const def = (n) => idx.find((i) => i.indexname === n)?.indexdef ?? '';
    for (const n of ['PrintJob_eventKey_key', 'Computer_hostname_key', 'Agent_tokenHash_key', 'Printer_computerId_name_key']) {
      assert.match(def(n), /UNIQUE INDEX/, n);
    }
    assert.match(def('PrintJob_computerId_printedAt_idx'), /\("computerId", "printedAt"\)/);
    assert.match(def('PrintJob_printedAt_idx'), /\("printedAt"\)/);

    const fks = await prisma.$queryRaw`SELECT conname FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace`;
    assert.deepEqual(fks.map((f) => f.conname).sort(), [
      'Agent_computerId_fkey', 'Printer_computerId_fkey', 'PrintJob_agentId_fkey', 'PrintJob_computerId_fkey', 'PrintJob_printerId_fkey',
    ].sort());
  });

  test('evento novo => 201; repetido => 200; um único registo', async () => {
    const { hostname, agent } = await newAgent();
    const body = makeEvent({ eventKey: `${hostname}:1:1` });
    assert.equal((await ingestPrintJobs({ repo, agent, body })).status, 201);
    assert.equal((await ingestPrintJobs({ repo, agent, body })).status, 200);
    assert.equal(await count('printJob', { computerId: agent.computerId }), 1);
  });

  test('corrida: 25 pedidos simultâneos com o mesmo eventKey => 1 criado, 24 duplicados, sem erros', async () => {
    const { hostname, agent } = await newAgent();
    const body = makeEvent({ eventKey: `${hostname}:7:7` });
    const out = await Promise.all(Array.from({ length: 25 }, () => ingestPrintJobs({ repo, agent, body })));
    assert.equal(out.filter((o) => o.status === 201).length, 1);
    assert.equal(out.filter((o) => o.status === 200).length, 24);
    assert.equal(await count('printJob', { computerId: agent.computerId }), 1);
    assert.equal(await count('printer', { computerId: agent.computerId }), 1);
  });

  test('corrida na criação da impressora: vários eventos novos na mesma impressora => 1 impressora', async () => {
    const { hostname, agent } = await newAgent();
    const bodies = Array.from({ length: 10 }, (_, i) => makeEvent({ eventKey: `${hostname}:${100 + i}:1`, printerName: 'HP Corrida' }));
    const out = await Promise.all(bodies.map((body) => ingestPrintJobs({ repo, agent, body })));
    assert.ok(out.every((o) => o.status === 201));
    assert.equal(await count('printer', { computerId: agent.computerId }), 1);
    assert.equal(await count('printJob', { computerId: agent.computerId }), 10);
  });

  test('impressoras: mesma impressora em computadores diferentes => registos distintos', async () => {
    const a = await newAgent();
    const b = await newAgent();
    await ingestPrintJobs({ repo, agent: a.agent, body: makeEvent({ eventKey: `${a.hostname}:1:1`, printerName: 'Partilhada' }) });
    await ingestPrintJobs({ repo, agent: b.agent, body: makeEvent({ eventKey: `${b.hostname}:1:1`, printerName: 'Partilhada' }) });
    assert.equal(await count('printer', { name: 'Partilhada', computerId: { in: [a.agent.computerId, b.agent.computerId] } }), 2);
  });

  test('BigInt: sizeBytes acima de 2 GB é guardado e lido sem perdas', async () => {
    const { hostname, agent } = await newAgent();
    await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: `${hostname}:2:2`, sizeBytes: 5_000_000_000 }) });
    const job = await prisma.printJob.findUnique({ where: { eventKey: `${hostname}:2:2` } });
    assert.equal(job.sizeBytes, 5_000_000_000n);
  });

  test('UTF-8: acentos e carateres especiais em documento, impressora e utilizador', async () => {
    const { hostname, agent } = await newAgent();
    const doc = 'Orçamento — Cartaz “Promoção” ção ñ 日本.pdf';
    await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: `${hostname}:3:3`, documentName: doc, printerName: 'Impressora Gráfica Ç', windowsUser: 'João.António' }) });
    const job = await prisma.printJob.findUnique({ where: { eventKey: `${hostname}:3:3` }, include: { printer: true } });
    assert.equal(job.documentName, doc);
    assert.equal(job.printer.name, 'Impressora Gráfica Ç');
    assert.equal(job.windowsUser, 'João.António');
  });

  test('opcionais ausentes ficam NULL na base de dados', async () => {
    const { hostname, agent } = await newAgent();
    await ingestPrintJobs({
      repo, agent,
      body: { eventKey: `${hostname}:4:4`, printedAt: '2026-01-01T10:00:00Z', printerName: 'P', documentName: 'D', status: 'completed' },
    });
    const job = await prisma.printJob.findUnique({ where: { eventKey: `${hostname}:4:4` } });
    assert.equal(job.windowsUser, null);
    assert.equal(job.pages, null);
    assert.equal(job.copies, null);
    assert.equal(job.sizeBytes, null);
    assert.equal(job.rawEvent, null);
  });

  test('rawEvent (JSON) só é guardado se permitido, e volta igual', async () => {
    const { hostname, agent } = await newAgent();
    const raw = { properties: [{ index: 0, value: 'ã' }], n: 1 };
    await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: `${hostname}:5:5`, rawEvent: raw }), storeRawEvent: false });
    await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: `${hostname}:6:6`, rawEvent: raw }), storeRawEvent: true });
    assert.equal((await prisma.printJob.findUnique({ where: { eventKey: `${hostname}:5:5` } })).rawEvent, null);
    assert.deepEqual((await prisma.printJob.findUnique({ where: { eventKey: `${hostname}:6:6` } })).rawEvent, raw);
  });

  test('datas: printedAt é guardado em UTC sem deslocação', async () => {
    const { hostname, agent } = await newAgent();
    await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: `${hostname}:8:8`, printedAt: '2026-06-01T23:30:00+01:00' }) });
    const job = await prisma.printJob.findUnique({ where: { eventKey: `${hostname}:8:8` } });
    assert.equal(job.printedAt.toISOString(), '2026-06-01T22:30:00.000Z');
  });

  test('autenticação: o agente é encontrado pelo hash e lastSeenAt é atualizado', async () => {
    const token = generateToken();
    const hostname = `${prefix}-auth`;
    const created = await repo.createComputerAndAgent({ hostname, name: 'auth', tokenHash: hashToken(token) });
    const found = await repo.findAgentByTokenHash(hashToken(token));
    assert.equal(found.id, created.agentId);
    assert.equal(found.hostname, hostname);
    assert.equal(found.active, true);
    assert.equal(await repo.findAgentByTokenHash(hashToken(generateToken())), null);
    await ingestPrintJobs({ repo, agent: { id: found.id, computerId: found.computerId, hostname }, body: makeEvent({ eventKey: `${hostname}:1:1` }) });
    assert.ok((await prisma.agent.findUnique({ where: { id: created.agentId } })).lastSeenAt instanceof Date);
  });

  test('violação de chave única real é reconhecida por isUniqueViolation (formato de erro do adaptador)', async () => {
    const tokenHash = hashToken(generateToken());
    await repo.createComputerAndAgent({ hostname: `${prefix}-dup1`, name: 'a', tokenHash });
    let error;
    try {
      await repo.createComputerAndAgent({ hostname: `${prefix}-dup2`, name: 'b', tokenHash });
    } catch (e) {
      error = e;
    }
    assert.ok(error, 'devia ter falhado por tokenHash duplicado');
    assert.equal(isUniqueViolation(error), true, `formato inesperado do erro: ${error?.code} ${error?.name}`);
  });

  test('integridade: não se apaga um computador que tem registos (FK RESTRICT)', async () => {
    const { hostname, agent } = await newAgent();
    await ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: `${hostname}:9:9` }) });
    await assert.rejects(prisma.computer.delete({ where: { id: agent.computerId } }));
  });
});
