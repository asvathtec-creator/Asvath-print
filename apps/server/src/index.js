import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFiles } from '@asvath/shared';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPrismaClient } from './db/prismaClient.js';
import { createLogger } from './lib/logger.js';
import { createPrismaRepository } from './repositories/prismaRepository.js';

const here = dirname(fileURLToPath(import.meta.url));
loadEnvFiles([resolve(here, '../.env'), resolve(here, '../../../.env')]);

const logger = createLogger({ level: process.env.LOG_LEVEL ?? 'info' });

let config;
try {
  config = loadConfig(process.env);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const prisma = await createPrismaClient(config.databaseUrl);
const repo = createPrismaRepository(prisma);
const app = createApp({ repo, config, logger });

const server = app.listen(config.port, '0.0.0.0', () => {
  logger.info('servidor iniciado', { port: config.port, env: config.nodeEnv });
});

async function shutdown(signal) {
  logger.info('a terminar', { signal });
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
