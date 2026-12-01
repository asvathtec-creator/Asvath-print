// Verificação ANTES de gerar o APK de distribuição (assinado): falha se restar qualquer exceção de desenvolvimento.
// Corre depois de "npm run build" (produção) e "npx cap sync android". Lê só ficheiros gerados/configuração; não altera nada.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** Devolve a lista de problemas (vazia = pronto para distribuição). `root` = apps/mobile. */
export function checkRelease(root) {
  const problems = [];
  const need = (file) => { const f = path.join(root, file); if (!existsSync(f)) { problems.push(`Falta ${file} (corra "npm run build" e "npm run cap:sync").`); return null; } return f; };

  // 1) config.json do browser/WebView compilado (produção)
  const cfgFile = need('dist/mobile/browser/config.json');
  if (cfgFile) {
    const c = readJson(cfgFile);
    if (typeof c.apiUrl !== 'string' || !c.apiUrl.startsWith('https://')) problems.push('config.json: "apiUrl" tem de ser HTTPS em produção.');
    else if (/localhost|127\.0\.0\.1|\.invalid(\/|:|$)|IP-DO/i.test(c.apiUrl)) problems.push('config.json: "apiUrl" é um valor de exemplo/local. Defina o endereço HTTPS real em config/prod/config.json e volte a compilar.');
    if (c.allowInsecureHttp === true) problems.push('config.json: "allowInsecureHttp" não pode estar ativo em produção.');
  }

  // 2) configuração do Capacitor copiada para o projeto Android
  const capFile = need('android/app/src/main/assets/capacitor.config.json');
  if (capFile) {
    const cap = readJson(capFile);
    const server = cap.server ?? {};
    if (server.cleartext === true) problems.push('capacitor.config: server.cleartext está ativo (HTTP simples permitido).');
    if (server.androidScheme && server.androidScheme !== 'https') problems.push(`capacitor.config: server.androidScheme é "${server.androidScheme}"; em produção deve ser "https".`);
    if (server.url) problems.push('capacitor.config: server.url definido (a app carregaria um site remoto em vez dos ficheiros locais).');
    if (cap.android?.allowMixedContent === true) problems.push('capacitor.config: android.allowMixedContent está ativo.');
  }

  // 3) AndroidManifest
  const manifest = need('android/app/src/main/AndroidManifest.xml');
  if (manifest) {
    const xml = readFileSync(manifest, 'utf8');
    if (/usesCleartextTraffic\s*=\s*"true"/.test(xml)) problems.push('AndroidManifest: android:usesCleartextTraffic="true".');
    if (/android:debuggable\s*=\s*"true"/.test(xml)) problems.push('AndroidManifest: android:debuggable="true".');
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const problems = checkRelease(root);
  if (problems.length) {
    console.error('[release] NÃO está pronto para distribuição:');
    for (const p of problems) console.error(` - ${p}`);
    process.exit(1);
  }
  console.log('[release] OK: sem exceções de desenvolvimento no pacote.');
}
