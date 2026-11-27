import { existsSync } from 'node:fs';

/**
 * Carrega ficheiros .env (se existirem) sem substituir variáveis já definidas.
 * Em produção (Railway) não há .env: as variáveis vêm do painel.
 * Devolve a lista de ficheiros carregados.
 */
export function loadEnvFiles(paths) {
  const loaded = [];
  for (const path of paths) {
    if (!existsSync(path)) continue;
    process.loadEnvFile(path);
    loaded.push(path);
  }
  return loaded;
}
