import { createModules } from './modules-ui.ts';
/* Wealth Management Portal — interface. Toda a autorização real acontece na API; aqui só se adapta a interface ao papel. */
type Role = 'ADMINISTRADOR' | 'EDITOR' | 'CONSULTA';
interface User { id: string; email: string; name: string; role: Role; active: boolean; pendingInvite?: boolean; lastLoginAt?: string }
const root = document.getElementById('app') as HTMLElement;
const LOGO = root.dataset.logo || '';
const S: { user: User | null; csrf: string; setup: boolean } = { user: null, csrf: '', setup: false };
let dirty = false;

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const $ = <T extends HTMLElement = HTMLElement>(sel: string, el: ParentNode = document) => el.querySelector(sel) as T | null;
const $$ = <T extends HTMLElement = HTMLElement>(sel: string, el: ParentNode = document) => [...el.querySelectorAll(sel)] as T[];
const ROLE_LABEL: Record<string, string> = { ADMINISTRADOR: 'Administrador', EDITOR: 'Editor', CONSULTA: 'Consulta' };
const STATE_LABEL: Record<string, string> = { publicado: 'Publicado', rascunho: 'Rascunho', arquivado: 'Arquivado', em_revisao: 'Em revisão' };
const ACTION_LABEL: Record<string, string> = { login: 'Início de sessão', logout: 'Fim de sessão', login_falhou: 'Início de sessão falhado', criar_rascunho: 'Criou rascunho', guardar_rascunho: 'Guardou rascunho', enviar_para_aprovacao: 'Enviou para aprovação', publicar: 'Publicou', arquivar: 'Arquivou', restaurar: 'Restaurou', restaurar_revisao: 'Restaurou revisão', descartar_rascunho: 'Descartou rascunho', carregar_fotografia: 'Carregou fotografia', convidar_utilizador: 'Convidou utilizador', atualizar_utilizador: 'Atualizou utilizador', gerar_ligacao: 'Gerou ligação', criar_administrador: 'Criou administrador', convite_aceite: 'Aceitou convite', palavra_passe_redefinida: 'Redefiniu palavra-passe' };
const canEdit = () => S.user?.role === 'ADMINISTRADOR' || S.user?.role === 'EDITOR';
const isAdmin = () => S.user?.role === 'ADMINISTRADOR';
const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const badge = (s: string) => `<span class="badge ${esc(s)}">${esc(STATE_LABEL[s] || s)}</span>`;

class ApiError extends Error { status: number; data: any; constructor(status: number, data: any) { super(data?.error || 'Erro'); this.status = status; this.data = data; } }
async function api<T = any>(method: string, path: string, body?: unknown, raw?: Blob): Promise<T> {
  const headers: Record<string, string> = {};
  if (S.csrf) headers['x-csrf-token'] = S.csrf;
  let payload: BodyInit | undefined;
  if (raw) { payload = raw; headers['content-type'] = raw.type || 'image/jpeg'; }
  else if (body !== undefined) { payload = JSON.stringify(body); headers['content-type'] = 'application/json'; }
  const res = await fetch('/api' + path, { method, headers, body: payload, credentials: 'same-origin' });
  let data: any = null;
  try { data = await res.json(); } catch { /* resposta sem corpo */ }
  if (res.status === 401 && S.user) { S.user = null; S.csrf = ''; dirty = false; route(); }
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

function toast(msg: string, bad = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : ''); t.setAttribute('role', bad ? 'alert' : 'status'); t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), bad ? 6000 : 3500);
}

function confirmDialog(title: string, text: string, ok = 'Confirmar', danger = false): Promise<boolean> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.setAttribute('aria-labelledby', 'dlg-t');
    d.innerHTML = `<h2 id="dlg-t">${esc(title)}</h2><p>${esc(text)}</p><div class="actions"><button class="btn" value="no">Cancelar</button><button class="btn ${danger ? 'danger' : 'primary'}" value="yes">${esc(ok)}</button></div>`;
    document.body.append(d);
    d.addEventListener('click', (e) => { const v = (e.target as HTMLElement).closest('button')?.value; if (v) { d.close(); resolve(v === 'yes'); } });
    d.addEventListener('cancel', () => resolve(false));
    d.addEventListener('close', () => d.remove());
    d.showModal();
  });
}

const M = createModules({
  api, esc, $, $$, shell: (a, t, i) => shell(a, t, i), toast, confirmDialog, badge, fmt, canEdit, isAdmin, setDirty: (v) => { dirty = v; },
});

/* ------------------------------------------------------------------ Shell */
const ICONS: Record<string, string> = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M17 4.5a3.5 3.5 0 010 7M22 20c0-3-2-4.8-5-5.3"/>',
  doc: '<path d="M6 3h9l4 4v14H6zM14 3v5h5"/>', play: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>', img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', out: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>', coll: '<path d="M15 6l-6 6 6 6"/>', hand: '<path d="M3 12l5-3 4 2 4-2 5 3-5 4h-4l-4-4"/>', club: '<path d="M12 3l8 3v6c0 5-3 8-8 9-5-1-8-4-8-9V6z"/>', news: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
};
const ico = (n: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const NAV: { key: string; label: string; icon: string; href?: string; admin?: boolean }[] = [
  { key: 'visao', label: 'Visão geral', icon: 'home', href: '#/' },
  { key: 'atletas', label: 'Atletas', icon: 'user', href: '#/atletas' },
  { key: 'treinadores', label: 'Treinadores', icon: 'users', href: '#/m/treinadores' }, { key: 'clubes', label: 'Clubes', icon: 'club', href: '#/m/clubes' }, { key: 'noticias', label: 'Notícias', icon: 'news', href: '#/m/noticias' },
  { key: 'highlights', label: 'Highlights', icon: 'play', href: '#/highlights' }, { key: 'fotografias', label: 'Fotografias', icon: 'img', href: '#/fotografias' }, { key: 'paginas', label: 'Páginas', icon: 'doc', href: '#/modulo/paginas' },
  { key: 'equipa', label: 'Equipa', icon: 'users', href: '#/m/equipa' }, { key: 'parceiros', label: 'Parceiros', icon: 'hand', href: '#/modulo/parceiros' }, { key: 'traducoes', label: 'Traduções', icon: 'globe', href: '#/modulo/traducoes' },
  { key: 'contactos', label: 'Contactos', icon: 'mail', href: '#/modulo/contactos' },
  { key: 'utilizadores', label: 'Utilizadores', icon: 'shield', href: '#/utilizadores', admin: true },
  { key: 'definicoes', label: 'Definições', icon: 'cog', href: '#/modulo/definicoes' },
];

function shell(active: string, title: string, inner: string) {
  const collapsed = localStorage.getItem('wp-collapsed') === '1';
  const items = NAV.filter((n) => !n.admin || isAdmin()).map((n) => n.href
    ? `<li><a href="${n.href}" ${n.key === active ? 'aria-current="page"' : ''}>${ico(n.icon)}<span>${esc(n.label)}</span></a></li>`
    : `<li><span class="soon" aria-disabled="true" title="Módulo ainda não disponível">${ico(n.icon)}<span>${esc(n.label)}</span><small>Em breve</small></span></li>`).join('');
  root.innerHTML = `<div class="shell ${collapsed ? 'collapsed' : ''}" id="shell">
    <aside class="side" aria-label="Navegação principal"><div class="brand"><img src="${LOGO}" alt="Wealth Sports Management"></div>
      <nav><ul class="nav">${items}</ul></nav>
      <div class="side-foot"><div class="who"><b>${esc(S.user!.name)}</b>${esc(ROLE_LABEL[S.user!.role])}</div><button class="icon-btn" id="logout" title="Terminar sessão" aria-label="Terminar sessão">${ico('out')}</button></div></aside>
    <div class="main"><header class="top"><button class="icon-btn menu-btn" id="menu" aria-label="Abrir menu">${ico('menu')}</button><button class="icon-btn collapse-btn" id="collapse" aria-label="Recolher menu lateral">${ico('menu')}</button>
      <strong class="grow">${esc(title)}</strong><span class="hint">${esc(S.user!.email)}</span></header>
      <main class="content" id="main" tabindex="-1">${inner}</main></div></div>`;
  $('#collapse')!.onclick = () => { const s = $('#shell')!; s.classList.toggle('collapsed'); try { localStorage.setItem('wp-collapsed', s.classList.contains('collapsed') ? '1' : '0'); } catch { /* opcional */ } };
  $('#menu')!.onclick = () => $('#shell')!.classList.toggle('open');
  $('#main')!.onclick = () => $('#shell')!.classList.remove('open');
  $('#logout')!.onclick = async () => { if (dirty && !(await confirmDialog('Alterações por guardar', 'Se terminar a sessão perde as alterações não guardadas.', 'Terminar sessão', true))) return; dirty = false; try { await api('POST', '/logout'); } catch { /* sessão já inválida */ } S.user = null; S.csrf = ''; location.hash = '#/'; route(); };
}

/* ------------------------------------------------------------------ Autenticação */
function authBox(title: string, body: string) {
  root.innerHTML = `<div class="login"><div class="card"><img src="${LOGO}" alt="Wealth Sports Management"><h1>${esc(title)}</h1>${body}</div></div>`;
}
function viewLogin() {
  authBox('Wealth Management Portal', `<p class="hint">Acesso reservado à equipa Wealth.</p>
    <form id="f" novalidate><div id="msg" role="alert"></div>
      <label class="f">E-mail<input type="email" name="email" autocomplete="username" required></label>
      <label class="f">Palavra-passe<input type="password" name="password" autocomplete="current-password" required></label>
      <button class="btn primary" type="submit">Entrar</button></form>
      ${S.setup ? '<p class="hint"><a href="#/configurar">Configurar o primeiro administrador</a></p>' : ''}
      <p class="hint">Esqueceu-se da palavra-passe? Peça uma nova ligação a um administrador.</p>`);
  $('input[name=email]')!.focus();
  $<HTMLFormElement>('#f')!.onsubmit = async (e) => {
    e.preventDefault(); const fd = new FormData(e.target as HTMLFormElement);
    const btn = $<HTMLButtonElement>('button[type=submit]')!; btn.disabled = true; btn.textContent = 'A entrar…';
    try {
      const r = await api('POST', '/login', { email: fd.get('email'), password: fd.get('password') });
      S.user = r.user; S.csrf = r.csrf; location.hash = location.hash.startsWith('#/convite') || location.hash.startsWith('#/configurar') ? '#/' : location.hash || '#/'; route();
    } catch (err) { $('#msg')!.innerHTML = `<div class="banner bad">${esc((err as Error).message)}</div>`; btn.disabled = false; btn.textContent = 'Entrar'; }
  };
}
function viewSetup() {
  authBox('Criar o primeiro administrador', `<form id="f" novalidate><div id="msg" role="alert"></div>
    <label class="f">Código de configuração<input type="password" name="token" required></label>
    <label class="f">Nome<input type="text" name="name" required></label>
    <label class="f">E-mail<input type="email" name="email" required></label>
    <label class="f">Palavra-passe<input type="password" name="password" autocomplete="new-password" required><span class="hint">Mínimo 12 caracteres.</span></label>
    <button class="btn primary">Criar administrador</button></form>`);
  $<HTMLFormElement>('#f')!.onsubmit = async (e) => {
    e.preventDefault(); const fd = Object.fromEntries(new FormData(e.target as HTMLFormElement));
    try { await api('POST', '/setup', fd); S.setup = false; toast('Administrador criado. Inicie sessão.'); location.hash = '#/'; route(); }
    catch (err) { $('#msg')!.innerHTML = `<div class="banner bad">${esc((err as Error).message)}</div>`; }
  };
}
async function viewToken(token: string) {
  let info: any;
  try { info = await api('GET', '/token/' + encodeURIComponent(token)); } catch { authBox('Ligação inválida', '<p>Esta ligação é inválida ou já expirou. Peça uma nova a um administrador.</p><a class="btn" href="#/">Ir para o início de sessão</a>'); return; }
  authBox(info.kind === 'convite' ? 'Definir palavra-passe' : 'Nova palavra-passe', `<p class="hint">${esc(info.email)}</p><form id="f" novalidate><div id="msg" role="alert"></div>
    <label class="f">Palavra-passe<input type="password" name="password" autocomplete="new-password" required><span class="hint">Mínimo 12 caracteres.</span></label>
    <label class="f">Repetir palavra-passe<input type="password" name="again" autocomplete="new-password" required></label><button class="btn primary">Guardar</button></form>`);
  $<HTMLFormElement>('#f')!.onsubmit = async (e) => {
    e.preventDefault(); const fd = new FormData(e.target as HTMLFormElement);
    if (fd.get('password') !== fd.get('again')) { $('#msg')!.innerHTML = '<div class="banner bad">As palavras-passe não coincidem.</div>'; return; }
    try { await api('POST', '/token/' + encodeURIComponent(token), { password: fd.get('password') }); toast('Palavra-passe definida. Inicie sessão.'); location.hash = '#/'; route(); }
    catch (err) { $('#msg')!.innerHTML = `<div class="banner bad">${esc((err as Error).message)}</div>`; }
  };
}

/* ------------------------------------------------------------------ Visão geral */
async function viewOverview() {
  shell('visao', 'Visão geral', '<p class="empty">A carregar…</p>');
  const o = await api('GET', '/overview');
  const stat = (label: string, v: unknown, href = '') => `<div class="card stat">${href ? `<a href="${href}" style="text-decoration:none;color:inherit">` : ''}<span>${esc(label)}</span><b>${esc(v)}</b>${href ? '</a>' : ''}</div>`;
  const recent = (o.recent as any[]).filter(Boolean);
  $('#main')!.innerHTML = `<div class="head"><div><h1>Visão geral</h1><p>Estado atual do conteúdo do site.</p></div></div>
    <div class="grid stats">${stat('ATLETAS ATIVOS', o.athletes, '#/atletas?state=publicado')}${stat('NOTÍCIAS PUBLICADAS', o.news)}${stat('HIGHLIGHTS DISPONÍVEIS', o.highlights)}${stat('RASCUNHOS', o.drafts, '#/atletas?state=rascunho')}${stat('PERFIS A PRECISAR DE INFORMAÇÃO', o.needInfo)}${stat('PEDIDOS DE PUBLICAÇÃO', o.pendingApproval, '#/atletas?state=em_revisao')}</div>
    <h2 style="margin:28px 0 12px">Ações rápidas</h2>
    <div class="actions">${canEdit() ? '<a class="btn primary" href="#/atletas/novo">Adicionar atleta</a>' : ''}<a class="btn" href="#/atletas">Ver atletas</a>${isAdmin() ? '<a class="btn" href="#/utilizadores">Gerir utilizadores</a>' : ''}</div>
    <p class="hint" style="margin-top:10px">Treinadores, notícias, highlights globais, fotografias e edição do website chegam nas próximas fases.</p>
    <h2 style="margin:28px 0 12px">Atividade recente</h2>
    <div class="card table-wrap">${recent.length ? `<table><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Registo</th></tr></thead><tbody>${recent.map((a) => `<tr><td>${fmt(a.at)}</td><td>${esc(a.email || '—')}</td><td>${esc(ACTION_LABEL[a.action] || a.action)}</td><td>${esc(a.recordId)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Ainda não há atividade registada.</p>'}</div>`;
}

/* ------------------------------------------------------------------ Lista de atletas */
async function viewAthletes(params: URLSearchParams) {
  shell('atletas', 'Atletas', '<p class="empty">A carregar…</p>');
  const r = await api('GET', '/athletes?' + params.toString());
  const sel = (name: string, label: string, opts: string[]) => `<select name="${name}" aria-label="${label}"><option value="">${label}</option>${opts.map((o) => `<option ${params.get(name) === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  const states = [['publicado', 'Publicado'], ['rascunho', 'Rascunho'], ['em_revisao', 'Em revisão'], ['arquivado', 'Arquivado']];
  const pages = Math.max(1, Math.ceil(r.total / r.pageSize));
  $('#main')!.innerHTML = `<div class="head"><div><h1>Atletas</h1><p>${r.total} ${r.total === 1 ? 'resultado' : 'resultados'}</p></div>${canEdit() ? '<a class="btn primary" href="#/atletas/novo">Adicionar atleta</a>' : ''}</div>
    <form class="filters" id="flt"><input type="text" name="q" value="${esc(params.get('q'))}" placeholder="Pesquisar por nome ou clube" aria-label="Pesquisar por nome ou clube">
      ${sel('position', 'Posição', r.filters.position)}${sel('country', 'Nacionalidade', r.filters.country)}${sel('competition', 'Competição', r.filters.competition)}
      <select name="state" aria-label="Estado"><option value="">Estado</option>${states.map(([v, l]) => `<option value="${v}" ${params.get('state') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select name="sort" aria-label="Ordenar"><option value="name">Ordenar: nome</option><option value="club" ${params.get('sort') === 'club' ? 'selected' : ''}>Ordenar: clube</option><option value="position" ${params.get('sort') === 'position' ? 'selected' : ''}>Ordenar: posição</option><option value="state" ${params.get('sort') === 'state' ? 'selected' : ''}>Ordenar: estado</option></select>
      <button class="btn" type="submit">Filtrar</button></form>
    <div class="card table-wrap">${r.rows.length ? `<table><thead><tr><th></th><th>Atleta</th><th>Clube</th><th>Posição</th><th>Nacionalidade</th><th>Estado</th><th>Última atualização</th><th></th></tr></thead><tbody>${r.rows.map((a: any) => `<tr>
      <td>${a.hasPhoto ? `<img class="thumb" loading="lazy" alt="" src="/api/athletes/${encodeURIComponent(a.id)}/photo?w=96&v=${esc(a.updatedAt || '')}">` : '<span class="thumb"></span>'}</td>
      <td><a class="row-link" href="#/atletas/${encodeURIComponent(a.id)}">${esc(a.name)}</a></td><td>${esc(a.club) || '—'}</td><td>${esc(a.position)}</td><td>${esc(a.country) || '—'}</td>
      <td>${badge(a.state)}${a.workflow === 'em_revisao' ? ' ' + badge('em_revisao') : a.hasDraft ? ' <span class="hint">· rascunho por publicar</span>' : ''}</td><td>${fmt(a.updatedAt)}</td>
      <td><a class="btn" href="#/atletas/${encodeURIComponent(a.id)}">${canEdit() ? 'Editar' : 'Ver'}</a></td></tr>`).join('')}</tbody></table>` : `<p class="empty">Nenhum atleta corresponde aos filtros.</p>`}</div>
    <div class="pager"><button class="btn" id="prev" ${r.page <= 1 ? 'disabled' : ''}>Anterior</button><span>Página ${r.page} de ${pages}</span><button class="btn" id="next" ${r.page >= pages ? 'disabled' : ''}>Seguinte</button></div>`;
  const go = (page: number) => { const p = new URLSearchParams(new FormData($<HTMLFormElement>('#flt')!) as any); for (const [k, v] of [...p]) if (!v) p.delete(k); if (page > 1) p.set('page', String(page)); location.hash = '#/atletas' + (p.toString() ? '?' + p : ''); };
  $<HTMLFormElement>('#flt')!.onsubmit = (e) => { e.preventDefault(); go(1); };
  $$<HTMLSelectElement>('#flt select').forEach((s) => (s.onchange = () => go(1)));
  $('#prev')!.onclick = () => go(r.page - 1); $('#next')!.onclick = () => go(r.page + 1);
}

/* ------------------------------------------------------------------ Editor de atleta */
interface Form { id: string | null; isNew: boolean; version: number; data: any; body: string; workflow: string | null; published: any | null; hasDraft: boolean; state: string; errors: Record<string, string>; tab: string; positions: any[] }
let F: Form;
const getPath = (o: any, p: string) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const setPath = (o: any, p: string, v: unknown) => { const ks = p.split('.'); const last = ks.pop()!; const t = ks.reduce((a, k) => (a[k] ??= {}), o); t[last] = v; };
const blank = () => ({ name: '', position: '', nationality: '', club: '', competition: '', birthDate: '', height: '', foot: '', photoAlt: '', featured: false, order: 100, status: 'validar', links: {}, achievements: [], highlights: [], youtubeAliases: [], bioEn: '', positionEn: '' });

async function viewAthlete(idParam: string, tab = 'geral') {
  shell('atletas', 'Atletas', '<p class="empty">A carregar…</p>');
  const positions = (await api('GET', '/positions')).positions;
  if (idParam === 'novo') {
    F = { id: null, isNew: true, version: 0, data: blank(), body: '', workflow: null, published: null, hasDraft: false, state: 'rascunho', errors: {}, tab, positions };
  } else {
    const r = await api('GET', '/athletes/' + encodeURIComponent(idParam));
    const src = r.draft ?? r.published;
    F = { id: idParam, isNew: false, version: r.draft?.version ?? 0, data: structuredClone(src.data), body: src.body ?? '', workflow: r.draft?.workflow ?? null, published: r.published, hasDraft: !!r.draft, state: r.state, errors: {}, tab, positions };
  }
  dirty = false; renderAthlete();
}

const fld = (label: string, path: string, o: { type?: string; req?: boolean; hint?: string; ph?: string; opts?: [string, string][]; ro?: boolean } = {}) => {
  const v = getPath(F.data, path) ?? ''; const err = F.errors[path]; const dis = !canEdit() || o.ro ? 'disabled' : '';
  const inner = o.opts
    ? `<select data-p="${path}" ${dis}><option value="">—</option>${o.opts.map(([val, l]) => `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`
    : o.type === 'checkbox' ? `<input type="checkbox" data-p="${path}" ${v ? 'checked' : ''} ${dis} style="width:auto">`
    : `<input type="${o.type || 'text'}" data-p="${path}" value="${esc(v)}" placeholder="${esc(o.ph || '')}" ${dis}>`;
  const id = 'f-' + path.replace(/\W/g, '_');
  const msgs = `${o.hint ? `<span class="hint" id="${id}-h">${esc(o.hint)}</span>` : ''}${err ? `<span class="err" role="alert" id="${id}-e">${esc(err)}</span>` : ''}`;
  return `<div class="fw ${err ? 'field-error' : ''}"><label class="f"><span class="lt">${esc(label)}${o.req ? ' <span class="req" aria-hidden="true">*</span>' : ''}</span>${inner.replace('data-p=', `id="${id}" aria-invalid="${err ? 'true' : 'false'}" ${o.hint || err ? `aria-describedby="${o.hint ? id + '-h ' : ''}${err ? id + '-e' : ''}"` : ''} data-p=`)}</label>${msgs}</div>`;
};
const ytThumb = (url: string) => { try { const u = new URL(url); const id = u.hostname === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') || ''; return /^[\w-]{6,15}$/.test(id) ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : ''; } catch { return ''; } };

function tabGeral() {
  const pos = F.positions.map((p: any) => [p.pt, p.pt] as [string, string]);
  const grp = F.positions.find((p: any) => p.pt === F.data.position)?.group;
  return `<div class="form-grid">${fld('Nome', 'name', { req: true })}
    <label class="f">Endereço (slug)<input type="text" value="${esc(F.id ?? 'gerado automaticamente a partir do nome')}" disabled><span class="hint">O endereço mantém-se estável depois de criado.</span></label>
    ${fld('Posição principal', 'position', { req: true, opts: pos, hint: grp ? `Grupo no site: ${grp}` : 'Determina o grupo do Mapa de Talentos e os filtros.' })}
    ${fld('Nacionalidade', 'nationality', { ph: 'Portuguesa' })}${fld('Clube atual', 'club')}${fld('Competição atual', 'competition')}
    ${fld('Data de nascimento', 'birthDate', { type: 'date' })}${fld('Altura (cm)', 'height', { type: 'number' })}${fld('Pé preferencial', 'foot', { opts: [['Direito', 'Direito'], ['Esquerdo', 'Esquerdo'], ['Ambos', 'Ambos']] })}
    ${fld('Perfil Transfermarkt', 'links.transfermarkt', { type: 'url' })}${fld('Perfil zerozero', 'links.zerozero', { type: 'url' })}${fld('Instagram do atleta', 'links.instagram', { type: 'url' })}
    ${fld('Estado editorial (interno)', 'status', { opts: [['validar', 'A validar'], ['confirmado', 'Confirmado']], hint: 'Nunca é mostrado ao público.' })}
    ${fld('Ordem na lista', 'order', { type: 'number', hint: 'Menor número aparece primeiro.' })}${fld('Em destaque', 'featured', { type: 'checkbox' })}</div>
    <p class="hint" style="margin-top:18px">O logótipo do clube e o processamento automático para PNG chegam na próxima fase (Clubes).</p>`;
}
function tabFotos() {
  const id = F.id; const has = !!F.data.photo;
  return `<div class="photo-box"><div class="drop" id="drop">${has && id ? `<img id="photo-img" alt="Fotografia atual" src="/api/athletes/${encodeURIComponent(id)}/photo?w=800&v=${F.version}">` : `<div><p><b>Fotografia principal do perfil</b></p><p class="hint">${id ? 'Arraste uma fotografia para aqui ou escolha um ficheiro.' : 'Guarde primeiro o rascunho para poder carregar a fotografia.'}</p></div>`}</div>
    <div><h3>Fotografia principal do perfil</h3><p class="hint">É a única fotografia do atleta: aparece na lista, no Mapa de Talentos e no perfil. O original fica guardado em arquivo privado. Formatos JPG, PNG ou WEBP (máx. 15 MB, mín. 400 px).</p>
      ${canEdit() && id ? '<p><label class="btn" style="cursor:pointer">Escolher ficheiro<input id="file" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only"></label></p>' : ''}
      ${fld('Texto alternativo', 'photoAlt', { hint: 'Descreve a imagem para quem usa leitor de ecrã. Ex.: "Tiago Luís, médio, em jogo".' })}
      <p class="hint">Ajuste de ponto focal e pré-visualização desktop/móvel: próxima fase.</p></div></div>`;
}
function mdTools(target: string) {
  return canEdit() ? `<div class="toolbar" role="toolbar" aria-label="Formatação">${[['b', 'Negrito'], ['i', 'Itálico'], ['l', 'Lista'], ['a', 'Ligação']].map(([k, l]) => `<button type="button" class="btn" data-md="${k}" data-target="${target}">${l}</button>`).join('')}</div>` : '';
}
function tabBio() {
  const pt = F.body.trim().length, en = String(F.data.bioEn || '').trim().length;
  const st = (n: number) => (n ? '<span class="badge publicado">Completa</span>' : '<span class="badge rascunho">Por escrever</span>');
  const dis = canEdit() ? '' : 'disabled';
  return `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))"><div><h3>Biografia (PT) ${st(pt)}</h3>${mdTools('body')}<textarea data-p="__body" ${dis} aria-label="Biografia em português">${esc(F.body)}</textarea></div>
    <div><h3>Biography (EN) ${st(en)}</h3>${mdTools('data.bioEn')}<textarea data-p="bioEn" ${dis} aria-label="Biografia em inglês">${esc(F.data.bioEn || '')}</textarea></div></div>
    <p class="hint">Formatação simples: **negrito**, *itálico*, listas com “- ” e ligações [texto](https://…). HTML e scripts são removidos. Os tipos de letra e as cores são sempre os do site.</p>
    ${pt && !en ? '<div class="banner warn">A versão em inglês está por preencher. O perfil em inglês mostrará "Biography coming soon" até haver texto.</div>' : ''}`;
}
function tabVideos() {
  const vs: any[] = F.data.highlights || [];
  return `${vs.length ? vs.map((v, i) => { const th = ytThumb(v.url); return `<div class="video-row"><div>${th ? `<img alt="" src="${th}">` : '<div class="thumb" style="width:140px;height:79px"></div>'}</div>
    <div class="grid">${fld('Título', `highlights.${i}.title`, { req: true })}${fld('Endereço do vídeo (YouTube)', `highlights.${i}.url`, { type: 'url', req: true })}
    <div class="form-grid">${fld('Data de publicação', `highlights.${i}.date`, { type: 'date' })}${fld('Categoria', `highlights.${i}.category`, { opts: ['Highlights', 'Golos', 'Assistências', 'Entrevistas', 'Seleção'].map((c) => [c, c] as [string, string]) })}</div></div>
    ${canEdit() ? `<button class="btn danger" type="button" data-rm="${i}">Remover</button>` : ''}</div>`; }).join('') : '<p class="empty">Este atleta ainda não tem vídeos associados.</p>'}
    ${canEdit() ? '<p style="margin-top:16px"><button class="btn" id="add-video" type="button">Adicionar vídeo</button></p>' : ''}
    <p class="hint">Além destes, o site mostra automaticamente os vídeos do canal de YouTube da Wealth cujo título contém o nome do atleta. O botão "Ver vídeos" aparece no perfil quando existe pelo menos um vídeo.</p>`;
}

function renderAthlete() {
  const name = F.data.name || 'Novo atleta';
  const tabs: [string, string][] = [['geral', 'Geral'], ['fotos', 'Fotografias'], ['bio', 'Biografia'], ['videos', 'Vídeos']];
  const body = F.tab === 'fotos' ? tabFotos() : F.tab === 'bio' ? tabBio() : F.tab === 'videos' ? tabVideos() : tabGeral();
  const errCount = Object.keys(F.errors).length;
  const eff = F.workflow === 'em_revisao' ? 'em_revisao' : F.state;
  const ed = canEdit();
  const banner = F.workflow === 'em_revisao' ? '<div class="banner">A aguardar aprovação de um administrador.</div>'
    : F.hasDraft && F.published ? '<div class="banner warn">Existe um rascunho com alterações ainda <b>não publicadas</b>. O site continua a mostrar a versão publicada.</div>'
    : F.isNew ? '<div class="banner">Novo perfil. Só aparece no site depois de ser publicado por um administrador.</div>' : '';
  shell('atletas', 'Atletas', `<div class="crumbs"><a href="#/atletas">Atletas</a> / ${esc(name)}</div>
    <div class="head"><div><h1>${esc(name)}</h1><p>${badge(eff)} ${F.hasDraft ? '<span class="hint">· versão ' + F.version + ' do rascunho</span>' : ''}</p></div>
      <div class="actions" id="act">
        ${ed ? '<button class="btn primary" id="save">Guardar rascunho</button>' : ''}
        <button class="btn" disabled title="A pré-visualização real do site chega na Fase E">Pré-visualizar</button>
        ${ed && !isAdmin() ? '<button class="btn" id="submit">Enviar para aprovação</button>' : ''}
        ${isAdmin() ? '<button class="btn primary" id="publish">Publicar</button>' : ''}
        ${isAdmin() && F.published && F.state !== 'arquivado' ? '<button class="btn danger" id="archive">Arquivar perfil</button>' : ''}
        ${isAdmin() && F.state === 'arquivado' ? '<button class="btn" id="restore">Restaurar perfil</button>' : ''}
        ${!F.isNew ? '<button class="btn" id="history">Histórico</button>' : ''}
        ${ed && F.hasDraft && F.published ? '<button class="btn danger" id="discard">Descartar rascunho</button>' : ''}
      </div></div>
    ${banner}${errCount ? `<div class="banner bad" role="alert">Há ${errCount} ${errCount === 1 ? 'campo' : 'campos'} a corrigir.</div>` : ''}
    <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${F.tab === k}">${l}</button>`).join('')}</div>
    <div class="card" id="tab">${body}</div>`);
  bindAthlete();
}

function bindAthlete() {
  $$('[data-tab]').forEach((b) => (b.onclick = () => { F.tab = b.dataset.tab!; renderAthlete(); }));
  $$<HTMLInputElement>('[data-p]').forEach((el) => {
    const upd = () => {
      const p = el.dataset.p!; const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value;
      if (p === '__body') F.body = String(v); else setPath(F.data, p, v);
      dirty = true; delete F.errors[p];
      if (p === 'position' || p.endsWith('.url')) renderAthlete(), $<HTMLElement>(`[data-p="${p}"]`)?.focus();
    };
    el.addEventListener('input', upd); el.addEventListener('change', upd);
  });
  $$('[data-md]').forEach((b) => (b.onclick = () => {
    const t = b.dataset.target === 'body' ? $<HTMLTextAreaElement>('[data-p="__body"]')! : $<HTMLTextAreaElement>('[data-p="bioEn"]')!;
    const s = t.selectionStart, e = t.selectionEnd, sel = t.value.slice(s, e) || 'texto';
    const rep = { b: `**${sel}**`, i: `*${sel}*`, l: sel.split('\n').map((x) => '- ' + x).join('\n'), a: `[${sel}](https://)` }[b.dataset.md as 'b'];
    t.setRangeText(rep, s, e, 'end'); t.dispatchEvent(new Event('input')); t.focus();
  }));
  $$('[data-rm]').forEach((b) => (b.onclick = () => { F.data.highlights.splice(Number(b.dataset.rm), 1); dirty = true; renderAthlete(); }));
  $('#add-video')?.addEventListener('click', () => { (F.data.highlights ||= []).push({ title: '', url: '', category: 'Highlights', provider: 'youtube', date: '' }); dirty = true; renderAthlete(); });
  const send = async (files: FileList | File[]) => {
    const f = files[0]; if (!f) return;
    if (dirty && !(await save(true))) return;
    try { const r = await api('POST', `/athletes/${encodeURIComponent(F.id!)}/photo`, undefined, f); F.version = r.draft.version; F.data.photo = r.draft.data.photo; F.hasDraft = true; toast('Fotografia carregada (rascunho).'); renderAthlete(); }
    catch (e) { toast((e as Error).message, true); }
  };
  $<HTMLInputElement>('#file')?.addEventListener('change', (e) => send((e.target as HTMLInputElement).files!));
  const drop = $('#drop');
  if (drop && canEdit() && F.id) { drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over'); drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); send(e.dataTransfer!.files); }; }
  $('#save')?.addEventListener('click', () => save());
  $('#submit')?.addEventListener('click', async () => { if (!(await save(true))) return; try { await api('POST', `/athletes/${F.id}/submit`); toast('A aguardar aprovação.'); dirty = false; viewAthlete(F.id!, F.tab); } catch (e) { toast((e as Error).message, true); } });
  $('#publish')?.addEventListener('click', async () => {
    if (!(await confirmDialog('Publicar perfil', `O perfil de ${F.data.name || 'novo atleta'} passa a estar visível no site depois da publicação.`, 'Publicar'))) return;
    if (!(await save(true))) return;
    try { const r = await api('POST', `/athletes/${F.id}/publish`); toast(r.job.state === 'publicado' ? 'Publicado com sucesso.' : 'Publicação em processamento. O site é atualizado quando o Netlify terminar o build.'); dirty = false; viewAthlete(F.id!, F.tab); }
    catch (e) { const err = e as ApiError; if (err.data?.errors) { F.errors = err.data.errors; renderAthlete(); } toast(err.message, true); }
  });
  $('#archive')?.addEventListener('click', async () => { if (!(await confirmDialog('Arquivar perfil', 'O perfil deixa de aparecer no site (lista, Mapa de Talentos e sitemap). Pode ser restaurado mais tarde.', 'Arquivar', true))) return; try { await api('POST', `/athletes/${F.id}/archive`); toast('Perfil arquivado.'); dirty = false; viewAthlete(F.id!, F.tab); } catch (e) { toast((e as Error).message, true); } });
  $('#restore')?.addEventListener('click', async () => { try { await api('POST', `/athletes/${F.id}/restore`); toast('Perfil restaurado como rascunho.'); viewAthlete(F.id!, F.tab); } catch (e) { toast((e as Error).message, true); } });
  $('#discard')?.addEventListener('click', async () => { if (!(await confirmDialog('Descartar rascunho', 'As alterações não publicadas são eliminadas. O perfil publicado não muda.', 'Descartar', true))) return; try { await api('DELETE', `/athletes/${F.id}/draft`); dirty = false; viewAthlete(F.id!, F.tab); } catch (e) { toast((e as Error).message, true); } });
  $('#history')?.addEventListener('click', showHistory);
}

async function save(quiet = false): Promise<boolean> {
  try {
    const payload = { data: F.data, body: F.body, expectedVersion: F.version, id: undefined };
    const r = F.isNew ? await api('POST', '/athletes', payload) : await api('PUT', `/athletes/${encodeURIComponent(F.id!)}/draft`, payload);
    F.errors = {}; F.version = r.draft.version; F.hasDraft = true; F.workflow = 'rascunho'; dirty = false;
    if (F.isNew) { F.id = r.draft.id; F.isNew = false; history.replaceState(null, '', '#/atletas/' + encodeURIComponent(F.id!)); }
    if (!quiet) toast('Rascunho guardado.');
    renderAthlete(); return true;
  } catch (e) {
    const err = e as ApiError;
    if (err.status === 422) { F.errors = err.data.errors || {}; renderAthlete(); toast('Corrija os campos assinalados.', true); }
    else toast(err.message, true);
    return false;
  }
}

async function showHistory() {
  const r = await api('GET', `/athletes/${encodeURIComponent(F.id!)}/revisions`);
  const d = document.createElement('dialog'); d.style.maxWidth = '620px';
  d.innerHTML = `<h2>Histórico de revisões</h2><div style="max-height:50vh;overflow:auto">${r.revisions.length ? `<table><tbody>${r.revisions.map((v: any) => `<tr><td>#${v.n}</td><td>${fmt(v.at)}</td><td>${esc(v.author)}</td><td>${esc(v.op.replace(/_/g, ' '))}</td><td>${isAdmin() ? `<button class="btn" data-rv="${v.n}">Restaurar</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Sem revisões.</p>'}</div><div class="actions"><button class="btn" value="x">Fechar</button></div>`;
  document.body.append(d);
  d.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement; const b = t.closest('button');
    if (!b) return;
    if (b.dataset.rv) { try { await api('POST', `/athletes/${encodeURIComponent(F.id!)}/revisions/${b.dataset.rv}/restore`); d.close(); toast('Revisão restaurada como novo rascunho.'); dirty = false; viewAthlete(F.id!, F.tab); } catch (err) { toast((err as Error).message, true); } }
    else d.close();
  });
  d.addEventListener('close', () => d.remove()); d.showModal();
}

/* ------------------------------------------------------------------ Utilizadores */
async function viewUsers() {
  shell('utilizadores', 'Utilizadores', '<p class="empty">A carregar…</p>');
  const { users } = await api('GET', '/users');
  const link = (t: string, kind: string) => `${location.origin}/admin/#/${kind}/${t}`;
  $('#main')!.innerHTML = `<div class="head"><div><h1>Utilizadores</h1><p>Convites, papéis e acesso. Não existe registo público.</p></div></div>
    <div class="card table-wrap"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Estado</th><th>Último acesso</th><th></th></tr></thead><tbody>${users.map((u: any) => `<tr>
      <td>${esc(u.name)}</td><td>${esc(u.email)}</td>
      <td><select data-role="${esc(u.id)}" aria-label="Papel de ${esc(u.name)}">${['ADMINISTRADOR', 'EDITOR', 'CONSULTA'].map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select></td>
      <td>${u.pendingInvite ? '<span class="badge rascunho">Convite pendente</span>' : u.active ? '<span class="badge publicado">Ativo</span>' : '<span class="badge arquivado">Desativado</span>'}</td><td>${fmt(u.lastLoginAt)}</td>
      <td class="actions"><button class="btn" data-reset="${esc(u.id)}">${u.pendingInvite ? 'Novo convite' : 'Ligação de recuperação'}</button><button class="btn ${u.active ? 'danger' : ''}" data-active="${esc(u.id)}" data-v="${u.active ? '0' : '1'}">${u.active ? 'Desativar' : 'Ativar'}</button></td></tr>`).join('')}</tbody></table></div>
    <h2 style="margin:26px 0 12px">Convidar utilizador</h2>
    <form class="card form-grid" id="inv" novalidate><label class="f">Nome<input type="text" name="name" required></label><label class="f">E-mail<input type="email" name="email" required></label>
      <label class="f">Papel<select name="role"><option value="EDITOR">Editor</option><option value="CONSULTA">Consulta</option><option value="ADMINISTRADOR">Administrador</option></select></label>
      <div style="align-self:end"><button class="btn primary">Gerar convite</button></div></form><div id="inv-out"></div>
    <p class="hint">O portal não envia e-mails. Ao gerar um convite ou uma recuperação aparece uma ligação de uso único (válida 72 horas) para enviar à pessoa por um canal seguro.</p>`;
  const show = (token: string, kind: string, hrs: number) => { $('#inv-out')!.innerHTML = `<div class="banner ok" style="margin-top:14px"><b>Ligação gerada</b> (válida ${hrs} horas, uso único). Copie e envie à pessoa:<code class="link">${esc(link(token, kind))}</code></div>`; };
  $<HTMLFormElement>('#inv')!.onsubmit = async (e) => { e.preventDefault(); const fd = Object.fromEntries(new FormData(e.target as HTMLFormElement)); try { const r = await api('POST', '/users', fd); show(r.token, 'convite', r.expiresInHours); toast('Utilizador criado.'); } catch (err) { toast((err as Error).message, true); } };
  $$('[data-reset]').forEach((b) => (b.onclick = async () => { try { const u = users.find((x: any) => x.id === b.dataset.reset); const r = await api('POST', `/users/${b.dataset.reset}/reset`); show(r.token, u.pendingInvite ? 'convite' : 'recuperar', r.expiresInHours); } catch (err) { toast((err as Error).message, true); } }));
  $$('[data-active]').forEach((b) => (b.onclick = async () => { const on = b.dataset.v === '1'; if (!on && !(await confirmDialog('Desativar utilizador', 'A pessoa perde o acesso imediatamente e as sessões abertas terminam.', 'Desativar', true))) return; try { await api('PATCH', `/users/${b.dataset.active}`, { active: on }); viewUsers(); } catch (err) { toast((err as Error).message, true); } }));
  $$<HTMLSelectElement>('[data-role]').forEach((s) => (s.onchange = async () => { try { await api('PATCH', `/users/${s.dataset.role}`, { role: s.value }); toast('Papel atualizado.'); } catch (err) { toast((err as Error).message, true); viewUsers(); } }));
}

/* ------------------------------------------------------------------ Router */
let lastHash = location.hash;
async function route() {
  if (!S.user) {
    const m = location.hash.match(/^#\/(convite|recuperar)\/(.+)$/);
    if (m) return viewToken(m[2]);
    if (location.hash === '#/configurar' && S.setup) return viewSetup();
    return viewLogin();
  }
  const [path, q = ''] = location.hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(q);
  try {
    if (path === '/' || path === '') await viewOverview();
    else if (path === '/atletas') await viewAthletes(params);
    else if (path.startsWith('/atletas/')) await viewAthlete(decodeURIComponent(path.slice(9)), params.get('tab') || 'geral');
    else if (path === '/utilizadores' && isAdmin()) await viewUsers();
    else if (path.startsWith('/m/')) { const [, , mod, id] = path.split('/'); if (id) await M.viewRecord(mod, decodeURIComponent(id)); else await M.viewList(mod); }
    else if (path.startsWith('/modulo/')) await M.viewDocModule(path.slice(8), params.get('tab'));
    else if (path === '/fotografias') await M.viewMedia(params);
    else if (path === '/highlights') await M.viewHighlights(params);
    else { shell('visao', 'Página não encontrada', '<p class="empty">Esta página não existe.</p>'); }
  } catch (e) {
    if (S.user) shell('visao', 'Erro', `<div class="banner bad" role="alert">${esc((e as Error).message)}</div>`);
  }
  $('#main')?.focus({ preventScroll: true });
}
window.addEventListener('hashchange', async () => {
  if (dirty && location.hash !== lastHash) {
    const next = location.hash;
    if (!(await confirmDialog('Alterações por guardar', 'Tem alterações que ainda não foram guardadas. Sair desta página descarta-as.', 'Sair sem guardar', true))) { history.replaceState(null, '', lastHash); return; }
    dirty = false; lastHash = next;
  }
  lastHash = location.hash; route();
});
window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

(async () => {
  try { const s = await api('GET', '/session'); S.user = s.user; S.csrf = s.csrf || ''; S.setup = !!s.setupAvailable; }
  catch { root.innerHTML = '<div class="login"><div class="card"><h1>Portal indisponível</h1><p>Não foi possível contactar o servidor do portal. Tente novamente dentro de instantes.</p></div></div>'; return; }
  route();
})();
