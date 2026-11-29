// Uso: npm run user:create -- --email ... --name "..." --role ADMIN
// A palavra-passe é pedida no terminal (sem eco) e NUNCA vem como argumento.
import { parseArgs } from 'node:util';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROLES, loadEnvFiles } from '@asvath/shared';
import { loadConfig } from '../config.js';
import { createPrismaClient } from '../db/prismaClient.js';
import { createPrismaRepository } from '../repositories/prismaRepository.js';
import { createUser } from '../services/userService.js';
import { promptHidden } from './prompt.js';

const here = dirname(fileURLToPath(import.meta.url));
loadEnvFiles([resolve(here, '../../.env'), resolve(here, '../../../../.env')]);

const USAGE = 'Uso: npm run user:create -- --email ... --name "..." --role ADMIN|VIEWER';
function fail(message) {
  console.error(`Erro: ${message}`);
  console.error(USAGE);
  process.exit(1);
}

let values;
try {
  ({ values } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string' }, role: { type: 'string' } }, strict: true }));
} catch (error) {
  fail(error.message.includes('password') ? 'a palavra-passe não é um argumento: será pedida no terminal.' : error.message);
}
if (!values.email || !values.name || !values.role) fail('--email, --name e --role são obrigatórios.');
if (!ROLES.includes(values.role)) fail(`--role tem de ser ${ROLES.join(' ou ')}.`);

let config;
try {
  config = loadConfig(process.env);
} catch (error) {
  fail(error.message);
}

let password;
try {
  password = await promptHidden('Palavra-passe (mín. 10 caracteres): ');
  const again = await promptHidden('Repita a palavra-passe: ');
  if (password !== again) fail('as palavras-passe não coincidem.');
} catch (error) {
  fail(error.message);
}

const prisma = await createPrismaClient(config.databaseUrl);
try {
  const user = await createUser(createPrismaRepository(prisma), { email: values.email, name: values.name, role: values.role, password });
  console.log(`\nUtilizador criado: ${user.email} (${user.role}).`);
} catch (error) {
  if (error?.status) {
    const details = (error.extra?.details ?? []).map((d) => `${d.field}: ${d.message}`).join('; ');
    fail(`${error.message}${details ? ` (${details})` : ''}`);
  }
  throw error;
} finally {
  await prisma.$disconnect();
}
