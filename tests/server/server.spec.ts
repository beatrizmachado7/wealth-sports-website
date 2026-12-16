import { test, expect } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = mkdtempSync(join(tmpdir(), 'wc-'));
process.env.WC_CONTENT_ROOT = ROOT;
const BASE = 'https://painel.test';
let app: any; let store: any; let gh: Server; let ghUrl = '';
const commits: any[] = []; const blobs = new Map<string, Buffer>(); let trees: any[] = [];

test.beforeAll(async () => {
  gh = createServer((req, res) => {
    const chunks: Buffer[] = []; req.on('data', (c) => chunks.push(c)); req.on('end', () => {
      const b = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}; const u = req.url ?? ''; const out = (o: unknown, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (req.headers.authorization !== 'Bearer tok-test') return out({ message: 'Bad credentials' }, 401);
      if (u.endsWith('/git/ref/heads/main')) return out({ object: { sha: 'head0' } });
      if (u.endsWith('/git/commits/head0')) return out({ tree: { sha: 'tree0' } });
      if (u.endsWith('/git/blobs')) { const sha = 'b' + blobs.size; blobs.set(sha, Buffer.from(b.content, 'base64')); return out({ sha }); }
      if (u.endsWith('/git/trees')) { trees.push(b); return out({ sha: 'tree1' }); }
      if (u.endsWith('/git/commits')) { commits.push(b); return out({ sha: 'c' + commits.length }); }
      if (u.includes('/git/refs/heads/main')) return out({});
      out({ message: 'nope ' + u }, 404);
    });
  });
  await new Promise<void>((r) => gh.listen(0, r)); ghUrl = `http://127.0.0.1:${(gh.address() as any).port}`;
  const { createApp } = await import('../../wc/server/app.ts'); const { memoryStore } = await import('../../wc/server/store.ts'); const core = await import('../../wc/core/api.ts');
  store = memoryStore();
  const mk = () => createApp({ store, bundle: process.cwd(), root: ROOT, core: core.handle, env: { sessionSecret: 'x'.repeat(40), setupCode: 'codigo-de-teste', secureCookie: false, github: { token: 'tok-test', repo: 'wealth/site', branch: 'main', api: ghUrl } } });
  app = mk(); (globalThis as any).__mk = mk;
});
test.afterAll(() => gh.close());

let admin = ''; let editor = '';
const call = async (a: any, method: string, path: string, body?: unknown, cookie = '', origin: string | null = BASE) => {
  const r = await a.handle(new Request(BASE + '/__wc/api' + path, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...(origin ? { origin } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }));
  const setc = r.headers.get('set-cookie')?.split(';')[0] ?? '';
  let j: any = null; try { j = await r.clone().json(); } catch {} return { status: r.status, j, setc, r };
};

test('sem sessão não há acesso; primeiro administrador exige o código de configuração', async () => {
  expect((await call(app, 'GET', '/overview')).status).toBe(401);
  expect((await call(app, 'GET', '/auth/status')).j.needsSetup).toBe(true);
  expect((await call(app, 'POST', '/auth/setup', { email: 'ana@wealth.pt', password: 'Palavra-passe-12345', code: 'errado' })).status).toBe(403);
  expect((await call(app, 'POST', '/auth/setup', { email: 'ana@wealth.pt', password: 'curta1', code: 'codigo-de-teste' })).status).toBe(400);
  const ok = await call(app, 'POST', '/auth/setup', { email: 'ana@wealth.pt', name: 'Ana', password: 'Palavra-passe-12345', code: 'codigo-de-teste' });
  expect(ok.status).toBe(200); admin = ok.setc;
  expect((await call(app, 'POST', '/auth/setup', { email: 'b@wealth.pt', password: 'Palavra-passe-12345', code: 'codigo-de-teste' })).status).toBe(409);
  expect((await call(app, 'GET', '/overview', undefined, admin)).status).toBe(200);
});

test('início de sessão: erro genérico, bloqueio após 5 falhas, origem cruzada recusada, cookie adulterado recusado', async () => {
  expect((await call(app, 'POST', '/auth/login', { email: 'ana@wealth.pt', password: 'errada-errada-1' }, '', 'https://mau.test')).status).toBe(403);
  for (let i = 0; i < 5; i++) { const r = await call(app, 'POST', '/auth/login', { email: 'ana@wealth.pt', password: 'errada-errada-1' }); expect(r.status).toBe(401); expect(r.j.error).toMatch(/incorretos/); }
  expect((await call(app, 'POST', '/auth/login', { email: 'ana@wealth.pt', password: 'Palavra-passe-12345' })).status).toBe(429);
  expect((await call(app, 'GET', '/overview', undefined, admin.slice(0, -3) + 'abc')).status).toBe(401);
  expect((await call(app, 'GET', '/overview', undefined, 'wc_session=')).status).toBe(401);
});

test('utilizadores: criar editor, permissões, último administrador protegido, desativar corta o acesso', async () => {
  expect((await call(app, 'POST', '/users', { email: 'rui@wealth.pt', name: 'Rui', role: 'editor', password: 'curta' }, admin)).status).toBe(400);
  expect((await call(app, 'POST', '/users', { email: 'rui@wealth.pt', name: 'Rui', role: 'editor', password: 'Outra-palavra-123' }, admin)).status).toBe(200);
  const l = await call(app, 'POST', '/auth/login', { email: 'RUI@wealth.pt', password: 'Outra-palavra-123' }); expect(l.status).toBe(200); editor = l.setc;
  expect((await call(app, 'GET', '/users', undefined, editor)).status).toBe(403);
  expect((await call(app, 'PUT', '/design/draft', {}, editor)).status).toBe(403);
  const list = await call(app, 'GET', '/users', undefined, admin); expect(JSON.stringify(list.j)).not.toContain('scrypt');
  expect((await call(app, 'PATCH', '/users/ana@wealth.pt', { active: false }, admin)).status).toBe(409);
  expect((await call(app, 'PATCH', '/users/rui@wealth.pt', { active: false }, admin)).status).toBe(200);
  expect((await call(app, 'GET', '/overview', undefined, editor)).status).toBe(401);
  const h = await call(app, 'GET', '/history', undefined, admin); expect(h.j.items.some((i: any) => i.what === 'Utilizador criado')).toBe(true);
});

test('rascunho não publica; publicar faz um commit no GitHub com o autor; rascunhos sobrevivem a outra instância', async () => {
  const page = 'home';
  const cur = (await call(app, 'GET', `/visual/${page}`, undefined, admin)).j;
  const st = { ...(cur.draft ?? cur.published ?? { version: 1, page, texts: {}, styles: {}, images: {}, lists: {} }) }; st.texts = { ...st.texts, 'hero.title.top': { pt: 'TESTE SERVIDOR' } };
  const d = await call(app, 'PUT', `/visual/${page}/draft`, st, admin); expect(d.status).toBe(200);
  expect(commits.length).toBe(0);
  // outra instância (cache vazio) recupera o rascunho a partir do armazenamento
  const app2 = (globalThis as any).__mk();
  const got = await call(app2, 'GET', `/visual/${page}`, undefined, admin); expect(JSON.stringify(got.j.draft)).toContain('TESTE SERVIDOR');
  const p = await call(app, 'POST', `/visual/${page}/publish`, {}, admin);
  expect(p.status).toBe(200); expect(p.j.committed.files).toBeGreaterThan(0); expect(commits.length).toBe(1);
  expect(commits[0].author.email).toBe('ana@wealth.pt'); expect(commits[0].message).toContain('Ana');
  const paths = trees[0].tree.map((t: any) => t.path); expect(paths).toContain(`src/content/visual/${page}.json`);
  expect(paths.every((x: string) => /^(src|public)\//.test(x))).toBe(true);
  expect([...blobs.values()].some((b) => b.toString().includes('TESTE SERVIDOR'))).toBe(true);
  // sem alterações novas, outro pedido de escrita não cria commits
  await call(app, 'PUT', `/visual/${page}/draft`, st, admin); expect(commits.length).toBe(1);
  const h = await call(app, 'GET', '/history', undefined, admin); expect(h.j.items.find((i: any) => i.what === 'Publicado')?.commit).toBe('c1');
});

test('falha do GitHub é comunicada e não é dada como publicada', async () => {
  const { createApp } = await import('../../wc/server/app.ts'); const core = await import('../../wc/core/api.ts');
  const bad = createApp({ store, bundle: process.cwd(), root: ROOT, core: core.handle, env: { sessionSecret: 'x'.repeat(40), secureCookie: false, github: { token: 'errado', repo: 'wealth/site', branch: 'main', api: ghUrl } } });
  const cur = (await call(bad, 'GET', '/visual/about', undefined, admin)).j;
  const st = { ...(cur.draft ?? cur.published ?? { version: 1, page: 'about', texts: {}, styles: {}, images: {}, lists: {} }) }; st.texts = { ...st.texts, 'intro.quote': { pt: 'Falha' } };
  await call(bad, 'PUT', '/visual/about/draft', st, admin);
  const p = await call(bad, 'POST', '/visual/about/publish', {}, admin);
  expect(p.status).toBe(502); expect(p.j.error).toMatch(/GitHub/); expect(existsSync(join(ROOT, '.wc-data'))).toBe(true);
});
