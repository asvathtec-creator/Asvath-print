const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * Os testes de integração APAGAM dados (apenas os seus). Só correm numa base de dados que seja
 * claramente de teste: servidor local, ou nome da base de dados com "test". Nunca a de produção.
 * Devolve { ok, reason }.
 */
export function checkTestDatabase(testUrl, mainUrl = '') {
  let url;
  try {
    url = new URL(testUrl);
  } catch {
    return { ok: false, reason: 'DATABASE_URL_TEST não é um URL válido.' };
  }
  if (!/^postgres(ql)?:$/.test(url.protocol)) {
    return { ok: false, reason: 'DATABASE_URL_TEST tem de começar por postgresql://' };
  }
  if (mainUrl && testUrl.trim() === String(mainUrl).trim()) {
    return { ok: false, reason: 'DATABASE_URL_TEST é igual a DATABASE_URL: recusado.' };
  }
  const dbName = decodeURIComponent(url.pathname.replace(/^\//, ''));
  const local = LOCAL_HOSTS.has(url.hostname.toLowerCase());
  if (!local && !/test/i.test(dbName)) {
    return { ok: false, reason: 'servidor remoto e nome da base de dados sem "test": recusado por segurança.' };
  }
  if (local && !dbName) {
    return { ok: false, reason: 'DATABASE_URL_TEST sem nome de base de dados.' };
  }
  return { ok: true, reason: local ? 'servidor local' : 'base de dados remota com "test" no nome' };
}
