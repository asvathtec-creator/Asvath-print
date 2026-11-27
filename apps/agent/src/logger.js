import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { dirname } from 'node:path';

const MAX_LOG_BYTES = 5 * 1024 * 1024;

/**
 * Logger do agente: ecrã + ficheiro. Nunca passar o token nem nomes de documentos.
 * Rotação simples: acima de 5 MB o ficheiro passa a .1 (sobrepõe o anterior).
 */
export function createLogger({ file, sink = console } = {}) {
  if (file) {
    mkdirSync(dirname(file), { recursive: true });
    try {
      if (statSync(file).size > MAX_LOG_BYTES) renameSync(file, `${file}.1`);
    } catch {
      /* ficheiro ainda não existe */
    }
  }
  const write = (level, msg, fields) => {
    const extra = fields && Object.keys(fields).length ? ` ${JSON.stringify(fields)}` : '';
    const line = `${new Date().toISOString()} ${level.padEnd(5)} ${msg}${extra}`;
    (level === 'ERROR' ? sink.error : sink.log)(line);
    if (file) {
      try {
        appendFileSync(file, `${line}\n`, 'utf8');
      } catch {
        /* não derrubar o agente por falha de log */
      }
    }
  };
  return {
    info: (m, f) => write('INFO', m, f),
    warn: (m, f) => write('WARN', m, f),
    error: (m, f) => write('ERROR', m, f),
  };
}

export const silentLogger = { info() {}, warn() {}, error() {} };
