import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPTS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts');
const MARKER = 'ASVJSON:';

const asInt = (value, name) => {
  const n = Math.trunc(Number(value));
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${name} inválido`);
  return String(n);
};

/** Extrai o JSON da saída do script (linha "ASVJSON:<base64 UTF-8>"). */
export function parsePowerShellOutput(stdout) {
  const line = String(stdout)
    .split(/\r?\n/)
    .reverse()
    .find((l) => l.startsWith(MARKER));
  if (!line) throw new Error('o script PowerShell não devolveu resultado');
  const json = Buffer.from(line.slice(MARKER.length).trim(), 'base64').toString('utf8');
  const data = JSON.parse(json);
  const arr = (v) => (Array.isArray(v) ? v : v === null || v === undefined ? [] : [v]);
  return {
    ...data,
    printers: arr(data.printers),
    events: arr(data.events).map((e) => ({ ...e, properties: arr(e.properties) })),
  };
}

/**
 * Leitor de eventos: chama o PowerShell com ARGUMENTOS SEPARADOS (sem shell, sem concatenar texto).
 * Os valores são inteiros validados; o script também os tipa.
 */
export function createEventReader({ powershell = 'powershell.exe', timeoutMs = 60_000, spawnImpl = spawn } = {}) {
  return {
    async read({ afterRecordId = 0, sinceHours = 0, maxEvents = 200 } = {}) {
      let args;
      try {
        args = [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          join(SCRIPTS_DIR, 'Get-PrintEvents.ps1'),
          '-AfterRecordId',
          asInt(afterRecordId, 'afterRecordId'),
          '-SinceHours',
          asInt(sinceHours, 'sinceHours'),
          '-MaxEvents',
          asInt(maxEvents, 'maxEvents'),
        ];
      } catch (error) {
        return { ok: false, error: error.message };
      }

      return new Promise((resolve) => {
        let child;
        try {
          child = spawnImpl(powershell, args, { windowsHide: true, shell: false });
        } catch (error) {
          resolve({ ok: false, error: `não foi possível iniciar ${powershell}: ${error.message}` });
          return;
        }
        const out = [];
        const err = [];
        let finished = false;
        const done = (value) => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          resolve(value);
        };
        const timer = setTimeout(() => {
          done({ ok: false, error: `o PowerShell excedeu ${timeoutMs / 1000}s` });
          child.kill?.();
        }, timeoutMs);

        child.stdout.on('data', (chunk) => out.push(chunk));
        child.stderr.on('data', (chunk) => err.push(chunk));
        child.on('error', (error) => done({ ok: false, error: `falha ao executar ${powershell}: ${error.message}` }));
        child.on('close', (code) => {
          try {
            const data = parsePowerShellOutput(Buffer.concat(out).toString('utf8'));
            done(data.ok === false ? { ...data, ok: false, error: data.error ?? 'erro ao ler o registo' } : { ...data, ok: true });
          } catch (error) {
            const stderr = Buffer.concat(err).toString('utf8').trim().slice(0, 500);
            done({ ok: false, error: `${error.message} (código ${code})${stderr ? `: ${stderr}` : ''}` });
          }
        });
      });
    },
  };
}
