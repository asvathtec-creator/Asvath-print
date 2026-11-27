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
  };
}
