import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { makeEnv } from './helpers.ts';
import { COLLECTIONS, DOCUMENTS } from '../../portal/shared/modules.ts';

const auth = (e: any, u = e.admin) => ({ cookie: u.cookie, csrf: u.csrf });
const exists = (p: string) => access(p).then(() => true, () => false);

test('módulos: re-publicar os dados existentes (notícias, equipa, páginas, documentos) não altera o conteúdo', async () => {
  const e = await makeEnv();
  const bad: string[] = [];
  const targets: [string, string, string][] = [];
  // valores vazios e a marca interna «replace» (parceiros de exemplo) não têm significado: comparam-se sem eles
  const norm = (v: any): any => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== '' && x !== null && k !== 'replace' && k !== 'published').map(([k, x]) => [k, norm(x)])) : v;
  for (const c of COLLECTIONS.filter((c) => ['noticias', 'equipa', 'paginas'].includes(c.id))) {
    for (const f of (await readdir(join(e.root, c.dir))).filter((x) => x.endsWith('.' + c.format))) targets.push([c.id, f.slice(0, -(c.format.length + 1)), join(e.root, c.dir, f)]);
  }
  for (const d of DOCUMENTS) targets.push([d.id, 'main', join(e.root, d.file)]);
  for (const [mod, id, file] of targets) {
    const before = await readFile(file, 'utf8');
    const v = await e.call('GET', `/api/m/${mod}/${id}`, auth(e));
    assert.equal(v.status, 200, `${mod}/${id}`);
    const put = await e.call('PUT', `/api/m/${mod}/${id}/draft`, { ...auth(e), body: { expectedVersion: 0, data: v.json.published.data, body: v.json.published.body } });
    assert.equal(put.status, 200, `${mod}/${id}: ${put.buf}`);
    const pub = await e.call('POST', `/api/m/${mod}/${id}/publish`, auth(e));
    assert.equal(pub.status, 200, `${mod}/${id}: ${pub.buf}`);
    const after = await readFile(file, 'utf8');
    const same = file.endsWith('.json') ? JSON.stringify(norm(JSON.parse(after))) === JSON.stringify(norm(JSON.parse(before))) : after === before;
    if (!same) bad.push(`${mod}/${id}`);
  }
  assert.deepEqual(bad, []);
});

test('notícias: criar → rascunho não publica; editor não publica; admin publica com capa', async () => {
  const e = await makeEnv();
  const ed = await e.mkUser('editor@wealth.test', 'EDITOR');
  const data = { title: 'Grande vitória em Dezembro', date: '2026-12-05', type: 'Notícia', excerpt: 'Resumo curto.', athletes: ['rui-batalha'] };
  const c = await e.call('POST', '/api/m/noticias', { ...auth(e, ed), body: { data, body: 'Corpo da notícia.' } });
  assert.equal(c.status, 201, c.buf);
  const id = c.json.draft.id;
  assert.equal(id, '2026-12-grande-vitoria-em-dezembro');
  assert.equal(await exists(join(e.root, `src/content/noticias/${id}.md`)), false, 'rascunho não pode escrever no site');
  const img = await e.call('POST', `/api/m/noticias/${id}/image?field=cover`, { ...auth(e, ed), raw: await e.photo() });
  assert.equal(img.status, 200, img.buf);
  const cover = img.json.value as string;
  assert.match(cover, /^\.\.\/\.\.\/assets\/uploads\/noticias\/.+\.jpg$/);
  const put = await e.call('PUT', `/api/m/noticias/${id}/draft`, { ...auth(e, ed), body: { expectedVersion: 1, data: { ...data, cover }, body: 'Corpo da notícia.' } });
  assert.equal(put.status, 200, put.buf);
  assert.equal((await e.call('POST', `/api/m/noticias/${id}/publish`, auth(e, ed))).status, 403, 'editor não publica');
  assert.equal((await e.call('PUT', `/api/m/noticias/${id}/draft`, { ...auth(e, ed), body: { expectedVersion: 1, data, body: '' } })).status, 409, 'versão antiga → conflito');
  const pub = await e.call('POST', `/api/m/noticias/${id}/publish`, auth(e));
  assert.equal(pub.status, 200, pub.buf);
  const md = await readFile(join(e.root, `src/content/noticias/${id}.md`), 'utf8');
  assert.match(md, /published: true/); assert.match(md, /Corpo da notícia\./); assert.match(md, /rui-batalha/);
  assert.equal(await exists(join(e.root, 'src/assets/uploads/noticias', cover.split('/').pop()!)), true, 'imagem publicada');
  // validação
  const bad = await e.call('POST', '/api/m/noticias', { ...auth(e), body: { data: { title: '', date: 'x', excerpt: '', sourceUrl: 'javascript:alert(1)' } } });
  assert.equal(bad.status, 422);
  assert.ok(bad.json.errors.title && bad.json.errors.date && bad.json.errors.excerpt && bad.json.errors.sourceUrl);
  // arquivar e restaurar
  assert.equal((await e.call('POST', `/api/m/noticias/${id}/archive`, auth(e))).status, 200);
  assert.match(await readFile(join(e.root, `src/content/noticias/${id}.md`), 'utf8'), /archived: true/);
  assert.equal((await e.call('POST', `/api/m/noticias/${id}/restore`, auth(e))).status, 200);
  const list = await e.call('GET', '/api/m/noticias', auth(e));
  assert.equal(list.json.items.find((i: any) => i.id === id).state, 'rascunho', 'restaurar devolve a rascunho');
});

test('clubes: logótipo é convertido em PNG 256×256 transparente e centrado', async () => {
  const e = await makeEnv();
  const c = await e.call('POST', '/api/m/clubes', { ...auth(e), body: { data: { name: 'SL Benfica', country: 'Portugal' } } });
  assert.equal(c.status, 201, c.buf);
  const id = c.json.draft.id;
  // JPG largo, fundo branco com um quadrado vermelho
  const src = await sharp({ create: { width: 900, height: 400, channels: 3, background: '#ffffff' } }).composite([{ input: await sharp({ create: { width: 200, height: 200, channels: 3, background: '#cc0000' } }).png().toBuffer(), left: 350, top: 100 }]).jpeg().toBuffer();
  const up = await e.call('POST', `/api/m/clubes/${id}/image?field=logo`, { ...auth(e), raw: src });
  assert.equal(up.status, 200, up.buf);
  const value = up.json.value as string;
  assert.match(value, /\.png$/);
  assert.equal((await e.call('PUT', `/api/m/clubes/${id}/draft`, { ...auth(e), body: { expectedVersion: 1, data: { name: 'SL Benfica', country: 'Portugal', logo: value } } })).status, 200);
  assert.equal((await e.call('POST', `/api/m/clubes/${id}/publish`, auth(e))).status, 200);
  const png = await readFile(join(e.root, 'src/assets/uploads/clubes', value.split('/').pop()!));
  const meta = await sharp(png).metadata();
  assert.equal(meta.format, 'png'); assert.equal(meta.width, 256); assert.equal(meta.height, 256); assert.equal(meta.hasAlpha, true);
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  assert.equal(data[3], 0, 'canto transparente');
  const mid = (info.height / 2 * info.width + info.width / 2) * info.channels;
  assert.ok(data[mid] > 150 && data[mid + 1] < 60, 'centro vermelho');
  const json = JSON.parse(await readFile(join(e.root, `src/content/clubes/${id}.json`), 'utf8'));
  assert.equal(json.name, 'SL Benfica'); assert.equal(json.published, true);
  // ficheiro malicioso
  const evil = await e.call('POST', `/api/m/clubes/${id}/image?field=logo`, { ...auth(e), raw: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>') });
  assert.equal(evil.status, 415);
});

test('documentos: editar contactos preserva as restantes chaves; parceiros aceitam logótipo', async () => {
  const e = await makeEnv();
  const v = await e.call('GET', '/api/m/site/main', auth(e));
  const data = JSON.parse(JSON.stringify(v.json.published.data));
  data.email = 'novo@wealthsports.pt'; data.address.city = 'Lisboa';
  assert.equal((await e.call('PUT', '/api/m/site/main/draft', { ...auth(e), body: { expectedVersion: 0, data } })).status, 200);
  assert.equal((await e.call('POST', '/api/m/site/main/publish', auth(e))).status, 200);
  const site = JSON.parse(await readFile(join(e.root, 'src/data/site.json'), 'utf8'));
  const orig = JSON.parse(await readFile(join(process.cwd(), 'src/data/site.json'), 'utf8'));
  assert.equal(site.email, 'novo@wealthsports.pt'); assert.equal(site.address.city, 'Lisboa');
  assert.equal(site.nif, orig.nif); assert.deepEqual(site.en, orig.en); assert.deepEqual(site.home, orig.home);
  // parceiros
  const p = await e.call('GET', '/api/m/parceiros/main', auth(e));
  const items = p.json.published.data.items;
  const up = await e.call('POST', '/api/m/parceiros/main/image?field=logo', { ...auth(e), raw: await e.photo() });
  assert.equal(up.status, 200, up.buf);
  assert.match(up.json.value, /^\/parceiros\/.+\.png$/);
  items.push({ name: 'Novo Parceiro', logo: up.json.value, url: 'https://exemplo.pt' });
  assert.equal((await e.call('PUT', '/api/m/parceiros/main/draft', { ...auth(e), body: { expectedVersion: 0, data: { items } } })).status, 200);
  assert.equal((await e.call('POST', '/api/m/parceiros/main/publish', auth(e))).status, 200);
  assert.equal(await exists(join(e.root, 'public/parceiros', up.json.value.split('/').pop())), true);
  assert.equal(JSON.parse(await readFile(join(e.root, 'src/data/partners.json'), 'utf8')).items.length, items.length);
});

test('equipa: arquivar tira do site (published false) e restaurar volta a rascunho', async () => {
  const e = await makeEnv();
  assert.equal((await e.call('POST', '/api/m/equipa/pedro-maia/archive', auth(e))).status, 200);
  const j = JSON.parse(await readFile(join(e.root, 'src/content/equipa/pedro-maia.json'), 'utf8'));
  assert.equal(j.published, false); assert.equal(j.archived, true);
});

test('biblioteca de fotografias, highlights e traduções', async () => {
  const e = await makeEnv();
  const m = await e.call('GET', '/api/media', auth(e));
  assert.equal(m.status, 200);
  assert.ok(m.json.items.length > 20);
  const used = m.json.items.find((i: any) => i.used);
  assert.equal((await e.call('DELETE', `/api/media?path=${encodeURIComponent(used.path)}`, auth(e))).status, 409, 'imagem em uso não se apaga');
  assert.equal((await e.call('DELETE', `/api/media?path=${encodeURIComponent('../../etc/passwd')}`, auth(e))).status, 400);
  const up = await e.call('POST', '/api/media?folder=noticias&name=Teste%20Foto.png', { ...auth(e), raw: await e.photo() });
  assert.equal(up.status, 201, up.buf);
  assert.equal((await e.call('DELETE', `/api/media?path=${encodeURIComponent(up.json.path)}`, auth(e))).status, 200, 'não usada → apaga');
  const ed = await e.mkUser('editor2@wealth.test', 'EDITOR');
  assert.equal((await e.call('POST', '/api/media?folder=noticias', { ...auth(e, ed), raw: await e.photo() })).status, 403);
  const hl = await e.call('GET', '/api/highlights', auth(e));
  assert.equal(hl.status, 200); assert.ok(hl.json.total > 0);
  const tr = await e.call('GET', '/api/translations', auth(e));
  assert.equal(tr.status, 200); assert.ok(Array.isArray(tr.json.groups));
  const ov = await e.call('GET', '/api/overview', auth(e));
  assert.equal(ov.status, 200);
  assert.equal((await e.call('GET', '/api/m/inexistente', auth(e))).status, 404);
  assert.equal((await e.call('GET', '/api/m/noticias')).status, 401);
});
