import { createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';

const scrypt = (pw: string, salt: Buffer, len: number): Promise<Buffer> =>
  new Promise((res, rej) => scryptCb(pw, salt, len, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));

/** Hash de palavra-passe: scrypt com sal aleatório. Formato: scrypt$<sal>$<hash> (base64url). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, s, k] = stored.split('$');
  if (alg !== 'scrypt' || !s || !k) return false;
  const expected = Buffer.from(k, 'base64url');
  const key = await scrypt(password, Buffer.from(s, 'base64url'), expected.length);
  return key.length === expected.length && timingSafeEqual(key, expected);
}

export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');
export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
export const hmac = (secret: string, v: string) => createHmac('sha256', secret).update(v).digest('base64url');

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Regras mínimas de palavra-passe (12+ caracteres, não só dígitos). */
export function passwordProblem(pw: string): string | null {
  if (typeof pw !== 'string' || pw.length < 12) return 'A palavra-passe deve ter pelo menos 12 caracteres.';
  if (pw.length > 200) return 'A palavra-passe é demasiado longa.';
  if (/^\d+$/.test(pw)) return 'A palavra-passe não pode ter apenas números.';
  return null;
}
