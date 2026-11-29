import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { PASSWORD_LIMITS } from '@asvath/shared';

// Hash de palavras-passe com scrypt (módulo "crypto" do Node: sem dependências externas).
// Formato guardado: scrypt$N$r$p$sal(base64)$hash(base64). Os parâmetros ficam no próprio texto,
// o que permite aumentá-los no futuro sem invalidar os hashes antigos.
const DEFAULT_PARAMS = Object.freeze({ N: 2 ** 15, r: 8, p: 1 });
const KEY_LENGTH = 64;
const MAXMEM = 128 * 1024 * 1024;

function derive(password, salt, { N, r, p }) {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, { N, r, p, maxmem: MAXMEM }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password, params = DEFAULT_PARAMS) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, params);
  return ['scrypt', params.N, params.r, params.p, salt.toString('base64'), key.toString('base64')].join('$');
}

/** Compara em tempo constante. Nunca lança por hash malformado: devolve false. */
export async function verifyPassword(password, stored) {
  try {
    const [scheme, N, r, p, saltB64, keyB64] = String(stored).split('$');
    if (scheme !== 'scrypt') return false;
    const params = { N: Number(N), r: Number(r), p: Number(p) };
    if (![params.N, params.r, params.p].every((n) => Number.isInteger(n) && n > 0)) return false;
    const expected = Buffer.from(keyB64, 'base64');
    const actual = await derive(password, Buffer.from(saltB64, 'base64'), params);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

let dummyHash;
/** Hash descartável: usado quando o email não existe, para o tempo de resposta ser semelhante. */
export async function dummyVerify(password) {
  dummyHash ??= await hashPassword('palavra-passe-descartavel');
  await verifyPassword(password, dummyHash);
}

/** Devolve uma lista de problemas (vazia se a palavra-passe for aceitável). */
export function passwordProblems(password) {
  if (typeof password !== 'string') return ['palavra-passe em falta'];
  const problems = [];
  if (password.length < PASSWORD_LIMITS.min) problems.push(`mínimo de ${PASSWORD_LIMITS.min} caracteres`);
  if (password.length > PASSWORD_LIMITS.max) problems.push(`máximo de ${PASSWORD_LIMITS.max} caracteres`);
  if (password.trim().length === 0) problems.push('não pode ser só espaços');
  return problems;
}
