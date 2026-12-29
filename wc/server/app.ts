/** Aplicação do painel em produção: autenticação + utilizadores + histórico + API do Wealth Control, com publicação real no GitHub. */
import { mkdirSync } from 'node:fs';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Store } from './store.ts';
import { Workspace } from './workspace.ts';
import { commitChanges, type GhConfig } from './github.ts';
import * as A from './auth.ts';
import { createBatch } from './batch.ts';

export type AppEnv = { sessionSecret: string; setupCode?: string; github?: GhConfig; secureCookie?: boolean };
export type AppDeps = { store: Store; bundle: string; root: string; env: AppEnv; /** tempo máximo de envio de imagens por pedido do lote (testes) */ batchBudgetMs?: number; core: (req: Request) => Promise<Response> };

const json = (o: unknown, status = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });
const eq = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
/** Caminhos que só um administrador pode alterar (estilos globais e definições do site). */
const ADMIN_WRITE = [/^\/design\//, /^\/data\/(site|social)/, /^\/clubs\/[a-z0-9-]+$/];

export function createApp(d: AppDeps) {
  const ws = new Workspace(d.bundle, d.root, d.store);
  mkdirSync(d.root, { recursive: true });
  let queue: Promise<unknown> = Promise.resolve(); // um pedido de escrita de cada vez por instância

  const cookie = (s: A.Session | null) => {
    const base = `wc_session=${s ? A.signSession(s, d.env.sessionSecret) : ''}; Path=/; HttpOnly; SameSite=Strict${d.env.secureCookie === false ? '' : '; Secure'}`;
    return s ? `${base}; Max-Age=${12 * 3600}` : `${base}; Max-Age=0`;
  };
  const audit = async (who: string, what: string, detail = '', commit = '') => { const at = new Date().toISOString(); await d.store.set(`audit:${at}-${randomBytes(3).toString('hex')}`, JSON.stringify({ at, who, what, detail, commit })); };
  const batch = createBatch({ store: d.store, bundle: d.bundle, github: d.env.github, ws, audit, budgetMs: d.batchBudgetMs });
  const ip = (r: Request) => (r.headers.get('x-nf-client-connection-ip') ?? r.headers.get('x-forwarded-for') ?? 'x').split(',')[0].trim();

  async function handle(req: Request): Promise<Response> {
    if (!d.env.sessionSecret || d.env.sessionSecret.length < 24) return json({ error: 'Painel não configurado: falta WC_SESSION_SECRET (mínimo 24 caracteres).' }, 503);
    const url = new URL(req.url); const path = url.pathname.replace(/^\/__wc\/api/, '') || '/';
    const write = req.method !== 'GET' && req.method !== 'HEAD';
    if (write) { const o = req.headers.get('origin'); if (!o || new URL(o).host !== url.host) return json({ error: 'Pedido recusado (origem inválida).' }, 403); }
    const body = async () => { try { return await req.json(); } catch { return {}; } };

    if (path === '/auth/status' && !write) return json({ needsSetup: (await A.countUsers(d.store)) === 0 && !!d.env.setupCode });
    if (path === '/auth/setup' && write) {
      if ((await A.countUsers(d.store)) > 0 || !d.env.setupCode) return json({ error: 'A configuração inicial já foi feita.' }, 409);
      const b: any = await body(); const e = A.normEmail(String(b.email ?? ''));
      if (!A.okEmail(e)) return json({ error: 'E-mail inválido.' }, 400);
      if (typeof b.code !== 'string' || !eq(b.code, d.env.setupCode)) return json({ error: 'Código de configuração incorreto.' }, 403);
      const pp = A.passwordProblem(b.password); if (pp) return json({ error: pp }, 400);
      const u: A.User = { email: e, name: String(b.name ?? '').trim().slice(0, 80) || e, role: 'admin', hash: A.hashPassword(b.password), active: true, created: new Date().toISOString() };
      await A.putUser(d.store, u); await audit(e, 'Administrador inicial criado');
      return json({ ok: true }, 200, { 'set-cookie': cookie({ email: u.email, name: u.name, role: 'admin', exp: Date.now() + 12 * 3600_000 }) });
    }
    if (path === '/auth/login' && write) {
      const b: any = await body(); const e = A.normEmail(String(b.email ?? '')); const lid = `${e}|${ip(req)}`;
      if (await A.lockedOut(d.store, lid)) return json({ error: 'Demasiadas tentativas. Tenta novamente dentro de 15 minutos.' }, 429);
      const u = A.okEmail(e) ? await A.getUser(d.store, e) : null;
      const ok = !!u && u.active && typeof b.password === 'string' && A.verifyPassword(b.password, u.hash);
      if (!ok) { await A.noteFail(d.store, lid); return json({ error: 'E-mail ou palavra-passe incorretos.' }, 401); }
      await A.clearFails(d.store, lid); await audit(u!.email, 'Início de sessão');
      return json({ ok: true, user: { email: u!.email, name: u!.name, role: u!.role } }, 200, { 'set-cookie': cookie({ email: u!.email, name: u!.name, role: u!.role, exp: Date.now() + 12 * 3600_000 }) });
    }
    if (path === '/auth/invite' && !write) { const lid = `inv|${ip(req)}`; if (await A.lockedOut(d.store, lid)) return json({ error: 'Demasiadas tentativas. Tenta novamente dentro de 15 minutos.' }, 429); const i = await A.getInvite(d.store, url.searchParams.get('t')); if (!i) { await A.noteFail(d.store, lid); return json({ error: 'Este convite não é válido ou já expirou.' }, 404); } return json({ ok: true }); }
    if (path === '/auth/invite' && write) {
      const lid = `inv|${ip(req)}`; if (await A.lockedOut(d.store, lid)) return json({ error: 'Demasiadas tentativas. Tenta novamente dentro de 15 minutos.' }, 429);
      const b: any = await body(); const i = await A.getInvite(d.store, b.token);
      if (!i) { await A.noteFail(d.store, lid); return json({ error: 'Este convite não é válido ou já expirou.' }, 404); }
      const e = A.normEmail(String(b.email ?? '')); if (!A.okEmail(e)) return json({ error: 'E-mail inválido.' }, 400);
      const pp = A.passwordProblem(b.password); if (pp) return json({ error: pp }, 400);
      if (await A.getUser(d.store, e)) return json({ error: 'Já existe um utilizador com este e-mail.' }, 409);
      await A.delInvite(d.store, i.id); // utilização única
      const u: A.User = { email: e, name: String(b.name ?? '').trim().slice(0, 80) || e, role: 'admin', hash: A.hashPassword(b.password), active: true, created: new Date().toISOString() };
      await A.putUser(d.store, u); await audit(e, 'Conta de administrador criada por convite', `convite de ${i.by}`);
      return json({ ok: true }, 200, { 'set-cookie': cookie({ email: u.email, name: u.name, role: 'admin', exp: Date.now() + 12 * 3600_000 }) });
    }
    if (path === '/auth/logout' && write) return json({ ok: true }, 200, { 'set-cookie': cookie(null) });

    // tudo o resto exige sessão válida e utilizador ainda ativo
    const s = A.readSession(A.cookieOf(req, 'wc_session'), d.env.sessionSecret);
    const user = s ? await A.getUser(d.store, s.email) : null;
    if (!s || !user || !user.active) return json({ error: 'Sessão expirada. Inicia sessão.' }, 401, { 'set-cookie': cookie(null) });
    const me = { email: user.email, name: user.name, role: user.role };
    if (path === '/auth/me') return json({ user: me });
    if (path === '/auth/password' && write) {
      const b: any = await body(); if (typeof b.current !== 'string' || !A.verifyPassword(b.current, user.hash)) return json({ error: 'A palavra-passe atual não está correta.' }, 403);
      const pp = A.passwordProblem(b.next); if (pp) return json({ error: pp }, 400);
      await A.putUser(d.store, { ...user, hash: A.hashPassword(b.next), mustChange: false }); await audit(user.email, 'Palavra-passe alterada'); return json({ ok: true });
    }
    if (path === '/status') return json({ github: !!d.env.github, repo: d.env.github?.repo ?? null, branch: d.env.github?.branch ?? null, user: me });
    if (path === '/history') { const keys = (await d.store.list('audit:')).slice(-200).reverse(); const items = []; for (const k of keys) items.push(JSON.parse((await d.store.get(k))!)); return json({ items }); }

    if (path.startsWith('/users')) {
      if (user.role !== 'admin') return json({ error: 'Só administradores gerem utilizadores.' }, 403);
      if (!write && path === '/users') return json({ items: await A.listUsers(d.store) });
      if (path === '/users/invites' && !write) return json({ items: await A.listInvites(d.store) });
      if (path === '/users/invites' && req.method === 'POST') { const i = await A.createInvite(d.store, user.email); await audit(user.email, 'Convite de administrador criado', `válido até ${new Date(i.exp).toISOString()}`); return json({ ok: true, invite: i }); }
      const mi = path.match(/^\/users\/invites\/([a-f0-9]{24})$/);
      if (mi && req.method === 'DELETE') { await A.delInvite(d.store, mi[1]); await audit(user.email, 'Convite revogado'); return json({ ok: true }); }
      if (write && path === '/users' && req.method === 'POST') {
        const b: any = await body(); const e = A.normEmail(String(b.email ?? '')); if (!A.okEmail(e)) return json({ error: 'E-mail inválido.' }, 400);
        if (await A.getUser(d.store, e)) return json({ error: 'Já existe um utilizador com este e-mail.' }, 409);
        if (b.role !== 'admin' && b.role !== 'editor') return json({ error: 'Perfil inválido.' }, 400);
        const pp = A.passwordProblem(b.password); if (pp) return json({ error: pp }, 400);
        await A.putUser(d.store, { email: e, name: String(b.name ?? '').trim().slice(0, 80) || e, role: b.role, hash: A.hashPassword(b.password), active: true, created: new Date().toISOString(), mustChange: true });
        await audit(user.email, 'Utilizador criado', `${e} (${b.role})`); return json({ ok: true });
      }
      const m = path.match(/^\/users\/([^/]+)$/);
      if (m && req.method === 'PATCH') {
        const e = A.normEmail(decodeURIComponent(m[1])); const t = await A.getUser(d.store, e); if (!t) return json({ error: 'Utilizador desconhecido.' }, 404);
        const b: any = await body(); const n = { ...t };
        if (b.role === 'admin' || b.role === 'editor') n.role = b.role;
        if (typeof b.active === 'boolean') n.active = b.active;
        if (b.password !== undefined) { const pp = A.passwordProblem(b.password); if (pp) return json({ error: pp }, 400); n.hash = A.hashPassword(b.password); n.mustChange = true; }
        const admins = (await A.listUsers(d.store)).filter((x) => x.role === 'admin' && x.active && x.email !== e).length + (n.role === 'admin' && n.active ? 1 : 0);
        if (admins < 1) return json({ error: 'Tem de existir pelo menos um administrador ativo.' }, 409);
        if (e === user.email && (!n.active || n.role !== 'admin')) return json({ error: 'Não podes desativar nem despromover a tua própria conta.' }, 409);
        await A.putUser(d.store, n); await audit(user.email, 'Utilizador alterado', `${e}${b.password ? ' (palavra-passe reposta)' : ''}${b.role ? ` perfil ${n.role}` : ''}${typeof b.active === 'boolean' ? (n.active ? ' reativado' : ' desativado') : ''}`); return json({ ok: true });
      }
      return json({ error: 'Não encontrado' }, 404);
    }

    if (write && user.role !== 'admin' && ADMIN_WRITE.some((r) => r.test(path))) return json({ error: 'Esta alteração requer um administrador.' }, 403);

    // publicação em lote dos rascunhos de atletas: mesma sessão e mesmas permissões da publicação individual
    if (path.startsWith('/lote/')) { const go = () => batch.handle(path, req, { name: user.name, email: user.email }); if (!write) return go(); const p = queue.then(go, go); queue = p.catch(() => {}); return p; }

    // API do conteúdo: área de trabalho local sincronizada com Blobs; publicar = commit no GitHub
    const run = async (): Promise<Response> => {
      ws.hydrateContent(); await ws.pullDrafts();
      const res = await d.core(req);
      if (!write || res.status >= 400) return res;
      await ws.pushDrafts();
      const ch = ws.changes();
      if (!ch.length) { if (!/\/publish(-all)?$/.test(path)) return res; const o = await res.json().catch(() => ({})); return json({ ...o, noChanges: true }, res.status); }
      if (!d.env.github) { return json({ error: 'A publicação real não está configurada (GITHUB_TOKEN, GITHUB_REPO).' }, 503); }
      try {
        const names = ch.slice(0, 3).map((c) => c.path.split('/').pop()).join(', ');
        const msg = `Wealth Control: ${ch.length} ficheiro(s) (${names}${ch.length > 3 ? '…' : ''})\n\nPublicado por ${user.name} <${user.email}> através do painel.`;
        const c = await commitChanges(d.env.github, ch, msg, { name: user.name, email: user.email });
        ws.markCommitted(); await audit(user.email, 'Publicado', `${ch.length} ficheiro(s): ${ch.map((x) => x.path).slice(0, 8).join(', ')}`, c.sha);
        const out = await res.text(); const o = (() => { try { return JSON.parse(out); } catch { return {}; } })();
        return json({ ...o, committed: { sha: c.sha, url: c.url, files: ch.length } }, res.status);
      } catch (e) { await audit(user.email, 'Falha ao publicar', (e as Error).message); return json({ error: `Não foi possível publicar no GitHub: ${(e as Error).message}` }, 502); }
    };
    if (!write) { ws.hydrateContent(); await ws.pullDrafts(); return d.core(req); }
    const p = queue.then(run, run); queue = p.catch(() => {}); return p;
  }
  return { handle, ws };
}
