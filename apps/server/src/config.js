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

  if (problems.length > 0) {
    const error = new Error(`Configuração inválida:\n - ${problems.join('\n - ')}`);
    error.code = 'INVALID_CONFIG';
    throw error;
  }

  return {
    databaseUrl,
    port,
    nodeEnv: (env.NODE_ENV ?? 'development').trim(),
    maxBodyKb,
    // Só guarda rawEvent se o servidor o permitir E o agente o enviar.
    storeRawEvent: rawFlag === 'true',
  };
}
