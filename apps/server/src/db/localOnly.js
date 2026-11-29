const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * O seed de exemplo só corre numa base de dados LOCAL e que não pareça de produção.
 * Devolve { ok, reason }.
 */
export function checkSeedAllowed(databaseUrl, nodeEnv = process.env.NODE_ENV) {
  if ((nodeEnv ?? '').toLowerCase() === 'production') return { ok: false, reason: 'NODE_ENV=production.' };
  let url;
  try {
    url = new URL(databaseUrl);
  } catch {
    return { ok: false, reason: 'DATABASE_URL inválido.' };
  }
  if (!LOCAL_HOSTS.has(url.hostname.toLowerCase())) return { ok: false, reason: 'a base de dados não é local (hostname diferente de localhost/127.0.0.1).' };
  const dbName = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!dbName) return { ok: false, reason: 'DATABASE_URL sem nome de base de dados.' };
  if (/prod|live|neon/i.test(dbName)) return { ok: false, reason: `o nome da base de dados ("${dbName}") parece de produção.` };
  return { ok: true, reason: 'base de dados local' };
}
