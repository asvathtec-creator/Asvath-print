import { ROLES } from '@asvath/shared';
import { ApiError, badRequest } from '../lib/errors.js';
import { dummyVerify, hashPassword, passwordProblems, verifyPassword } from '../lib/password.js';
import { hashToken } from '../lib/token.js';
import { randomBytes } from 'node:crypto';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}$/;
const GENERIC_LOGIN_ERROR = 'Email ou palavra-passe incorretos.'; // igual para email inexistente, palavra-passe errada e conta inativa

export const generateUserToken = () => `usr_${randomBytes(32).toString('base64url')}`;
export const normalizeEmail = (email) => String(email).trim().toLowerCase();

export const presentUser = (u) => ({
  id: u.id, email: u.email, name: u.name, role: u.role, active: u.active,
  createdAt: new Date(u.createdAt).toISOString(),
  lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : null,
});

function validateUserFields({ email, name, role, password }, { partial = false } = {}) {
  const errors = [];
  if (!partial || email !== undefined) if (typeof email !== 'string' || !EMAIL.test(email.trim()) || email.length > 320) errors.push({ field: 'email', message: 'email inválido' });
  if (!partial || name !== undefined) if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 120) errors.push({ field: 'name', message: 'nome obrigatório (1 a 120 caracteres)' });
  if (!partial || role !== undefined) if (!ROLES.includes(role)) errors.push({ field: 'role', message: `papel inválido (${ROLES.join(' ou ')})` });
  if (password !== undefined || !partial) for (const m of passwordProblems(password)) errors.push({ field: 'password', message: m });
  return errors;
}

/** Cria um utilizador. Usado pelo comando user:create e pela rota POST /users. */
export async function createUser(repo, input, { hashParams } = {}) {
  const errors = validateUserFields(input);
  if (errors.length > 0) throw badRequest(errors, 'Dados do utilizador inválidos.');
  const passwordHash = await hashPassword(input.password, hashParams);
  try {
    return await repo.createUser({ email: normalizeEmail(input.email), name: input.name.trim(), passwordHash, role: input.role });
  } catch (error) {
    if (error?.code === 'P2002' || /unique constraint/i.test(String(error?.message))) {
      throw new ApiError(409, 'EMAIL_IN_USE', 'Já existe um utilizador com esse email.');
    }
    throw error;
  }
}

export async function login({ repo, limiter, body, ip, ttlHours, now = new Date() }) {
  const email = typeof body?.email === 'string' ? normalizeEmail(body.email) : '';
  const password = body?.password;
  if (!email || email.length > 320 || typeof password !== 'string' || password.length === 0 || password.length > 1024) {
    throw badRequest([{ field: 'email', message: 'indique email e palavra-passe' }], 'Indique email e palavra-passe.');
  }
  const gate = limiter.check(ip, email);
  if (gate.blocked) {
    throw new ApiError(429, 'TOO_MANY_ATTEMPTS', 'Demasiadas tentativas. Tente novamente mais tarde.', { retryAfterSeconds: gate.retryAfterSeconds });
  }

  const user = await repo.findUserByEmail(email);
  let passwordOk;
  if (user) passwordOk = await verifyPassword(password, user.passwordHash);
  else {
    await dummyVerify(password); // tempo de resposta semelhante quando o email não existe
    passwordOk = false;
  }
  if (!user || !passwordOk || !user.active) {
    limiter.fail(ip, email);
    throw new ApiError(401, 'INVALID_CREDENTIALS', GENERIC_LOGIN_ERROR);
  }

  limiter.success(ip, email);
  await repo.deleteExpiredSessions(now);
  const token = generateUserToken();
  const expiresAt = new Date(now.getTime() + ttlHours * 3_600_000);
  await repo.createSession({ tokenHash: hashToken(token), userId: user.id, expiresAt });
  await repo.updateUser(user.id, { lastLoginAt: now });
  return { token, expiresAt: expiresAt.toISOString(), user: presentUser({ ...user, lastLoginAt: now }) };
}

/** Alterações feitas por um ADMIN (`actor`) a outro utilizador. Regra: ninguém se desativa nem muda o próprio papel. */
export async function updateUserByAdmin(repo, actor, id, body) {
  const allowed = ['name', 'role', 'active'];
  const unknown = Object.keys(body ?? {}).filter((k) => !allowed.includes(k));
  if (!body || typeof body !== 'object' || unknown.length > 0 || Object.keys(body).length === 0) {
    throw badRequest(unknown.map((k) => ({ field: k, message: 'campo não permitido' })), 'Indique name, role ou active.');
  }
  if (body.active !== undefined && typeof body.active !== 'boolean') throw badRequest([{ field: 'active', message: 'booleano' }]);
  const errors = validateUserFields({ name: body.name, role: body.role }, { partial: true });
  if (errors.length > 0) throw badRequest(errors);

  if (id === actor.id) {
    if (body.active === false) throw new ApiError(409, 'SELF_DEACTIVATION', 'Não pode desativar a sua própria conta.');
    if (body.role !== undefined && body.role !== actor.role) throw new ApiError(409, 'SELF_ROLE_CHANGE', 'Não pode alterar o seu próprio papel.');
  }
  const data = {};
  if (body.name !== undefined) data.name = body.name.trim();
  if (body.role !== undefined) data.role = body.role;
  if (body.active !== undefined) data.active = body.active;

  const updated = await repo.updateUser(id, data);
  if (!updated) throw new ApiError(404, 'NOT_FOUND', 'Utilizador não encontrado.');
  if (data.active === false || data.role !== undefined) await repo.deleteSessionsOfUser(id); // obriga a novo login
  return presentUser(updated);
}

export async function resetPasswordByAdmin(repo, id, body, { hashParams } = {}) {
  const problems = passwordProblems(body?.password);
  if (problems.length > 0) throw badRequest(problems.map((m) => ({ field: 'password', message: m })), 'Palavra-passe inválida.');
  const passwordHash = await hashPassword(body.password, hashParams);
  const updated = await repo.updateUser(id, { passwordHash });
  if (!updated) throw new ApiError(404, 'NOT_FOUND', 'Utilizador não encontrado.');
  await repo.deleteSessionsOfUser(id);
  return presentUser(updated);
}
