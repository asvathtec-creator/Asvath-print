import { TOKEN_PATTERN } from '@asvath/shared';
import { hashToken, safeEqualHex } from '../lib/token.js';

const FAIL = Object.freeze({ ok: false, message: 'Credencial inválida ou agente inativo.' });

/**
 * Autentica um agente a partir do cabeçalho "Authorization: Bearer <token>".
 * A mensagem de erro é a mesma em todos os casos (não revela se o token existe).
 */
export async function authenticateAgent(repo, authorizationHeader) {
  if (typeof authorizationHeader !== 'string') return FAIL;
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  if (!match) return FAIL;

  const token = match[1];
  if (!TOKEN_PATTERN.test(token)) return FAIL;

  const hash = hashToken(token);
  const agent = await repo.findAgentByTokenHash(hash);
  if (!agent || !safeEqualHex(hash, agent.tokenHash) || !agent.active) return FAIL;

  return {
    ok: true,
    agent: { id: agent.id, computerId: agent.computerId, hostname: agent.hostname },
  };
}
