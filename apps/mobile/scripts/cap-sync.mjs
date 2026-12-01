// "cap sync android" com o modo certo, sem depender de variáveis de ambiente do shell (funciona igual no PowerShell).
//   node scripts/cap-sync.mjs dev       -> APK de DEBUG com API em HTTP na rede local (androidScheme http + cleartext)
//   node scripts/cap-sync.mjs release   -> produção (androidScheme https, sem exceções). É o modo por omissão.
import { spawnSync } from 'node:child_process';

const mode = process.argv[2] ?? 'release';
if (!['dev', 'release'].includes(mode)) { console.error('Modo inválido. Use "dev" ou "release".'); process.exit(2); }
const env = { ...process.env, ASV_ANDROID_DEV: mode === 'dev' ? '1' : '0' };
console.log(`[cap] sync android em modo ${mode === 'dev' ? 'DESENVOLVIMENTO (HTTP permitido — nunca distribuir este APK)' : 'PRODUÇÃO'}`);
const r = spawnSync('npx', ['cap', 'sync', 'android'], { stdio: 'inherit', shell: true, env });
process.exit(r.status ?? 1);
