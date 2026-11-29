import { errorBody } from './errors.js';

/** CORS restrito: só as origens da lista (CORS_ORIGINS). Lista vazia = nenhuma origem de navegador. */
export function cors(allowedOrigins = []) {
  const allowed = new Set(allowedOrigins);
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (!origin) return next();
    if (!allowed.has(origin)) {
      // Sem cabeçalhos CORS: o navegador bloqueia. Os pré-pedidos recebem 403 explícito.
      if (req.method === 'OPTIONS') return res.status(403).json(errorBody('CORS_FORBIDDEN', 'Origem não permitida.'));
      return next();
    }
    res.set('Access-Control-Allow-Origin', origin);
    res.append('Vary', 'Origin');
    res.set('Access-Control-Expose-Headers', 'Content-Disposition');
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.set('Access-Control-Max-Age', '600');
      return res.status(204).end();
    }
    return next();
  };
}
