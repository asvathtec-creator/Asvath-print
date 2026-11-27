import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeSync } from 'node:fs';
import { dirname } from 'node:path';

const MAX_REJECTED = 100;

export const freshState = () => ({
  version: 1,
  initialized: false,
  lastRecordId: 0,
  updatedAt: null,
  rejected: [],
});

/**
 * Carrega o ficheiro de estado (ponto de leitura). Se estiver corrompido, guarda uma cópia
 * ".corrupt-<data>" e recomeça (o backend é idempotente, por isso reenviar é seguro).
 */
export function loadState(file) {
  if (!existsSync(file)) return { state: freshState(), warning: null };
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    if (!Number.isSafeInteger(parsed.lastRecordId) || parsed.lastRecordId < 0) throw new Error('lastRecordId inválido');
    return {
      state: { ...freshState(), ...parsed, rejected: Array.isArray(parsed.rejected) ? parsed.rejected : [] },
      warning: null,
    };
  } catch (error) {
    const backup = `${file}.corrupt-${Date.now()}`;
    try {
      renameSync(file, backup);
    } catch {
      /* ignorar */
    }
    return {
      state: freshState(),
      warning: `Ficheiro de estado ilegível (${error.message}); cópia em ${backup}. A recomeçar.`,
    };
  }
}

/**
 * Escrita segura: grava num ficheiro temporário, força a escrita em disco e só depois
 * substitui o definitivo. Se o processo for interrompido, fica o ficheiro antigo ou o novo, nunca um meio-escrito.
 */
export function saveStateAtomic(file, state) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  const data = JSON.stringify(
    { ...state, rejected: state.rejected.slice(-MAX_REJECTED), updatedAt: new Date().toISOString() },
    null,
    2,
  );
  const fd = openSync(tmp, 'w');
  try {
    writeSync(fd, data);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  try {
    renameSync(tmp, file);
  } catch (error) {
    try {
      unlinkSync(tmp);
    } catch {
      /* ignorar */
    }
    throw error;
  }
}
