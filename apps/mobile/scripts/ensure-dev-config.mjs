// Garante que existe config/dev/config.json (ignorado pelo Git) antes de servir/compilar em desenvolvimento.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export function checkDevConfig(file) {
  if (!existsSync(file)) return 'Falta config/dev/config.json. Corra: npm run mobile:config -- <IP-do-computador>   (ex.: npm run mobile:config -- 192.168.1.50)';
  let json;
  try { json = JSON.parse(readFileSync(file, 'utf8')); } catch { return 'config/dev/config.json não é JSON válido.'; }
  if (typeof json.apiUrl !== 'string' || !/^https?:\/\//.test(json.apiUrl)) return 'config/dev/config.json: "apiUrl" inválido.';
  if (/IP-DO-COMPUTADOR/i.test(json.apiUrl)) return 'config/dev/config.json ainda tem o IP de exemplo. Corra: npm run mobile:config -- <IP-do-computador>';
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'config', 'dev', 'config.json');
  const problem = checkDevConfig(file);
  if (problem) { console.error(`[config] ${problem}`); process.exit(1); }
}
