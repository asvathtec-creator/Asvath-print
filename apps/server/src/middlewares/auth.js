import { errorBody } from '../lib/errors.js';
import { authenticateAgent } from '../services/authService.js';

/** Exige "Authorization: Bearer <token>" de um agente ativo e põe-no em req.agent. */
export function requireAgent(repo) {
  return async (req, res, next) => {
    const result = await authenticateAgent(repo, req.headers.authorization);
    if (!result.ok) {
      res.set('WWW-Authenticate', 'Bearer');
      return res.status(401).json(errorBody('UNAUTHORIZED', result.message));
    }
    req.agent = result.agent;
    return next();
  };
}
