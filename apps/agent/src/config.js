import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hostname as osHostname } from 'node:os';
import { MAX_BATCH_SIZE, TOKEN_PATTERN } from '@asvath/shared';

export const AGENT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function toInt(text, fallback) {
  if (text === undefined || String(text).trim() === '') return fallback;
  return Number(String(text).trim());
}

/**
 * Lê a configuração do agente.
 * need: 'none' (inspect/dry-run: não precisa de URL nem token) ou 'send' (envio: precisa).
 * Falha com mensagem clara; nunca escreve o token.
 */
export function loadAgentConfig(env = process.env, { need = 'send' } = {}) {
  const problems = [];

  const hostname = (env.AGENT_HOSTNAME?.trim() || osHostname()).toUpperCase();

  const pollSeconds = toInt(env.AGENT_POLL_INTERVAL_SECONDS, 30);
  if (!Number.isInteger(pollSeconds) || pollSeconds < 5 || pollSeconds > 3600) {
    problems.push('AGENT_POLL_INTERVAL_SECONDS inválido (5 a 3600).');
  }
  const backfillHours = toInt(env.AGENT_INITIAL_BACKFILL_HOURS, 24);
  if (!Number.isInteger(backfillHours) || backfillHours < 0 || backfillHours > 8760) {
    problems.push('AGENT_INITIAL_BACKFILL_HOURS inválido (0 a 8760).');
  }
  const batchSize = toInt(env.AGENT_BATCH_SIZE, MAX_BATCH_SIZE);
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > MAX_BATCH_SIZE) {
    problems.push(`AGENT_BATCH_SIZE inválido (1 a ${MAX_BATCH_SIZE}).`);
  }

  let eventsUrl = null;
  let heartbeatUrl = null;
  const token = env.AGENT_TOKEN?.trim() ?? '';
  const backendUrl = env.AGENT_BACKEND_URL?.trim() ?? '';

  if (need === 'send') {
    if (!backendUrl) {
      problems.push('AGENT_BACKEND_URL em falta.');
    } else {
      try {
        const url = new URL(backendUrl);
        const local = LOCAL_HOSTS.has(url.hostname);
        if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
          problems.push('AGENT_BACKEND_URL tem de usar HTTPS (http só é aceite para localhost).');
        } else {
          const base = url.origin + url.pathname.replace(/\/+$/, '');
          eventsUrl = `${base}/api/v1/events/print-jobs`;
          heartbeatUrl = `${base}/api/v1/agents/heartbeat`;
        }
      } catch {
        problems.push('AGENT_BACKEND_URL não é um URL válido.');
      }
    }
    if (!token) problems.push('AGENT_TOKEN em falta (criado com "npm run agent:create").');
    else if (!TOKEN_PATTERN.test(token)) problems.push('AGENT_TOKEN com formato inválido.');
  }

  if (problems.length > 0) {
    const error = new Error(`Configuração do agente inválida:\n - ${problems.join('\n - ')}`);
    error.code = 'INVALID_CONFIG';
    throw error;
  }

  return {
    hostname,
    token,
    eventsUrl,
    heartbeatUrl,
    pollIntervalMs: pollSeconds * 1000,
    backfillHours,
    batchSize,
    sendRawEvent: (env.AGENT_SEND_RAW_EVENT ?? 'false').trim().toLowerCase() === 'true',
    powershell: env.AGENT_POWERSHELL?.trim() || 'powershell.exe',
    stateFile: env.AGENT_STATE_FILE?.trim() || join(AGENT_ROOT, 'state', 'state.json'),
    logFile: env.AGENT_LOG_FILE?.trim() || join(AGENT_ROOT, 'logs', 'agent.log'),
  };
}
