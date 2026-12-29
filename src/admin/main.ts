import { MODULES, GROUPS, type Mod } from './modules.ts';
import { icon } from './icons.ts';
import { mountEditor } from './editor.ts';
import { viewHighlights } from './highlights.ts';
import { ensureSession, mountUserMenu } from './session.ts';
import { viewUsers, viewHistory } from './system.ts';
import { viewList, viewForm, viewClubs } from './people.ts';
import { mountLote } from './lote.ts';
import { viewItemForm, viewPartners, viewSite, viewTranslations, viewLibrary, viewContacts } from './content.ts';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const API = '/__wc/api';

/* ---------- navegação lateral ---------- */
function renderNav(active: string) {
  $('#nav').innerHTML = GROUPS.map(
    (g) => `<div class="group">${g}</div>` + MODULES.filter((m) => m.group === g).map((m) =>
      `<a class="nav${m.id === active ? ' active' : ''}" href="#/${m.id}" data-id="${m.id}" title="${esc(m.label)}"${m.id === active ? ' aria-current="page"' : ''}>${icon(m.icon)}<span class="lbl">${esc(m.label)}</span></a>`).join('')).join('');
}

/* ---------- vistas ---------- */
type Overview = { metrics: Record<string, number>; needsUpdate: { id: string; name: string; club: string }[]; activity: { at: string; who: string; what: string }[] };

async function viewOverview() {
  let data: Overview;
  try {
    const r = await fetch(`${API}/overview`, { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    data = await r.json();
  } catch {
    return `<div class="notice err" role="alert">Não foi possível ler o conteúdo do website. Confirma que o servidor de desenvolvimento está a correr.</div>`;
  }
  const m = data.metrics;
  const cards: [string, number, string, string][] = [
    ['Atletas ativos', m.athletes, 'atletas', 'user'],
    ['Treinadores ativos', m.coaches, 'treinadores', 'whistle'],
    ['Notícias publicadas', m.news, 'noticias', 'news'],
    ['Highlights disponíveis', m.highlights, 'highlights', 'play'],
    ['Conteúdos em rascunho', m.drafts, 'atletas', 'edit'],
    ['Perfis por confirmar', m.needsUpdate, 'atletas', 'clock'],
    ['Publicações pendentes', m.pendingPublication, 'historico', 'upload'],
  ];
  const quick: [string, string, string][] = [
    ['Adicionar atleta', 'atletas', 'plus'], ['Adicionar treinador', 'treinadores', 'plus'], ['Criar notícia', 'noticias', 'plus'],
    ['Adicionar highlight', 'highlights', 'plus'], ['Carregar fotografia', 'fotografias', 'upload'],
  ];
  return `
  <a class="hero-cta" href="#/editor">
    <span class="hc-ico">${icon('edit', 'ico lg')}</span>
    <span><b>Editor do website</b><small>Clica diretamente nos textos e fotografias do website real para os alterar.</small></span>
  </a>
  <div id="lote"></div>
  <section aria-label="Resumo"><div class="cards">${cards.map(([l, n, id, ic]) => `<a class="card metric" href="#/${id}">${icon(ic)}<strong>${n}</strong><span>${esc(l)}</span></a>`).join('')}</div></section>
  <div class="two">
    <section class="panel"><h2>Ações rápidas</h2><div class="quick">${quick.map(([l, id, ic]) => `<a class="btn" href="#/${id}">${icon(ic)}${esc(l)}</a>`).join('')}</div></section>
    <section class="panel"><h2>Perfis por confirmar</h2>${data.needsUpdate.length ? `<ul class="list">${data.needsUpdate.map((a) => `<li><span>${esc(a.name)}</span><small>${esc(a.club || 'Clube por confirmar')}</small></li>`).join('')}</ul><p class="muted small">Atletas publicados com o estado editorial «validar» (ainda não confirmados pelo cliente).</p>` : `<p class="empty">Nenhum perfil por atualizar.</p>`}</section>
  </div>
  <section class="panel"><h2>Atividade administrativa recente</h2>${data.activity.length ? '' : `<p class="empty">Ainda não há atividade registada. O histórico passa a existir com a publicação (Fase 06).</p>`}</section>`;
}

function viewPending(mod: Mod) {
  return `<div class="panel pending"><span class="tag">${esc(mod.fase)}</span><h2>${esc(mod.label)}</h2><p>${esc(mod.desc)}</p><p class="muted small">Este módulo ainda não foi construído. Nada aqui altera o website.</p></div>`;
}

/* ---------- router ---------- */
async function route() {
  const parts = (location.hash.replace(/^#\//, '') || 'visao-geral').split('/');
  const id = parts[0];
  const mod = MODULES.find((m) => m.id === id) ?? MODULES[0];
  renderNav(mod.id);
  $('#crumb').innerHTML = `Wealth Control <span aria-hidden="true">/</span> <b>${esc(mod.label)}</b>`;
  $('#title').textContent = mod.label;
  $('#sub').textContent = mod.desc;
  document.title = `${mod.label} · Wealth Control`;
  $('#shell').classList.remove('drawer');
  const editing = mod.id === 'editor';
  document.body.classList.toggle('editor-mode', editing);
  $('#edroot').hidden = !editing;
  if (editing) { const r = $('#edroot'); if (!r.dataset.mounted) { r.dataset.mounted = '1'; mountEditor(r).catch((e) => { r.innerHTML = `<div class="notice err" role="alert">Não foi possível abrir o editor: ${esc(e.message)}</div>`; delete r.dataset.mounted; }); } return; }
  const main = $('#view');
  const LIST = ['atletas', 'treinadores', 'noticias', 'equipa'];
  const SIMPLE: Record<string, (m: HTMLElement) => unknown> = { clubes: viewClubs, parceiros: viewPartners, definicoes: viewSite, traducoes: viewTranslations, fotografias: viewLibrary, highlights: viewHighlights, utilizadores: viewUsers, historico: viewHistory, contactos: viewContacts };
  if (LIST.includes(mod.id) || SIMPLE[mod.id]) {
    main.innerHTML = '<p class="muted">A ler o conteúdo…</p>';
    try {
      if (SIMPLE[mod.id]) await SIMPLE[mod.id](main);
      else if (parts[1]) await (mod.id === 'noticias' || mod.id === 'equipa' ? viewItemForm(main, mod.id, parts[1]) : viewForm(main, mod.id as 'atletas' | 'treinadores', parts[1]));
      else { await viewList(main, mod.id as any); if (mod.id === 'atletas') { const slot = document.createElement('div'); main.prepend(slot); void mountLote(slot, () => route()); } }
    } catch (e) { main.innerHTML = `<div class="notice err" role="alert">${esc((e as Error).message)}</div>`; }
    main.focus({ preventScroll: true }); return;
  }
  main.innerHTML = mod.id === 'visao-geral' ? '<p class="muted">A ler o conteúdo…</p>' : viewPending(mod);
  if (mod.id === 'visao-geral') { main.innerHTML = await viewOverview(); const slot = main.querySelector<HTMLElement>('#lote'); if (slot) void mountLote(slot, () => route(), (n) => { const c = main.querySelector<HTMLAnchorElement>('.metric[href="#/historico"]'); if (c) { c.href = '#/atletas'; c.querySelector('strong')!.textContent = String(n); c.querySelector('span')!.textContent = 'Atletas por publicar'; } }); }
  main.focus({ preventScroll: true });
}

/* ---------- barra lateral recolhível / mobile ---------- */
function setup() {
  const shell = $('#shell');
  const saved = (() => { try { return localStorage.getItem('wc-collapsed') === '1'; } catch { return false; } })();
  shell.classList.toggle('collapsed', saved);
  $('#collapse').addEventListener('click', () => {
    const c = shell.classList.toggle('collapsed');
    $('#collapse').setAttribute('aria-expanded', String(!c));
    try { localStorage.setItem('wc-collapsed', c ? '1' : '0'); } catch {}
  });
  $('#burger').addEventListener('click', () => {
    const o = shell.classList.toggle('drawer');
    $('#burger').setAttribute('aria-expanded', String(o));
  });
  $('#scrim').addEventListener('click', () => shell.classList.remove('drawer'));
  addEventListener('hashchange', route);
  route();
}
ensureSession().then(() => { mountUserMenu(); setup(); }).catch(() => {});
