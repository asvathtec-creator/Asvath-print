import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathFromMeta } from '@asvath/shared';
import { silentLogger } from '../src/logger.js';

/** Carrega a fixture SINTÉTICA (não é um evento real). Devolve cópia profunda. */
export const fixturesDir = pathFromMeta(import.meta.url, 'fixtures');
export const loadFixture = (dir = fixturesDir) =>
  structuredClone(JSON.parse(readFileSync(join(dir, 'synthetic-read.json'), 'utf8')));

export const testConfig = (over = {}) => ({
  hostname: 'PC-SINTETICO',
  batchSize: 50,
  backfillHours: 24,
  sendRawEvent: false,
  ...over,
});

/** Registo de logs em memória, para verificar o que é escrito. */
export function memoryLogger() {
  const lines = [];
  const mk = (level) => (msg, fields) => lines.push({ level, msg, fields });
  return { info: mk('info'), warn: mk('warn'), error: mk('error'), lines };
}
export { silentLogger };

/** Leitor falso: devolve os eventos da fixture com RecordId > afterRecordId (como o Get-WinEvent filtrado). */
export function fakeReader(fixture) {
  return {
    calls: [],
    async read(opts) {
      this.calls.push(opts);
      const events = fixture.events.filter((e) => e.recordId > opts.afterRecordId).slice(0, opts.maxEvents);
      return { ...fixture, events };
    },
  };
}

/** Backend falso com idempotência por eventKey e modos de falha injetáveis. */
export function fakeBackend() {
  const stored = new Map();
  const backend = {
    stored,
    failNext: [], // ex.: ['retry', 'auth']
    requests: 0,
    async send(events) {
      backend.requests += 1;
      const failure = backend.failNext.shift();
      if (failure === 'retry') return { outcome: 'retry', reason: 'backend respondeu 503' };
      if (failure === 'auth') return { outcome: 'auth', status: 401 };
      if (failure === 'config') return { outcome: 'config_error', status: 404, reason: 'x' };
      if (failure === 'bad_request') return { outcome: 'bad_request', status: 413 };
      const results = events.map((e, index) => {
        if (backend.rejectKeys?.has(e.eventKey)) return { index, eventKey: e.eventKey, status: 'invalid', errors: [{ field: 'pages', message: 'inválido' }] };
        if (stored.has(e.eventKey)) return { index, eventKey: e.eventKey, status: 'duplicate' };
        stored.set(e.eventKey, e);
        return { index, eventKey: e.eventKey, status: 'created' };
      });
      return { outcome: 'ok', results, status: 201 };
    },
    async heartbeat() { return true; },
  };
  return backend;
}
