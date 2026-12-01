// Escreve config/dev/config.json (NÃO vai para o Git) com o IP do computador na rede local.
// Uso:  npm run mobile:config -- 192.168.1.50 [porta]
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const PRIVATE = /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;

export function buildDevConfig(ip, port = '3000') {
  if (!ip) throw new Error('Indique o IP do computador. Ex.: npm run mobile:config -- 192.168.1.50');
  if (['localhost', '127.0.0.1', '::1'].includes(ip)) throw new Error('Não use localhost: no telemóvel isso é o próprio telemóvel. Use o IP do computador na rede (ipconfig).');
  if (!PRIVATE.test(ip)) throw new Error(`"${ip}" não parece um IP de rede local (10.x.x.x, 172.16-31.x.x ou 192.168.x.x).`);
  if (!/^\d{2,5}$/.test(String(port)) || Number(port) > 65535) throw new Error('Porta inválida.');
  return { apiUrl: `http://${ip}:${port}/api/v1`, allowInsecureHttp: true };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const cfg = buildDevConfig(process.argv[2], process.argv[3]);
    const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'config', 'dev');
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'config.json'), `${JSON.stringify(cfg, null, 2)}\n`);
    console.log(`[config] config/dev/config.json escrito: ${cfg.apiUrl}  (só desenvolvimento; não vai para o Git)`);
  } catch (e) { console.error(`[config] ${e.message}`); process.exit(1); }
}
