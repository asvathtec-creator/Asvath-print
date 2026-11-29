/**
 * Limitação de tentativas de login, em memória do processo.
 * Limite honesto: reinicia com o servidor e não é partilhada entre várias instâncias
 * (suficiente para uma instância única; com várias, passar para a base de dados).
 * Duas chaves por tentativa: IP+email (máx. `max`) e IP (máx. `max * 4`).
 */
export function createLoginLimiter({ max = 5, windowMs = 15 * 60_000, now = Date.now } = {}) {
  const entries = new Map(); // chave -> { count, first }

  const live = (key) => {
    const entry = entries.get(key);
    if (entry && now() - entry.first >= windowMs) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  };
  const keysFor = (ip, email) => [
    { key: `ie|${ip}|${email}`, limit: max },
    { key: `i|${ip}`, limit: max * 4 },
  ];

  return {
    /** { blocked, retryAfterSeconds } */
    check(ip, email) {
      let retry = 0;
      for (const { key, limit } of keysFor(ip, email)) {
        const entry = live(key);
        if (entry && entry.count >= limit) {
          retry = Math.max(retry, Math.ceil((entry.first + windowMs - now()) / 1000));
        }
      }
      return { blocked: retry > 0, retryAfterSeconds: retry };
    },
    fail(ip, email) {
      if (entries.size > 5000) for (const key of entries.keys()) live(key);
      for (const { key } of keysFor(ip, email)) {
        const entry = live(key);
        if (entry) entry.count += 1;
        else entries.set(key, { count: 1, first: now() });
      }
    },
    /** Um login certo limpa só a chave IP+email. */
    success(ip, email) {
      entries.delete(`ie|${ip}|${email}`);
    },
  };
}
