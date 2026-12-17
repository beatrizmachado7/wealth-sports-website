/** Início de sessão do Wealth Control: utilizadores em Blobs, palavras-passe com scrypt, sessão em cookie assinado. */
import { scryptSync, randomBytes, timingSafeEqual, createHmac, createHash } from 'node:crypto';
import type { Store } from './store.ts';

export type Role = 'admin' | 'editor';
export type User = { email: string; name: string; role: Role; hash: string; active: boolean; created: string; mustChange?: boolean };
export type Session = { email: string; name: string; role: Role; exp: number };

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
export const okEmail = (e: unknown): e is string => typeof e === 'string' && e.length <= 254 && EMAIL.test(e);
export const normEmail = (e: string) => e.trim().toLowerCase();

export function hashPassword(pw: string): string { const salt = randomBytes(16); const h = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }); return `scrypt$16384$${salt.toString('hex')}$${h.toString('hex')}`; }
export function verifyPassword(pw: string, stored: string): boolean {
  const [alg, n, salt, hash] = stored.split('$'); if (alg !== 'scrypt' || !salt || !hash) return false;
  try { const h = scryptSync(pw, Buffer.from(salt, 'hex'), 64, { N: Number(n), r: 8, p: 1 }); const b = Buffer.from(hash, 'hex'); return b.length === h.length && timingSafeEqual(h, b); } catch { return false; }
}
export function passwordProblem(pw: unknown): string | null {
  if (typeof pw !== 'string' || pw.length < 12) return 'A palavra-passe deve ter pelo menos 12 caracteres.';
  if (pw.length > 200) return 'A palavra-passe é demasiado longa.';
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return 'Usa letras e números na palavra-passe.';
  return null;
}

const b64u = (b: Buffer | string) => Buffer.from(b).toString('base64url');
export function signSession(s: Session, secret: string): string { const p = b64u(JSON.stringify(s)); return `${p}.${createHmac('sha256', secret).update(p).digest('base64url')}`; }
export function readSession(token: string | undefined, secret: string, now = Date.now()): Session | null {
  if (!token || !secret) return null; const [p, sig] = token.split('.'); if (!p || !sig) return null;
  const want = createHmac('sha256', secret).update(p).digest('base64url'); const a = Buffer.from(sig), b = Buffer.from(want);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { const s = JSON.parse(Buffer.from(p, 'base64url').toString()) as Session; return s.exp > now && (s.role === 'admin' || s.role === 'editor') ? s : null; } catch { return null; }
}
export const cookieOf = (req: Request, name: string) => (req.headers.get('cookie') ?? '').split(/;\s*/).map((c) => c.split('=')).find(([k]) => k === name)?.[1];

const ukey = (e: string) => `user:${normEmail(e)}`;
export const getUser = async (st: Store, e: string): Promise<User | null> => { const v = await st.get(ukey(e)); return v ? JSON.parse(v) : null; };
export const putUser = (st: Store, u: User) => st.set(ukey(u.email), JSON.stringify(u));
export async function listUsers(st: Store): Promise<Omit<User, 'hash'>[]> { const out = []; for (const k of await st.list('user:')) { const u = JSON.parse((await st.get(k))!) as User; const { hash: _h, ...rest } = u; out.push(rest); } return out; }
export const countUsers = async (st: Store) => (await st.list('user:')).length;

/** Limite de tentativas: 5 falhas seguidas bloqueiam 15 minutos. */
export async function lockedOut(st: Store, id: string, now = Date.now()): Promise<boolean> { const v = await st.get(`fail:${id}`); if (!v) return false; const f = JSON.parse(v) as { n: number; at: number }; return f.n >= 5 && now - f.at < 15 * 60_000; }
export async function noteFail(st: Store, id: string, now = Date.now()) { const v = await st.get(`fail:${id}`); const f = v ? (JSON.parse(v) as { n: number; at: number }) : { n: 0, at: now }; await st.set(`fail:${id}`, JSON.stringify({ n: now - f.at > 15 * 60_000 ? 1 : f.n + 1, at: now })); }
export const clearFails = (st: Store, id: string) => st.del(`fail:${id}`);
/** Convites de administrador: ligação de utilização única, válida 48 horas. */
export type Invite = { id: string; token: string; by: string; created: string; exp: number };
export const INVITE_MS = 48 * 3600_000;
export const inviteId = (token: string) => createHash('sha256').update(token).digest('hex').slice(0, 24);
export async function createInvite(st: Store, by: string, now = Date.now()): Promise<Invite> {
const token = randomBytes(32).toString('base64url'); const i: Invite = { id: inviteId(token), token, by, created: new Date(now).toISOString(), exp: now + INVITE_MS };
await st.set(`invite:${i.id}`, JSON.stringify(i)); return i;
}
export async function getInvite(st: Store, token: unknown, now = Date.now()): Promise<Invite | null> {
if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
const v = await st.get(`invite:${inviteId(token)}`); if (!v) return null;
const i = JSON.parse(v) as Invite; if (i.exp <= now) { await st.del(`invite:${i.id}`); return null; } return i;
}
export async function listInvites(st: Store, now = Date.now()): Promise<Invite[]> {
const out: Invite[] = []; for (const k of await st.list('invite:')) { const v = await st.get(k); if (!v) continue; const i = JSON.parse(v) as Invite; if (i.exp <= now) await st.del(k); else out.push(i); }
return out;
}
export const delInvite = (st: Store, id: string) => st.del(`invite:${id}`);
