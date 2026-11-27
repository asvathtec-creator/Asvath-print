// Teste de integração com PostgreSQL real (Neon). Só corre se DATABASE_URL_TEST existir.
// Usar uma base de dados/branch DE TESTE com as migrações aplicadas. NUNCA a de produção.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateToken, hashToken } from '../src/lib/token.js';
import { createPrismaRepository } from '../src/repositories/prismaRepository.js';
import { ingestPrintJobs } from '../src/services/eventService.js';
import { makeEvent } from '../testkit/factory.js';

const url = process.env.DATABASE_URL_TEST;
const skip = url ? false : 'DATABASE_URL_TEST não definida (teste de integração por executar).';

test('Prisma real: criar agente, gravar evento duas vezes (1 registo) e corrida simultânea', { skip }, async () => {
  const { createPrismaClient } = await import('../src/db/prismaClient.js');
  const prisma = await createPrismaClient(url);
  const repo = createPrismaRepository(prisma);
  const hostname = `TESTE-${Date.now()}`;
  try {
    const created = await repo.createComputerAndAgent({ hostname, name: 'integração', tokenHash: hashToken(generateToken()) });
    const agent = { id: created.agentId, computerId: created.computerId, hostname };
    const body = makeEvent({ eventKey: `${hostname}:1:1` });

    const [a, b] = await Promise.all([
      ingestPrintJobs({ repo, agent, body }),
      ingestPrintJobs({ repo, agent, body }),
    ]);
    assert.deepEqual([a.status, b.status].sort(), [200, 201]);
    const again = await ingestPrintJobs({ repo, agent, body });
    assert.equal(again.status, 200);

    assert.equal(await prisma.printJob.count({ where: { computerId: created.computerId } }), 1);
    assert.equal(await prisma.printer.count({ where: { computerId: created.computerId } }), 1);
  } finally {
    const computer = await prisma.computer.findUnique({ where: { hostname } });
    if (computer) {
      await prisma.printJob.deleteMany({ where: { computerId: computer.id } });
      await prisma.printer.deleteMany({ where: { computerId: computer.id } });
      await prisma.agent.deleteMany({ where: { computerId: computer.id } });
      await prisma.computer.delete({ where: { id: computer.id } });
    }
    await prisma.$disconnect();
  }
});
