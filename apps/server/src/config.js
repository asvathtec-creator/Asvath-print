import { isValidTimeZone } from './lib/time.js';

const DEV_CORS_ORIGINS = ['http://localhost:4200', 'http://localhost:8100'];

/**
 * Lê e valida as variáveis de ambiente. Falha cedo, com mensagem clara,
 * se alguma obrigatória faltar. Não regista valores (podem ser segredos).
 */
export function loadConfig(env = process.env) {
  const problems = [];

  const databaseUrl = (env.DATABASE_URL ?? '').trim();
  if (!databaseUrl) {
    problems.push('DATABASE_URL em falta (ligação AGRUPADA do Neon).');
  } else if (!/^postgres(ql)?:\/\//i.test(databaseUrl)) {
    problems.push('DATABASE_URL inválida: deve começar por postgresql://');
  }

  const portText = (env.PORT ?? '3000').trim();
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push(`PORT inválida: "${portText}".`);
  }

  const maxBodyKb = Number((env.MAX_BODY_KB ?? '256').trim());
  if (!Number.isInteger(maxBodyKb) || maxBodyKb < 1 || maxBodyKb > 4096) {
    problems.push('MAX_BODY_KB inválido (inteiro entre 1 e 4096).');
  }

  const rawFlag = (env.STORE_RAW_EVENT ?? 'false').trim().toLowerCase();
  if (!['true', 'false'].includes(rawFlag)) {
    problems.push('STORE_RAW_EVENT deve ser "true" ou "false".');
  }

  // ---- Fase 2 ----
  const intVar = (name, fallback, min, max) => {
    const n = Number((env[name] ?? String(fallback)).trim());
    if (!Number.isInteger(n) || n < min || n > max) {
      problems.push(`${name} inválido (inteiro entre ${min} e ${max}).`);
      return fallback;
    }
    return n;
  };
  const sessionTtlHours = intVar('SESSION_TTL_HOURS', 12, 1, 168);
  const agentInactiveAfterSeconds = intVar('AGENT_INACTIVE_AFTER_SECONDS', 300, 30, 86_400);
  const loginMaxAttempts = intVar('LOGIN_MAX_ATTEMPTS', 5, 1, 100);
  const loginWindowMinutes = intVar('LOGIN_WINDOW_MINUTES', 15, 1, 1440);
  const maxStatsRows = intVar('MAX_STATS_ROWS', 200_000, 1000, 2_000_000);
  const maxReportRows = intVar('MAX_REPORT_ROWS', 50_000, 100, 500_000);

  const defaultTimezone = (env.DEFAULT_TIMEZONE ?? 'Africa/Luanda').trim();
  if (!isValidTimeZone(defaultTimezone)) problems.push('DEFAULT_TIMEZONE inválido (fuso IANA, ex.: Africa/Luanda).');

  const nodeEnv = (env.NODE_ENV ?? 'development').trim();
  const rawOrigins = env.CORS_ORIGINS === undefined ? null : env.CORS_ORIGINS.trim();
  let corsOrigins;
  if (rawOrigins === null) corsOrigins = nodeEnv === 'production' ? [] : DEV_CORS_ORIGINS; // nunca aberto
  else corsOrigins = rawOrigins.split(',').map((o) => o.trim()).filter(Boolean);
  // Origens da app móvel (WebView do Capacitor), SEMPRE explícitas: vazio por omissão, também em desenvolvimento.
  // No Android o Capacitor serve a app em <androidScheme>://localhost (ver apps/mobile/capacitor.config.ts).
  const rawMobile = (env.CORS_MOBILE_ORIGINS ?? '').trim();
  const mobileOrigins = rawMobile ? rawMobile.split(',').map((o) => o.trim()).filter(Boolean) : [];
  const checkOrigins = (name, list) => {
    for (const origin of list) {
      let ok = false;
      try {
        const u = new URL(origin);
        ok = /^https?:$/.test(u.protocol) && u.origin === origin; // só origem: sem caminho nem barra final, nunca "*"
      } catch { /* inválido */ }
      if (!ok) problems.push(`${name} contém uma origem inválida: "${origin}" (ex.: https://localhost).`);
    }
  };
  checkOrigins('CORS_ORIGINS', corsOrigins);
  checkOrigins('CORS_MOBILE_ORIGINS', mobileOrigins);
  corsOrigins = [...new Set([...corsOrigins, ...mobileOrigins])];

  if (problems.length > 0) {
    const error = new Error(`Configuração inválida:\n - ${problems.join('\n - ')}`);
    error.code = 'INVALID_CONFIG';
    throw error;
  }

  return {
    databaseUrl,
    port,
    nodeEnv,
    maxBodyKb,
    // Só guarda rawEvent se o servidor o permitir E o agente o enviar.
    storeRawEvent: rawFlag === 'true',
    sessionTtlHours,
    agentInactiveAfterSeconds,
    loginMaxAttempts,
    loginWindowMinutes,
    maxStatsRows,
    maxReportRows,
    defaultTimezone,
    corsOrigins,
  };
}
