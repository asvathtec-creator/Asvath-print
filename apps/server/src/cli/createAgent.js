// Uso: npm run agent:create -- --hostname NOME --name "Descrição"
// Cria o computador (se não existir) e um agente novo, e mostra o token UMA ÚNICA VEZ.
import { parseArgs } from 'node:util';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOSTNAME_PATTERN, loadEnvFiles } from '@asvath/shared';
import { loadConfig } from '../config.js';
import { createPrismaClient } from '../db/prismaClient.js';
import { generateToken, hashToken } from '../lib/token.js';
import { createPrismaRepository } from '../repositories/prismaRepository.js';

const here = dirname(fileURLToPath(import.meta.url));
loadEnvFiles([resolve(here, '../../.env'), resolve(here, '../../../../.env')]);

function fail(message) {
  console.error(`Erro: ${message}`);
  console.error('Uso: npm run agent:create -- --hostname NOME --name "Descrição"');
  process.exit(1);
}

const { values } = parseArgs({
  options: { hostname: { type: 'string' }, name: { type: 'string' } },
  strict: true,
});

const hostname = (values.hostname ?? '').trim().toUpperCase();
const name = (values.name ?? '').trim();
if (!HOSTNAME_PATTERN.test(hostname)) fail('--hostname inválido (letras, números e hífen; máx. 63).');
if (name.length < 1 || name.length > 120) fail('--name obrigatório (1 a 120 caracteres).');

let config;
try {
  config = loadConfig(process.env);
} catch (error) {
  fail(error.message);
}

const prisma = await createPrismaClient(config.databaseUrl);
try {
  const repo = createPrismaRepository(prisma);
  const token = generateToken();
  const result = await repo.createComputerAndAgent({ hostname, name, tokenHash: hashToken(token) });

  console.log('');
  console.log(result.computerExisted ? `Computador já existia: ${hostname}` : `Computador criado: ${hostname}`);
  console.log(`Agente criado: "${name}" (id ${result.agentId})`);
  console.log('');
  console.log('TOKEN DO AGENTE (mostrado uma única vez; guarda-o já num sítio seguro):');
  console.log('');
  console.log(`  ${token}`);
  console.log('');
  console.log('Na base de dados fica apenas o hash. Se o perderes, cria outro agente.');
  console.log(`No computador, usar AGENT_TOKEN=<token> e AGENT_HOSTNAME=${hostname} (ou o nome real do PC, que tem de ser este).`);
} finally {
  await prisma.$disconnect();
}
