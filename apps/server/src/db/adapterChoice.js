/**
 * Escolha do driver adapter do Prisma 7:
 *  - 'neon' para o Neon (@prisma/adapter-neon, o indicado na documentação do Neon);
 *  - 'pg'   para um PostgreSQL normal, como o local em Docker (@prisma/adapter-pg).
 * O adaptador do Neon fala com o proxy WebSocket do Neon e NÃO liga a um PostgreSQL local.
 * Pode forçar-se com DB_ADAPTER=neon|pg.
 */
export function chooseAdapter(connectionString, override = '') {
  const forced = String(override ?? '').trim().toLowerCase();
  if (forced) {
    if (forced !== 'neon' && forced !== 'pg') {
      throw new Error('DB_ADAPTER inválido: use "neon" ou "pg".');
    }
    return forced;
  }
  let host = '';
  try {
    host = new URL(connectionString).hostname.toLowerCase();
  } catch {
    throw new Error('Ligação à base de dados inválida (não é um URL).');
  }
  return host.endsWith('.neon.tech') ? 'neon' : 'pg';
}
