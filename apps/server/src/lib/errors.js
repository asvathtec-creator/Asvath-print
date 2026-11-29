/** Formato de erro JSON consistente em toda a API. */
export function errorBody(code, message, extra = {}) {
  return { error: { code, message, ...extra } };
}

/** Erro de API com estado HTTP e código estável. O manipulador de erros converte-o em JSON. */
export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const badRequest = (details, message = 'Parâmetros inválidos.') =>
  new ApiError(400, 'VALIDATION_ERROR', message, { details });
