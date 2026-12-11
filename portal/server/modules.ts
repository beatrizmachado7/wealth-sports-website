/**
 * Motor genérico de módulos de conteúdo: Notícias, Equipa, Treinadores, Clubes, Páginas legais e
 * documentos de dados (Definições, Contactos, Textos, Traduções, Parceiros).
 * Mesmo ciclo dos atletas: rascunho → revisão → publicação (1 commit) → arquivo, com histórico e auditoria.
 */
import { parseDocument } from 'yaml';
import type { ContentBackend, FileChange } from './content-backend.ts';
import type { Store } from './store.ts';
import { sha256, randomToken } from './crypto.ts';
import { split, slugify, validSlug, sanitizeMarkdown, listAthletes, athleteState } from './athletes.ts';
import { COLLECTIONS, DOCUMENTS, DOC_MODULES, collectionById, documentById, type CollectionDef, type DocumentDef, type Field } from '../shared/modules.ts';

export interface ModuleHelpers {
  route: (method: string, path: string, role: any, handler: (c: any) => Promise<Response>) => void;
  store: Store; content: ContentBackend;
  processPhoto?: (b: Buffer) => Promise<Buffer>; processLogo?: (b: Buffer) => Promise<Buffer>; thumbnail?: (b: Buffer, w: number) => Promise<Buffer>;
  now: () => number; iso: () => string;
  fail: (status: number, msg: string, extra?: object) => Error;
  json: (status: number, body: unknown, headers?: Record<string, string>) => Response;
  audit: (user: any, action: string, type: string, id: string, detail?: string) => Promise<void>;
  ADMIN: any; EDIT: any;
}

type Json = Record<string, any>;
interface Draft { id: string; data: Json; body: string; version: number; isNew: boolean; baseSha: string | null; workflow: 'rascunho' | 'em_revisao'; author: string; authorName: string; updatedAt: string }

const getPath = (o: any, p: string) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const setPath = (o: any, p: string, v: unknown) => { const ks = p.split('.'); const last = ks.pop()!; const t = ks.reduce((a, k) => (a[k] ??= {}), o); t[last] = v; };
const delPath = (o: any, p: string) => { const ks = p.split('.'); const last = ks.pop()!; const t = ks.reduce((a, k) => (a == null ? a : a[k]), o); if (t && typeof t === 'object') delete t[last]; };
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const dateStr = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'string' ? v.slice(0, 10) : '');
const httpUrl = (v: string) => { try { const u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; } };
const SAFE_NAME = /^[\w-]+\.(jpg|png)$/;
const MAX_LIST = 100;

/** Valida e normaliza segundo a definição dos campos. Campos opcionais vazios são omitidos. */
export function validateFields(fields: Field[], input: any, errors: Record<string, string>, prefix = ''): Json {
  const out: Json = {};
  for (const f of fields) {
    const err = (m: string) => { errors[prefix + f.key] = m; };
    const raw = getPath(input, f.key);
    const label = f.label;
    const put = (v: unknown) => setPath(out, f.key, v);
    const empty = raw === undefined || raw === null || raw === '' || (Array.isArray(raw) && raw.length === 0 && f.type !== 'list');
    if (f.type === 'bool') { put(raw === true); continue; }
    if (f.type === 'list') {
      const arr = Array.isArray(raw) ? raw : [];
      if (arr.length > MAX_LIST) { err('Demasiados elementos.'); continue; }
      const items = arr.map((it, i) => {
        const e2: Record<string, string> = {};
        const v = validateFields(f.fields || [], it, e2, `${prefix}${f.key}.${i}.`);
        Object.assign(errors, e2);
        return v;
      });
      put(items);
      continue;
    }
    if (empty) { if (f.req) err(`${label}: campo obrigatório.`); continue; }
    switch (f.type) {
      case 'text': case 'textarea': case 'url': case 'email': {
        const s = String(raw).trim();
        const max = f.max ?? (f.type === 'textarea' ? 2000 : 300);
        if (s.length > max) { err(`${label}: máximo ${max} caracteres.`); break; }
        if (f.type === 'url' && !httpUrl(s)) { err(`${label}: ligação inválida (use https://…).`); break; }
        if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) { err(`${label}: e-mail inválido.`); break; }
        if (!s && f.req) { err(`${label}: campo obrigatório.`); break; }
        if (s) put(s);
        break;
      }
      case 'markdown': { const s = sanitizeMarkdown(raw); if (s.trim()) put(s); else if (f.req) err(`${label}: campo obrigatório.`); break; }
      case 'number': { const n = Number(raw); if (!Number.isFinite(n) || Math.abs(n) > 1_000_000) err(`${label}: número inválido.`); else put(n); break; }
      case 'date': { const s = String(raw).slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) err(`${label}: data inválida.`); else put(s); break; }
      case 'select': { const s = String(raw); if (!(f.options || []).includes(s)) err(`${label}: opção inválida.`); else put(s); break; }
      case 'image': {
        const s = String(raw); const spec = f.image!;
        const own = s.startsWith(spec.ref) && /^[\w.-]+\.(jpe?g|png|webp)$/i.test(s.slice(spec.ref.length));
        const other = spec.ref.startsWith('../../assets/uploads/') && /^\.\.\/\.\.\/assets\/uploads\/[a-z]+\/[\w.-]+\.(jpe?g|png|webp)$/i.test(s);
        if (!own && !other) err(`${label}: ficheiro inválido.`); else put(s);
        break;
      }
      case 'athletes': {
        const arr = Array.isArray(raw) ? raw : [];
        if (arr.length > 50 || !arr.every(validSlug)) err(`${label}: seleção inválida.`); else put(arr);
        break;
      }
    }
  }
  return out;
}

/** Aplica os valores validados sobre os dados existentes, sem tocar em chaves não geridas. */
export function compose(fields: Field[], orig: Json, valid: Json): Json {
  const out: Json = JSON.parse(JSON.stringify(orig ?? {}));
  for (const f of fields) {
    const v = getPath(valid, f.key);
    if (v === undefined || (f.type === 'list' && Array.isArray(v) && v.length === 0 && getPath(orig, f.key) === undefined)) { delPath(out, f.key); continue; }
    setPath(out, f.key, v);
  }
  return out;
}

const topKeys = (fields: Field[]) => [...new Set(fields.map((f) => f.key.split('.')[0]))];

function parseRecord(def: CollectionDef, id: string, raw: string): { id: string; data: Json; body: string } {
  if (def.format === 'json') { try { return { id, data: JSON.parse(raw), body: '' }; } catch { return { id, data: {}, body: '' }; } }
  const { fm, body } = split(raw);
  const data: Json = parseDocument(fm).toJS() ?? {};
  for (const k of Object.keys(data)) if (data[k] instanceof Date) data[k] = dateStr(data[k]);
  if (data.links) for (const k of Object.keys(data.links)) if (data.links[k] == null) delete data.links[k];
  return { id, data, body: body.replace(/^\s+/, '') };
}

function serializeRecord(def: CollectionDef, data: Json, body: string, existingRaw: string | null): string {
  if (def.format === 'json') return JSON.stringify(data, null, 2) + '\n';
  const { fm, body: oldBody } = existingRaw ? split(existingRaw) : { fm: '', body: '' };
  const doc = parseDocument(fm || 'title: x');
  const cur: Json = doc.toJS() ?? {};
  for (const k of Object.keys(cur)) if (cur[k] instanceof Date) cur[k] = dateStr(cur[k]);
  for (const k of Object.keys(data)) { if (!eq(cur[k], data[k])) doc.set(k, data[k]); }
  for (const k of Object.keys(cur)) if (!(k in data)) doc.delete(k);
  const out = doc.toString({ lineWidth: 0, flowCollectionPadding: false }).replace(/\s+$/, '');
  const nb = body.replace(/\s+$/, '');
  if (existingRaw && nb.replace(/\s+/g, ' ') === oldBody.replace(/\s+/g, ' ').trim()) return `---\n${out}\n---\n${oldBody}`;
  return `---\n${out}\n---\n\n${nb}\n`;
}

const stateOf = (data: Json): 'publicado' | 'arquivado' | 'rascunho' => (data.archived ? 'arquivado' : data.published === false ? 'rascunho' : 'publicado');

export function registerModules(h: ModuleHelpers) {
  const { route, store, content, fail, json, audit, ADMIN, EDIT } = h;
  const hasState = (id: string) => !!collectionById(id) && id !== 'paginas';
  const target = (mod: string): { kind: 'collection'; def: CollectionDef } | { kind: 'document'; def: DocumentDef } => {
    const c = collectionById(mod); if (c) return { kind: 'collection', def: c };
    const d = documentById(mod); if (d) return { kind: 'document', def: d };
    throw fail(404, 'Módulo desconhecido.');
  };
  const fieldsOf = (mod: string): Field[] => target(mod).def.fields;
  const draftKey = (mod: string, id: string) => `drafts/m/${mod}/${id}`;
  const revKey = (mod: string, id: string, n: number) => `rev/m/${mod}/${id}/${String(n).padStart(5, '0')}`;
  const pendKey = (mod: string, id: string) => `pend/m/${mod}/${id}`;
  const mediaKey = (mod: string, id: string, fn: string) => `media/m/${mod}/${id}/${fn}`;
  const filePath = (mod: string, id: string) => { const t = target(mod); return t.kind === 'document' ? t.def.file : `${t.def.dir}${id}.${t.def.format}`; };
  const imageSpecs = (mod: string) => { const out: NonNullable<Field['image']>[] = []; const walk = (fs: Field[]) => fs.forEach((f) => { if (f.image) out.push(f.image); if (f.fields) walk(f.fields); }); walk(fieldsOf(mod)); return out; };

  async function readPublished(mod: string, id: string) {
    const t = target(mod);
    const raw = await content.readText(filePath(mod, id));
    if (raw === null) return null;
    if (t.kind === 'document') { try { return { raw, data: JSON.parse(raw) as Json, body: '' }; } catch { return { raw, data: {} as Json, body: '' }; } }
    const r = parseRecord(t.def, id, raw);
    return { raw, data: r.data, body: r.body };
  }
  async function saveRevision(mod: string, id: string, user: any, state: string, op: string, data: Json, body: string) {
    const n = (await store.list(`rev/m/${mod}/${id}/`)).length + 1;
    await store.set(revKey(mod, id, n), { n, at: h.iso(), userId: user.id, author: user.name, state, op, data, body });
  }
  const job = async (kind: string, recordId: string, res: { commit: string | null; mode: string }) => {
    const j = { id: randomToken(6), at: h.iso(), kind, recordId, commit: res.commit, mode: res.mode, state: res.mode === 'fs' ? 'publicado' : 'processamento' };
    await store.set(`jobs/${j.at.replace(/[:.]/g, '-')}-${j.id}`, j);
    return j;
  };

  /** Dados editáveis atuais = só os campos geridos, vindos do publicado. */
  const editable = (mod: string, data: Json) => {
    const out: Json = {};
    for (const f of fieldsOf(mod)) { const v = getPath(data, f.key); if (v !== undefined) setPath(out, f.key, JSON.parse(JSON.stringify(v))); }
    return out;
  };
  const sectionFields = (mod: string) => fieldsOf(mod);

  async function view(mod: string, id: string) {
    const t = target(mod);
    const pub = await readPublished(mod, id);
    const draft = await store.get<Draft>(draftKey(mod, id));
    if (!pub && !draft) throw fail(404, 'Registo não encontrado.');
    const state = t.kind === 'document' ? 'publicado' : pub ? stateOf(pub.data) : 'rascunho';
    return {
      id, state,
      published: pub ? { data: editable(mod, pub.data), body: pub.body, raw: undefined } : null,
      draft, hasState: t.kind === 'collection' && hasState(mod),
    };
  }

  // ---------------- Listagens ----------------
  route('GET', '/modules', 'any', async () => json(200, {
    collections: COLLECTIONS.map((c) => ({ id: c.id, label: c.label, singular: c.singular, fields: c.fields, body: c.body ?? null, titleKey: c.titleKey, columns: c.columns, hasState: c.id !== 'paginas', canCreate: c.id !== 'paginas' })),
    documents: DOCUMENTS.map((d) => ({ id: d.id, label: d.label, fields: d.fields })),
    docModules: DOC_MODULES,
  }));

  route('GET', '/m/:mod', 'any', async ({ params }) => {
    const mod = params[0]; const t = target(mod);
    if (t.kind !== 'collection') throw fail(404, 'Módulo não é uma lista.');
    const def = t.def;
    const files = (await content.list(def.dir)).filter((f) => f.endsWith('.' + def.format));
    const items: any[] = [];
    const drafts = new Map<string, Draft>();
    for (const k of await store.list(`drafts/m/${mod}/`)) { const d = await store.get<Draft>(k); if (d) drafts.set(d.id, d); }
    for (const f of files) {
      const id = f.slice(0, -(def.format.length + 1));
      const raw = await content.readText(def.dir + f); if (!raw) continue;
      const r = parseRecord(def, id, raw);
      const d = drafts.get(id);
      const shown = d?.data ?? r.data;
      items.push({ id, title: String(shown[def.titleKey] ?? id), state: stateOf(r.data), workflow: d?.workflow ?? null, hasDraft: !!d, updatedAt: d?.updatedAt ?? null, cols: Object.fromEntries(def.columns.map((c) => [c, getPath(shown, c) ?? ''])), sort: getPath(shown, def.sortKey) ?? '', photo: shown.photo ?? shown.logo ?? shown.cover ?? '' });
      drafts.delete(id);
    }
    for (const d of drafts.values()) items.push({ id: d.id, title: String(d.data[def.titleKey] ?? d.id), state: 'rascunho', workflow: d.workflow, hasDraft: true, updatedAt: d.updatedAt, cols: Object.fromEntries(def.columns.map((c) => [c, getPath(d.data, c) ?? ''])), sort: getPath(d.data, def.sortKey) ?? '', photo: d.data.photo ?? d.data.logo ?? d.data.cover ?? '', isNew: true });
    items.sort((a, b) => { const x = a.sort, y = b.sort; const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt'); return def.sortDesc ? -c : c; });
    return json(200, { items });
  });

  route('GET', '/m/:mod/:id', 'any', async ({ params }) => json(200, await view(params[0], params[1])));

  // ---------------- Rascunhos ----------------
  const makeDraft = async (mod: string, id: string, user: any, input: any, cur: Draft | null, isNew: boolean, baseSha: string | null): Promise<Draft> => {
    const errors: Record<string, string> = {};
    const data = validateFields(sectionFields(mod), input?.data, errors);
    if (Object.keys(errors).length) throw fail(422, 'Corrija os campos assinalados.', { errors });
    const t = target(mod);
    const body = t.kind === 'collection' && t.def.body ? sanitizeMarkdown(input?.body) : '';
    return { id, data, body, version: (cur?.version ?? 0) + 1, isNew, baseSha, workflow: 'rascunho', author: user.id, authorName: user.name, updatedAt: h.iso() };
  };

  route('POST', '/m/:mod', EDIT, async ({ user, params, body }) => {
    const mod = params[0]; const t = target(mod);
    if (t.kind !== 'collection' || mod === 'paginas') throw fail(405, 'Este módulo não permite criar registos.');
    const probe: Record<string, string> = {};
    const valid = validateFields(t.def.fields, body?.data, probe);
    if (Object.keys(probe).length) throw fail(422, 'Corrija os campos assinalados.', { errors: probe });
    const base = slugify(String(valid[t.def.titleKey] || ''));
    const prefix = t.def.idPrefixKey === 'date' && valid.date ? String(valid.date).slice(0, 7) + '-' : '';
    let id = validSlug(body?.id) ? body.id : (prefix + base).replace(/-+$/, '');
    if (!id || !validSlug(id)) throw fail(400, 'Não foi possível gerar o endereço (slug).');
    const taken = async (s: string) => !!(await content.readText(filePath(mod, s))) || !!(await store.get(draftKey(mod, s)));
    if (await taken(id)) { if (body?.id) throw fail(409, 'Já existe um registo com este endereço.'); let n = 2; while (await taken(`${id}-${n}`)) n++; id = `${id}-${n}`; }
    const d = await makeDraft(mod, id, user, body, null, true, null);
    await store.set(draftKey(mod, id), d);
    await saveRevision(mod, id, user, 'rascunho', 'criar', d.data, d.body);
    await audit(user, 'criar_rascunho', mod, id, String(d.data[t.def.titleKey] ?? ''));
    return json(201, { draft: d });
  });

  route('PUT', '/m/:mod/:id/draft', EDIT, async ({ user, params, body }) => {
    const [mod, id] = params;
    const v = await view(mod, id);
    const cur = v.draft;
    if ((cur?.version ?? 0) !== Number(body?.expectedVersion ?? 0)) throw fail(409, 'Este registo foi alterado por outra pessoa. Recarregue a página.', { currentVersion: cur?.version ?? 0 });
    const pub = await readPublished(mod, id);
    const d = await makeDraft(mod, id, user, body, cur, !pub, pub ? sha256(pub.raw) : null);
    await store.set(draftKey(mod, id), d);
    await saveRevision(mod, id, user, 'rascunho', 'guardar_rascunho', d.data, d.body);
    await audit(user, 'guardar_rascunho', mod, id);
    return json(200, { draft: d });
  });

  route('DELETE', '/m/:mod/:id/draft', EDIT, async ({ user, params }) => {
    const [mod, id] = params;
    if (!(await store.get(draftKey(mod, id)))) throw fail(404, 'Não existe rascunho.');
    await store.delete(draftKey(mod, id));
    const pend = await store.get<Record<string, string>>(pendKey(mod, id));
    for (const fn of Object.keys(pend ?? {})) await store.delete(mediaKey(mod, id, fn));
    await store.delete(pendKey(mod, id));
    await audit(user, 'descartar_rascunho', mod, id);
    return json(200, { ok: true });
  });

  route('POST', '/m/:mod/:id/submit', EDIT, async ({ user, params }) => {
    const [mod, id] = params;
    const d = await store.get<Draft>(draftKey(mod, id));
    if (!d) throw fail(404, 'Guarde primeiro um rascunho.');
    d.workflow = 'em_revisao'; d.updatedAt = h.iso();
    await store.set(draftKey(mod, id), d);
    await saveRevision(mod, id, user, 'em_revisao', 'enviar_para_aprovacao', d.data, d.body);
    await audit(user, 'enviar_para_aprovacao', mod, id);
    return json(200, { draft: d });
  });

  route('POST', '/m/:mod/:id/publish', ADMIN, async ({ user, params }) => {
    const [mod, id] = params; const t = target(mod);
    const d = await store.get<Draft>(draftKey(mod, id));
    if (!d) throw fail(404, 'Não há alterações por publicar.');
    const pub = await readPublished(mod, id);
    if ((pub ? sha256(pub.raw) : null) !== d.baseSha) throw fail(409, 'O conteúdo publicado mudou desde que o rascunho foi criado. Reveja o rascunho antes de publicar.');
    const errors: Record<string, string> = {};
    const valid = validateFields(fieldsOf(mod), d.data, errors);
    if (Object.keys(errors).length) throw fail(422, 'O rascunho tem erros e não pode ser publicado.', { errors });
    const changes: FileChange[] = [];
    let merged = compose(fieldsOf(mod), pub?.data ?? {}, valid);
    if (t.kind === 'collection' && hasState(mod)) { merged.published = true; delete merged.archived; }
    // ficheiros de imagem pendentes que ainda são referenciados
    const pend = (await store.get<Record<string, string>>(pendKey(mod, id))) ?? {};
    const text = JSON.stringify(merged);
    for (const [fn, path] of Object.entries(pend)) {
      if (!text.includes(fn)) continue;
      const bin = await store.getBinary(mediaKey(mod, id, fn));
      if (bin) changes.push({ path, content: bin });
    }
    const out = t.kind === 'document' ? JSON.stringify(merged, null, 2) + '\n' : serializeRecord(t.def, merged, d.body, pub?.raw ?? null);
    changes.push({ path: filePath(mod, id), content: out });
    const res = await content.commit(changes, `Portal: publicar ${t.def.label} “${id}” (${user.email})`);
    const j = await job(mod, id, res);
    await saveRevision(mod, id, user, 'publicado', 'publicar', valid, d.body);
    await store.delete(draftKey(mod, id));
    for (const fn of Object.keys(pend)) await store.delete(mediaKey(mod, id, fn));
    await store.delete(pendKey(mod, id));
    await audit(user, 'publicar', mod, id, res.commit ?? 'local');
    return json(200, { job: j });
  });

  const setArchived = (archived: boolean) => async ({ user, params }: any) => {
    const [mod, id] = params;
    if (!hasState(mod)) throw fail(405, 'Este módulo não permite arquivar.');
    const t = target(mod) as { kind: 'collection'; def: CollectionDef };
    const pub = await readPublished(mod, id);
    if (!pub) throw fail(404, 'Só é possível arquivar ou restaurar registos publicados no repositório.');
    if (archived && pub.data.archived) throw fail(409, 'O registo já está arquivado.');
    if (!archived && !pub.data.archived) throw fail(409, 'O registo não está arquivado.');
    const data = { ...pub.data, published: false };
    if (archived) data.archived = true; else delete data.archived;
    const res = await content.commit([{ path: filePath(mod, id), content: serializeRecord(t.def, data, pub.body, pub.raw) }], `Portal: ${archived ? 'arquivar' : 'restaurar'} ${t.def.label} “${id}” (${user.email})`);
    const j = await job(mod, id, res);
    await saveRevision(mod, id, user, archived ? 'arquivado' : 'rascunho', archived ? 'arquivar' : 'restaurar', editable(mod, data), pub.body);
    await audit(user, archived ? 'arquivar' : 'restaurar', mod, id);
    return json(200, { job: j });
  };
  route('POST', '/m/:mod/:id/archive', ADMIN, setArchived(true));
  route('POST', '/m/:mod/:id/restore', ADMIN, setArchived(false));

  route('GET', '/m/:mod/:id/revisions', 'any', async ({ params }) => {
    const keys = (await store.list(`rev/m/${params[0]}/${params[1]}/`)).reverse().slice(0, 100);
    const revs = await Promise.all(keys.map((k) => store.get<any>(k)));
    return json(200, { revisions: revs.filter(Boolean).map((r: any) => ({ n: r.n, at: r.at, author: r.author, state: r.state, op: r.op })) });
  });
  route('POST', '/m/:mod/:id/revisions/:n/restore', ADMIN, async ({ user, params }) => {
    const [mod, id] = params;
    const rev = await store.get<any>(revKey(mod, id, Number(params[2])));
    if (!rev) throw fail(404, 'Revisão não encontrada.');
    const cur = await store.get<Draft>(draftKey(mod, id));
    const pub = await readPublished(mod, id);
    const d: Draft = { id, data: rev.data, body: rev.body ?? '', version: (cur?.version ?? 0) + 1, isNew: !pub, baseSha: pub ? sha256(pub.raw) : null, workflow: 'rascunho', author: user.id, authorName: user.name, updatedAt: h.iso() };
    await store.set(draftKey(mod, id), d);
    await saveRevision(mod, id, user, 'rascunho', `restaurar_revisao_${rev.n}`, d.data, d.body);
    await audit(user, 'restaurar_revisao', mod, id, `revisão ${rev.n}`);
    return json(200, { draft: d });
  });

  // ---------------- Imagens (fotografias e logótipos) ----------------
  route('POST', '/m/:mod/:id/image', EDIT, async ({ user, req, url, params }) => {
    const [mod, id] = params;
    const key = url.searchParams.get('field') || '';
    const find = (fs: Field[]): Field | undefined => { for (const f of fs) { if (f.key === key && f.image) return f; const r = f.fields && find(f.fields); if (r) return r; } };
    const f = find(fieldsOf(mod));
    if (!f?.image) throw fail(400, 'Campo de imagem desconhecido.');
    const buf = Buffer.from(await req.arrayBuffer());
    if (!buf.length) throw fail(400, 'Ficheiro em falta.');
    if (buf.length > 15 * 1024 * 1024) throw fail(413, 'A imagem excede 15 MB.');
    const logo = f.image.kind === 'logo';
    const proc = logo ? h.processLogo : h.processPhoto;
    if (!proc) throw fail(501, 'O processamento de imagem não está configurado.');
    let out: Buffer;
    try { out = await proc(buf); } catch (e) { throw fail(415, (e as Error).message || 'Ficheiro de imagem inválido.'); }
    const fn = `${id}-${key.replace(/[^a-z0-9]/gi, '')}-${randomToken(4)}.${logo ? 'png' : 'jpg'}`.toLowerCase();
    await store.setBinary(mediaKey(mod, id, fn), out);
    const pend = (await store.get<Record<string, string>>(pendKey(mod, id))) ?? {};
    pend[fn] = `${f.image.dir}/${fn}`;
    await store.set(pendKey(mod, id), pend);
    await audit(user, 'carregar_fotografia', mod, id, fn);
    return json(200, { value: f.image.ref + fn });
  });

  route('GET', '/m/:mod/:id/media', 'any', async ({ params, url }) => {
    const [mod, id] = params;
    const fn = url.searchParams.get('f') || '';
    if (!SAFE_NAME.test(fn)) throw fail(400, 'Nome inválido.');
    let data = await store.getBinary(mediaKey(mod, id, fn));
    if (!data) for (const s of imageSpecs(mod)) { data = await content.readBinary(`${s.dir}/${fn}`); if (data) break; }
    if (!data) throw fail(404, 'Imagem não encontrada.');
    const w = Number(url.searchParams.get('w') || 0);
    const ext = fn.endsWith('.png') ? 'png' : 'jpeg';
    const outb = w > 0 && w <= 1600 && h.thumbnail && ext === 'jpeg' ? await h.thumbnail(data, w) : data;
    return new Response(new Uint8Array(outb), { status: 200, headers: { 'Content-Type': `image/${ext}`, 'Cache-Control': 'private, max-age=60', 'X-Content-Type-Options': 'nosniff' } });
  });

  // ---------------- Biblioteca de fotografias ----------------
  const MEDIA_DIRS = ['atletas', 'noticias', 'equipa', 'treinadores', 'clubes', 'agencia', 'highlights', 'instagram'].map((d) => `src/assets/uploads/${d}`).concat(['public/parceiros']);
  const IMG = /\.(jpe?g|png|webp)$/i;
  const readAllContent = async () => {
    const parts: string[] = [];
    for (const d of ['src/content/atletas/', 'src/content/noticias/', 'src/content/equipa/', 'src/content/treinadores/', 'src/content/clubes/', 'src/content/paginas/', 'src/data/']) {
      for (const f of await content.list(d)) { const r = await content.readText(d + f); if (r) parts.push(r); }
    }
    return parts.join('\n');
  };
  const mediaPathOk = (p: string) => MEDIA_DIRS.some((d) => p.startsWith(d + '/')) && !p.includes('..') && IMG.test(p) && p.split('/').length === MEDIA_DIRS.find((d) => p.startsWith(d + '/'))!.split('/').length + 1;

  route('GET', '/media', 'any', async ({ url }) => {
    const all = await readAllContent();
    const items: any[] = [];
    for (const d of MEDIA_DIRS) {
      for (const f of await content.list(d + '/')) {
        if (!IMG.test(f)) continue;
        items.push({ path: `${d}/${f}`, name: f, folder: d.split('/').pop(), used: all.includes(f) });
      }
    }
    const folder = url.searchParams.get('folder'); const q = (url.searchParams.get('q') || '').toLowerCase();
    return json(200, { items: items.filter((i) => (!folder || i.folder === folder) && (!q || i.name.toLowerCase().includes(q))), folders: MEDIA_DIRS.map((d) => d.split('/').pop()) });
  });
  route('GET', '/media/file', 'any', async ({ url }) => {
    const p = url.searchParams.get('path') || '';
    if (!mediaPathOk(p)) throw fail(400, 'Caminho inválido.');
    const data = await content.readBinary(p);
    if (!data) throw fail(404, 'Imagem não encontrada.');
    const w = Number(url.searchParams.get('w') || 0);
    const png = /\.png$/i.test(p);
    const outb = w > 0 && w <= 1600 && h.thumbnail && !png ? await h.thumbnail(data, w) : data;
    return new Response(new Uint8Array(outb), { status: 200, headers: { 'Content-Type': png ? 'image/png' : 'image/jpeg', 'Cache-Control': 'private, max-age=60', 'X-Content-Type-Options': 'nosniff' } });
  });
  route('POST', '/media', ADMIN, async ({ user, req, url }) => {
    const folder = url.searchParams.get('folder') || '';
    const dir = MEDIA_DIRS.find((d) => d.endsWith('/' + folder));
    if (!dir || dir === 'public/parceiros') throw fail(400, 'Pasta inválida.');
    const buf = Buffer.from(await req.arrayBuffer());
    if (!buf.length || buf.length > 15 * 1024 * 1024) throw fail(413, 'Ficheiro em falta ou acima de 15 MB.');
    if (!h.processPhoto) throw fail(501, 'O processamento de imagem não está configurado.');
    let out: Buffer;
    try { out = await h.processPhoto(buf); } catch (e) { throw fail(415, (e as Error).message || 'Ficheiro de imagem inválido.'); }
    const base = slugify(String(url.searchParams.get('name') || 'imagem').replace(/\.[a-z0-9]+$/i, '')) || 'imagem';
    const fn = `${base}-${randomToken(3)}.jpg`.toLowerCase();
    const res = await content.commit([{ path: `${dir}/${fn}`, content: out }], `Portal: carregar imagem ${fn} (${user.email})`);
    const j = await job('media', fn, res);
    await audit(user, 'carregar_fotografia', 'media', fn, dir);
    return json(201, { path: `${dir}/${fn}`, job: j });
  });
  route('DELETE', '/media', ADMIN, async ({ user, url }) => {
    const p = url.searchParams.get('path') || '';
    if (!mediaPathOk(p)) throw fail(400, 'Caminho inválido.');
    const fn = p.split('/').pop()!;
    if ((await readAllContent()).includes(fn)) throw fail(409, 'A imagem está a ser usada no site e não pode ser apagada.');
    const res = await content.commit([{ path: p, content: null }], `Portal: apagar imagem ${fn} (${user.email})`);
    const j = await job('media', fn, res);
    await audit(user, 'apagar_imagem', 'media', fn);
    return json(200, { job: j });
  });

  // ---------------- Highlights (vista global dos vídeos dos atletas) ----------------
  route('GET', '/highlights', 'any', async ({ url }) => {
    const all = await listAthletes(content);
    const items: any[] = [];
    for (const a of all) {
      if (athleteState(a.data) === 'arquivado') continue;
      a.data.highlights.forEach((hl: any, i: number) => items.push({ athleteId: a.id, athlete: a.data.name, index: i, title: hl.title, category: hl.category, provider: hl.provider, url: hl.url, date: hl.date || '', published: hl.published !== false }));
    }
    items.sort((x, y) => String(y.date).localeCompare(String(x.date)));
    const q = (url.searchParams.get('q') || '').toLowerCase(), cat = url.searchParams.get('category') || '', ath = url.searchParams.get('athlete') || '';
    return json(200, { items: items.filter((i) => (!q || `${i.title} ${i.athlete}`.toLowerCase().includes(q)) && (!cat || i.category === cat) && (!ath || i.athleteId === ath)), total: items.length });
  });

  // ---------------- Traduções: o que falta em inglês ----------------
  route('GET', '/translations', 'any', async () => {
    const groups: { group: string; link: string; items: { label: string; link: string; missing: string[] }[] }[] = [];
    const add = (group: string, link: string) => { const g = { group, link, items: [] as any[] }; groups.push(g); return g; };
    const ath = add('Atletas', '#/atletas');
    for (const a of await listAthletes(content)) {
      if (athleteState(a.data) !== 'publicado') continue;
      const miss: string[] = [];
      if (a.body.trim() && !a.data.bioEn?.trim()) miss.push('Biografia (EN)');
      a.data.highlights.forEach((hl: any) => { if (hl.published !== false && !hl.titleEn) miss.push(`Vídeo «${hl.title}» (título EN)`); });
      if (miss.length) ath.items.push({ label: a.data.name, link: `#/atletas/${a.id}`, missing: miss });
    }
    for (const [mod, keys] of [['noticias', ['titleEn', 'excerptEn', 'bodyEn']], ['equipa', ['roleEn']], ['treinadores', ['bioEn']]] as [string, string[]][]) {
      const def = collectionById(mod)!; const g = add(def.label, `#/m/${mod}`);
      for (const f of (await content.list(def.dir)).filter((x) => x.endsWith('.' + def.format))) {
        const raw = await content.readText(def.dir + f); if (!raw) continue;
        const r = parseRecord(def, f.replace(/\.[a-z]+$/, ''), raw);
        if (r.data.published === false || r.data.archived) continue;
        const labels = Object.fromEntries(def.fields.map((x) => [x.key, x.label]));
        const miss = keys.filter((k) => !String(r.data[k] ?? '').trim() && (k !== 'bodyEn' || r.body.trim())).map((k) => labels[k] || k);
        if (miss.length) g.items.push({ label: String(r.data[def.titleKey] ?? r.id), link: `#/m/${mod}/${r.id}`, missing: miss });
      }
    }
    const docGroup = add('Textos do site', '#/traducoes');
    const site = JSON.parse((await content.readText('src/data/site.json')) || '{}');
    const sm = documentById('site')!.fields.filter((f) => f.section === 'traducoes' && !String(getPath(site, f.key) ?? '').trim()).map((f) => f.label);
    if (sm.length) docGroup.items.push({ label: 'Definições e textos do site', link: '#/traducoes', missing: sm });
    for (const [file, label, listKeys, enKeys] of [['src/data/services.json', 'Serviços', ['items'], ['titleEn', 'descriptionEn']], ['src/data/approach.json', 'Abordagem', ['work', 'proposal'], ['titleEn', 'textEn']]] as [string, string, string[], string[]][]) {
      const j = JSON.parse((await content.readText(file)) || '{}');
      const miss: string[] = [];
      for (const lk of listKeys) (j[lk] || []).forEach((it: any) => { for (const k of enKeys) if (!String(it[k] ?? '').trim()) miss.push(`${it.title}: ${k}`); });
      if (miss.length) docGroup.items.push({ label, link: '#/paginas', missing: miss });
    }
    return json(200, { groups: groups.filter((g) => g.items.length), total: groups.reduce((n, g) => n + g.items.length, 0) });
  });

  /** Contagem de rascunhos dos módulos (para a Visão geral). */
  return {
    async draftCounts() {
      const drafts = await Promise.all((await store.list('drafts/m/')).map((k) => store.get<Draft>(k)));
      return { total: drafts.filter(Boolean).length, pending: drafts.filter((d) => d?.workflow === 'em_revisao').length };
    },
  };
}
