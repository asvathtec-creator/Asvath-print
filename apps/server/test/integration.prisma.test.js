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
import { loadPrismaFiles } from '../testkit/prismaFiles.js';
import { expectedFromSchema, list } from '../testkit/schemaModel.js';
import { requireUser } from '../src/middlewares/userAuth.js';
import { createUser, generateUserToken, login } from '../src/services/userService.js';
import { createLoginLimiter } from '../src/lib/rateLimit.js';

const FAST = { hashParams: { N: 1024, r: 8, p: 1 } }; // scrypt rápido, só nos testes
const DB_TYPE = { TEXT: 'text', INTEGER: 'integer', BIGINT: 'bigint', BOOLEAN: 'boolean', 'TIMESTAMP(3)': 'timestamp without time zone', JSONB: 'jsonb' };
const url = process.env.DATABASE_URL_TEST;
const skip = url ? false : 'DATABASE_URL_TEST não definida (teste de integração por executar; use npm run db:verify).';

describe('PostgreSQL real (Prisma)', { skip }, () => {
  let prisma;
  let repo;
  const prefix = `TESTE-INT-${Date.now()}`;
  let seq = 0;
  const emailPrefix = `teste-int-${Date.now()}`.toLowerCase();
  let useq = 0;
  const newEmail = () => `${emailPrefix}-${++useq}@teste.invalid`;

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
    await prisma.session.deleteMany({ where: { user: { email: { startsWith: emailPrefix } } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: emailPrefix } } });
    const computers = await prisma.computer.findMany({ where: { hostname: { startsWith: prefix } }, select: { id: true } });
    const ids = computers.map((c) => c.id);
    await prisma.printJob.deleteMany({ where: { computerId: { in: ids } } });
    await prisma.printer.deleteMany({ where: { computerId: { in: ids } } });
    await prisma.agent.deleteMany({ where: { computerId: { in: ids } } });
    await prisma.computer.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  test('estrutura REAL da base de dados corresponde ao schema.prisma (tabelas, colunas, tipos, nulos, defaults, índices, FKs)', async () => {
    // Esperado = derivado do schema.prisma (não há listas fixas: uma tabela nova entra automaticamente).
    const { schemaText } = loadPrismaFiles();
    const exp = expectedFromSchema(schemaText);

    const cols = await prisma.$queryRaw`
      SELECT table_name, column_name, data_type, is_nullable, column_default
      FROM information_schema.columns WHERE table_schema = 'public' AND table_name <> '_prisma_migrations'`;
    const actualTables = [...new Set(cols.map((c) => c.table_name))].sort();
    assert.deepEqual(actualTables, Object.keys(exp.tables).sort(), 'tabelas');
    for (const [table, columns] of Object.entries(exp.tables)) {
      const real = cols.filter((c) => c.table_name === table);
      assert.deepEqual(real.map((c) => c.column_name).sort(), Object.keys(columns).sort(), `colunas de ${table}`);
      for (const [name, want] of Object.entries(columns)) {
        const got = real.find((c) => c.column_name === name);
        assert.equal(got.data_type, DB_TYPE[want.type], `${table}.${name}: tipo`);
        assert.equal(got.is_nullable === 'NO', want.notNull || Boolean(want.pk), `${table}.${name}: NOT NULL`);
        assert.equal(got.column_default, want.default, `${table}.${name}: DEFAULT`);
      }
    }

    const idx = await prisma.$queryRaw`SELECT indexname, tablename, indexdef FROM pg_indexes WHERE schemaname = 'public' AND indexname NOT LIKE '%pkey'`;
    const realIdx = idx.map((i) => ({
      name: i.indexname, table: i.tablename, unique: /CREATE UNIQUE INDEX/.test(i.indexdef),
      cols: list(/USING btree \((.*)\)/.exec(i.indexdef)[1]),
    }));
    const byName = (a, b) => a.name.localeCompare(b.name);
    assert.deepEqual(realIdx.sort(byName), [...exp.indexes].sort(byName), 'índices (nome, tabela, colunas, unicidade)');

    const fks = await prisma.$queryRaw`
      SELECT con.conname, rel.relname AS tbl, ref.relname AS ref_tbl, pg_get_constraintdef(con.oid) AS def,
             con.confdeltype::text AS del, con.confupdtype::text AS upd
      FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_class ref ON ref.oid = con.confrelid
      WHERE con.contype = 'f' AND con.connamespace = 'public'::regnamespace`;
    const ACTION = { r: 'RESTRICT', c: 'CASCADE', n: 'SET NULL' };
    const realFks = fks.map((f) => {
      const m = /FOREIGN KEY \((.*?)\) REFERENCES [^(]+\((.*?)\)/.exec(f.def);
      return { name: f.conname, table: f.tbl, cols: list(m[1]), refTable: f.ref_tbl, refCols: list(m[2]), onDelete: ACTION[f.del], onUpdate: ACTION[f.upd] };
    });
    assert.deepEqual(realFks.sort(byName), [...exp.fks].sort(byName), 'chaves estrangeiras (inclui Session_userId_fkey)');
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

  // ---------------- Fase 2: utilizadores e sessões ----------------
  const newUser = (role = 'VIEWER') => createUser(repo, { email: newEmail(), name: 'Utilizador de integração', role, password: 'palavra-passe-longa' }, FAST);
  const session = (userId, expiresAt = new Date(Date.now() + 3_600_000)) => {
    const token = generateUserToken();
    return repo.createSession({ tokenHash: hashToken(token), userId, expiresAt }).then((row) => ({ token, row }));
  };
  const fakeRes = () => ({ set() { return this; }, status(c) { this.statusCode = c; return this; }, json() { return this; } });
  const passes = async (token) => {
    let ok = false;
    await requireUser(repo)({ headers: { authorization: `Bearer ${token}` } }, fakeRes(), () => { ok = true; });
    return ok;
  };

  test('User: criar, email em minúsculas, hash (não texto), valores por omissão e leitura por email e id', async () => {
    const email = newEmail().toUpperCase().replace('@TESTE.INVALID', '@teste.invalid');
    const created = await createUser(repo, { email, name: '  Ana  ', role: 'ADMIN', password: 'palavra-passe-longa' }, FAST);
    assert.equal(created.email, email.toLowerCase());
    assert.equal(created.name, 'Ana');
    const byEmail = await repo.findUserByEmail(email.toLowerCase());
    assert.equal(byEmail.id, created.id);
    assert.equal(byEmail.active, true);
    assert.equal(byEmail.lastLoginAt, null);
    assert.ok(byEmail.createdAt instanceof Date);
    assert.match(byEmail.passwordHash, /^scrypt\$1024\$8\$1\$/);
    assert.ok(!byEmail.passwordHash.includes('palavra-passe-longa'));
    assert.equal((await repo.findUserById(created.id)).email, created.email);
    assert.equal(await repo.findUserById('00000000-0000-4000-8000-000000000000'), null);
    assert.equal(await repo.findUserByEmail('nao-existe@teste.invalid'), null);
  });

  test('User: email único (violação reconhecida por isUniqueViolation) e o serviço devolve 409', async () => {
    const u = await newUser();
    let error;
    try { await repo.createUser({ email: u.email, name: 'Outro', passwordHash: 'x', role: 'VIEWER' }); } catch (e) { error = e; }
    assert.ok(error, 'devia falhar por email duplicado');
    assert.equal(isUniqueViolation(error), true, `formato inesperado do erro: ${error?.code} ${error?.name}`);
    await assert.rejects(
      createUser(repo, { email: u.email.toUpperCase(), name: 'Outro', role: 'VIEWER', password: 'palavra-passe-longa' }, FAST),
      (e) => e.status === 409 && e.code === 'EMAIL_IN_USE',
    );
  });

  test('User: updateUser altera campos, devolve null se o id não existe, e listUsers não devolve o hash', async () => {
    const u = await newUser();
    const upd = await repo.updateUser(u.id, { active: false, role: 'ADMIN', name: 'Novo' });
    assert.deepEqual([upd.active, upd.role, upd.name], [false, 'ADMIN', 'Novo']);
    assert.equal(await repo.updateUser('00000000-0000-4000-8000-000000000000', { active: false }), null);
    const mine = (await repo.listUsers()).filter((x) => x.email.startsWith(emailPrefix));
    assert.ok(mine.length >= 1);
    assert.ok(mine.every((x) => !('passwordHash' in x)));
  });

  test('Session: ligada ao utilizador (findSession devolve a sessão com o utilizador) e tokenHash único', async () => {
    const u = await newUser();
    const { token, row } = await session(u.id);
    const found = await repo.findSession(hashToken(token));
    assert.equal(found.id, row.id);
    assert.equal(found.userId, u.id);
    assert.equal(found.user.email, u.email);
    assert.ok(found.expiresAt instanceof Date && found.createdAt instanceof Date);
    assert.equal(await repo.findSession(hashToken(generateUserToken())), null);
    let error;
    try { await repo.createSession({ tokenHash: hashToken(token), userId: u.id, expiresAt: new Date(Date.now() + 1000) }); } catch (e) { error = e; }
    assert.ok(error && isUniqueViolation(error), 'tokenHash duplicado devia falhar com violação única');
  });

  test('Session: FK — sessão para utilizador inexistente é recusada; utilizador com sessões não se apaga (RESTRICT)', async () => {
    await assert.rejects(session('00000000-0000-4000-8000-000000000000'), 'FK Session_userId_fkey');
    const u = await newUser();
    await session(u.id);
    await assert.rejects(prisma.user.delete({ where: { id: u.id } }), 'RESTRICT: o utilizador tem sessões');
    await repo.deleteSessionsOfUser(u.id);
    assert.equal(await count('session', { userId: u.id }), 0);
    await prisma.user.delete({ where: { id: u.id } }); // sem sessões, já pode
    assert.equal(await repo.findUserById(u.id), null);
  });

  test('Session: expiração — sessão expirada é recusada pelo middleware e removida por deleteExpiredSessions; a válida mantém-se', async () => {
    const u = await newUser();
    const valid = await session(u.id, new Date(Date.now() + 3_600_000));
    const expired = await session(u.id, new Date(Date.now() - 1000));
    assert.equal(await passes(valid.token), true);
    assert.equal(await passes(expired.token), false, 'expirada');
    await repo.deleteExpiredSessions(new Date());
    assert.equal(await repo.findSession(hashToken(expired.token)), null);
    assert.ok(await repo.findSession(hashToken(valid.token)));
    assert.equal(await count('session', { userId: u.id }), 1);
  });

  test('Session: expiresAt é guardado e lido em UTC sem deslocação', async () => {
    const u = await newUser();
    const at = new Date('2030-06-01T22:30:00.000Z');
    const { token } = await session(u.id, at);
    assert.equal((await repo.findSession(hashToken(token))).expiresAt.toISOString(), at.toISOString());
  });

  test('Sessão: desativar o utilizador ou terminar a sessão impede o acesso; login real grava sessão e lastLoginAt', async () => {
    const u = await newUser();
    const limiter = createLoginLimiter();
    const r = await login({ repo, limiter, body: { email: u.email, password: 'palavra-passe-longa' }, ip: '10.9.9.9', ttlHours: 2 });
    assert.match(r.token, /^usr_/);
    assert.equal(await count('session', { userId: u.id }), 1);
    assert.ok((await repo.findUserById(u.id)).lastLoginAt instanceof Date);
    assert.equal(await passes(r.token), true);
    await repo.updateUser(u.id, { active: false });
    assert.equal(await passes(r.token), false, 'conta desativada');
    await repo.updateUser(u.id, { active: true });
    await repo.deleteSession(hashToken(r.token));
    assert.equal(await passes(r.token), false, 'sessão terminada');
    await assert.rejects(login({ repo, limiter, body: { email: u.email, password: 'errada-errada' }, ip: '10.9.9.9', ttlHours: 2 }), (e) => e.status === 401);
  });

  test('Consulta (repositório Prisma): ordenação com nulos no fim, filtros, paginação, utilização por impressora e linhas para estatísticas', async () => {
    const { hostname, agent } = await newAgent();
    const ev = (n, o) => ingestPrintJobs({ repo, agent, body: makeEvent({ eventKey: `${hostname}:q${n}:1`, printedAt: `2026-03-0${n}T10:00:00Z`, ...o }) });
    await ev(1, { pages: 5, documentName: 'Orçamento Vinil', printerName: 'PQ1', windowsUser: 'Ana' });
    await ev(2, { pages: null, documentName: 'Cartaz', printerName: 'PQ1', windowsUser: null });
    await ev(3, { pages: 9, documentName: 'Fatura', printerName: 'PQ2', windowsUser: 'ana' });
    const f = { computerId: agent.computerId };
    for (const sortDir of ['asc', 'desc']) {
      const { items } = await repo.listJobs(f, { sortBy: 'pages', sortDir, take: 10 });
      assert.equal(items.at(-1).pages, null, `nulos no fim (${sortDir})`);
    }
    const all = await repo.listJobs(f, { take: 10 });
    assert.equal(all.total, 3);
    assert.deepEqual(all.items.map((j) => j.documentName), ['Fatura', 'Cartaz', 'Orçamento Vinil']);
    assert.equal(all.items[0].hostname, hostname);
    const p2 = await repo.listJobs(f, { skip: 2, take: 2 });
    assert.equal(p2.items.length, 1);
    assert.equal((await repo.listJobs({ ...f, q: 'VINIL' }, { take: 10 })).total, 1, 'texto sem maiúsculas');
    assert.equal((await repo.listJobs({ ...f, windowsUser: 'ANA' }, { take: 10 })).total, 2, 'utilizador sem maiúsculas');
    assert.equal((await repo.listJobs({ ...f, from: new Date('2026-03-02T00:00:00Z'), to: new Date('2026-03-02T23:59:59Z') }, { take: 10 })).total, 1);
    assert.equal((await repo.findJob(all.items[0].id)).printerName, 'PQ2');
    assert.equal((await repo.jobRows(f, 100)).length, 3);
    const usage = (await repo.usageBy('printer')).filter((u) => all.items.some((j) => j.printerId === u.id));
    const pq1 = usage.find((u) => u.id === all.items.find((j) => j.printerName === 'PQ1').printerId);
    assert.deepEqual([pq1.jobs, pq1.pages, pq1.jobsWithoutPages], [2, 5, 1]);
    assert.ok(pq1.lastJobAt instanceof Date);
    assert.equal(typeof (await repo.hasDemoData()), 'boolean');
  });
});
