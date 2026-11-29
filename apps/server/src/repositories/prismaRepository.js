import { DEMO_HOSTNAME_PREFIX } from '@asvath/shared';

// Repositório sobre o Prisma. Recebe o cliente por parâmetro (facilita testes).
// Violação de chave única. O Prisma devolve P2002; com driver adapters a causa pode vir aninhada
// (código 23505 do PostgreSQL). Aceitam-se as duas formas e a mensagem, para não depender de um só caminho.
export function isUniqueViolation(error) {
  if (!error) return false;
  if (error.code === 'P2002') return true;
  const meta = error.meta ?? {};
  const cause = meta.driverAdapterError?.cause ?? error.cause ?? {};
  if (cause.kind === 'UniqueConstraintViolation' || cause.originalCode === '23505' || cause.code === '23505') return true;
  return typeof error.message === 'string' && /unique constraint/i.test(error.message);
}


// ---- Fase 2: filtros e ordenação para a consulta ----
export function buildWhere(f = {}) {
  const where = {};
  if (f.from || f.to) where.printedAt = { ...(f.from ? { gte: f.from } : {}), ...(f.to ? { lte: f.to } : {}) };
  if (f.computerId) where.computerId = f.computerId;
  if (f.printerId) where.printerId = f.printerId;
  if (f.windowsUser) where.windowsUser = { equals: f.windowsUser, mode: 'insensitive' };
  if (f.q) where.documentName = { contains: f.q, mode: 'insensitive' };
  return where;
}

export function buildOrderBy(sortBy = 'printedAt', sortDir = 'desc') {
  const primary = {
    printedAt: { printedAt: sortDir },
    documentName: { documentName: sortDir },
    pages: { pages: { sort: sortDir, nulls: 'last' } },
    computer: { computer: { hostname: sortDir } },
    printer: { printer: { name: sortDir } },
  }[sortBy];
  return [primary, { id: 'asc' }]; // desempate estável para a paginação
}

const JOB_SELECT = {
  id: true, eventKey: true, computerId: true, printerId: true, windowsUser: true, documentName: true,
  pages: true, copies: true, sizeBytes: true, status: true, printedAt: true, receivedAt: true,
  computer: { select: { hostname: true } },
  printer: { select: { name: true } },
};
const flattenJob = ({ computer, printer, ...rest }) => ({ ...rest, hostname: computer.hostname, printerName: printer.name });

export function createPrismaRepository(db) {
  async function upsertPrinter(computerId, name) {
    try {
      return await db.printer.upsert({
        where: { computerId_name: { computerId, name } },
        create: { computerId, name },
        update: {},
      });
    } catch (error) {
      // Corrida: outro pedido criou a mesma impressora entre a leitura e a escrita.
      if (!isUniqueViolation(error)) throw error;
      const existing = await db.printer.findUnique({
        where: { computerId_name: { computerId, name } },
      });
      if (!existing) throw error;
      return existing;
    }
  }

  return {
    async ping() {
      await db.$queryRaw`SELECT 1`;
    },

    async findAgentByTokenHash(tokenHash) {
      const agent = await db.agent.findUnique({
        where: { tokenHash },
        include: { computer: { select: { hostname: true } } },
      });
      if (!agent) return null;
      return {
        id: agent.id,
        computerId: agent.computerId,
        hostname: agent.computer.hostname,
        tokenHash: agent.tokenHash,
        active: agent.active,
      };
    },

    async touchAgent(agentId) {
      await db.agent.update({ where: { id: agentId }, data: { lastSeenAt: new Date() } });
    },

    async createComputerAndAgent({ hostname, name, tokenHash }) {
      const existing = await db.computer.findUnique({ where: { hostname } });
      const computer =
        existing ?? (await db.computer.create({ data: { hostname } }));
      const agent = await db.agent.create({
        data: { computerId: computer.id, name, tokenHash },
      });
      return { computerId: computer.id, agentId: agent.id, computerExisted: Boolean(existing) };
    },

    /** Guarda um evento. Devolve { created: true|false, jobId }. Nunca duplica. */
    async saveEvent({ agent, event, rawEvent }) {
      const already = await db.printJob.findUnique({
        where: { eventKey: event.eventKey },
        select: { id: true },
      });
      if (already) return { created: false, jobId: already.id };

      const printer = await upsertPrinter(agent.computerId, event.printerName);

      try {
        const job = await db.printJob.create({
          data: {
            eventKey: event.eventKey,
            agentId: agent.id,
            computerId: agent.computerId,
            printerId: printer.id,
            windowsUser: event.windowsUser,
            documentName: event.documentName,
            pages: event.pages,
            copies: event.copies,
            sizeBytes: event.sizeBytes === null ? null : BigInt(event.sizeBytes),
            status: event.status,
            printedAt: event.printedAt,
            ...(rawEvent ? { rawEvent } : {}),
          },
          select: { id: true },
        });
        return { created: true, jobId: job.id };
      } catch (error) {
        // Corrida: dois pedidos com o mesmo eventKey ao mesmo tempo. O perdedor é um duplicado, não um erro.
        if (isUniqueViolation(error)) {
          const winner = await db.printJob.findUnique({
            where: { eventKey: event.eventKey },
            select: { id: true },
          });
          if (winner) return { created: false, jobId: winner.id };
        }
        throw error;
      }
    },

    // ---------------- Fase 2: consulta ----------------
    async listJobs(filters, { sortBy = 'printedAt', sortDir = 'desc', skip = 0, take = 25 } = {}) {
      const where = buildWhere(filters);
      const [total, items] = await Promise.all([
        db.printJob.count({ where }),
        db.printJob.findMany({ where, orderBy: buildOrderBy(sortBy, sortDir), skip, take, select: JOB_SELECT }),
      ]);
      return { total, items: items.map(flattenJob) };
    },
    async findJob(id) {
      const row = await db.printJob.findUnique({ where: { id }, select: JOB_SELECT });
      return row ? flattenJob(row) : null;
    },
    async jobRows(filters, max) {
      const rows = await db.printJob.findMany({
        where: buildWhere(filters), orderBy: [{ printedAt: 'desc' }, { id: 'asc' }], take: max + 1, select: JOB_SELECT,
      });
      return rows.map(flattenJob);
    },
    async recentJobs(limit) {
      const rows = await db.printJob.findMany({ orderBy: [{ printedAt: 'desc' }, { id: 'asc' }], take: limit, select: JOB_SELECT });
      return rows.map(flattenJob);
    },
    async listComputers() {
      return db.computer.findMany({ select: { id: true, hostname: true, createdAt: true }, orderBy: { hostname: 'asc' } });
    },
    async listPrinters() {
      const rows = await db.printer.findMany({ include: { computer: { select: { hostname: true } } }, orderBy: { name: 'asc' } });
      return rows.map((p) => ({ id: p.id, name: p.name, computerId: p.computerId, hostname: p.computer.hostname }));
    },
    async listAgents() {
      const rows = await db.agent.findMany({ include: { computer: { select: { hostname: true } } }, orderBy: { createdAt: 'asc' } });
      return rows.map((a) => ({
        id: a.id, name: a.name, computerId: a.computerId, active: a.active, lastSeenAt: a.lastSeenAt, createdAt: a.createdAt, hostname: a.computer.hostname,
      }));
    },
    async usageBy(kind) {
      const field = kind === 'printer' ? 'printerId' : 'computerId';
      const [all, withoutPages] = await Promise.all([
        db.printJob.groupBy({ by: [field], _count: { _all: true }, _sum: { pages: true }, _max: { printedAt: true } }),
        db.printJob.groupBy({ by: [field], where: { pages: null }, _count: { _all: true } }),
      ]);
      const missing = new Map(withoutPages.map((r) => [r[field], r._count._all]));
      return all.map((r) => ({
        id: r[field], jobs: r._count._all, pages: r._sum.pages ?? 0, jobsWithoutPages: missing.get(r[field]) ?? 0, lastJobAt: r._max.printedAt,
      }));
    },
    async hasDemoData() {
      return (await db.computer.count({ where: { hostname: { startsWith: DEMO_HOSTNAME_PREFIX } } })) > 0;
    },

    // ---------------- Fase 2: utilizadores e sessões ----------------
    async createUser({ email, name, passwordHash, role }) {
      return db.user.create({ data: { email, name, passwordHash, role } });
    },
    async findUserByEmail(email) {
      return db.user.findUnique({ where: { email } });
    },
    async findUserById(id) {
      return db.user.findUnique({ where: { id } });
    },
    async listUsers() {
      return db.user.findMany({
        select: { id: true, email: true, name: true, role: true, active: true, createdAt: true, lastLoginAt: true },
        orderBy: { createdAt: 'asc' },
      });
    },
    async updateUser(id, data) {
      try {
        return await db.user.update({ where: { id }, data });
      } catch (error) {
        if (error?.code === 'P2025') return null; // registo inexistente
        throw error;
      }
    },
    async createSession({ tokenHash, userId, expiresAt }) {
      return db.session.create({ data: { tokenHash, userId, expiresAt } });
    },
    async findSession(tokenHash) {
      return db.session.findUnique({ where: { tokenHash }, include: { user: true } });
    },
    async deleteSession(tokenHash) {
      await db.session.deleteMany({ where: { tokenHash } });
    },
    async deleteSessionsOfUser(userId) {
      await db.session.deleteMany({ where: { userId } });
    },
    async deleteExpiredSessions(now) {
      await db.session.deleteMany({ where: { expiresAt: { lte: now } } });
    },
  };
}
