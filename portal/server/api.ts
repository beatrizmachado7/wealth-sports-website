/**
 * API privada do portal (única função Netlify em /api/*).
 * Autenticação por cookie de sessão (HttpOnly, SameSite=Strict) + token CSRF por sessão.
 * TODAS as permissões são verificadas aqui, no servidor; a interface apenas esconde botões.
 */
import { registerModules } from './modules.ts';
import { hashPassword, verifyPassword, passwordProblem, randomToken, sha256, hmac, safeEqual } from './crypto.ts';
import type { Store } from './store.ts';
import type { ContentBackend, FileChange } from './content-backend.ts';
import { parseDocument } from 'yaml';
import {
  DIR, PHOTO_DIR, athleteState, listAthletes, sanitizeMarkdown, serializeAthlete, slugify, toAthlete, validSlug, validateAthlete,
  type Athlete, type Position,
} from './athletes.ts';

export type Role = 'ADMINISTRADOR' | 'EDITOR' | 'CONSULTA';
export const ROLES: Role[] = ['ADMINISTRADOR', 'EDITOR', 'CONSULTA'];
export interface User { id: string; email: string; name: string; role: Role; active: boolean; passwordHash: string | null; createdAt: string; lastLoginAt?: string }
interface Session { id: string; userId: string; csrf: string; createdAt: number; lastSeen: number; expires: number }
interface Draft { id: string; data: Athlete['data']; body: string; version: number; isNew: boolean; baseSha: string | null; workflow: 'rascunho' | 'em_revisao'; author: string; authorName: string; updatedAt: string; photoPending?: boolean }

export interface Config {
  store: Store; content: ContentBackend; secret: string; setupToken?: string; secureCookies: boolean;
  /** Acesso direto: sem login próprio; a proteção é feita fora (ex.: login da equipa Netlify). Só por opção explícita. */
  openAccess?: boolean;
  now?: () => number; processImage?: (input: Buffer) => Promise<Buffer>; thumbnail?: (input: Buffer, width: number) => Promise<Buffer>;
  netlify?: { token: string; siteId: string; fetchImpl?: typeof fetch };
}

const SESSION_IDLE = 8 * 3600_000, SESSION_MAX = 24 * 3600_000, INVITE_TTL = 72 * 3600_000;
const MAX_FAILS = 5, FAIL_WINDOW = 15 * 60_000;
const COOKIE = 'wealth_portal';

class HttpError extends Error {
  status: number; extra: object;
  constructor(status: number, message: string, extra: object = {}) { super(message); this.status = status; this.extra = extra; }
}
const fail = (status: number, message: string, extra: object = {}) => new HttpError(status, message, extra);

export function createApi(cfg: Config) {
  const { store, content } = cfg;
  const now = () => (cfg.now ? cfg.now() : Date.now());
  const iso = () => new Date(now()).toISOString();
  const secure = cfg.secureCookies;

  const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });

  const cookie = (value: string, maxAge: number) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
  const readCookie = (req: Request) => (req.headers.get('cookie') || '').split(/;\s*/).map((c) => c.split('=')).find(([k]) => k === COOKIE)?.[1] || '';
  const clientIp = (req: Request) => (req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();

  async function audit(user: Pick<User, 'id' | 'email'> | null, action: string, type: string, recordId: string, detail = '') {
    const at = iso();
    await store.set(`audit/${at.replace(/[:.]/g, '-')}-${randomToken(4)}`, { at, userId: user?.id ?? null, email: user?.email ?? null, action, type, recordId, detail: detail.slice(0, 300) });
  }

  // ---------- Utilizadores e sessões ----------
  const userByEmail = async (email: string) => {
    const id = await store.get<string>(`userEmail/${sha256(email.toLowerCase())}`);
    return id ? store.get<User>(`users/${id}`) : null;
  };
  const publicUser = (u: User) => ({ id: u.id, email: u.email, name: u.name, role: u.role, active: u.active, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, pendingInvite: !u.passwordHash });
  const countUsers = async () => (await store.list('users/')).length;
  const validEmail = (e: unknown): e is string => typeof e === 'string' && e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

  async function createUser(email: string, name: string, role: Role, password: string | null): Promise<User> {
    if (await userByEmail(email)) throw fail(409, 'Já existe um utilizador com este e-mail.');
    const u: User = { id: randomToken(9), email: email.toLowerCase(), name: name.trim().slice(0, 100), role, active: true, passwordHash: password ? await hashPassword(password) : null, createdAt: iso() };
    await store.set(`users/${u.id}`, u);
    await store.set(`userEmail/${sha256(u.email)}`, u.id);
    return u;
  }

  async function issueToken(user: User, kind: 'convite' | 'recuperacao') {
    const token = randomToken(32);
    await store.set(`tokens/${sha256(token)}`, { userId: user.id, kind, expires: now() + INVITE_TTL });
    return token;
  }

  async function startSession(user: User) {
    const s: Session = { id: randomToken(24), userId: user.id, csrf: randomToken(24), createdAt: now(), lastSeen: now(), expires: now() + SESSION_MAX };
    await store.set(`sessions/${s.id}`, s);
    return { s, cookie: cookie(`${s.id}.${hmac(cfg.secret, s.id)}`, SESSION_MAX / 1000) };
  }

  async function currentSession(req: Request): Promise<{ user: User; session: Session } | null> {
    if (cfg.openAccess) {
      let user = await store.get<User>('users/acesso-direto');
      if (!user) {
        user = { id: 'acesso-direto', email: 'acesso-direto@wealth.local', name: 'Equipa Wealth', role: 'ADMINISTRADOR', active: true, passwordHash: null, createdAt: iso() };
        await store.set('users/acesso-direto', user);
      }
      return { user, session: { id: 'acesso-direto', userId: user.id, csrf: hmac(cfg.secret, 'csrf-acesso-direto'), createdAt: now(), lastSeen: now(), expires: now() + SESSION_MAX } };
    }
    const raw = readCookie(req);
    const [id, sig] = raw.split('.');
    if (!id || !sig || !safeEqual(sig, hmac(cfg.secret, id))) return null;
    const s = await store.get<Session>(`sessions/${id}`);
    if (!s) return null;
    if (now() > s.expires || now() - s.lastSeen > SESSION_IDLE) { await store.delete(`sessions/${id}`); return null; }
    const user = await store.get<User>(`users/${s.userId}`);
    if (!user || !user.active) return null;
    if (now() - s.lastSeen > 60_000) { s.lastSeen = now(); await store.set(`sessions/${id}`, s); }
    return { user, session: s };
  }

  // ---------- Conteúdo ----------
  const positions = async (): Promise<Position[]> => JSON.parse((await content.readText('src/data/positions.json')) || '{"items":[]}').items;
  const rawOf = (id: string) => content.readText(`${DIR}${id}.md`);
  const draftOf = (id: string) => store.get<Draft>(`drafts/athletes/${id}`);
  const revKey = (id: string, n: number) => `rev/athletes/${id}/${String(n).padStart(5, '0')}`;
  async function saveRevision(id: string, user: User, state: string, op: string, data: Athlete['data'], body: string) {
    const n = (await store.list(`rev/athletes/${id}/`)).length + 1;
    await store.set(revKey(id, n), { n, at: iso(), userId: user.id, author: user.name, state, op, data, body });
    return n;
  }
  const photoPath = (photo?: string) => (photo && /^(\.\.\/)+assets\/uploads\//.test(photo) ? 'src/' + photo.replace(/^(\.\.\/)+/, '') : null);

  const summary = (a: Athlete, d: Draft | null) => ({
    id: a.id, name: a.data.name, club: a.data.club, position: a.data.position, group: a.data.group, country: a.data.nationality, competition: a.data.competition,
    state: athleteState(a.data), hasPhoto: !!a.data.photo, workflow: d?.workflow ?? null, hasDraft: !!d, updatedAt: d?.updatedAt ?? null,
  });

  async function athleteView(id: string) {
    const raw = await rawOf(id);
    const published = raw ? toAthlete(id, raw) : null;
    const draft = await draftOf(id);
    if (!published && !draft) throw fail(404, 'Atleta não encontrado.');
    return { id, published, draft, state: published ? athleteState(published.data) : 'rascunho' };
  }

  // ---------- Router ----------
  type Ctx = { req: Request; url: URL; params: string[]; user: User; session: Session; body: any };
  type Handler = (c: Ctx) => Promise<Response>;
  const routes: { method: string; re: RegExp; role: Role[] | 'public' | 'any'; handler: Handler }[] = [];
  const route = (method: string, path: string, role: Role[] | 'public' | 'any', handler: Handler) =>
    routes.push({ method, re: new RegExp('^/api' + path.replace(/:[a-z]+/g, '([^/]+)') + '/?$'), role, handler });
  const ADMIN: Role[] = ['ADMINISTRADOR'], EDIT: Role[] = ['ADMINISTRADOR', 'EDITOR'];

  // Sessão
  route('GET', '/session', 'public', async ({ req }) => {
    const cur = await currentSession(req);
    if (!cur) return json(200, { user: null, setupAvailable: !!cfg.setupToken && (await countUsers()) === 0 });
    return json(200, { user: publicUser(cur.user), csrf: cur.session.csrf });
  });

  route('POST', '/login', 'public', async ({ req, body }) => {
    const email = String(body?.email || '').trim().toLowerCase(), password = String(body?.password || '');
    const rlKey = `ratelimit/${sha256(clientIp(req) + '|' + email)}`;
    const rl = (await store.get<{ n: number; t: number }>(rlKey)) || { n: 0, t: now() };
    if (now() - rl.t > FAIL_WINDOW) { rl.n = 0; rl.t = now(); }
    if (rl.n >= MAX_FAILS) throw fail(429, 'Demasiadas tentativas. Aguarde alguns minutos e tente novamente.');
    const user = email ? await userByEmail(email) : null;
    const ok = user?.passwordHash ? await verifyPassword(password, user.passwordHash) : (await verifyPassword(password, 'scrypt$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(86)), false);
    if (!user || !ok || !user.active) {
      rl.n++; await store.set(rlKey, rl);
      await audit(null, 'login_falhou', 'sessao', email.slice(0, 80));
      throw fail(401, 'E-mail ou palavra-passe incorretos.');
    }
    await store.delete(rlKey);
    user.lastLoginAt = iso(); await store.set(`users/${user.id}`, user);
    const { s, cookie: c } = await startSession(user);
    await audit(user, 'login', 'sessao', user.id);
    return json(200, { user: publicUser(user), csrf: s.csrf }, { 'Set-Cookie': c });
  });

  route('POST', '/logout', 'any', async ({ user, session }) => {
    await store.delete(`sessions/${session.id}`);
    await audit(user, 'logout', 'sessao', user.id);
    return json(200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
  });

  route('POST', '/setup', 'public', async ({ body }) => {
    if (!cfg.setupToken || (await countUsers()) > 0) throw fail(404, 'Não disponível.');
    if (!safeEqual(String(body?.token || ''), cfg.setupToken)) throw fail(403, 'Código de configuração inválido.');
    if (!validEmail(body?.email)) throw fail(400, 'E-mail inválido.');
    const pp = passwordProblem(body?.password); if (pp) throw fail(400, pp);
    if (!String(body?.name || '').trim()) throw fail(400, 'Indique o nome.');
    const u = await createUser(body.email, body.name, 'ADMINISTRADOR', body.password);
    await audit(u, 'criar_administrador', 'utilizador', u.id, 'primeiro administrador');
    return json(201, { ok: true });
  });

  // Convites e recuperação (links gerados pelo administrador; não há envio de e-mail)
  route('GET', '/token/:t', 'public', async ({ params }) => {
    const t = await store.get<{ userId: string; kind: string; expires: number }>(`tokens/${sha256(params[0])}`);
    if (!t || now() > t.expires) throw fail(404, 'Ligação inválida ou expirada.');
    const u = await store.get<User>(`users/${t.userId}`);
    return json(200, { email: u?.email, name: u?.name, kind: t.kind });
  });
  route('POST', '/token/:t', 'public', async ({ params, body }) => {
    const key = `tokens/${sha256(params[0])}`;
    const t = await store.get<{ userId: string; kind: string; expires: number }>(key);
    if (!t || now() > t.expires) throw fail(404, 'Ligação inválida ou expirada.');
    const pp = passwordProblem(body?.password); if (pp) throw fail(400, pp);
    const u = await store.get<User>(`users/${t.userId}`);
    if (!u || !u.active) throw fail(404, 'Ligação inválida ou expirada.');
    u.passwordHash = await hashPassword(body.password);
    await store.set(`users/${u.id}`, u);
    await store.delete(key);
    for (const k of await store.list('sessions/')) { const s = await store.get<Session>(k); if (s?.userId === u.id) await store.delete(k); }
    await audit(u, t.kind === 'convite' ? 'convite_aceite' : 'palavra_passe_redefinida', 'utilizador', u.id);
    return json(200, { ok: true });
  });

  // Utilizadores (só administradores)
  route('GET', '/users', ADMIN, async () => {
    const out: User[] = [];
    for (const k of await store.list('users/')) { const u = await store.get<User>(k); if (u) out.push(u); }
    return json(200, { users: out.map(publicUser).sort((a, b) => a.name.localeCompare(b.name, 'pt')) });
  });
  route('POST', '/users', ADMIN, async ({ user, body }) => {
    if (!validEmail(body?.email)) throw fail(400, 'E-mail inválido.');
    if (!String(body?.name || '').trim()) throw fail(400, 'Indique o nome.');
    if (!ROLES.includes(body?.role)) throw fail(400, 'Papel inválido.');
    const u = await createUser(body.email, body.name, body.role, null);
    const token = await issueToken(u, 'convite');
    await audit(user, 'convidar_utilizador', 'utilizador', u.id, `${u.email} (${u.role})`);
    return json(201, { user: publicUser(u), token, expiresInHours: INVITE_TTL / 3600_000 });
  });
  route('PATCH', '/users/:id', ADMIN, async ({ user, params, body }) => {
    const u = await store.get<User>(`users/${params[0]}`);
    if (!u) throw fail(404, 'Utilizador não encontrado.');
    const admins = async () => { let n = 0; for (const k of await store.list('users/')) { const x = await store.get<User>(k); if (x?.active && x.role === 'ADMINISTRADOR') n++; } return n; };
    const losingAdmin = u.role === 'ADMINISTRADOR' && u.active && ((body?.role && body.role !== 'ADMINISTRADOR') || body?.active === false);
    if (losingAdmin && (await admins()) <= 1) throw fail(409, 'Tem de existir pelo menos um administrador ativo.');
    if (body?.role !== undefined) { if (!ROLES.includes(body.role)) throw fail(400, 'Papel inválido.'); u.role = body.role; }
    if (body?.active !== undefined) u.active = !!body.active;
    await store.set(`users/${u.id}`, u);
    if (!u.active || body?.role !== undefined) for (const k of await store.list('sessions/')) { const s = await store.get<Session>(k); if (s?.userId === u.id) await store.delete(k); }
    await audit(user, 'atualizar_utilizador', 'utilizador', u.id, `papel=${u.role} ativo=${u.active}`);
    return json(200, { user: publicUser(u) });
  });
  route('POST', '/users/:id/reset', ADMIN, async ({ user, params }) => {
    const u = await store.get<User>(`users/${params[0]}`);
    if (!u) throw fail(404, 'Utilizador não encontrado.');
    const token = await issueToken(u, u.passwordHash ? 'recuperacao' : 'convite');
    await audit(user, 'gerar_ligacao', 'utilizador', u.id);
    return json(200, { token, expiresInHours: INVITE_TTL / 3600_000 });
  });

  route('GET', '/audit', ADMIN, async () => {
    const keys = (await store.list('audit/')).slice(-100).reverse();
    return json(200, { entries: await Promise.all(keys.map((k) => store.get(k))) });
  });

  route('GET', '/positions', 'any', async () => json(200, { positions: await positions() }));

  // Visão geral
  route('GET', '/overview', 'any', async () => {
    const all = await listAthletes(content);
    const drafts = await Promise.all((await store.list('drafts/athletes/')).map((k) => store.get<Draft>(k)));
    const active = all.filter((a) => athleteState(a.data) === 'publicado');
    const needInfo = active.filter((a) => !a.data.photo || !a.body.trim() || a.data.position === 'A confirmar').length;
    let news = 0;
    for (const f of await content.list('src/content/noticias/')) {
      const raw = await content.readText('src/content/noticias/' + f);
      if (raw && parseDocument(raw.split(/^---\s*$/m)[1] || '').toJS()?.published !== false) news++;
    }
    const md = await mods.draftCounts();
    const recent = (await store.list('audit/')).slice(-8).reverse();
    return json(200, {
      athletes: active.length, news, highlights: active.reduce((n, a) => n + a.data.highlights.filter((h) => h.published !== false).length, 0),
      drafts: drafts.filter(Boolean).length + md.total, needInfo, pendingApproval: drafts.filter((d) => d?.workflow === 'em_revisao').length + md.pending,
      recent: await Promise.all(recent.map((k) => store.get(k))),
    });
  });

  // Atletas
  route('GET', '/athletes', 'any', async ({ url }) => {
    const all = await listAthletes(content);
    const drafts = new Map<string, Draft>();
    for (const k of await store.list('drafts/athletes/')) { const d = await store.get<Draft>(k); if (d) drafts.set(d.id, d); }
    const rows = all.map((a) => summary(a, drafts.get(a.id) ?? null));
    for (const d of drafts.values()) if (!all.find((a) => a.id === d.id)) rows.push(summary({ id: d.id, data: d.data, body: d.body }, d));
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const f = (k: string) => url.searchParams.get(k) || '';
    let out = rows.filter((r) => (!q || `${r.name} ${r.club}`.toLowerCase().includes(q)) && (!f('position') || r.position === f('position')) && (!f('country') || r.country === f('country')) && (!f('competition') || r.competition === f('competition')) && (!f('state') || r.state === f('state') || r.workflow === f('state')));
    const sort = f('sort') || 'name';
    out = out.sort((a, b) => String((a as any)[sort] ?? '').localeCompare(String((b as any)[sort] ?? ''), 'pt'));
    const page = Math.max(1, Number(f('page')) || 1), size = f('all') ? 1000 : 20;
    const opts = (k: 'position' | 'country' | 'competition') => [...new Set(rows.map((r) => r[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
    return json(200, { total: out.length, page, pageSize: size, rows: out.slice((page - 1) * size, page * size), filters: { position: opts('position'), country: opts('country'), competition: opts('competition') } });
  });

  route('GET', '/athletes/:id', 'any', async ({ params }) => json(200, await athleteView(params[0])));

  route('POST', '/athletes', EDIT, async ({ user, body }) => {
    const pos = await positions();
    const v = validateAthlete({ ...body?.data, published: false, archived: false }, pos);
    if (!v.data) throw fail(422, 'Corrija os campos assinalados.', { errors: v.errors });
    let id = validSlug(body?.id) ? body.id : slugify(v.data.name);
    if (!id) throw fail(400, 'Não foi possível gerar o endereço (slug).');
    // Homónimos: nunca reutilizar um identificador existente
    const taken = async (s: string) => !!(await rawOf(s)) || !!(await draftOf(s));
    if (await taken(id)) { if (body?.id) throw fail(409, 'Já existe um atleta com este endereço (slug).'); let n = 2; while (await taken(`${id}-${n}`)) n++; id = `${id}-${n}`; }
    const d: Draft = { id, data: v.data, body: sanitizeMarkdown(body?.body), version: 1, isNew: true, baseSha: null, workflow: 'rascunho', author: user.id, authorName: user.name, updatedAt: iso() };
    await store.set(`drafts/athletes/${id}`, d);
    await saveRevision(id, user, 'rascunho', 'criar', d.data, d.body);
    await audit(user, 'criar_rascunho', 'atleta', id, v.data.name);
    return json(201, { draft: d });
  });

  route('PUT', '/athletes/:id/draft', EDIT, async ({ user, params, body }) => {
    const id = params[0];
    const view = await athleteView(id);
    const cur = view.draft;
    const expected = Number(body?.expectedVersion ?? 0);
    if ((cur?.version ?? 0) !== expected) throw fail(409, 'Este perfil foi alterado por outra pessoa. Recarregue a página para ver a versão mais recente.', { currentVersion: cur?.version ?? 0 });
    const pos = await positions();
    const base = view.published?.data;
    const v = validateAthlete({ ...body?.data, published: base?.published ?? false, archived: base?.archived ?? false, photo: cur?.data.photo ?? base?.photo, legacyUrl: base?.legacyUrl }, pos);
    if (!v.data) throw fail(422, 'Corrija os campos assinalados.', { errors: v.errors });
    const raw = await rawOf(id);
    const d: Draft = { id, data: v.data, body: sanitizeMarkdown(body?.body), version: (cur?.version ?? 0) + 1, isNew: !raw, baseSha: raw ? sha256(raw) : null, workflow: 'rascunho', author: user.id, authorName: user.name, updatedAt: iso(), photoPending: cur?.photoPending };
    await store.set(`drafts/athletes/${id}`, d);
    await saveRevision(id, user, 'rascunho', 'guardar_rascunho', d.data, d.body);
    await audit(user, 'guardar_rascunho', 'atleta', id);
    return json(200, { draft: d });
  });

  route('DELETE', '/athletes/:id/draft', EDIT, async ({ user, params }) => {
    const d = await draftOf(params[0]);
    if (!d) throw fail(404, 'Não existe rascunho.');
    await store.delete(`drafts/athletes/${params[0]}`); await store.delete(`media/athletes/${params[0]}`);
    await audit(user, 'descartar_rascunho', 'atleta', params[0]);
    return json(200, { ok: true });
  });

  route('POST', '/athletes/:id/submit', EDIT, async ({ user, params }) => {
    const d = await draftOf(params[0]);
    if (!d) throw fail(404, 'Guarde primeiro um rascunho.');
    d.workflow = 'em_revisao'; d.updatedAt = iso();
    await store.set(`drafts/athletes/${d.id}`, d);
    await saveRevision(d.id, user, 'em_revisao', 'enviar_para_aprovacao', d.data, d.body);
    await audit(user, 'enviar_para_aprovacao', 'atleta', d.id);
    return json(200, { draft: d });
  });

  route('POST', '/athletes/:id/publish', ADMIN, async ({ user, params }) => {
    const id = params[0];
    const d = await draftOf(id);
    if (!d) throw fail(404, 'Não há alterações por publicar.');
    const raw = await rawOf(id);
    if ((raw ? sha256(raw) : null) !== d.baseSha) throw fail(409, 'O perfil publicado mudou desde que o rascunho foi criado. Reveja o rascunho antes de publicar.');
    const pos = await positions();
    const v = validateAthlete({ ...d.data, published: true, archived: false }, pos);
    if (!v.data) throw fail(422, 'O rascunho tem erros e não pode ser publicado.', { errors: v.errors });
    if (!v.data.photo) throw fail(422, 'Falta a fotografia principal do perfil.', { errors: { photo: 'Carregue a fotografia principal.' } });
    const athlete: Athlete = { id, data: v.data, body: d.body };
    const changes: FileChange[] = [{ path: `${DIR}${id}.md`, content: serializeAthlete(athlete, raw) }];
    const pending = await store.getBinary(`media/athletes/${id}`);
    const pp = photoPath(v.data.photo);
    if (pending && d.photoPending && pp) changes.push({ path: pp, content: pending });
    const res = await content.commit(changes, `Portal: publicar atleta “${v.data.name}” (${user.email})`);
    const job = { id: randomToken(6), at: iso(), kind: 'atleta', recordId: id, commit: res.commit, mode: res.mode, state: res.mode === 'fs' ? 'publicado' : 'processamento' };
    await store.set(`jobs/${job.at.replace(/[:.]/g, '-')}-${job.id}`, job);
    await saveRevision(id, user, 'publicado', 'publicar', v.data, d.body);
    await store.delete(`drafts/athletes/${id}`); await store.delete(`media/athletes/${id}`);
    await audit(user, 'publicar', 'atleta', id, res.commit ?? 'local');
    return json(200, { job });
  });

  const setArchived = (archived: boolean): Handler => async ({ user, params }) => {
    const id = params[0];
    const raw = await rawOf(id);
    if (!raw) throw fail(404, 'Só é possível arquivar ou restaurar perfis publicados no repositório.');
    const a = toAthlete(id, raw);
    if (archived && a.data.archived) throw fail(409, 'O perfil já está arquivado.');
    if (!archived && !a.data.archived) throw fail(409, 'O perfil não está arquivado.');
    a.data.archived = archived; a.data.published = false; // restaurar devolve o perfil a Rascunho (nunca publica sozinho)
    const res = await content.commit([{ path: `${DIR}${id}.md`, content: serializeAthlete(a, raw) }], `Portal: ${archived ? 'arquivar' : 'restaurar'} atleta “${a.data.name}” (${user.email})`);
    const job = { id: randomToken(6), at: iso(), kind: 'atleta', recordId: id, commit: res.commit, mode: res.mode, state: res.mode === 'fs' ? 'publicado' : 'processamento' };
    await store.set(`jobs/${job.at.replace(/[:.]/g, '-')}-${job.id}`, job);
    await saveRevision(id, user, archived ? 'arquivado' : 'rascunho', archived ? 'arquivar' : 'restaurar', a.data, a.body);
    await audit(user, archived ? 'arquivar' : 'restaurar', 'atleta', id);
    return json(200, { job });
  };
  route('POST', '/athletes/:id/archive', ADMIN, setArchived(true));
  route('POST', '/athletes/:id/restore', ADMIN, setArchived(false));

  route('GET', '/athletes/:id/revisions', 'any', async ({ params }) => {
    const keys = (await store.list(`rev/athletes/${params[0]}/`)).reverse().slice(0, 100);
    const revs = await Promise.all(keys.map((k) => store.get<any>(k)));
    return json(200, { revisions: revs.map((r) => ({ n: r.n, at: r.at, author: r.author, state: r.state, op: r.op })) });
  });
  route('POST', '/athletes/:id/revisions/:n/restore', ADMIN, async ({ user, params }) => {
    const id = params[0];
    const rev = await store.get<any>(revKey(id, Number(params[1])));
    if (!rev) throw fail(404, 'Revisão não encontrada.');
    const raw = await rawOf(id), cur = await draftOf(id);
    const published = raw ? toAthlete(id, raw) : null;
    const d: Draft = { id, data: { ...rev.data, published: published?.data.published ?? false, archived: published?.data.archived ?? false }, body: rev.body, version: (cur?.version ?? 0) + 1, isNew: !raw, baseSha: raw ? sha256(raw) : null, workflow: 'rascunho', author: user.id, authorName: user.name, updatedAt: iso() };
    await store.set(`drafts/athletes/${id}`, d);
    await saveRevision(id, user, 'rascunho', `restaurar_revisao_${rev.n}`, d.data, d.body);
    await audit(user, 'restaurar_revisao', 'atleta', id, `revisão ${rev.n}`);
    return json(200, { draft: d });
  });

  // Fotografia principal (original preservado em armazenamento privado; derivado otimizado em JPEG)
  route('POST', '/athletes/:id/photo', EDIT, async ({ user, req, params }) => {
    const id = params[0];
    const view = await athleteView(id);
    const buf = Buffer.from(await req.arrayBuffer());
    if (!buf.length) throw fail(400, 'Ficheiro vazio.');
    if (buf.length > 15 * 1024 * 1024) throw fail(413, 'A fotografia excede 15 MB.');
    if (!cfg.processImage) throw fail(501, 'O processamento de imagem não está configurado.');
    let out: Buffer;
    try { out = await cfg.processImage(buf); } catch (e) { throw fail(415, (e as Error).message || 'Ficheiro de imagem inválido.'); }
    await store.setBinary(`media/athletes/${id}`, out);
    await store.setBinary(`media-original/athletes/${id}/${now()}`, buf);
    const cur = view.draft;
    const base = view.published?.data ?? cur!.data;
    const d: Draft = cur ? { ...cur } : { id, data: structuredClone(base), body: view.published?.body ?? '', version: 0, isNew: false, baseSha: sha256((await rawOf(id)) || ''), workflow: 'rascunho', author: user.id, authorName: user.name, updatedAt: iso() };
    d.data.photo = `../../assets/uploads/atletas/${id}.jpg`; d.photoPending = true;
    d.version += 1; d.updatedAt = iso(); d.workflow = 'rascunho';
    await store.set(`drafts/athletes/${id}`, d);
    await audit(user, 'carregar_fotografia', 'atleta', id);
    return json(200, { draft: d });
  });
  route('GET', '/athletes/:id/photo', 'any', async ({ params, url }) => {
    const id = params[0];
    const view = await athleteView(id);
    const pending = view.draft?.photoPending ? await store.getBinary(`media/athletes/${id}`) : null;
    const p = photoPath(view.published?.data.photo);
    const data = pending ?? (p ? await content.readBinary(p) : null);
    if (!data) throw fail(404, 'Sem fotografia.');
    const w = Number(url.searchParams.get('w')) || 0;
    const out = w > 0 && w <= 1600 && cfg.thumbnail ? await cfg.thumbnail(data, w) : data;
    return new Response(out, { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=60', 'X-Content-Type-Options': 'nosniff' } });
  });

  // Estado da publicação
  route('GET', '/publication', 'any', async () => {
    const keys = (await store.list('jobs/')).slice(-10).reverse();
    const jobs = await Promise.all(keys.map((k) => store.get<any>(k)));
    return json(200, { jobs });
  });

  const mods = registerModules({ route: route as any, store, content, processPhoto: cfg.processImage, processLogo: cfg.processLogo, thumbnail: cfg.thumbnail, now, iso, fail, json, audit, ADMIN, EDIT });

  async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    try {
      const method = req.method.toUpperCase();
      const r = routes.find((x) => x.method === method && x.re.test(url.pathname));
      if (!r) throw fail(404, 'Não encontrado.');
      let body: any = null;
      if (!['GET', 'HEAD'].includes(method) && !url.pathname.endsWith('/photo')) {
        const ct = req.headers.get('content-type') || '';
        if (ct.includes('application/json')) { try { body = await req.json(); } catch { throw fail(400, 'Pedido inválido.'); } }
      }
      let user: User | null = null, session: Session | null = null;
      if (r.role !== 'public') {
        const cur = await currentSession(req);
        if (!cur) throw fail(401, 'Sessão inválida ou expirada. Inicie sessão novamente.');
        ({ user, session } = cur);
        if (method !== 'GET') {
          const origin = req.headers.get('origin');
          if (origin && new URL(origin).host !== url.host) throw fail(403, 'Origem não permitida.');
          if (!safeEqual(req.headers.get('x-csrf-token') || '', session!.csrf)) throw fail(403, 'Pedido recusado (token de segurança em falta).');
        }
        if (r.role !== 'any' && !r.role.includes(user!.role)) throw fail(403, 'Não tem permissão para esta operação.');
      } else if (method !== 'GET') {
        const origin = req.headers.get('origin');
        if (origin && new URL(origin).host !== url.host) throw fail(403, 'Origem não permitida.');
      }
      const params = (url.pathname.match(r.re) || []).slice(1).map(decodeURIComponent);
      return await r.handler({ req, url, params, user: user!, session: session!, body });
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { error: e.message, ...e.extra });
      console.error('[portal] erro interno:', (e as Error).message);
      return json(500, { error: 'Erro interno. Tente novamente.' });
    }
  }
  return { handle, createUser };
}
