// npm run agent:check-log [-- --enable]   Verifica (e, como Administrador, ativa) o registo de impressão.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'win32') {
  console.error('Este comando só funciona em Windows.');
  process.exit(1);
}
const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'Check-PrintLog.ps1');
const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script];
if (process.argv.includes('--enable')) args.push('-Enable');

const child = spawn(process.env.AGENT_POWERSHELL?.trim() || 'powershell.exe', args, { stdio: 'inherit', shell: false });
child.on('error', (e) => {
  console.error(`Não foi possível executar o PowerShell: ${e.message}`);
  process.exit(1);
});
child.on('close', (code) => process.exit(code ?? 1));
