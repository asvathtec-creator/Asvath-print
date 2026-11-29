import { ApiError, errorBody } from '../lib/errors.js';

export function notFound(_req, res) {
  res.status(404).json(errorBody('NOT_FOUND', 'Rota não encontrada.'));
}

/** Converte erros em JSON consistente. Nunca devolve detalhes internos nem o corpo do pedido. */
export function createErrorHandler(logger) {
  // eslint-disable-next-line no-unused-vars
  return (err, _req, res, _next) => {
    if (err instanceof ApiError) {
      if (err.extra?.retryAfterSeconds) res.set('Retry-After', String(err.extra.retryAfterSeconds));
      return res.status(err.status).json(errorBody(err.code, err.message, err.extra));
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json(errorBody('PAYLOAD_TOO_LARGE', 'Corpo do pedido demasiado grande.'));
    }
    if (err?.type === 'entity.parse.failed' || err?.type === 'encoding.unsupported') {
      return res.status(400).json(errorBody('INVALID_JSON', 'O corpo do pedido não é JSON válido.'));
    }
    logger.error('erro interno', { name: err?.name, code: err?.code, message: err?.message });
    return res.status(500).json(errorBody('INTERNAL_ERROR', 'Erro interno do servidor.'));
  };
}
