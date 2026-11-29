// Uso: npm run seed:demo           (cria dados SINTÉTICOS de exemplo)
//      npm run seed:demo:clear     (remove só os dados de exemplo; não toca em dados reais)
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO_HOSTNAME_PREFIX, loadEnvFiles } from '@asvath/shared';
import { loadConfig } from '../src/config.js';
import { checkSeedAllowed } from '../src/db/localOnly.js';
import { createPrismaClient } from '../src/db/prismaClient.js';
import { generateToken, hashToken } from '../src/lib/token.js';
import { generateDemoData } from '../src/seed/demoData.js';

const here = dirname(fileURLToPath(import.meta.url));
loadEnvFiles([resolve(here, '../.env'), resolve(here, '../../../.env')]);

const clear = process.argv.includes('--clear');
const config = loadConfig(process.env);
const allowed = checkSeedAllowed(config.databaseUrl, process.env.NODE_ENV);
if (!allowed.ok) {
  console.error(`RECUSADO: ${allowed.reason} O seed de exemplo só corre numa base de dados local.`);
  process.exit(1);
}

const prisma = await createPrismaClient(config.databaseUrl);
const demoWhere = { hostname: { startsWith: DEMO_HOSTNAME_PREFIX } };
try {
  const existing = await prisma.computer.findMany({ where: demoWhere, select: { id: true } });
  const ids = existing.map((c) => c.id);
  if (ids.length > 0) {
    // Limpa sempre antes: o seed pode correr várias vezes sem duplicar.
    await prisma.$transaction([
      prisma.printJob.deleteMany({ where: { computerId: { in: ids } } }),
      prisma.printer.deleteMany({ where: { computerId: { in: ids } } }),
      prisma.agent.deleteMany({ where: { computerId: { in: ids } } }),
      prisma.computer.deleteMany({ where: { id: { in: ids } } }),
    ]);
  }
  if (clear) {
    console.log(`Dados de exemplo removidos (${ids.length} computador(es) DEMO-*). Dados reais intactos.`);
  } else {
    const now = new Date();
    const { computers, jobs } = generateDemoData({ now });
    const printerIds = new Map();
    const agentIds = new Map();
    const computerIds = new Map();
    for (const c of computers) {
      const computer = await prisma.computer.create({ data: { hostname: c.hostname } });
      computerIds.set(c.hostname, computer.id);
      // Token aleatório descartado: os agentes de exemplo não comunicam com o servidor.
      const agent = await prisma.agent.create({
        data: {
          computerId: computer.id, name: `DEMO - Agente ${c.hostname}`, tokenHash: hashToken(generateToken()),
          lastSeenAt: c.seenMinutesAgo === null ? null : new Date(now.getTime() - c.seenMinutesAgo * 60_000),
        },
      });
      agentIds.set(c.hostname, agent.id);
      for (const name of c.printers) {
        const printer = await prisma.printer.create({ data: { computerId: computer.id, name } });
        printerIds.set(`${c.hostname}|${name}`, printer.id);
      }
    }
    await prisma.printJob.createMany({
      data: jobs.map((j) => ({
        eventKey: j.eventKey, agentId: agentIds.get(j.hostname), computerId: computerIds.get(j.hostname),
        printerId: printerIds.get(`${j.hostname}|${j.printerName}`), windowsUser: j.windowsUser, documentName: j.documentName,
        pages: j.pages, copies: j.copies, sizeBytes: j.sizeBytes === null ? null : BigInt(j.sizeBytes), status: j.status, printedAt: j.printedAt,
      })),
    });
    console.log(`Dados de exemplo (SINTÉTICOS) criados: ${computers.length} computadores, ${jobs.length} trabalhos.`);
    console.log('Para os remover: npm run seed:demo:clear');
  }
} finally {
  await prisma.$disconnect();
}
