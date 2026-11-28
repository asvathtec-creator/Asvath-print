import { realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Caminho de ficheiro/pasta relativo ao módulo que o chama (import.meta.url).
 * Usa fileURLToPath, que descodifica %20, acentos e a letra da unidade no Windows.
 * NUNCA usar new URL(import.meta.url).pathname como caminho de ficheiro: no Windows dá "/C:/..." e
 * em qualquer sistema deixa "%20" e "%C3%A9" nos nomes com espaços e acentos (ENOENT).
 */
export function pathFromMeta(importMetaUrl, ...segments) {
  return resolve(dirname(fileURLToPath(importMetaUrl)), ...segments);
}

/**
 * true se este módulo é o ficheiro que o Node foi mandado executar (equivalente ao "if __name__ == '__main__'").
 * Compara caminhos reais (resolve ligações simbólicas/junções) e ignora maiúsculas no Windows.
 * Mais robusto do que comparar import.meta.url com pathToFileURL(process.argv[1]).href.
 */
export function isMainModule(importMetaUrl, argv1 = process.argv[1]) {
  if (!argv1) return false;
  try {
    const self = realpathSync(fileURLToPath(importMetaUrl));
    const main = realpathSync(resolve(argv1));
    return process.platform === 'win32' ? self.toLowerCase() === main.toLowerCase() : self === main;
  } catch {
    return false;
  }
}
