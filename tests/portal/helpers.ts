import { cp, mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { createApi } from '../../portal/server/api.ts';
import { createFsStore } from '../../portal/server/store.ts';
import { createFsBackend } from '../../portal/server/content-backend.ts';
import { processPhoto, processLogo } from '../../portal/server/image.ts';

export const SETUP = 'codigo-de-configuracao-de-teste';
export const PW = 'palavra-passe-segura-123';

export async function makeEnv(opts: { now?: () => number } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'wealth-portal-'));
  for (const d of ['src/content/atletas', 'src/content/noticias', 'src/content/equipa', 'src/content/paginas', 'src/content/treinadores', 'src/content/clubes', 'src/data', 'src/assets/uploads', 'public/parceiros']) {
    await mkdir(join(root, d), { recursive: true });
    await cp(join(process.cwd(), d), join(root, d), { recursive: true });
  }
  const content = createFsBackend(root);
  const api = createApi({ store: createFsStore(join(root, '.data')), content, secret: 'x'.repeat(40), setupToken: SETUP, secureCookies: false, processImage: processPhoto, processLogo, now: opts.now });
  const call = async (method: string, path: string, o: { body?: unknown; cookie?: string; csrf?: string; raw?: Buffer; headers?: Record<string, string> } = {}) => {
    const headers: Record<string, string> = { ...(o.headers || {}) };
    if (o.cookie) headers.cookie = o.cookie;
    if (o.csrf) headers['x-csrf-token'] = o.csrf;
    let body: BodyInit | undefined;
    if (o.raw) { body = new Uint8Array(o.raw); headers['content-type'] = 'image/jpeg'; }
    else if (o.body !== undefined) { body = JSON.stringify(o.body); headers['content-type'] = 'application/json'; }
    const res = await api.handle(new Request('http://localhost:8788' + path, { method, headers, body }));
    const text = await res.text();
    let json: any = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, headers: res.headers, buf: text };
  };
  const login = async (email: string, password = PW) => {
    const r = await call('POST', '/api/login', { body: { email, password } });
    if (r.status !== 200) return { r, cookie: '', csrf: '' };
    return { r, cookie: (r.headers.get('set-cookie') || '').split(';')[0], csrf: r.json.csrf as string };
  };
  await call('POST', '/api/setup', { body: { token: SETUP, email: 'admin@wealth.test', name: 'Admin Teste', password: PW } });
  const admin = await login('admin@wealth.test');
  const mkUser = async (email: string, role: string) => {
    const inv = await call('POST', '/api/users', { cookie: admin.cookie, csrf: admin.csrf, body: { email, name: role, role } });
    await call('POST', `/api/token/${inv.json.token}`, { body: { password: PW } });
    return login(email);
  };
  const photo = () => sharp({ create: { width: 800, height: 1000, channels: 3, background: '#445566' } }).jpeg().toBuffer();
  return { root, api, call, login, admin, mkUser, photo };
}
