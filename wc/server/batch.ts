/**
 * Publicação em lote dos rascunhos de atletas (só atletas; páginas, estilos e redes sociais continuam no «Publicar» do Editor).
 *
 * Uma operação = um commit = uma publicação no Netlify. O lote lê sempre a verdade: rascunhos no armazenamento e fichas no GitHub
 * (nunca a cópia local da função, que pode estar atrasada). Os rascunhos só saem depois de o GitHub confirmar a gravação.
 *
 * Repetições: cada operação tem um número de pedido. Repetir o mesmo pedido devolve o resultado já obtido; um bloqueio comum impede duas
 * publicações em lote ao mesmo tempo, mesmo em instâncias diferentes da função.
 */
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import * as people from '../core/people.ts';
import { pool, type Store } from './store.ts';
import { newVersion, type Workspace } from './workspace.ts';
import { ghClient, gitSha, GhError, type GhConfig, type TreeEntry } from './github.ts';

type User = { name: string; email: string };
type Deps = { store: Store; bundle: string; github?: GhConfig; ws: Workspace; audit: (who: string, what: string, detail?: string, commit?: string) => Promise<void>; budgetMs?: number };
type Front = Record<string, any>;
type Row = { id: string; raw: string; draft: people.PersonDraft | null };

export const MAX_BATCH = 60;
const DRAFT = 'draft:people/atletas/', PHOTO = 'draft:people/photos/', PNG = 'draft:people/perfil/';
const LOCK = 'lote:atletas:bloqueio', OP = 'lote:op:';
const LOCK_MS = 90_000; // mais do que o limite de 60 s da função: um bloqueio abandonado acaba por expirar
const REQ_RE = /^[a-z0-9]{6,12}-[a-z0-9-]{8,40}$/;
const md = (id: string) => `src/content/atletas/${id}.md`;
const h = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 24);
const text = (raw: string) => Buffer.from(raw, 'base64').toString('utf8');
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const visible = (f: Front | null) => !!f && f.published !== false && !f.archived;

/* ---------- comparação rascunho ↔ site ---------- */
const LABELS: Record<string, string> = {
  name: 'Nome', position: 'Posição 1', otherPositions: 'Posições 2 e 3', club: 'Clube', clubUnknown: 'Clube por confirmar', competition: 'Competição', countries: 'Nacionalidades', birthDate: 'Data de nascimento', height: 'Altura (cm)', foot: 'Pé',
  photoAlt: 'Texto alternativo da fotografia', focus: 'Foco da fotografia (computador)', focusMobile: 'Foco da fotografia (telemóvel)', featured: 'Destacado', order: 'Ordem', status: 'Estado editorial', hideFields: 'Campos ocultos no perfil', bioEn: 'Biografia (inglês)', highlights: 'Vídeos (highlights)',
};
const HIDE: Record<string, string> = { birthDate: 'Data de nascimento', height: 'Altura', foot: 'Pé' };
const show = (k: string, v: unknown): string => {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (v === true) return 'Sim'; if (v === false) return '';
  if (k === 'hideFields') return (v as string[]).map((x) => HIDE[x] ?? x).join(', ');
  if (k === 'status') return v === 'confirmado' ? 'Confirmado pelo cliente' : 'Por confirmar';
  if (k === 'birthDate') return String(v).slice(0, 10);
  if (k === 'highlights') return `${(v as unknown[]).length} vídeo(s): ${(v as any[]).map((x) => `${x.title}${x.published === false ? ' (oculto)' : ''}`).join('; ')}`;
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(', ');
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
};
export function diffFields(before: Front | null, bodyBefore: string, after: Front, bodyAfter: string): { label: string; before: string; after: string }[] {
  const out: { label: string; before: string; after: string }[] = []; const b = before ?? {}; const cut = (s: string) => (s.length > 600 ? s.slice(0, 600) + '…' : s);
  const add = (label: string, x: string, y: string) => { if (x !== y) out.push({ label, before: cut(x), after: cut(y) }); };
  const SKIP = new Set(['photo', 'perfilPng', 'published', 'archived', 'semRecorte', 'group', 'links']);
  for (const k of [...new Set([...Object.keys(LABELS), ...Object.keys(b), ...Object.keys(after)])]) {
    if (SKIP.has(k)) continue; const x = show(k, b[k]), y = show(k, after[k]);
    if (x === y && k === 'highlights' && JSON.stringify(b[k] ?? []) !== JSON.stringify(after[k] ?? [])) { out.push({ label: LABELS[k], before: cut(x), after: `${cut(y)} (dados dos vídeos alterados)` }); continue; }
    add(LABELS[k] ?? k, x, y);
  }
  for (const [k, l] of [['transfermarkt', 'Transfermarkt'], ['zerozero', 'zerozero'], ['instagram', 'Instagram']]) add(l, String(b.links?.[k] ?? ''), String(after.links?.[k] ?? ''));
  add('Biografia (português)', bodyBefore.trim(), bodyAfter.trim());
  return out;
}

export function createBatch(d: Deps) {
  const gh = d.github ? ghClient(d.github) : null;
  const pendingKeys = async () => (await d.store.list(DRAFT)).filter((k) => k.endsWith('.json') && people.ID_RE.test(k.slice(DRAFT.length, -5)));

  async function readRows(ids?: string[]): Promise<Row[]> {
    const keys = ids ? ids.map((i) => `${DRAFT}${i}.json`) : await pendingKeys();
    const rows = await pool(keys, 10, async (k) => { const raw = await d.store.get(k); if (raw === null) return null; let draft: people.PersonDraft | null = null; try { const j = JSON.parse(text(raw)); if (j && typeof j.front === 'object' && j.front) draft = people.comLinks({ ...j, body: String(j.body ?? '') }); } catch { /* rascunho ilegível: aparece como problema */ } return { id: k.slice(DRAFT.length, -5), raw, draft }; });
    return rows.filter((x): x is Row => x !== null);
  }
  /** Ficha publicada tal como está agora no GitHub (o pacote da função serve de atalho quando é igual). */
  async function published(id: string, files: Map<string, string>): Promise<{ sha: string; front: Front; body: string } | null> {
    const sha = files.get(md(id)); if (!sha) return null;
    const f = join(d.bundle, md(id)); const local = existsSync(f) ? readFileSync(f) : null;
    const t = local && gitSha(local) === sha ? local.toString('utf8') : await gh!.readText(sha);
    return { sha, ...people.comLinks(people.splitMd(t)) };
  }
  async function images() { const [a, b] = await Promise.all([d.store.list(PHOTO), d.store.list(PNG)]); return new Set([...a, ...b]); }
  const repoPath = (rel: unknown) => { const m = String(rel ?? '').match(/^\.\.\/\.\.\/(assets\/[\w./-]+)$/); return m && !m[1].includes('..') ? `src/${m[1]}` : null; };

  type Checked = { row: Row; name: string; pub: Awaited<ReturnType<typeof published>>; rev: string; error?: string; code?: string; minor: boolean; plan?: people.PublishPlan };
  async function check(row: Row, files: Map<string, string>, imgs: Set<string>, confirmMinor: boolean): Promise<Checked> {
    const { id, draft } = row; const pub = await published(id, files);
    const base = { row, pub, name: String(draft?.front.name ?? pub?.front.name ?? id) };
    if (!draft) return { ...base, rev: h(row.raw), minor: false, error: 'O rascunho guardado não se consegue ler. Abre a ficha e guarda-a de novo.' };
    const f = draft.front; const has: people.PersonFiles = { draftPhoto: (n) => imgs.has(PHOTO + n), draftPng: (n) => imgs.has(PNG + n), publishedPng: (n) => files.has(`src/assets/uploads/perfil/${n}`) };
    const names = [f.photo, f.perfilPng].map((v) => String(v ?? '')).filter((v) => v.startsWith('draft:')).map((v) => v.slice(6));
    const rev = h([row.raw, pub?.sha ?? 'nova', ...names.map((n) => `${n}:${imgs.has(PHOTO + n) || imgs.has(PNG + n)}`)].join('|'));
    const age = people.ageOf(f.birthDate); const minor = age != null && age < 18 && f.published !== false;
    const out = { ...base, rev, minor };
    if (!pub && !draft.isNew) return { ...out, error: 'Esta ficha já não existe no site (foi removida). Descarta o rascunho, ou publica-a pela própria ficha se a quiseres de volta.' };
    for (const [v, what] of [[f.photo, 'fotografia'], [f.perfilPng, 'foto de perfil (PNG)']]) { const p = repoPath(v); if (p && !files.has(p)) return { ...out, error: `A ${what} deste rascunho já não existe no site. Abre a ficha e carrega-a de novo.` }; }
    // mesma validação do «Publicar» individual, aplicada ao que ficou guardado (apanha rascunhos antigos que já não cumprem as regras)
    try { people.validatePerson('atletas', { ...f, body: draft.body }, { ...f }, pub?.front ?? null, has); } catch (e) { return { ...out, error: (e as Error).message }; }
    const r = people.planPublication('atletas', id, draft, pub?.front ?? null, { confirmMinor }, has);
    return r.plan ? { ...out, plan: r.plan } : { ...out, error: r.error, code: r.code };
  }

  const need = () => (gh ? null : json({ error: 'A publicação real não está configurada (GITHUB_TOKEN, GITHUB_REPO).' }, 503));

  /* ---------- 1. contagem e revisão (não alteram nada) ---------- */
  async function count() { return json({ count: (await pendingKeys()).length }); }

  async function review() {
    const rows = await readRows(); if (!rows.length) return json({ items: [] });
    const no = need(); if (no) return no;
    let head; try { head = await gh!.head(); } catch (e) { return json({ error: `Não foi possível ler o estado do site no GitHub. Tenta de novo dentro de momentos. (${(e as Error).message})` }, 502); }
    const imgs = await images();
    const items = await pool(rows, 8, async (row) => {
      const c = await check(row, head.files, imgs, true); const a = row.draft?.front ?? {}; const b = c.pub?.front ?? null;
      const photo = (k: 'photo' | 'perfilPng') => { const x = b?.[k] ? 'site' : '', y = a[k] ? 'rascunho' : ''; const changed = String(a[k] ?? '') !== String(b?.[k] ?? ''); return { changed: !!row.draft && changed, before: !!x, after: !!y, kind: !changed ? '' : !x ? 'Nova' : !y ? 'Removida' : 'Substituída' }; };
      let changedAfter: boolean | null = false;
      if (c.pub && row.draft) { if (!row.draft.savedAt) changedAfter = null; else try { changedAfter = await gh!.changedSince(md(row.id), row.draft.savedAt); } catch { changedAfter = null; } }
      const fields = row.draft ? diffFields(b, c.pub?.body ?? '', a, row.draft.body) : [];
      const was = visible(b), will = visible(a), p1 = photo('photo'), p2 = photo('perfilPng');
      return {
        id: row.id, name: c.name, club: String(a.club ?? ''), isNew: !c.pub, savedAt: row.draft?.savedAt ?? null, rev: c.rev, photo: p1, perfil: p2, fields,
        visibility: { before: was, after: will, change: was === will ? '' : will ? 'mostrar' : 'esconder' },
        minor: c.minor, changedAfter, noChanges: !!row.draft && !fields.length && !p1.changed && !p2.changed && was === will && !!c.pub, error: c.error ?? null,
      };
    });
    return json({ items: items.sort((x, y) => x.name.localeCompare(y.name, 'pt')), max: MAX_BATCH });
  }

  /** Miniatura de uma fotografia (uma por pedido, pequena): a proposta vem do rascunho; a atual, da ficha publicada. */
  async function thumb(u: URL) {
    const id = u.searchParams.get('id') ?? '', key = u.searchParams.get('foto') === 'perfil' ? 'perfilPng' : 'photo'; if (!people.ID_RE.test(id)) return json({ error: 'Pedido inválido' }, 400);
    let buf: Buffer | null = null; const site = (rel: unknown) => { const p = repoPath(rel); if (!p) return null; const f = resolve(d.bundle, p); return f.startsWith(resolve(d.bundle, 'src/assets') + sep) && existsSync(f) ? readFileSync(f) : null; };
    if (u.searchParams.get('lado') === 'proposta') {
      const [row] = await readRows([id]); const v = String(row?.draft?.front[key] ?? ''); const m = v.match(key === 'photo' ? /^draft:(p-[a-f0-9]{10,16}\.webp)$/ : /^draft:(c-[a-f0-9]{12}\.png)$/);
      if (m) { const raw = await d.store.get((key === 'photo' ? PHOTO : PNG) + m[1]); buf = raw === null ? null : Buffer.from(raw, 'base64'); } else buf = site(v);
    } else { const f = join(d.bundle, md(id)); buf = existsSync(f) ? site(people.splitMd(readFileSync(f, 'utf8')).front[key]) : null; }
    if (!buf) return json({ error: 'Sem fotografia' }, 404);
    try { const sharp = (await import('sharp')).default; const out = await sharp(buf).rotate().resize({ width: 240, height: 320, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer(); return new Response(new Uint8Array(out), { headers: { 'content-type': 'image/webp', 'cache-control': 'private, max-age=300' } }); } catch { return json({ error: 'Imagem ilegível' }, 422); }
  }

  /* ---------- 2. publicação ---------- */
  type Op = { state: 'a-enviar' | 'a-gravar' | 'feito'; hash: string; by: string; at: string; uploads: Record<string, string>; commit?: string; files?: { path: string; sha: string }[]; clean?: { id: string; hash: string }[]; pngs?: string[]; names?: string[]; result?: any };
  const saveOp = (id: string, op: Op) => d.store.set(OP + id, JSON.stringify(op));

  /** Apaga só os rascunhos publicados que continuam iguais ao que foi gravado; edições mais recentes ficam. */
  async function finish(reqId: string, op: Op) {
    const kept: string[] = []; const names = op.names ?? [];
    await pool(op.clean ?? [], 8, async (c) => { const raw = await d.store.get(`${DRAFT}${c.id}.json`); if (raw === null) return; if (h(raw) !== c.hash) { kept.push(c.id); return; } await d.store.del(`${DRAFT}${c.id}.json`); });
    if (op.pngs?.length) { const used = new Set((await readRows()).map((r) => String(r.draft?.front.perfilPng ?? ''))); for (const p of op.pngs) if (!used.has(`draft:${p}`)) await d.store.del(PNG + p); }
    await d.store.set('drafts:version', newVersion());
    op.state = 'feito'; op.result = { ok: true, count: names.length, names, kept, ...(op.commit ? { committed: { sha: op.commit, url: gh!.url(op.commit), files: op.files?.length ?? 0 } } : { noChanges: true }) };
    await saveOp(reqId, op);
    // registos de pedidos com mais de 7 dias já não servem para nada (o número do pedido começa pela data)
    try { for (const k of await d.store.list(OP)) { const at = parseInt(k.slice(OP.length).split('-')[0], 36); if (at && at < Date.now() - 7 * 86_400_000) await d.store.del(k); } } catch { /* fica para a próxima */ }
    return op.result;
  }

  async function publish(req: Request, user: User): Promise<Response> {
    const no = need(); if (no) return no; const g = gh!; const t0 = Date.now(); const budget = d.budgetMs ?? 35_000;
    let b: any; try { b = await req.json(); } catch { return json({ error: 'Pedido inválido.' }, 400); }
    const reqId = String(b?.requestId ?? ''); const items: { id: string; rev: string }[] = Array.isArray(b?.items) ? b.items.map((x: any) => ({ id: String(x?.id ?? ''), rev: String(x?.rev ?? '') })) : [];
    if (!REQ_RE.test(reqId) || items.some((x) => !people.ID_RE.test(x.id) || !x.rev) || new Set(items.map((x) => x.id)).size !== items.length) return json({ error: 'Pedido inválido.' }, 400);
    if (!items.length) return json({ error: 'Seleciona pelo menos um atleta.' }, 400);
    if (items.length > MAX_BATCH) return json({ error: `No máximo ${MAX_BATCH} atletas de cada vez.` }, 400);
    items.sort((x, y) => x.id.localeCompare(y.id));
    const minors = new Set<string>(Array.isArray(b.confirmMinors) ? b.confirmMinors.map(String) : []), shows = new Set<string>(Array.isArray(b.confirmVisible) ? b.confirmVisible.map(String) : []);
    const hash = h(JSON.stringify(items));

    // bloqueio comum a todas as instâncias da função
    const token = randomBytes(8).toString('hex'); const lock = JSON.stringify({ token, until: Date.now() + LOCK_MS });
    if (!(await d.store.setNew(LOCK, lock))) {
      let cur: any = null; try { cur = JSON.parse((await d.store.get(LOCK)) ?? 'null'); } catch { /* bloqueio ilegível: trata-se como expirado */ }
      if (cur && cur.until > Date.now()) return json({ error: 'Já há uma publicação de atletas em curso. Espera um momento.', code: 'em-curso' }, 409);
      await d.store.del(LOCK); if (!(await d.store.setNew(LOCK, lock))) return json({ error: 'Já há uma publicação de atletas em curso. Espera um momento.', code: 'em-curso' }, 409);
    }
    try {
      let op: Op | null = null; try { op = JSON.parse((await d.store.get(OP + reqId)) ?? 'null'); } catch { /* recomeça */ }
      if (op && op.hash !== hash) return json({ error: 'Este pedido já foi usado para outra seleção. Abre a revisão de novo.' }, 409);
      if (op?.state === 'feito') return json({ ...op.result, repeated: true });
      // resposta perdida a meio: se o commit já está no ramo, só falta arrumar os rascunhos
      if (op?.state === 'a-gravar' && op.commit && (await g.isOnBranch(op.commit))) return json({ ...(await finish(reqId, op)), repeated: true });
      op = { state: 'a-enviar', hash, by: user.email, at: new Date().toISOString(), uploads: op?.uploads ?? {} };

      /* validação de todas as fichas em conjunto; um problema numa trava o lote inteiro */
      let head = await g.head(); const rows = new Map((await readRows(items.map((x) => x.id))).map((r) => [r.id, r])); const imgs = await images();
      const problems: { id: string; name: string; error: string; code: string }[] = []; const ready: Checked[] = [];
      for (const c of await pool(items, 8, async (it) => ({ it, r: rows.get(it.id) ? await check(rows.get(it.id)!, head.files, imgs, minors.has(it.id)) : null }))) {
        const bad = (error: string, code: string) => problems.push({ id: c.it.id, name: c.r?.name ?? c.it.id, error, code });
        if (!c.r) bad('Já não há rascunho desta ficha (foi publicado ou descartado entretanto).', 'desatualizada');
        else if (c.r.rev !== c.it.rev) bad('A ficha foi alterada depois da revisão. Revê-a de novo antes de publicar.', 'desatualizada');
        else if (!c.r.plan) bad(c.r.error ?? 'Não é possível publicar esta ficha.', c.r.code ?? 'invalida');
        else if (visible(c.r.row.draft!.front) && !visible(c.r.pub?.front ?? null) && !shows.has(c.it.id)) bad(`Esta ficha ${c.r.pub ? 'está oculta' : 'é nova'} e ia passar a aparecer no site. É preciso confirmar.`, 'visivel-confirmar');
        else ready.push(c.r);
      }
      if (problems.length) { await d.audit(user.email, 'Lote de atletas não publicado', problems.map((p) => `${p.name}: ${p.error}`).join(' | ').slice(0, 500)); return json({ error: `Nada foi publicado: ${problems.length === 1 ? 'há 1 ficha' : `há ${problems.length} fichas`} por resolver. Os rascunhos continuam guardados.`, code: 'problemas', problems }, 409); }

      /* imagens: uma a uma a partir do armazenamento, nunca todas em memória. Se o tempo não chegar, o painel continua o mesmo pedido. */
      const files: { path: string; content: Buffer }[] = []; const pics: { key: string; path: string }[] = []; const remove: string[] = [];
      for (const c of ready) {
        files.push({ path: md(c.row.id), content: Buffer.from(people.serialize('atletas', c.plan!.front, c.plan!.body)) });
        if (c.plan!.photo) pics.push({ key: PHOTO + c.plan!.photo.draft, path: c.plan!.photo.path }); if (c.plan!.png) pics.push({ key: PNG + c.plan!.png.draft, path: c.plan!.png.path });
        if (c.plan!.removePng) remove.push(c.plan!.removePng);
      }
      const todo = [...new Set(pics.map((x) => x.key))].filter((k) => !op!.uploads[k]); let late = false;
      try {
        await pool(todo, 4, async (key) => {
          if (Date.now() - t0 > budget) { late = true; return; }
          const raw = await d.store.get(key); if (raw === null) throw new Error('uma fotografia do rascunho desapareceu do armazenamento');
          const sha = gitSha(Buffer.from(raw, 'base64')); if (![...head.files.values()].includes(sha)) { let got = ''; for (let i = 0; ; i++) try { got = await g.uploadBase64(raw); break; } catch (e) { if (i || (e instanceof GhError && e.status < 500)) throw e; } if (got !== sha) throw new Error('uma fotografia chegou alterada ao GitHub'); }
          op!.uploads[key] = sha;
        });
      } finally { await saveOp(reqId, op); }
      if (late) return json({ state: 'a-enviar', done: pics.filter((x) => op!.uploads[x.key]).length, total: pics.length }, 202);

      op.clean = ready.map((c) => ({ id: c.row.id, hash: h(c.row.raw) })); op.names = ready.map((c) => c.name); op.pngs = ready.flatMap((c) => (c.plan!.png ? [c.plan!.png.draft] : []));
      const touched = ready.map((c) => ({ path: md(c.row.id), sha: c.pub?.sha }));
      const target = [...files.map((f) => ({ path: f.path, sha: gitSha(f.content) })), ...pics.map((x) => ({ path: x.path, sha: op!.uploads[x.key] }))];

      /* um único commit; só se repete se o ramo tiver avançado por outra razão (e as fichas do lote não tiverem mudado) */
      for (let attempt = 0; ; attempt++) {
        if (attempt) {
          head = await g.head(); const moved = touched.filter((t) => head.files.get(t.path) !== t.sha);
          if (moved.length) return json({ error: 'Nada foi publicado: há fichas alteradas no site entretanto. Os rascunhos continuam guardados.', code: 'problemas', problems: ready.filter((c) => moved.some((m) => m.path === md(c.row.id))).map((c) => ({ id: c.row.id, name: c.name, error: 'A ficha foi alterada no site durante a publicação. Revê-a de novo.', code: 'desatualizada' })) }, 409);
        }
        const tree: TreeEntry[] = [
          ...files.filter((f) => head.files.get(f.path) !== gitSha(f.content)).map((f) => ({ path: f.path, mode: '100644' as const, type: 'blob' as const, content: f.content.toString('utf8') })),
          ...pics.filter((x) => head.files.get(x.path) !== op!.uploads[x.key]).map((x) => ({ path: x.path, mode: '100644' as const, type: 'blob' as const, sha: op!.uploads[x.key] })),
          ...remove.filter((p) => head.files.has(p)).map((p) => ({ path: p, mode: '100644' as const, type: 'blob' as const, sha: null })),
        ];
        if (!tree.length) { op.files = []; delete op.commit; return json(await finish(reqId, op)); }
        const n = ready.length; const commit = await g.prepareCommit(head, tree, `Wealth Control: ${n} atleta(s) em lote (${op.names.slice(0, 3).join(', ')}${n > 3 ? '…' : ''})\n\n${ready.map((c) => `- ${c.name}`).join('\n')}\n\nPublicado por ${user.name} <${user.email}> através do painel.\nPedido: ${reqId}`, user);
        op.state = 'a-gravar'; op.commit = commit; op.files = target; await saveOp(reqId, op); // a partir daqui, um reenvio consegue saber se isto chegou ao fim
        try { await g.moveBranch(commit); } catch (e) {
          const refused = e instanceof GhError && (e.status === 409 || e.status === 422);
          if (refused && attempt < 3) continue;
          if (refused || !(await g.isOnBranch(commit))) throw e;
        }
        break;
      }
      await d.audit(user.email, 'Publicado (lote de atletas)', `${ready.length} atleta(s), ${op.files!.length} ficheiro(s): ${op.names.join(', ')}`.slice(0, 800), op.commit);
      try { d.ws.adopt([...files, ...remove.map((p) => ({ path: p, content: null }))]); await adoptImages(pics, t0); } catch { /* só conforto: a próxima versão do painel já traz as fichas novas */ }
      let result: any; try { result = await finish(reqId, op); } catch { result = { ok: true, count: ready.length, names: op.names, kept: [], pendingCleanup: true, committed: { sha: op.commit, url: g.url(op.commit!), files: op.files!.length } }; }
      return json(result);
    } catch (e) {
      await d.audit(user.email, 'Falha ao publicar lote de atletas', (e as Error).message).catch(() => {});
      return json({ error: `Não foi possível confirmar a publicação no GitHub. Os rascunhos continuam guardados: tenta de novo, sem risco de publicar duas vezes. (${(e as Error).message})`, code: 'github' }, 502);
    } finally { try { if (JSON.parse((await d.store.get(LOCK)) ?? 'null')?.token === token) await d.store.del(LOCK); } catch { /* expira sozinho */ } }
  }
  /** Fotografias acabadas de publicar, para esta instância as mostrar já; se o tempo apertar, ficam para a próxima versão do painel. */
  async function adoptImages(pics: { key: string; path: string }[], t0: number) {
    if (!d.ws.baseline.size) return;
    await pool(pics, 4, async (x) => { if (Date.now() - t0 > 42_000) return; const raw = await d.store.get(x.key); if (raw !== null) d.ws.adopt([{ path: x.path, content: Buffer.from(raw, 'base64') }]); });
  }

  /** O site já está atualizado? Só é «sim» quando esta versão do painel (que é publicada com o site) já traz as fichas do lote. */
  async function status(u: URL) {
    const id = u.searchParams.get('pedido') ?? ''; if (!REQ_RE.test(id)) return json({ error: 'Pedido inválido' }, 400);
    let op: Op | null = null; try { op = JSON.parse((await d.store.get(OP + id)) ?? 'null'); } catch { /* desconhecido */ } if (!op) return json({ state: 'desconhecido', live: false });
    const live = op.state === 'feito' && (op.files ?? []).every((f) => { const p = join(d.bundle, f.path); return existsSync(p) && gitSha(readFileSync(p)) === f.sha; });
    return json({ state: op.state, live, result: op.result ?? null });
  }

  return { async handle(path: string, req: Request, user: User): Promise<Response> {
    const get = req.method === 'GET';
    if (path === '/lote/atletas/contagem' && get) return count();
    if (path === '/lote/atletas' && get) return review();
    if (path === '/lote/atletas/miniatura' && get) return thumb(new URL(req.url));
    if (path === '/lote/atletas/estado' && get) return status(new URL(req.url));
    if (path === '/lote/atletas/publicar' && req.method === 'POST') return publish(req, user);
    return json({ error: 'Não encontrado' }, 404);
  } };
}
