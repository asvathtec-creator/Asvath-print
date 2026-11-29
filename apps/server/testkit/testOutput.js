/**
 * Leitura do resumo do executor de testes do Node, independente da versão e do formato:
 *  - TAP (Node 22 por omissão em pipes):   "# pass 8"
 *  - spec (Node 24/26, também com cor):     "ℹ pass 8"  (com códigos de cor ANSI à volta)
 * Os testes NÃO devem comparar texto do executor sem passar por aqui. A fonte de verdade
 * é o código de saída do processo (0 = sem falhas); isto só confirma as contagens.
 */

/** Remove sequências de escape ANSI (cores, cursor). */
export function stripAnsi(text) {
  // eslint-disable-next-line no-control-regex
  return String(text).replace(/\u001B\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\u001B\][^\u0007]*\u0007/g, '');
}

const LINE = /^[ \t]*(?:#|\u2139\uFE0F?)[ \t]+(tests|suites|pass|fail|cancelled|skipped|todo)[ \t]+(\d+)[ \t]*\r?$/gm;

/** Devolve { tests, suites, pass, fail, cancelled, skipped, todo } (números; ausentes = undefined). */
export function parseTestSummary(output) {
  const summary = {};
  for (const [, key, value] of stripAnsi(output).matchAll(LINE)) summary[key] = Number(value); // fica o último valor
  return summary;
}

/** Ambiente limpo para lançar um executor de testes filho (sem herdar contexto nem cores). */
export function cleanChildEnv(extra = {}, base = process.env) {
  const env = { ...base };
  for (const k of ['NODE_TEST_CONTEXT', 'FORCE_COLOR', 'NO_COLOR', 'NODE_DISABLE_COLORS']) delete env[k];
  return { ...env, ...extra };
}
