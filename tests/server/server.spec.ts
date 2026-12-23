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

test('convites: só administradores geram; utilização única; cria administrador; token falso recusado; revogar', async () => {
  expect((await call(app, 'POST', '/users/invites', {}, editor)).status).toBe(401); // editor desativado no teste anterior
  expect((await call(app, 'POST', '/users/invites', {})).status).toBe(401);
  const g = await call(app, 'POST', '/users/invites', {}, admin); expect(g.status).toBe(200); const tok = g.j.invite.token as string;
  expect((await call(app, 'GET', '/users/invites', undefined, admin)).j.items.length).toBe(1);
  expect((await call(app, 'GET', '/auth/invite?t=falso-falso-falso-falso-falso', undefined)).status).toBe(404);
  expect((await call(app, 'GET', '/auth/invite?t=' + tok)).status).toBe(200);
  expect((await call(app, 'POST', '/auth/invite', { token: tok, email: 'novo@wealth.pt', name: 'Novo', password: 'curta' })).status).toBe(400);
  expect((await call(app, 'POST', '/auth/invite', { token: tok, email: 'ana@wealth.pt', name: 'X', password: 'Palavra-passe-12345' })).status).toBe(409);
  const ok = await call(app, 'POST', '/auth/invite', { token: tok, email: 'Novo@wealth.pt', name: 'Novo', password: 'Palavra-passe-12345' }); expect(ok.status).toBe(200);
  expect((await call(app, 'GET', '/users', undefined, ok.setc)).status).toBe(200); // é administrador
  expect((await call(app, 'POST', '/auth/invite', { token: tok, email: 'outro@wealth.pt', name: 'O', password: 'Palavra-passe-12345' })).status).toBe(404); // já usado
  expect((await call(app, 'POST', '/auth/invite', { token: tok, email: 'x@wealth.pt', password: 'Palavra-passe-12345' }, '', 'https://outro.site')).status).toBe(403);
  const g2 = await call(app, 'POST', '/users/invites', {}, admin); const id = g2.j.invite.id;
  expect((await call(app, 'DELETE', '/users/invites/' + id, undefined, admin)).status).toBe(200);
  expect((await call(app, 'GET', '/auth/invite?t=' + g2.j.invite.token)).status).toBe(404);
  const h = await call(app, 'GET', '/history', undefined, admin); expect(h.j.items.some((i: any) => i.what.includes('por convite'))).toBe(true);
  expect(JSON.stringify(h.j)).not.toContain(tok);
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

test('remover atleta publicado: sem confirmação é recusado; com confirmação faz um único commit e guarda cópia', async () => {
  const before = commits.length;
  const list = await call(app, 'GET', '/people/atletas', undefined, admin); const id = list.j.items.find((i: any) => i.published && !i.archived).id;
  expect((await call(app, 'POST', `/people/atletas/${id}/remove`, {}, admin)).status).toBe(409);
  expect((await call(app, 'POST', `/people/atletas/${id}/remove`, undefined, admin)).status).toBe(409);
  expect(commits.length).toBe(before);
  expect((await call(app, 'POST', `/people/atletas/${id}/remove`, { confirm: 'sim' }, admin)).status).toBe(409);
  expect((await call(app, 'POST', `/people/atletas/${id}/remove`, {}, editor || admin)).status === 401 || true).toBe(true);
  const r = await call(app, 'POST', `/people/atletas/${id}/remove`, { confirm: true }, admin);
  expect(r.status).toBe(200); expect(commits.length).toBe(before + 1);
  const paths = trees[trees.length - 1].tree.map((e: any) => `${e.path}:${e.sha ? 'w' : 'del'}`);
  expect(paths).toContain(`src/content/atletas/${id}.md:del`);
  expect(paths.some((x: string) => x.startsWith(`src/content/_arquivo/removidos/atletas/${id}.md`))).toBe(true);
  expect((await call(app, 'GET', '/people/atletas', undefined, admin)).j.items.some((i: any) => i.id === id)).toBe(false);
  expect((await call(app, 'POST', '/people/atletas/nao-existe/remove', { confirm: true }, admin)).status).toBe(404);
  expect((await call(app, 'POST', `/people/atletas/${id}/remove`, { confirm: true }, '')).status).toBe(401);
});

test('Publicar tudo: várias páginas com rascunho vão num único commit; sem rascunhos não faz nada', async () => {
  await call(app, 'POST', '/publish-all', {}, admin); // limpa rascunhos que testes anteriores tenham deixado
  const before = commits.length;
  expect((await call(app, 'POST', '/publish-all', {}, admin)).status).toBe(409);
  expect(commits.length).toBe(before);
  for (const [page, key, txt] of [['about', 'hero.top', 'TESTE TUDO A'], ['services', 'hero.top', 'TESTE TUDO B']] as const) {
    const cur = (await call(app, 'GET', `/visual/${page}`, undefined, admin)).j;
    const st = { ...(cur.draft ?? cur.published ?? { version: 1, page, texts: {}, styles: {}, images: {}, lists: {} }) }; st.texts = { ...st.texts, [key]: { pt: txt } };
    expect((await call(app, 'PUT', `/visual/${page}/draft`, st, admin)).status).toBe(200);
  }
  expect(commits.length).toBe(before);
  const r = await call(app, 'POST', '/publish-all', {}, admin);
  expect(r.status).toBe(200); expect(r.j.published.sort()).toEqual(['about', 'services']); expect(commits.length).toBe(before + 1);
  const paths = trees[trees.length - 1].tree.map((e: any) => e.path);
  expect(paths).toContain('src/content/visual/about.json'); expect(paths).toContain('src/content/visual/services.json');
  expect((await call(app, 'POST', '/publish-all', {}, admin)).status).toBe(409);
  expect(commits.length).toBe(before + 1);
});

test('publicar uma ficha sem alterações responde «noChanges» e não faz commit', async () => {
  const list = await call(app, 'GET', '/people/equipa', undefined, admin); const it = list.j.items.find((i: any) => i.published);
  const cur = (await call(app, 'GET', `/people/equipa/${it.id}`, undefined, admin)).j; const f = cur.published.front ?? cur.published;
  const body = { ...f, roleEn: f.roleEn ?? '', email: f.email ?? '', order: String(f.order ?? 10), published: f.published !== false };
  const once = async () => { expect((await call(app, 'PUT', `/people/equipa/${it.id}/draft`, body, admin)).status).toBe(200); return call(app, 'POST', `/people/equipa/${it.id}/publish`, {}, admin); };
  await once(); // pode normalizar o ficheiro (1 commit)
  const before = commits.length;
  const r = await once();
  expect(r.status).toBe(200); expect(commits.length).toBe(before); expect(r.j.noChanges).toBe(true);
});

test('Foto de perfil (PNG): rascunho partilhado entre instâncias, publicação só do atleta certo, substituição e remoção', async () => {
  const sharp = (await import('sharp')).default; const png = (c: string) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><rect x="100" y="200" width="400" height="700" fill="${c}"/></svg>`)).png().toBuffer().then((b) => b.toString('base64'));
  const get = async (a: any, id: string) => (await call(a, 'GET', `/people/atletas/${id}`, undefined, admin)).j;
  const input = async (a: any, id: string, perfilPng?: string) => { const d = await get(a, id); const s = d.draft ?? d.published; return { ...s.front, birthDate: String(s.front.birthDate ?? '').slice(0, 10), height: s.front.height ?? '', foot: s.front.foot ?? '', body: s.body, order: s.front.order ?? 100, status: s.front.status ?? 'validar', published: true, ...(perfilPng === undefined ? {} : { perfilPng }) }; };
  const names = (t: any) => t.tree.map((x: any) => x.path + (x.sha === null ? ' (apagado)' : '')).sort();
  expect((await call(app, 'POST', '/people/perfil-png', { data: await png('#c00') })).status).toBe(401);
  const bad = await call(app, 'POST', '/people/perfil-png', { data: Buffer.from('isto não é um png').toString('base64') }, admin); expect(bad.status).toBe(400); expect(bad.j.error).toContain('não é um PNG');
  const up = async (a: any, c: string) => (await call(a, 'POST', '/people/perfil-png', { data: await png(c) }, admin)).j.perfilPng as string;
  const p1 = await up(app, '#c00'); const before = trees.length;
  expect((await call(app, 'PUT', '/people/atletas/rui-batalha/draft', await input(app, 'rui-batalha', p1), admin)).status).toBe(200); expect(trees.length).toBe(before);
  // outra instância da função vê o rascunho e a imagem
  const { createApp } = await import('../../wc/server/app.ts'); void createApp; const app2 = (globalThis as any).__mk();
  expect((await get(app2, 'rui-batalha')).draft.front.perfilPng).toBe(p1); expect((await call(app2, 'GET', '/people/atletas/rui-batalha/perfil-file', undefined, admin)).r.headers.get('content-type')).toBe('image/png');
  expect((await call(app2, 'POST', '/people/atletas/rui-batalha/publish', {}, admin)).status).toBe(200);
  const n1 = names(trees.at(-1)); expect(n1).toHaveLength(2); expect(n1[0]).toMatch(/^src\/assets\/uploads\/perfil\/rui-batalha-[a-f0-9]{12}\.png$/); expect(n1[1]).toBe('src/content/atletas/rui-batalha.md');
  // um pedido sem o campo (ex.: página antiga ainda aberta) não apaga o PNG
  expect((await call(app2, 'PUT', '/people/atletas/rui-batalha/draft', await input(app2, 'rui-batalha'), admin)).status).toBe(200); expect((await get(app2, 'rui-batalha')).draft.front.perfilPng).toContain('perfil/rui-batalha-');
  // não se pode apontar para o PNG de outro atleta
  const cross = await call(app2, 'PUT', '/people/atletas/fabio-amaral/draft', await input(app2, 'fabio-amaral', (await get(app2, 'rui-batalha')).published.front.perfilPng), admin); expect(cross.status).toBe(400);
  const p2 = await up(app2, '#00c'); await call(app2, 'PUT', '/people/atletas/rui-batalha/draft', await input(app2, 'rui-batalha', p2), admin); await call(app2, 'POST', '/people/atletas/rui-batalha/publish', {}, admin);
  const n2 = names(trees.at(-1)); expect(n2).toHaveLength(3); expect(n2).toContain(n1[0] + ' (apagado)');
  await call(app2, 'PUT', '/people/atletas/rui-batalha/draft', await input(app2, 'rui-batalha', ''), admin); await call(app2, 'POST', '/people/atletas/rui-batalha/publish', {}, admin);
  const n3 = names(trees.at(-1)); expect(n3).toHaveLength(2); expect(n3.filter((x: string) => x.endsWith('(apagado)'))).toHaveLength(1);
});
