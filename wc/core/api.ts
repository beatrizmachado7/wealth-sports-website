/** API do Wealth Control. Funções (Request) => Response, partilhadas pelo servidor de desenvolvimento e pela futura função Netlify. */
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { readCollection, isPublished } from './content.ts';
import { PAGES, pageDef, profilePage } from './registry.ts';
import { createHash } from 'node:crypto';
import { validate, emptyState, visualCss, MEDIA_FILE, type VisualState } from './visual.ts';
import { validateDesign, emptyDesign, designCss, type DesignState } from './design.ts';
import { readdirSync, copyFileSync } from 'node:fs';
import * as people from './people.ts';
import * as clubs from './clubs.ts';
import * as data from './data.ts';
import * as hl from './highlights.ts';
import { POSITIONS } from '../../src/data/positions.ts';
import { COUNTRIES } from '../../src/data/countries.ts';

const ROOT = process.env.WC_CONTENT_ROOT || process.cwd();
const publishedFile = (page: string) => join(ROOT, 'src/content/visual', `${page}.json`);
const designPub = () => join(ROOT, 'src/content/visual/design.json');
const designDraft = () => join(ROOT, '.wc-data/drafts/design.json');
const fontDraftDir = () => join(ROOT, '.wc-data/fonts');
const fontPubDir = () => join(ROOT, 'public/fonts/custom');
const mediaDraftDir = () => join(ROOT, '.wc-data/media');
const mediaPubDir = () => join(ROOT, 'public/media');
const draftFile = (page: string) => join(ROOT, '.wc-data/drafts', `${page}.json`);
const readJson = (f: string) => JSON.parse(readFileSync(f, 'utf8'));

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

export function overview() {
  const athletes = readCollection('atletas');
  const coaches = readCollection('treinadores');
  const news = readCollection('noticias');
  const publishedAthletes = athletes.filter(isPublished);
  const highlights = publishedAthletes.reduce((n, a) => n + (Array.isArray(a.highlights) ? a.highlights.filter((h: any) => h.published !== false).length : 0), 0);
  const needsUpdate = publishedAthletes.filter((a) => (a.status ?? 'validar') === 'validar');
  return {
    metrics: {
      athletes: publishedAthletes.length,
      coaches: coaches.filter(isPublished).length,
      news: news.filter(isPublished).length,
      highlights,
      drafts: athletes.filter((a) => a.published === false && !a.archived).length + coaches.filter((c) => c.published === false && !c.archived).length + news.filter((n) => n.published === false && !n.archived).length,
      needsUpdate: needsUpdate.length,
      pendingPublication: 0,
    },
    needsUpdate: needsUpdate.slice(0, 8).map((a) => ({ id: a._id, name: a.name, club: a.club || '' })),
    activity: [] as { at: string; who: string; what: string }[],
  };
}

export async function handle(req: Request): Promise<Response> {
  const path = new URL(req.url).pathname.replace(/^\/__wc\/api|^\/api/, '');
  if (req.method === 'GET' && path === '/overview') return json(overview());
  if (req.method === 'GET' && path === '/pages') {
    const fixed = Object.entries(PAGES).map(([id, p]) => ({ id, label: p.label, route: p.route, registry: p.registry }));
    const profiles = (coll: string, prefix: string, group: string) => readCollection(coll).filter(isPublished).sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt')).flatMap((r) => { const p = profilePage(`${prefix}-${r._id}`, String(r.name ?? r._id)); return p ? [{ id: `${prefix}-${r._id}`, label: p.label, route: p.route, registry: p.registry, group }] : []; });
    return json([...fixed, ...profiles('atletas', 'atleta', 'Perfis de atletas'), ...profiles('treinadores', 'treinador', 'Perfis de treinadores')]);
  }
  /** «Publicar» do editor: publica de uma só vez tudo o que está guardado como rascunho (páginas, estilos globais, redes sociais do rodapé). Fichas de atletas/treinadores/notícias têm o seu próprio botão e ficam de fora. */
  if (path === '/publish-all' && req.method === 'POST') {
    const origin = new URL(req.url).origin, base = `${origin}${new URL(req.url).pathname.replace(/\/publish-all$/, '')}`;
    const post = (p: string) => handle(new Request(base + p, { method: 'POST', headers: req.headers }));
    const done: string[] = [];
    const dir = join(ROOT, '.wc-data/drafts');
    const ids = existsSync(dir) ? readdirSync(dir).filter((f) => /^[a-z0-9-]+\.json$/.test(f)).map((f) => f.slice(0, -5)).filter((id) => id !== 'design') : [];
    for (const id of ids) { const r = await post(`/visual/${id}/publish`); if (r.ok) done.push(id); else if (r.status !== 409) return r; }
    if (existsSync(designDraft())) { const r = await post('/design/publish'); if (r.ok) done.push('design'); else if (r.status !== 409) return r; }
    for (const did of ['social'] as const) if (data.view(did).draft) { const r = await post(`/data/${did}/publish`); if (r.ok) done.push(did); else if (r.status !== 409) return r; }
    if (!done.length) return json({ error: 'Não há nada por publicar.' }, 409);
    return json({ ok: true, published: done });
  }
  const m = path.match(/^\/visual\/([a-z0-9-]+)(\/draft|\/publish)?$/);
  if (m) {
    const page = pageDef(m[1]);
    if (page && !PAGES[m[1]] && m[1] !== 'shell') { const pm = m[1].match(/^(atleta|treinador)-(.+)$/)!; if (!readCollection(pm[1] === 'atleta' ? 'atletas' : 'treinadores').some((r) => r._id === pm[2])) return json({ error: 'Perfil desconhecido' }, 404); }
    if (!page) return json({ error: 'Página desconhecida' }, 404);
    const id = m[1];
    const published: VisualState = existsSync(publishedFile(id)) ? readJson(publishedFile(id)) : emptyState(id);
    const draft: VisualState | null = existsSync(draftFile(id)) ? readJson(draftFile(id)) : null;
    if (req.method === 'GET' && !m[2]) return json({ published, draft, registry: page.registry });
    if (req.method === 'PUT' && m[2] === '/draft') {
      let state: VisualState;
      try { const raw: any = await req.json(); if (raw?.page !== id) return json({ error: 'O rascunho pertence a outra página: recarrega o editor.' }, 409); state = validate(raw, page.registry); } catch (e) { return json({ error: (e as Error).message }, 400); }
      mkdirSync(join(ROOT, '.wc-data/drafts'), { recursive: true });
      writeFileSync(draftFile(id), JSON.stringify(state, null, 2));
      return json({ ok: true, savedAt: new Date().toISOString() });
    }
    if (req.method === 'DELETE' && m[2] === '/draft') { if (existsSync(draftFile(id))) rmSync(draftFile(id)); return json({ ok: true }); }
    /** Publicação local (Fase 03): grava no conteúdo do repositório local. A publicação real (GitHub + Netlify) é a Fase 06. */
    if (req.method === 'POST' && m[2] === '/publish') {
      if (!draft) return json({ error: 'Não há rascunho para publicar' }, 409);
      mkdirSync(mediaPubDir(), { recursive: true });
      for (const im of Object.values(draft.images ?? {})) { const src = join(mediaDraftDir(), im.file); if (existsSync(src)) copyFileSync(src, join(mediaPubDir(), im.file)); else if (!existsSync(join(mediaPubDir(), im.file))) return json({ error: 'Fotografia em falta: ' + im.file }, 409); }
      writeFileSync(publishedFile(id), JSON.stringify(draft, null, 2) + '\n');
      rmSync(draftFile(id));
      return json({ ok: true, css: visualCss(draft, page.registry) });
    }
  }
  /* ---------- Fotografias (Fase 03.2) ---------- */
  if (path === '/media' && req.method === 'POST') {
    let b: any; try { b = await req.json(); } catch { return json({ error: 'Pedido inválido' }, 400); }
    const buf = Buffer.from(String(b?.data ?? ''), 'base64');
    if (buf.length < 500 || buf.length > 8_000_000) return json({ error: 'A fotografia deve ter entre 1 KB e 8 MB.' }, 400);
    const okType = (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) || buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' || (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP');
    if (!okType) return json({ error: 'Formato não aceite: use JPEG, PNG ou WebP verdadeiros.' }, 400);
    try {
      const sharp = (await import('sharp')).default;
      const out = await sharp(buf, { limitInputPixels: 80_000_000 }).rotate().resize({ width: 2800, withoutEnlargement: true }).webp({ quality: 90, smartSubsample: true }).toBuffer();
      const file = `m-${createHash('sha1').update(out).digest('hex').slice(0, 12)}.webp`;
      mkdirSync(mediaDraftDir(), { recursive: true }); writeFileSync(join(mediaDraftDir(), file), out);
      return json({ file, bytes: out.length });
    } catch { return json({ error: 'Não foi possível processar a imagem (ficheiro corrompido).' }, 400); }
  }
  const mm = path.match(/^\/media\/(m-[a-f0-9]{10,16}\.webp)$/);
  if (mm && req.method === 'GET' && MEDIA_FILE.test(mm[1])) {
    const f = [join(mediaDraftDir(), mm[1]), join(mediaPubDir(), mm[1])].find((x) => existsSync(x));
    if (!f) return json({ error: 'Não encontrado' }, 404);
    return new Response(readFileSync(f), { headers: { 'content-type': 'image/webp', 'cache-control': 'no-store' } });
  }

  /* ---------- Dados globais, traduções, biblioteca (Fase 05) ---------- */
  const dm = path.match(/^\/data\/(partners|site|social)(\/draft|\/publish)?$/);
  if (dm) {
    const did = dm[1] as data.DataId;
    if (!dm[2] && req.method === 'GET') return json(data.view(did));
    if (dm[2] === '/draft' && req.method === 'PUT') { try { data.saveDataDraft(did, await req.json()); return json({ ok: true }); } catch (e) { return json({ error: (e as Error).message }, 400); } }
    if (dm[2] === '/draft' && req.method === 'DELETE') { data.discardDataDraft(did); return json({ ok: true }); }
    if (dm[2] === '/publish' && req.method === 'POST') { const r = data.publishData(did); return json(r, r.status); }
  }
  if (path === '/translations' && req.method === 'GET') return json({ gaps: data.translationGaps(readCollection) });
  if (path === '/library' && req.method === 'GET') return json({ groups: data.mediaLibrary() });
  if (path === '/library/file' && req.method === 'GET') {
    const u = new URL(req.url); const dir = u.searchParams.get('dir') ?? '', name = u.searchParams.get('name') ?? '';
    const g = data.mediaLibrary().find((x) => x.dir === dir);
    if (!g || !g.files.includes(name)) return json({ error: 'Não encontrado' }, 404);
    const ext = name.split('.').pop()!.toLowerCase();
    return new Response(readFileSync(join(ROOT, dir, name)), { headers: { 'content-type': ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/' + ext, 'cache-control': 'no-store' } });
  }
  /* ---------- Atletas e treinadores (Fase 04) ---------- */
  if (path === '/people/options' && req.method === 'GET') return json({ positions: POSITIONS.map((p) => p.pt), countries: Object.values(COUNTRIES).map((c) => ({ code: c.code, pt: c.pt })), clubs: clubs.listClubs().map((c) => c.name) });
  if (path === '/people/ordem' && req.method === 'GET') return json({ items: people.orderView() });
  if (path === '/people/ordem/publish' && req.method === 'POST') { try { return json({ ok: true, ordem: people.publishOrder(await req.json()) }); } catch (e) { return json({ error: (e as Error).message }, 409); } }
  const pm = path.match(/^\/people\/(atletas|treinadores|noticias|equipa)(?:\/([a-z0-9-]+)(\/draft|\/publish|\/archive|\/restore|\/remove|\/photo-file|\/perfil-file)?)?$/);
  if (pm) {
    const kind = pm[1] as people.Kind, id = pm[2], act = pm[3];
    if (!id && req.method === 'GET') return json({ items: people.listIds(kind).map((i) => people.personView(kind, i)).sort((a, b) => a.name.localeCompare(b.name, 'pt')) });
    if (id && !people.ID_RE.test(id)) return json({ error: 'Identificador inválido' }, 400);
    if (id && !act && req.method === 'GET') {
      const published = people.readPublished(kind, id), draft = people.readDraft(kind, id);
      return json({ id, kind, published, draft, options: { positions: POSITIONS.map((p) => p.pt), countries: Object.values(COUNTRIES).map((c) => ({ code: c.code, pt: c.pt })), clubs: clubs.listClubs().map((c) => c.name) } }, published || draft ? 200 : 404);
    }
    if (id && act === '/draft' && req.method === 'PUT') {
      try { const d = people.saveDraft(kind, id, await req.json()); return json({ ok: true, savedAt: d.savedAt }); } catch (e) { return json({ error: (e as Error).message }, 400); }
    }
    if (id && act === '/draft' && req.method === 'DELETE') { people.discardDraft(kind, id); return json({ ok: true }); }
    if (id && act === '/publish' && req.method === 'POST') {
      let b: any = {}; try { b = await req.json(); } catch {}
      const r = people.publishDraft(kind, id, { confirmMinor: b?.confirmMinor === true });
      return json(r, r.status);
    }
    if (id && (act === '/archive' || act === '/restore') && req.method === 'POST') return people.setArchived(kind, id, act === '/archive') ? json({ ok: true }) : json({ error: 'Só se arquiva conteúdo já publicado no repositório. Um rascunho novo pode ser descartado.' }, 409);
    if (id && act === '/remove' && req.method === 'POST') { let bd: any = {}; try { bd = await req.json(); } catch {} const r = people.removePerson(kind, id, bd?.confirm === true); return json(r, r.status); }
    if (id && act === '/perfil-file' && kind === 'atletas' && req.method === 'GET') { const f = people.perfilPath(id); return f ? new Response(readFileSync(f), { headers: { 'content-type': 'image/png', 'cache-control': 'no-store' } }) : json({ error: 'Sem foto de perfil (PNG)' }, 404); }
    if (id && act === '/photo-file' && req.method === 'GET') {
      const f = people.photoPath(kind, id);
      if (!f) return json({ error: 'Sem fotografia' }, 404);
      const ext = f.split('.').pop()!.toLowerCase();
      return new Response(readFileSync(f), { headers: { 'content-type': ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : 'image/webp', 'cache-control': 'no-store' } });
    }
  }
  const pdm = path.match(/^\/people\/photo-draft\/(p-[a-f0-9]{10,16}\.webp)$/);
  if (pdm && req.method === 'GET') { const f = join(people.personPhotoDraftDir(), pdm[1]); return existsSync(f) ? new Response(readFileSync(f), { headers: { 'content-type': 'image/webp', 'cache-control': 'no-store' } }) : json({ error: 'Não encontrado' }, 404); }
  if (path === '/people/perfil-png' && req.method === 'POST') {
    let b: any; try { b = await req.json(); } catch { return json({ error: 'Pedido inválido' }, 400); }
    try { return json(await people.savePerfilPng(Buffer.from(String(b?.data ?? ''), 'base64'))); } catch (e) { return json({ error: (e as Error).message }, 400); }
  }
  if (path === '/people/photo' && req.method === 'POST') {
    let b: any; try { b = await req.json(); } catch { return json({ error: 'Pedido inválido' }, 400); }
    const buf = Buffer.from(String(b?.data ?? ''), 'base64');
    if (buf.length < 500 || buf.length > 8_000_000) return json({ error: 'A fotografia deve ter entre 1 KB e 8 MB.' }, 400);
    const okType = (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) || buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' || (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP');
    if (!okType) return json({ error: 'Formato não aceite: use JPEG, PNG ou WebP verdadeiros.' }, 400);
    try {
      const sharp = (await import('sharp')).default;
      const out = await sharp(buf, { limitInputPixels: 80_000_000 }).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
      const file = `p-${createHash('sha1').update(out).digest('hex').slice(0, 12)}.webp`;
      mkdirSync(people.personPhotoDraftDir(), { recursive: true }); writeFileSync(join(people.personPhotoDraftDir(), file), out);
      return json({ photo: `draft:${file}`, bytes: out.length });
    } catch { return json({ error: 'Não foi possível processar a imagem (ficheiro corrompido).' }, 400); }
  }
  /* ---------- Clubes e emblemas (Fase 04) ---------- */
  if (path === '/clubs' && req.method === 'GET') return json({ items: clubs.listClubs() });
  if (path === '/clubs/logo' && req.method === 'POST') {
    let b: any; try { b = await req.json(); } catch { return json({ error: 'Pedido inválido' }, 400); }
    try { return json({ ok: true, ...(await clubs.saveLogoDraft(b?.name, b?.data)) }); } catch (e) { return json({ error: (e as Error).message }, 400); }
  }
  const cd = path.match(/^\/clubs\/([a-z0-9-]+)$/);
  if (cd && req.method === 'DELETE') { const r = clubs.removeClub(cd[1]); return json(r, r.status); }
  if (path === '/highlights' && req.method === 'GET') return json({ owners: hl.listOwners(), categories: hl.CATEGORIES });
  const hm = path.match(/^\/highlights\/(atletas|treinadores)\/([a-z0-9-]+)$/);
  if (hm && req.method === 'PUT') { try { return json({ ok: true, count: hl.saveHighlights(hm[1] as people.Kind, hm[2], await req.json()) }); } catch (e) { return json({ error: (e as Error).message }, 400); } }
  if (path === '/library/file' && req.method === 'DELETE') { const u = new URL(req.url); const r = data.removeLibraryFile(u.searchParams.get('dir') ?? '', u.searchParams.get('name') ?? ''); return json(r, r.status); }
  if (path === '/library/upload' && req.method === 'POST') {
    let b: any; try { b = await req.json(); } catch { return json({ error: 'Pedido inválido' }, 400); }
    const buf = Buffer.from(String(b?.data ?? ''), 'base64');
    if (buf.length < 500 || buf.length > 8_000_000) return json({ error: 'A fotografia deve ter entre 1 KB e 8 MB.' }, 400);
    const okType = (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) || buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' || (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP');
    if (!okType) return json({ error: 'Formato não aceite: use JPEG, PNG ou WebP verdadeiros.' }, 400);
    try {
      const sharp = (await import('sharp')).default;
      const out = await sharp(buf, { limitInputPixels: 80_000_000 }).rotate().resize({ width: 2200, withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
      const file = `m-${createHash('sha1').update(out).digest('hex').slice(0, 12)}.webp`;
      mkdirSync(mediaPubDir(), { recursive: true }); writeFileSync(join(mediaPubDir(), file), out);
      return json({ file, bytes: out.length });
    } catch { return json({ error: 'Não foi possível processar a imagem (ficheiro corrompido).' }, 400); }
  }
  const cm = path.match(/^\/clubs\/([a-z0-9-]+)\/(logo-file|publish)$/);
  if (cm && clubs.CLUB_ID.test(cm[1])) {
    if (cm[2] === 'logo-file' && req.method === 'GET') {
      const f = clubs.clubLogoPath(cm[1]); if (!f) return json({ error: 'Sem emblema' }, 404);
      const ext = f.split('.').pop()!;
      return new Response(readFileSync(f), { headers: { 'content-type': ext === 'svg' ? 'image/svg+xml' : 'image/' + (ext === 'avif' ? 'avif' : ext), 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'cache-control': 'no-store' } });
    }
    if (cm[2] === 'publish' && req.method === 'POST') {
      const r = await clubs.publishLogo(cm[1]);
      return r === true ? json({ ok: true }) : r === 'conflict' ? json({ error: 'Já existe um emblema neste clube num formato antigo (SVG/AVIF). Substituição manual necessária.' }, 409) : json({ error: 'Não há emblema em rascunho.' }, 409);
    }
  }
  /* Sessão: o login só é implementado no fim do projeto (instrução da cliente). Até lá o admin é local e a sessão é a do administrador. */
  if (path === '/me' && req.method === 'GET') return json({ role: 'administrador', permissions: ['editar-conteudo', 'estilos-globais', 'publicar'], auth: 'pendente (Fase 06)' });
  /* ---------- Estilos globais (Fase 03.1) ---------- */
  if (path === '/design' && req.method === 'GET') {
    const published: DesignState = existsSync(designPub()) ? validateDesign(readJson(designPub())) : emptyDesign();
    const draft: DesignState | null = existsSync(designDraft()) ? validateDesign(readJson(designDraft())) : null;
    return json({ published, draft });
  }
  if (path === '/design/draft' && req.method === 'PUT') {
    let d: DesignState; try { d = validateDesign(await req.json()); } catch (e) { return json({ error: (e as Error).message }, 400); }
    mkdirSync(join(ROOT, '.wc-data/drafts'), { recursive: true });
    writeFileSync(designDraft(), JSON.stringify(d, null, 2));
    return json({ ok: true, css: designCss(d, { fontBase: '/__wc/api/fonts/' }) });
  }
  if (path === '/design/draft' && req.method === 'DELETE') { if (existsSync(designDraft())) rmSync(designDraft()); return json({ ok: true }); }
  if (path === '/design/publish' && req.method === 'POST') {
    if (!existsSync(designDraft())) return json({ error: 'Não há rascunho de estilos globais' }, 409);
    const d = validateDesign(readJson(designDraft()));
    mkdirSync(fontPubDir(), { recursive: true });
    for (const f of d.fonts) { const src = join(fontDraftDir(), f.file!); if (existsSync(src)) copyFileSync(src, join(fontPubDir(), f.file!)); else if (!existsSync(join(fontPubDir(), f.file!))) return json({ error: `Ficheiro de tipo de letra em falta: ${f.label}` }, 409); }
    writeFileSync(designPub(), JSON.stringify(d, null, 2) + '\n'); rmSync(designDraft());
    return json({ ok: true });
  }
  /** Carregar um tipo de letra para o rascunho: valida o formato pelos primeiros bytes (não confia na extensão), limite de tamanho e exige confirmação de direitos de utilização. */
  if (path === '/fonts' && req.method === 'POST') {
    let b: any; try { b = await req.json(); } catch { return json({ error: 'Pedido inválido' }, 400); }
    if (b?.rights !== true) return json({ error: 'É preciso confirmar que tens direitos para usar este tipo de letra no website.' }, 400);
    const label = String(b.label ?? '').replace(/[^\w .-]/g, '').trim().slice(0, 40);
    if (!label) return json({ error: 'Indica um nome para o tipo de letra.' }, 400);
    const buf = Buffer.from(String(b.data ?? ''), 'base64');
    if (buf.length < 1000 || buf.length > 3_500_000) return json({ error: 'O ficheiro deve ter entre 1 KB e 3,5 MB.' }, 400);
    const m4 = buf.subarray(0, 4).toString('latin1');
    const ext = m4 === 'wOF2' ? 'woff2' : m4 === 'wOFF' ? 'woff' : m4 === 'OTTO' ? 'otf' : (m4 === '\u0000\u0001\u0000\u0000' || m4 === 'true') ? 'ttf' : null;
    if (!ext) return json({ error: 'Ficheiro inválido: só são aceites WOFF2, WOFF, OTF e TTF verdadeiros.' }, 400);
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'fonte';
    const id = `c-${slug}-${Date.now().toString(36).slice(-4)}`.slice(0, 40);
    const file = `${id}.${ext}`;
    mkdirSync(fontDraftDir(), { recursive: true }); writeFileSync(join(fontDraftDir(), file), buf);
    return json({ id, label, file, weight: Number(b.weight) || 400, italic: !!b.italic, rights: true });
  }
  const fm = path.match(/^\/fonts\/([a-z0-9-]+\.(woff2|woff|otf|ttf))$/);
  if (fm && req.method === 'GET') {
    const f = [join(fontDraftDir(), fm[1]), join(fontPubDir(), fm[1])].find((x) => existsSync(x));
    if (!f) return json({ error: 'Não encontrado' }, 404);
    return new Response(readFileSync(f), { headers: { 'content-type': 'font/' + fm[2], 'cache-control': 'no-store' } });
  }
  return json({ error: 'Não encontrado' }, 404);
}
