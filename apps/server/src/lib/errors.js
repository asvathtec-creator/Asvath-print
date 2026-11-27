/** Formato de erro JSON consistente em toda a API. */
export function errorBody(code, message, extra = {}) {
  return { error: { code, message, ...extra } };
}
