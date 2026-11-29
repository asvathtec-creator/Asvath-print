import { USER_TOKEN_PATTERN } from '@asvath/shared';
import { errorBody } from '../lib/errors.js';
import { hashToken } from '../lib/token.js';

const MESSAGE = 'Sessão inválida ou expirada.';

/**
 * Autentica um utilizador pelo token de sessão ("usr_..."). Um token de agente ("asv_...") nunca passa aqui,
 * e um token de utilizador nunca passa em requireAgent (formatos e tabelas distintos).
 */
export function requireUser(repo, { now = () => new Date() } = {}) {
  return async (req, res, next) => {
    const reject = () => {
      res.set('WWW-Authenticate', 'Bearer');
      return res.status(401).json(errorBody('UNAUTHORIZED', MESSAGE));
    };
    const match = /^Bearer\s+(\S+)$/i.exec(String(req.headers.authorization ?? '').trim());
    if (!match || !USER_TOKEN_PATTERN.test(match[1])) return reject();
    const tokenHash = hashToken(match[1]);
    const session = await repo.findSession(tokenHash);
    if (!session || new Date(session.expiresAt) <= now() || !session.user?.active) return reject();
    req.user = { id: session.user.id, email: session.user.email, name: session.user.name, role: session.user.role };
    req.sessionTokenHash = tokenHash;
    return next();
  };
}

/** As permissões são verificadas AQUI, no servidor; esconder um botão na interface não protege nada. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json(errorBody('FORBIDDEN', 'Não tem permissão para esta operação.'));
    }
    return next();
  };
}
