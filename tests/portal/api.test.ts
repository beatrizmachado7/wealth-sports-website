import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { makeEnv, PW, SETUP } from './helpers.ts';
import { serializeAthlete, toAthlete, DIR } from '../../portal/server/athletes.ts';

const validData = (over: object = {}) => ({ name: 'João Teste', position: 'Médio Centro', nationality: 'Portuguesa', club: 'Clube X', competition: 'Liga 3', height: 180, foot: 'Direito', ...over });

test('serialização: ler e gravar todos os atletas existentes não altera nenhum ficheiro', async () => {
  const dir = join(process.cwd(), 'src/content/atletas');
  const diffs: string[] = [];
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.md'))) {
    const raw = await readFile(join(dir, f), 'utf8');
    const out = serializeAthlete(toAthlete(f.slice(0, -3), raw), raw);
    if (out !== raw) diffs.push(f);
  }
  assert.deepEqual(diffs, [], 'ficheiros reformatados: ' + diffs.join(', '));
});

test('autenticação: setup só uma vez, login, sessão, logout', async () => {
  const e = await makeEnv();
  assert.equal((await e.call('POST', '/api/setup', { body: { token: SETUP, email: 'outro@x.pt', name: 'x', password: PW } })).status, 404, 'segundo setup deve falhar');
  assert.equal((await e.login('admin@wealth.test', 'errada-errada-errada')).r.status, 401);
  const s = await e.call('GET', '/api/session', { cookie: e.admin.cookie });
  assert.equal(s.json.user.role, 'ADMINISTRADOR');
  assert.equal((await e.call('POST', '/api/logout', { cookie: e.admin.cookie, csrf: e.admin.csrf })).status, 200);
  assert.equal((await e.call('GET', '/api/session', { cookie: e.admin.cookie })).json.user, null);
});

test('sem sessão: endpoints privados devolvem 401 e nenhum dado', async () => {
  const e = await makeEnv();
  for (const p of ['/api/athletes', '/api/overview', '/api/users', '/api/audit', '/api/athletes/tiago-luis', '/api/athletes/tiago-luis/photo']) {
    const r = await e.call('GET', p);
    assert.equal(r.status, 401, p);
    assert.ok(!r.buf.includes('Tiago'), 'sem fuga de dados em ' + p);
  }
});

test('cookie adulterado ou CSRF em falta são recusados', async () => {
  const e = await makeEnv();
  assert.equal((await e.call('GET', '/api/athletes', { cookie: e.admin.cookie + 'x' })).status, 401);
  assert.equal((await e.call('POST', '/api/athletes', { cookie: e.admin.cookie, body: { data: validData() } })).status, 403);
  assert.equal((await e.call('POST', '/api/athletes', { cookie: e.admin.cookie, csrf: 'errado', body: { data: validData() } })).status, 403);
  assert.equal((await e.call('POST', '/api/athletes', { cookie: e.admin.cookie, csrf: e.admin.csrf, headers: { origin: 'https://evil.example' }, body: { data: validData() } })).status, 403);
});

test('limite de tentativas de login (429)', async () => {
  const e = await makeEnv();
  for (let i = 0; i < 5; i++) assert.equal((await e.login('admin@wealth.test', 'errada-errada-errada')).r.status, 401);
  assert.equal((await e.login('admin@wealth.test')).r.status, 429, 'mesmo com a palavra-passe certa, está bloqueado');
});

test('sessões expiram por inatividade', async () => {
  let t = Date.now();
  const e = await makeEnv({ now: () => t });
  const a = await e.login('admin@wealth.test');
  assert.equal((await e.call('GET', '/api/athletes', { cookie: a.cookie })).status, 200);
  t += 9 * 3600_000;
  assert.equal((await e.call('GET', '/api/athletes', { cookie: a.cookie })).status, 401);
});

test('papéis: CONSULTA lê mas não escreve; EDITOR cria e envia mas não publica nem gere utilizadores', async () => {
  const e = await makeEnv();
  const ed = await e.mkUser('editor@wealth.test', 'EDITOR');
  const co = await e.mkUser('consulta@wealth.test', 'CONSULTA');
  assert.equal((await e.call('GET', '/api/athletes', { cookie: co.cookie })).status, 200);
  assert.equal((await e.call('POST', '/api/athletes', { cookie: co.cookie, csrf: co.csrf, body: { data: validData() } })).status, 403);
  const c = await e.call('POST', '/api/athletes', { cookie: ed.cookie, csrf: ed.csrf, body: { data: validData() } });
  assert.equal(c.status, 201);
  const id = c.json.draft.id;
  assert.equal((await e.call('POST', `/api/athletes/${id}/submit`, { cookie: ed.cookie, csrf: ed.csrf })).status, 200);
  assert.equal((await e.call('POST', `/api/athletes/${id}/publish`, { cookie: ed.cookie, csrf: ed.csrf })).status, 403);
  assert.equal((await e.call('POST', `/api/athletes/tiago-luis/archive`, { cookie: ed.cookie, csrf: ed.csrf })).status, 403);
  for (const p of ['/api/users', '/api/audit']) assert.equal((await e.call('GET', p, { cookie: ed.cookie })).status, 403, p);
  assert.equal((await e.call('POST', '/api/users', { cookie: ed.cookie, csrf: ed.csrf, body: { email: 'a@b.pt', name: 'x', role: 'ADMINISTRADOR' } })).status, 403);
});

test('utilizadores: desativar bloqueia o acesso; último administrador não pode ser removido', async () => {
  const e = await makeEnv();
  const ed = await e.mkUser('editor@wealth.test', 'EDITOR');
  const list = (await e.call('GET', '/api/users', { cookie: e.admin.cookie })).json.users;
  const editor = list.find((u: any) => u.role === 'EDITOR'), admin = list.find((u: any) => u.role === 'ADMINISTRADOR');
  assert.equal((await e.call('PATCH', `/api/users/${editor.id}`, { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { active: false } })).status, 200);
  assert.equal((await e.call('GET', '/api/athletes', { cookie: ed.cookie })).status, 401, 'sessão do utilizador desativado deixa de valer');
  assert.equal((await e.login('editor@wealth.test')).r.status, 401);
  assert.equal((await e.call('PATCH', `/api/users/${admin.id}`, { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { role: 'EDITOR' } })).status, 409);
  assert.equal((await e.call('PATCH', `/api/users/${admin.id}`, { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { active: false } })).status, 409);
});

test('palavra-passe fraca é recusada; ligação de convite só funciona uma vez', async () => {
  const e = await makeEnv();
  const inv = await e.call('POST', '/api/users', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { email: 'novo@wealth.test', name: 'Novo', role: 'EDITOR' } });
  assert.equal((await e.call('POST', `/api/token/${inv.json.token}`, { body: { password: '123456' } })).status, 400);
  assert.equal((await e.call('POST', `/api/token/${inv.json.token}`, { body: { password: PW } })).status, 200);
  assert.equal((await e.call('POST', `/api/token/${inv.json.token}`, { body: { password: PW } })).status, 404);
});

test('atleta: criar rascunho → o ficheiro publicado NÃO muda → publicar → ficheiro criado com grupo derivado da posição', async () => {
  const e = await makeEnv();
  const c = await e.call('POST', '/api/athletes', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { data: validData(), body: 'Biografia **teste**.<script>alert(1)</script>' } });
  const id = c.json.draft.id;
  assert.equal(id, 'joao-teste');
  assert.equal(c.json.draft.data.group, 'Médios');
  assert.ok(!c.json.draft.body.includes('<script'));
  assert.equal(await readFile(join(e.root, DIR, id + '.md'), 'utf8').catch(() => null), null, 'rascunho não publica');
  const noPhoto = await e.call('POST', `/api/athletes/${id}/publish`, { cookie: e.admin.cookie, csrf: e.admin.csrf });
  assert.equal(noPhoto.status, 422, 'sem fotografia não publica');
  const up = await e.call('POST', `/api/athletes/${id}/photo`, { cookie: e.admin.cookie, csrf: e.admin.csrf, raw: await e.photo() });
  assert.equal(up.status, 200, up.buf);
  const pub = await e.call('POST', `/api/athletes/${id}/publish`, { cookie: e.admin.cookie, csrf: e.admin.csrf });
  assert.equal(pub.status, 200, pub.buf);
  const md = await readFile(join(e.root, DIR, id + '.md'), 'utf8');
  assert.match(md, /name: João Teste/); assert.match(md, /group: Médios/); assert.match(md, /published: true/);
  assert.ok(await readFile(join(e.root, 'src/assets/uploads/atletas', id + '.jpg')), 'fotografia gravada');
  assert.equal((await e.call('GET', '/api/athletes', { cookie: e.admin.cookie })).json.rows.some((r: any) => r.id === id && r.state === 'publicado'), true);
});

test('homónimos: dois atletas com o mesmo nome ficam com identificadores distintos', async () => {
  const e = await makeEnv();
  const a = await e.call('POST', '/api/athletes', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { data: validData({ name: 'Rodrigo Freitas' }) } });
  const b = await e.call('POST', '/api/athletes', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { data: validData({ name: 'Rodrigo Freitas' }) } });
  assert.notEqual(a.json.draft.id, b.json.draft.id);
  const dup = await e.call('POST', '/api/athletes', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { id: 'tiago-luis', data: validData() } });
  assert.equal(dup.status, 409);
});

test('edições concorrentes: segunda gravação com versão antiga é recusada (409)', async () => {
  const e = await makeEnv();
  const ed = await e.mkUser('editor@wealth.test', 'EDITOR');
  const g1 = await e.call('PUT', '/api/athletes/tiago-luis/draft', { cookie: ed.cookie, csrf: ed.csrf, body: { expectedVersion: 0, data: toAthleteInput(await getPublished(e, 'tiago-luis')), body: 'a' } });
  assert.equal(g1.status, 200, g1.buf);
  const g2 = await e.call('PUT', '/api/athletes/tiago-luis/draft', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { expectedVersion: 0, data: toAthleteInput(await getPublished(e, 'tiago-luis')), body: 'b' } });
  assert.equal(g2.status, 409);
  assert.equal((await e.call('GET', '/api/athletes/tiago-luis', { cookie: e.admin.cookie })).json.draft.body, 'a');
});

test('editar um atleta publicado não altera o ficheiro até ser publicado; publicar altera só o campo mudado', async () => {
  const e = await makeEnv();
  const before = await readFile(join(e.root, DIR, 'tiago-luis.md'), 'utf8');
  const input = toAthleteInput(await getPublished(e, 'tiago-luis')); input.club = 'Novo Clube FC';
  const body = (await e.call('GET', '/api/athletes/tiago-luis', { cookie: e.admin.cookie })).json.published.body;
  assert.equal((await e.call('PUT', '/api/athletes/tiago-luis/draft', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { expectedVersion: 0, data: input, body } })).status, 200);
  assert.equal(await readFile(join(e.root, DIR, 'tiago-luis.md'), 'utf8'), before, 'draft isolado');
  assert.equal((await e.call('POST', '/api/athletes/tiago-luis/publish', { cookie: e.admin.cookie, csrf: e.admin.csrf })).status, 200);
  const after = await readFile(join(e.root, DIR, 'tiago-luis.md'), 'utf8');
  const bl = before.split('\n'), al = after.split('\n');
  const changed = al.filter((l) => !bl.includes(l));
  assert.deepEqual(changed, ['club: "Novo Clube FC"']);
});

test('arquivar remove das listagens públicas (published=false, archived=true) e restaurar devolve a rascunho; revisões não se perdem', async () => {
  const e = await makeEnv();
  assert.equal((await e.call('POST', '/api/athletes/tiago-luis/archive', { cookie: e.admin.cookie, csrf: e.admin.csrf })).status, 200);
  const md = await readFile(join(e.root, DIR, 'tiago-luis.md'), 'utf8');
  assert.match(md, /published: false/); assert.match(md, /archived: true/);
  assert.equal((await e.call('POST', '/api/athletes/tiago-luis/archive', { cookie: e.admin.cookie, csrf: e.admin.csrf })).status, 409);
  assert.equal((await e.call('POST', '/api/athletes/tiago-luis/restore', { cookie: e.admin.cookie, csrf: e.admin.csrf })).status, 200);
  const md2 = await readFile(join(e.root, DIR, 'tiago-luis.md'), 'utf8');
  assert.doesNotMatch(md2, /archived/); assert.match(md2, /published: false/);
  const revs = (await e.call('GET', '/api/athletes/tiago-luis/revisions', { cookie: e.admin.cookie })).json.revisions;
  assert.deepEqual(revs.map((r: any) => r.op), ['restaurar', 'arquivar']);
});

test('restaurar revisão cria novo rascunho e mantém o histórico', async () => {
  const e = await makeEnv();
  const input = toAthleteInput(await getPublished(e, 'tiago-luis'));
  await e.call('PUT', '/api/athletes/tiago-luis/draft', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { expectedVersion: 0, data: { ...input, club: 'A' }, body: 'x' } });
  await e.call('PUT', '/api/athletes/tiago-luis/draft', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { expectedVersion: 1, data: { ...input, club: 'B' }, body: 'y' } });
  const r = await e.call('POST', '/api/athletes/tiago-luis/revisions/1/restore', { cookie: e.admin.cookie, csrf: e.admin.csrf });
  assert.equal(r.status, 200); assert.equal(r.json.draft.data.club, 'A');
  assert.equal((await e.call('GET', '/api/athletes/tiago-luis/revisions', { cookie: e.admin.cookie })).json.revisions.length, 3);
});

test('validação: posição fora da lista, altura absurda, vídeo YouTube inválido ou duplicado', async () => {
  const e = await makeEnv();
  const bad = await e.call('POST', '/api/athletes', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { data: validData({ position: 'Libero', height: 999, highlights: [{ title: 'a', provider: 'youtube', url: 'https://youtu.be/abc12345678' }, { title: 'b', provider: 'youtube', url: 'https://www.youtube.com/watch?v=abc12345678' }, { title: 'c', provider: 'youtube', url: 'https://evil.example/x' }] }) } });
  assert.equal(bad.status, 422);
  assert.ok(bad.json.errors.position && bad.json.errors.height && bad.json.errors['highlights.1.url'] && bad.json.errors['highlights.2.url']);
});

test('upload: ficheiro inválido, disfarçado ou SVG é recusado; limite de tamanho', async () => {
  const e = await makeEnv();
  const id = (await e.call('POST', '/api/athletes', { cookie: e.admin.cookie, csrf: e.admin.csrf, body: { data: validData() } })).json.draft.id;
  const p = (raw: Buffer) => e.call('POST', `/api/athletes/${id}/photo`, { cookie: e.admin.cookie, csrf: e.admin.csrf, raw });
  assert.equal((await p(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).status, 415);
  assert.equal((await p(Buffer.from('MZ\x90\x00not-an-image'))).status, 415);
  assert.equal((await p(Buffer.alloc(16 * 1024 * 1024, 1))).status, 413);
  assert.equal((await p(await e.photo())).status, 200);
});

async function getPublished(e: Awaited<ReturnType<typeof makeEnv>>, id: string) {
  return (await e.call('GET', `/api/athletes/${id}`, { cookie: e.admin.cookie })).json.published.data;
}
function toAthleteInput(d: any) { return { ...d, photo: undefined }; }

test('acesso direto: só com opção explícita; sem login quando ativo', async () => {
  const { createFromEnv } = await import('../../portal/server/index.ts');
  const base = { PORTAL_MODE: 'local', PORTAL_SESSION_SECRET: 'x'.repeat(40), PORTAL_DATA_DIR: '/tmp/wealth-open-' + Date.now(), PORTAL_CONTENT_ROOT: process.cwd() };
  const off = await createFromEnv(base);
  assert.equal((await off.handle(new Request('http://t/api/overview'))).status, 401);
  const on = await createFromEnv({ ...base, PORTAL_OPEN_ACCESS: 'sim' });
  const r = await on.handle(new Request('http://t/api/overview'));
  assert.equal(r.status, 200);
  const sess = await (await on.handle(new Request('http://t/api/session'))).json();
  assert.equal(sess.user.role, 'ADMINISTRADOR');
});
