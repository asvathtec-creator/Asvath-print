import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** Gera um token aleatório criptograficamente seguro (32 bytes, base64url). */
export function generateToken() {
  return `asv_${randomBytes(32).toString('base64url')}`;
}

/** SHA-256 em hexadecimal. Basta (sem sal) porque o token tem 256 bits de entropia. */
export function hashToken(token) {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Comparação de tempo constante de dois hashes hexadecimais. */
export function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  return bufA.length > 0 && bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}
