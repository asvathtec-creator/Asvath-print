import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { loadEnvFiles } from '@asvath/shared';
import { runDryRun, runInspect } from './commands.js';
import { AGENT_ROOT, loadAgentConfig } from './config.js';
import { runCycle } from './cycle.js';
import { createLogger } from './logger.js';
import { createEventReader } from './powershell.js';
import { createSender } from './sender.js';
import { loadState, saveStateAtomic } from './state.js';

loadEnvFiles([join(AGENT_ROOT, '.env'), join(AGENT_ROOT, '..', '..', '.env')]);

const USAGE = `ASVATH Print Monitor - agente (Fase 1)
  node src/index.js              ciclo contínuo (envia para o backend)
  node src/index.js --once       um único ciclo e termina
  node src/index.js --dry-run    lê e normaliza SEM enviar (npm run agent:dry-run)
  node src/index.js --inspect    mostra todas as propriedades e grava relatório (npm run agent:inspect)
  opções: --hours N (janela de leitura em dry-run/inspect)  --max N (máx. de eventos)`;

let args;
try {
  args = parseArgs({
    options: {
      'dry-run': { type: 'boolean' },
      inspect: { type: 'boolean' },
      once: { type: 'boolean' },
      help: { type: 'boolean' },
      hours: { type: 'string' },
      max: { type: 'string' },
    },
    strict: true,
  }).values;
} catch (error) {
  console.error(`${error.message}\n\n${USAGE}`);
  process.exit(1);
}
if (args.help) {
  console.log(USAGE);
  process.exit(0);
}
if (process.platform !== 'win32') {
  console.error('O agente só funciona em Windows (lê o registo de eventos do Windows).');
  process.exit(1);
}

const diagnostic = Boolean(args['dry-run'] || args.inspect);
let config;
try {
  config = loadAgentConfig(process.env, { need: diagnostic ? 'none' : 'send' });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const reader = createEventReader({ powershell: config.powershell });

if (diagnostic) {
  const hours = Number(args.hours ?? (args.inspect ? 168 : Math.max(config.backfillHours, 24)));
  const max = Number(args.max ?? (args.inspect ? 20 : 50));
  if (![hours, max].every((n) => Number.isInteger(n) && n > 0)) {
    console.error('--hours e --max têm de ser inteiros positivos.');
    process.exit(1);
  }
  const code = args.inspect
    ? await runInspect({ reader, config, hours, max })
    : await runDryRun({ reader, config, hours, max });
  process.exit(code);
}

// ---- modo normal ----
const logger = createLogger({ file: config.logFile });
const sender = createSender({ eventsUrl: config.eventsUrl, heartbeatUrl: config.heartbeatUrl, token: config.token });
const { state, warning } = loadState(config.stateFile);
if (warning) logger.warn(warning);
const saveState = (s) => saveStateAtomic(config.stateFile, s);

logger.info('agente iniciado', {
  hostname: config.hostname,
  intervaloS: config.pollIntervalMs / 1000,
  lastRecordId: state.lastRecordId,
  backend: new URL(config.eventsUrl).origin,
});

let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    logger.info('a terminar', { signal });
    stopping = true;
  });
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

do {
  try {
    const result = await runCycle({ reader, sender, state, saveState, config, logger });
    if (result.read > 0 || result.status !== 'idle') {
      logger.info('ciclo concluído', result);
    }
    await sender.heartbeat();
  } catch (error) {
    logger.error('erro inesperado no ciclo', { message: error.message });
  }
  if (args.once || stopping) break;
  await sleep(config.pollIntervalMs);
} while (!stopping);
