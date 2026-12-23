/** Espaço de edição visual (Fase 03): o website real num iframe, painel de secções à esquerda, propriedades à direita. */
import { SLIDE_ID, DEVICES, PREVIEW_WIDTH, FADES, FADE_LABEL, fadeMask, emptyState, isTextId, newItemKey, type ListDef, type VisualState, type Registry, type Device, type Props, type Fade } from '../../wc/core/visual.ts';
import { icon } from './icons.ts';
import logoImg from '../assets/brand/wealth-w-gold.png';
import { SHELL } from '../../wc/core/registry.ts';
import { openLinkEditor } from './links.ts';
import { openSocialEditor } from './social.ts';
import { b64 } from './people.ts';
import { renderGlobal } from './globals.ts';
import { emptyDesign, validateDesign, type DesignState } from '../../wc/core/design.ts';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const API = '/__wc/api';
type PageInfo = { id: string; label: string; route: { pt: string; en: string }; registry: Registry; group?: string };
type Sel = { kind: 'section' | 'image' | 'text'; id: string; label: string; metrics: Record<string, number>; parent?: string };

export async function mountEditor(root: HTMLElement) {
  const mergeReg = (r: Registry): Registry => ({ sections: [...r.sections, ...SHELL.registry.sections], images: [...r.images, ...SHELL.registry.images], links: [...(r.links ?? []), ...(SHELL.registry.links ?? [])], texts: [...r.texts, ...SHELL.registry.texts], lists: r.lists });
  const pages: PageInfo[] = ((await (await fetch(`${API}/pages`)).json()) as PageInfo[]).map((p) => ({ ...p, registry: mergeReg(p.registry) }));
  /** Cabeçalho e rodapé são partilhados: os seus ids («shell.*») vão para o ficheiro «shell», o resto para o da página. */
  const isShell = (k: string) => k.startsWith('shell.');
  const splitState = (s: VisualState) => {
    const pick = (o: Record<string, any> | undefined, want: boolean) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => isShell(k) === want));
    const part = (id: string, want: boolean): VisualState => ({ version: 1, page: id, texts: pick(s.texts, want) as any, styles: pick(s.styles, want) as any, images: pick(s.images, want) as any, links: pick(s.links, want) as any, lists: pick(s.lists, want) as any, ...((s.removedImages ?? []).filter((k) => isShell(k) === want).length ? { removedImages: (s.removedImages ?? []).filter((k) => isShell(k) === want) } : {}), ...(!want && s.first ? { first: s.first } : {}) });
    return { page: part(s.page, false), shell: part('shell', true) };
  };
  const joinState = (pg: VisualState, sh: VisualState): VisualState => ({ ...pg, texts: { ...pg.texts, ...sh.texts }, styles: { ...pg.styles, ...sh.styles }, images: { ...(pg.images ?? {}), ...(sh.images ?? {}) }, links: { ...(pg.links ?? {}), ...(sh.links ?? {}) }, lists: { ...(pg.lists ?? {}), ...(sh.lists ?? {}) }, ...((pg.removedImages?.length || sh.removedImages?.length) ? { removedImages: [...(pg.removedImages ?? []), ...(sh.removedImages ?? [])] } : {}) });
  let shellPub: VisualState = emptyState('shell');
  /** compara só o conteúdo real (ignora chaves vazias) */
  const norm = (v: VisualState) => JSON.stringify([v.texts, v.styles, v.images, v.links, v.lists, v.removedImages, { first: v.first }].map((o) => Object.fromEntries(Object.entries(o ?? {}).sort(([a], [b]) => a.localeCompare(b)))));
  let page = pages[0];
  let lang: 'pt' | 'en' = 'pt';
  let device: Device = 'desktop';
  let mode: 'edit' | 'preview' = 'edit';
  let state: VisualState = emptyState(page.id);
  let published: VisualState = emptyState(page.id);
  let history: string[] = []; let hi = -1; let dirty = false; let saved = true; let sel: Sel | null = null;
  const J = (s: VisualState) => JSON.stringify(s);
  let design: DesignState = emptyDesign(); let designPub: DesignState = emptyDesign(); let rightMode: 'props' | 'global' = 'props';
  let canGlobal = false;
  /** o histórico guarda o estado da página e os estilos globais juntos: «Desfazer» anula ambos pela ordem em que foram feitos */
  const H = () => JSON.stringify({ s: state, d: design });

  root.innerHTML = `
  <div class="ed" id="ed">
    <header class="ed-top">
      <img class="ed-logo" src="${typeof logoImg === 'string' ? logoImg : (logoImg as any).src}" alt="Wealth" width="28" height="23"><a class="btn sm" href="#/visao-geral" id="back">${icon('home')}<span class="hide-s">Painel</span></a>
      <select id="page" aria-label="Página">${pages.filter((p) => !p.group).map((p) => `<option value="${p.id}">${esc(p.label)}</option>`).join('')}${[...new Set(pages.filter((p) => p.group).map((p) => p.group!))].map((g) => `<optgroup label="${esc(g)}">${pages.filter((p) => p.group === g).map((p) => `<option value="${p.id}">${esc(p.label)}</option>`).join('')}</optgroup>`).join('')}</select>
      <select id="lang" aria-label="Idioma"><option value="pt">Português</option><option value="en">English</option></select>
      <div class="seg" role="group" aria-label="Dispositivo">${DEVICES.map((d) => `<button type="button" data-dev="${d}" aria-pressed="${d === 'desktop'}">${{ desktop: 'Computador', tablet: 'Tablet', mobile: 'Telemóvel' }[d]}</button>`).join('')}</div>
      <button class="btn sm" id="gl" aria-pressed="false" title="Tipografia, cores, margens e botões de todo o website">Estilos globais</button><button class="btn sm" id="undo" disabled>Desfazer</button><button class="btn sm" id="redo" disabled>Refazer</button>
      <span class="spacer"></span><span class="status" id="status" role="status"></span>
      <button class="btn sm" id="save">Guardar</button>
      <button class="btn sm" id="mode" aria-pressed="false">Pré-visualizar</button>
      <button class="btn sm primary" id="publish">Publicar</button>
    </header>
    <div class="ed-canvas"><div class="frame-wrap"><iframe id="frame" title="Website real em edição"></iframe></div></div>
    <aside class="ed-right" id="props" aria-label="Propriedades do elemento selecionado" role="dialog" aria-modal="false"></aside>
  </div>`;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const frame = $<HTMLIFrameElement>('#frame');
  const setStatus = (m: string, err = false) => { const s = $('#status'); s.textContent = m; s.classList.toggle('err', err); };

  // ---------- estado e histórico ----------
  const commit = () => {
    if (hi >= 0 && history[hi] === H()) return;
    history = history.slice(0, hi + 1); history.push(H()); hi = history.length - 1; dirty = true; saved = false; refreshBar();
  };
  const restore = (i: number) => { hi = i; const h = JSON.parse(history[hi]); state = h.s; design = h.d; dirty = true; saved = false; pushState(); refreshBar(); };
  const refreshBar = () => {
    ($('#undo') as HTMLButtonElement).disabled = hi <= 0; ($('#redo') as HTMLButtonElement).disabled = hi >= history.length - 1;
    if (!saved) setStatus('Alterações por guardar');
  };
  const pushState = () => { frame.contentWindow?.postMessage({ wc: 1, t: 'state', state, design }, location.origin); if (rightMode === 'global') renderRight(); else if (sel) renderProps(true); };
  addEventListener('beforeunload', (e) => { if (!saved) e.preventDefault(); });

  /** substitui a fotografia de um elemento (anula uma remoção anterior) */
  const setImage = (id: string, file: string) => { (state.images ??= {})[id] = { file }; if (state.removedImages) { state.removedImages = state.removedImages.filter((x) => x !== id); if (!state.removedImages.length) delete state.removedImages; } };
  /** topo da Home: id da miniatura i e id da fotografia inicial (a escolhida no painel ou a primeira do site) */
  const slideId = (i: number): string | undefined => (sel?.metrics as any)?.slideIds?.[i];
  const firstSlide = () => state.first ?? (sel?.metrics as any)?.slideIds?.[0];
  /** topo da Homepage: diz se a fotografia tem píxeis suficientes para o zoom escolhido */
  const sharp = () => {
    const el = document.querySelector<HTMLElement>('#sharp'); const m: any = sel?.metrics; if (!el || !m?.shownW || !m?.srcW) return; const k = m.srcW / m.shownW;
    el.textContent = `${k >= 1.9 ? 'Nitidez excelente em todos os ecrãs' : k >= 1.3 ? 'Nitidez boa' : 'No limite da resolução: reduz o zoom ou carrega uma fotografia maior'} (original com ${m.srcW} px, mostrada a ${m.shownW} px).`; el.className = `small ${k >= 1.3 ? 'muted' : 'warn-t'}`;
  };
  const isRemoved = (id: string) => !!state.removedImages?.includes(id);
  const getProps = (id: string): Props => state.styles[id]?.[device] ?? {};
  const setProp = (id: string, patch: Partial<Props>, push = true) => {
    const per = (state.styles[id] ??= {});
    /** o enquadramento é sempre guardado com os DOIS eixos, partindo do que a fotografia mostra agora: mexer só num eixo não desloca o outro (ex.: recortes com base em baixo) */
    if (('focusX' in patch || 'focusY' in patch || 'zoom' in patch) && sel?.id === id && sel.kind === 'image') {
      const have = per[device] ?? {}; const m: any = sel.metrics ?? {};
      patch = { focusX: have.focusX ?? m.focusX ?? 50, focusY: have.focusY ?? m.focusY ?? 50, ...patch };
    }
    per[device] = { ...(per[device] ?? {}), ...patch };
    if (push) pushState();
  };
  const resetProps = (id: string) => { if (state.styles[id]) { delete state.styles[id][device]; if (!Object.keys(state.styles[id]).length) delete state.styles[id]; } commit(); pushState(); };

  // ---------- carregar página ----------
  /* ao voltar da ficha do atleta para o editor, a foto de perfil acabada de guardar aparece sem recarregar */
  addEventListener('hashchange', async () => {
    if (!location.hash.startsWith('#/editor') || loading) return; const at = page.id, p = await readPerfil(); if (at !== page.id || p?.src === perfil?.src) return;
    perfil = p; frame.contentWindow?.postMessage({ wc: 1, t: 'init', state, design, registry: page.registry, perfil }, location.origin); renderProps();
  });
  let loading = false;
  /** Foto de perfil (PNG) do atleta, como está na ficha (rascunho ou publicada). null = esta página não é de um atleta. */
  let perfil: { src: string } | null = null;
  const readPerfil = async () => {
    const id = page.id.match(/^atleta-(.+)$/)?.[1]; if (!id) return null;
    try { const r = await fetch(`${API}/people/atletas/${id}`, { cache: 'no-store' }); if (!r.ok) return null; const d = await r.json(); const v = (d.draft ?? d.published)?.front?.perfilPng; return { src: v ? `${API}/people/atletas/${id}/perfil-file?v=${encodeURIComponent(String(v).split(/[\/:]/).pop()!)}` : '' }; } catch { return null; }
  };
  async function load() {
    loading = true; state = emptyState(page.id); sel = null; setStatus('A carregar…');
    const r = await (await fetch(`${API}/visual/${page.id}`)).json();
    const rs = await (await fetch(`${API}/visual/shell`)).json(); shellPub = rs.published;
    published = joinState(r.published, rs.published); state = joinState(r.draft ?? r.published, rs.draft ?? rs.published);
    const gd = await (await fetch(`${API}/design`)).json(); designPub = validateDesign(gd.published); design = gd.draft ? validateDesign(gd.draft) : designPub;
    const me = await (await fetch(`${API}/me`)).json().catch(() => ({})); canGlobal = (me.permissions ?? []).includes('estilos-globais');
    perfil = await readPerfil();
    history = [H()]; hi = 0; dirty = false; saved = true; sel = null; loading = false;
    frame.src = `${page.route[lang]}?wc-edit=1`;
    renderLeft(); renderRight();
    const pub = (() => { try { return sessionStorage.getItem('wc-pub') === page.id; } catch { return false; } })();
    if (pub && !r.draft) { try { sessionStorage.removeItem('wc-pub'); } catch {} setStatus('Publicado no conteúdo local.'); }
    else setStatus(r.draft || gd.draft ? 'Rascunho carregado' : 'Sem alterações');
    refreshBar();
  }
  const fit = () => {
    const w = PREVIEW_WIDTH[device]; const cv = $('.ed-canvas'); const avail = cv.clientWidth - 24; const sc = Math.min(1, avail / w);
    const fw = $<HTMLElement>('.frame-wrap'); fw.style.width = w + 'px'; fw.style.transform = `scale(${sc})`; fw.style.height = `${(cv.clientHeight - 16) / sc}px`; fw.style.marginBottom = '0';
  };
  new ResizeObserver(fit).observe($('.ed-canvas'));

  // O website é a interface de edição: não há lista de secções; os controlos aparecem junto do elemento clicado.
  const renderLeft = () => {};
  /** mostra/esconde o painel flutuante e coloca-o do lado oposto ao elemento selecionado */
  let selRect: { x: number; y: number; w: number; h: number } | null = null;
  /** posição escolhida à mão (arrastar o cabeçalho do painel); mantém-se enquanto houver seleção */
  let manualPos: { left: number; top: number } | null = null;
  const dock = () => {
    const ed = $('#ed'); const pn = $('#props'); const on = rightMode === 'global' || !!sel; ed.classList.toggle('has-sel', on);
    if (!on) { manualPos = null; return; }
    if (manualPos) { pn.style.left = manualPos.left + 'px'; pn.style.top = manualPos.top + 'px'; return; }
    const E = ed.getBoundingClientRect(); const fr = frame.getBoundingClientRect(); const sc = fr.width / (frame.offsetWidth || 1);
    const w = pn.offsetWidth || 320; const h = Math.min(pn.offsetHeight || 300, E.height - 78);
    if (rightMode === 'global' || !selRect) { pn.style.left = Math.max(8, E.width - w - 14) + 'px'; pn.style.top = '64px'; return; }
    // junto ao elemento selecionado: por baixo, senão por cima, senão ao lado (nunca por cima do próprio elemento)
    const L = fr.left - E.left + selRect.x * sc, T = fr.top - E.top + selRect.y * sc, W = selRect.w * sc, H = selRect.h * sc;
    let top = T + H + 10, left = Math.min(Math.max(8, L), E.width - w - 8);
    if (top + h > E.height - 8) {
      top = T - h - 10;
      if (top < 62) {
        top = Math.min(Math.max(64, T), E.height - h - 8);
        if (L + W + 12 + w <= E.width - 8) left = L + W + 12;
        else if (L - w - 12 >= 8) left = L - w - 12;
        else { // elemento muito largo: o painel fica no extremo oposto ao início do elemento, para não tapar o texto
          left = L > E.width / 2 ? 14 : E.width - w - 14;
        }
      }
    }
    pn.style.left = Math.round(left) + 'px'; pn.style.top = Math.round(Math.max(62, top)) + 'px';
  };
  $('#props').addEventListener('pointerdown', (ev: Event) => {
    const e = ev as PointerEvent; const head = (e.target as HTMLElement).closest('.pop-head'); if (!head || (e.target as HTMLElement).closest('button')) return;
    const pn = $('#props'); const sx = e.clientX, sy = e.clientY, l0 = pn.offsetLeft, t0 = pn.offsetTop; const E = $('#ed').getBoundingClientRect();
    (head as HTMLElement).setPointerCapture?.(e.pointerId); e.preventDefault();
    const mv = (m: PointerEvent) => { const left = Math.min(Math.max(0, l0 + m.clientX - sx), E.width - pn.offsetWidth); const top = Math.min(Math.max(58, t0 + m.clientY - sy), E.height - 60); manualPos = { left, top }; pn.style.left = left + 'px'; pn.style.top = top + 'px'; };
    const up = () => { head.removeEventListener('pointermove', mv as EventListener); head.removeEventListener('pointerup', up); };
    head.addEventListener('pointermove', mv as EventListener); head.addEventListener('pointerup', up);
  });
  const deselect = (tell = true) => { sel = null; selRect = null; shownKey = ''; if (rightMode === 'props') { rightMode = 'props'; } if (tell) frame.contentWindow?.postMessage({ wc: 1, t: 'deselect' }, location.origin); renderProps(); dock(); };
  // ---------- painel direito ----------
  const renderRight = () => {
    if (rightMode === 'global') {
      shownKey = '';
      renderGlobal({
        host: $('#props'), getDesign: () => design, device: () => device, allowed: canGlobal, commit,
        change: (fn, live) => { const copy = JSON.parse(JSON.stringify(design)); fn(copy); design = validateDesignLoose(copy); dirty = saved = false; refreshBar(); frame.contentWindow?.postMessage({ wc: 1, t: 'state', state, design }, location.origin); void live; },
        resetGlobal: () => { design = emptyDesign(); commit(); renderRight(); pushState(); },
        resetAll: () => { design = emptyDesign(); state = emptyState(page.id); commit(); renderRight(); pushState(); },
        status: setStatus,
      });
    } else renderProps();
    dock();
  };
  /** valida a cada alteração (limites, cores, ids), mantendo os tipos de letra já carregados */
  const validateDesignLoose = (d: any): DesignState => validateDesign({ ...d, version: 1, fonts: (d.fonts ?? []).map((f: any) => ({ ...f, rights: true })) });
  // ---------- painel direito (propriedades locais) ----------
  let shownKey = '';
  const num = (id: string, key: keyof Props, label: string, v: number, min: number, max: number, step = 1, suffix = 'px') =>
    `<label class="fld${getProps(id)[key] !== undefined ? ' ovr' : ''}"><span>${label}${getProps(id)[key] !== undefined ? ` <i class="chip">local</i> <button type="button" class="rp" data-rp="${key}" data-b="${id}" title="Repor propriedade" aria-label="Repor ${label}">↺</button>` : ''}</span><span class="two"><input type="range" data-p="${key}" data-b="${id}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${label}"><input type="number" data-p="${key}" data-b="${id}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${label} (valor)"><em>${suffix}</em></span></label>`;
  /** controlos de posição de um bloco (título do topo, marca de água) */
  const blockHtml = (bid: string, mark: boolean) => {
    const c = getProps(bid);
    return `<h3 class="sub3">${mark ? 'Marca de água W' : 'Posição do título'}</h3>
      <label class="chk"><input type="checkbox" data-bhide data-b="${bid}" ${c.hidden ? '' : 'checked'}> Mostrar</label>
      ${num(bid, 'offsetX', 'Posição horizontal', c.offsetX ?? 0, -600, 600, 5)}
      ${num(bid, 'offsetY', 'Posição vertical', c.offsetY ?? 0, -600, 600, 5)}
      ${mark ? num(bid, 'zoom', 'Tamanho', c.zoom ?? 100, 40, 220, 1, '%') + num(bid, 'opacity', 'Opacidade', c.opacity ?? 100, 0, 100, 1, '%') : `<label class="fld"><span>Alinhamento${c.align ? ` <i class="chip">local</i>` : ''}</span><select data-balign data-b="${bid}"><option value="">Predefinido (esquerda)</option>${(['left', 'center', 'right'] as const).map((a) => `<option value="${a}" ${c.align === a ? 'selected' : ''}>${{ left: 'Esquerda', center: 'Centro', right: 'Direita' }[a]}</option>`).join('')}</select></label>
      ${num(bid, 'padTop', 'Distância ao topo', c.padTop ?? 0, 0, 400, 4)}${num(bid, 'padBottom', 'Distância à base', c.padBottom ?? 0, 0, 400, 4)}`}
      <div class="row"><button class="btn" data-bglobal="${bid}" type="button">Aplicar globalmente</button><button class="btn" data-bstay="${bid}" type="button">Aplicar apenas a esta secção</button></div>
      <div class="row"><button class="btn" data-borig="${bid}" type="button">Repor posição original</button><button class="btn" data-breset="${bid}" type="button">Repor estilo global</button></div>
      <p class="muted small">«Aplicar globalmente» copia estes valores para Estilos globais e retira o valor local. «Repor posição original» volta ao aspeto do site (apaga também o valor global); «Repor estilo global» só retira o valor local. Também podes arrastar o título pela pega ✥ no website.</p>`;
  };
  function renderProps(sync = false) {
    const p = $('#props');
    if (!sel) { p.innerHTML = ''; shownKey = ''; dock(); return; }
    const key = `${sel.kind}:${sel.id}:${device}:${lang}`;
    const cur = getProps(sel.id); const m = sel.metrics;
    const val = (k: keyof Props) => (cur[k] as number | undefined) ?? (m[k as string] as number);
    if (sync && key === shownKey) { p.querySelectorAll<HTMLInputElement>('input[data-p]').forEach((i) => { if (document.activeElement !== i && m) i.value = String(val(i.dataset.p as keyof Props) ?? i.value); }); sharp(); return; }
    shownKey = key;
    const devLabel = { desktop: 'computador', tablet: 'tablet', mobile: 'telemóvel' }[device];
    let body = '';
    const blk = page.registry.sections.find((x) => x.id === sel!.id && x.mode === 'block');
    if (sel.kind === 'section' && blk) {
      body = `<p class="muted small">Só este elemento é movido; textos, fotografias e dimensões da secção não mudam. Valores para ${devLabel}.</p>${blockHtml(sel.id, sel.id === 'mark')}`;
    } else if (sel.kind === 'section') {
      const hero = sel.id === 'hero' && device !== 'desktop';
      body = `<p class="muted small">Estas alterações aplicam-se a ${devLabel} e, se não houver valores próprios, herdam-se para os ecrãs mais pequenos.</p>
      ${sel.id === 'shell.header' ? num(sel.id, 'height', 'Altura do cabeçalho', val('height'), 56, 120, 2) : num(sel.id, 'height', hero ? 'Altura da fotografia' : 'Altura mínima', val('height'), 160, 1400, 10)}
      ${num(sel.id, 'padTop', 'Espaço superior', val('padTop'), 0, 400, 4)}
      ${num(sel.id, 'padBottom', 'Espaço inferior', val('padBottom'), 0, 400, 4)}
      ${num(sel.id, 'contentWidth', 'Largura do conteúdo', val('contentWidth'), 320, 1600, 10)}
      <label class="fld${cur.bg ? ' ovr' : ''}"><span>Cor de fundo${cur.bg ? ' <i class="chip">local</i>' : ''}</span><input type="color" data-secbg value="${cur.bg ?? '#0b0b0b'}" aria-label="Cor de fundo da secção"> ${cur.bg ? '<button type="button" class="btn sm" data-secbgreset>Repor</button>' : ''}</label>
      <label class="chk"><input type="checkbox" data-sechide ${cur.hidden ? '' : 'checked'}> Mostrar esta secção</label>
      <p class="muted small">A altura é mínima: secções com muito texto continuam a crescer. Podes arrastar as pegas douradas no website.</p>${listsHtml((page.registry.lists ?? []).filter((l) => l.section === sel!.id))}`;
    } else if (sel.kind === 'image') {
      const fade = (cur.fade ?? '') as Fade | '';
      const isSlide = SLIDE_ID.test(sel.id);
      body = `<p class="muted small">Ajuste individual${/^(atleta|treinador)-/.test(page.id) ? ` de <b>${esc(page.label)}</b>` : ''} (${devLabel}): só esta fotografia é alterada; outras páginas, textos e dimensões do topo mantêm-se. A proporção da imagem é sempre preservada.</p>${design.photos && Object.keys(design.photos).length ? `<p class="muted small">Atenção: há predefinições globais de fotografias ativas (Estilos globais → Fotografias); aplicam-se a todas as páginas. Os valores definidos aqui sobrepõem-se só nesta.</p>` : ''}
      ${num(sel.id, 'opacity', 'Opacidade', val('opacity') ?? 100, 0, 100, 1, '%')}
      <fieldset class="fades"><legend>Fade</legend><label class="fade${fade === '' ? ' on' : ''}"><input type="radio" name="fade" value="" ${fade === '' ? 'checked' : ''}><i style="background:linear-gradient(to left,#c7ae81 45%,#c7ae8100)"></i><span>Predefinido do site</span></label>${FADES.map((f) => `<label class="fade${fade === f ? ' on' : ''}"><input type="radio" name="fade" value="${f}" ${fade === f ? 'checked' : ''}><i style="${f === 'none' ? 'background:#c7ae81' : `background:#202;-webkit-mask-image:none;background:linear-gradient(${{ lr: 'to right', rl: 'to left', tb: 'to bottom', bt: 'to top' }[f]},#c7ae81 40%,#c7ae8100)`}"></i><span>${FADE_LABEL[f]}</span></label>`).join('')}<p class="muted small">Dourado = opaco; escuro = transparente. O original nunca é alterado.</p></fieldset>
      ${num(sel.id, 'fadeExtent', 'Extensão do fade', cur.fadeExtent ?? 40, 5, 100, 1, '%')}
      ${num(sel.id, 'fadeSoftness', 'Suavidade do fade', cur.fadeSoftness ?? 50, 0, 100, 1, '%')}
      ${num(sel.id, 'focusX', 'Posição horizontal (foco)', val('focusX') ?? 50, 0, 100, 1, '%')}
      ${num(sel.id, 'focusY', 'Posição vertical (foco)', val('focusY') ?? 50, 0, 100, 1, '%')}
      ${isSlide ? num(sel.id, 'zoom', 'Zoom (100% = fotografia inteira)', val('zoom') ?? 100, 100, 300, 1, '%') + `<p class="small" id="sharp"></p>` : num(sel.id, 'zoom', 'Tamanho (zoom proporcional)', val('zoom') ?? 100, 50, 300, 1, '%')}
      <p class="muted small">Também podes arrastar a fotografia diretamente no website para a posicionar.</p>
      <label class="fld"><span>${isSlide ? 'Enquadramento' : 'Ajuste'}</span><select data-fit><option value="">${isSlide ? 'Pelo zoom escolhido' : 'Predefinido'}</option><option value="cover" ${cur.fit === 'cover' ? 'selected' : ''}>${isSlide ? 'Encher toda a área (corta mais)' : 'Cobrir (cover)'}</option><option value="contain" ${cur.fit === 'contain' ? 'selected' : ''}>${isSlide ? 'Fotografia inteira em altura' : 'Conter (contain)'}</option></select></label>
      <h3 class="sub3">Fotografia</h3>
      ${(sel.metrics as any).slides && !state.images?.[sel.id] ? `<p class="muted small">O topo tem ${(sel.metrics as any).slides.length} fotografias que alternam no site. Aqui ficam paradas: clica numa miniatura (ou diretamente numa fotografia) e ajusta só essa, sem mexer nas outras.</p><div class="slides">${(sel.metrics as any).slides.map((u: string, i: number) => `<button type="button" class="slide${i === (sel!.metrics as any).slide ? ' on' : ''}" data-sl="${i}" aria-label="Fotografia ${i + 1}${slideId(i) === firstSlide() ? ' (inicial)' : ''}"><img src="${esc(u)}" alt="">${slideId(i) === firstSlide() ? '<i class="chip">Inicial</i>' : ''}</button>`).join('')}</div>${/^hero\.image\.\d+$/.test(sel.id) ? `<button class="btn block" id="imgfirst" type="button" ${sel.id === firstSlide() || isRemoved(sel.id) ? 'disabled' : ''}>${sel.id === firstSlide() ? 'É a fotografia inicial da Homepage' : 'Usar como fotografia inicial'}</button>` : ''}` : ''}
      ${state.images?.[sel.id] ? `<p class="muted small">Fotografia substituída por <code>${esc(state.images[sel.id].file)}</code> (rascunho até publicar).</p>` : ''}
      ${sel.id === 'hero.image' && perfil?.src ? `<p class="notice small" id="pfnote">Esta fotografia é a <b>Foto de perfil (PNG)</b> do atleta. Troca-se, remove-se e publica-se na <a href="#/atletas/${esc(page.id.slice(7))}">ficha do atleta</a>. A posição e o tamanho ajustam-se aqui.</p><style>#imgpick,#imglib,#imgreset{display:none}</style>` : ''}
      <input type="file" id="imgfile" accept="image/jpeg,image/png,image/webp" hidden>
      ${isRemoved(sel.id) ? `<p class="notice small" role="status"><b>Imagem removida</b> neste rascunho. O ficheiro original continua guardado e nenhuma outra imagem foi afetada.</p>` : ''}
      <button class="btn block" id="imgpick" type="button">${isRemoved(sel.id) ? 'Adicionar imagem…' : 'Substituir imagem…'}</button>
      <button class="btn block" id="imglib" type="button">Escolher da biblioteca…</button><div id="imglibgrid" class="lib" hidden></div>
      ${isRemoved(sel.id)
        ? `<button class="btn block" id="imgrestore" type="button">Restaurar imagem</button>`
        : `<button class="btn block danger" id="imgremove" type="button">Remover imagem</button><div id="imgconfirm" class="confirm" hidden><p class="small">Remover esta imagem apenas neste rascunho? Podes restaurá-la a qualquer momento.</p><div class="row"><button class="btn danger" id="imgyes" type="button">Sim, remover</button><button class="btn" id="imgno" type="button">Cancelar</button></div></div>`}
      <button class="btn block" id="imgreset" type="button" ${state.images?.[sel.id] ? '' : 'disabled'}>Repor fotografia original</button>
      <button class="btn block" id="imgframe" type="button" ${state.styles[sel.id]?.[device] ? '' : 'disabled'}>Repor enquadramento original (${devLabel})</button>
      <p class="muted small">JPEG, PNG ou WebP (até 25 MB; as grandes são reduzidas antes de seguir). É convertida para WebP e redimensionada (máx. 2200 px). Confirma que tens direitos sobre a imagem; fotografias de menores exigem autorização.</p>`;
    } else {
      const has = state.texts[sel.id]?.[lang] !== undefined;
      body = `<p class="muted small">Edita diretamente no website: clica no texto e escreve. Idioma em edição: <b>${lang === 'pt' ? 'Português' : 'English'}</b>. Texto simples (negrito e itálico ficam para uma fase seguinte).</p>
      <button class="btn block" data-reset-text ${has ? '' : 'disabled'}>Repor texto original</button>${(() => { const lk = (page.registry.links ?? []).find((l) => l.id === sel!.id || l.id + '.label' === sel!.id); if (!lk) return ''; const cur = state.links?.[lk.id]; return `<div class="scope local"><b>LIGAÇÃO</b> ${cur ? esc(cur.href) + (cur.newTab ? ' (novo separador)' : '') : 'destino original do website'}</div><button class="btn block" type="button" data-editlink="${lk.id}">Editar ligação</button>`; })()}${(() => { const b = page.registry.sections.find((x) => x.mode === 'block' && x.forTexts?.includes(sel!.id)); return b ? blockHtml(b.id, false) : ''; })()}`;
    }
    const has = state.styles[sel.id]?.[device];
    p.innerHTML = `<div class="pop-head"><h2>${esc(sel.label)}</h2><button type="button" class="x" data-close aria-label="Fechar (Esc)" title="Fechar (Esc)">×</button></div>${sel.parent && sel.kind !== 'section' ? `<button type="button" class="btn sm" data-selsec="${esc(sel.parent)}">Selecionar secção</button>` : ''}<div class="scope local"><b>ÂMBITO: LOCAL</b> — só ${sel.kind === 'text' ? 'este texto' : sel.kind === 'image' ? 'esta fotografia' : 'esta secção'}${has ? ' · <i class="chip">substituição local ativa</i>' : ''}. ${sel.kind === 'text' ? '' : '<button type="button" class="rp txt" data-open-global>Tipografia, margens e botões de todo o site → Estilos globais</button>'}</div><div class="kind">${{ section: 'Secção', image: 'Fotografia', text: 'Texto' }[sel.kind]} · ${devLabel}${has ? ' · <b>alterado</b>' : ''}</div>${body}
      ${sel.kind !== 'text' ? `<button class="btn block" data-reset ${has ? '' : 'disabled'}>Repor secção/elemento (${devLabel})</button><button class="btn block" data-reset-all ${state.styles[sel.id] ? '' : 'disabled'}>Repor secção/elemento (todos os dispositivos)</button>` : ''}`;
    sharp();
    p.querySelector('[data-close]')?.addEventListener('click', () => deselect());
    p.querySelector<HTMLElement>('[data-editlink]')?.addEventListener('click', (e) => { const lid = (e.currentTarget as HTMLElement).dataset.editlink!; openLinkEditor(root, { label: (page.registry.links ?? []).find((l) => l.id === lid)?.label ?? lid, current: state.links?.[lid], pages: pages.filter((x) => !x.group).map((x) => ({ label: x.label, route: x.route.pt })), onSave: (v) => { if (v) (state.links ??= {})[lid] = v; else delete state.links?.[lid]; commit(); pushState(); setStatus('Ligação alterada no rascunho (ainda não publicada).'); } }); });
    p.querySelector<HTMLElement>('[data-selsec]')?.addEventListener('click', (e) => frame.contentWindow?.postMessage({ wc: 1, t: 'select', kind: 'section', id: (e.currentTarget as HTMLElement).dataset.selsec }, location.origin));
    dock();
    p.querySelectorAll<HTMLElement>('[data-rp]').forEach((b) => b.addEventListener('click', () => { const bid = b.dataset.b ?? sel!.id; const per = state.styles[bid]?.[device] as any; if (per) { delete per[b.dataset.rp!]; if (b.dataset.rp === 'fade') { delete per.fadeExtent; delete per.fadeSoftness; } if (!Object.keys(per).length) { delete state.styles[bid][device]; if (!Object.keys(state.styles[bid]).length) delete state.styles[bid]; } } commit(); pushState(); renderProps(); }));
    p.querySelectorAll<HTMLButtonElement>('[data-sl]').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.sl); frame.contentWindow?.postMessage({ wc: 1, t: 'slide', id: sel!.id, i }, location.origin);
      if (/^hero\.image\.\d+$/.test(sel!.id)) frame.contentWindow?.postMessage({ wc: 1, t: 'select', kind: 'image', id: (sel!.metrics as any).slideIds?.[i] ?? sel!.id }, location.origin);
      p.querySelectorAll('[data-sl]').forEach((x) => x.classList.toggle('on', x === b));
    }));
    const pick = p.querySelector<HTMLButtonElement>('#imgpick'); const inp = p.querySelector<HTMLInputElement>('#imgfile');
    pick?.addEventListener('click', () => inp?.click());
    inp?.addEventListener('change', async () => {
      const file = inp.files?.[0]; if (!file || !sel) return;
      const f = await uploadMedia(file); if (!f) return;
      setImage(sel.id, f); commit(); pushState(); renderProps(); setStatus('Fotografia substituída no rascunho (ainda não publicada).');
    });
    p.querySelector('#imglib')?.addEventListener('click', async () => {
      const box = p.querySelector<HTMLElement>('#imglibgrid')!; if (!box.hidden) { box.hidden = true; return; }
      box.hidden = false; box.textContent = 'A ler a biblioteca…';
      try {
        const r = await (await fetch('/__wc/api/library', { cache: 'no-store' })).json();
        const files: string[] = (r.groups.find((g: any) => g.dir === 'public/media')?.files ?? []).filter((f: string) => /^m-[a-f0-9]{10,16}\.webp$/.test(f));
        box.innerHTML = files.length ? files.map((f) => `<button type="button" class="slide" data-lf="${f}" aria-label="Usar ${f}"><img alt="" loading="lazy" src="/__wc/api/library/file?dir=public%2Fmedia&name=${encodeURIComponent(f)}"></button>`).join('') : '<p class="muted small">A biblioteca ainda está vazia. Carrega fotografias em «Fotografias».</p>';
        box.querySelectorAll<HTMLElement>('[data-lf]').forEach((b) => b.addEventListener('click', () => { if (!sel) return; setImage(sel.id, b.dataset.lf!); commit(); pushState(); renderProps(); setStatus('Fotografia escolhida da biblioteca (rascunho, ainda não publicada).'); }));
      } catch { box.textContent = 'Não foi possível ler a biblioteca.'; }
    });
    p.querySelector<HTMLInputElement>('[data-secbg]')?.addEventListener('change', (e) => { if (!sel) return; setProp(sel.id, { bg: (e.target as HTMLInputElement).value }); commit(); renderProps(); setStatus('Cor de fundo aplicada no rascunho.'); });
    p.querySelector('[data-secbgreset]')?.addEventListener('click', () => { if (!sel) return; const per = state.styles[sel.id]?.[device]; if (per) { delete per.bg; if (!Object.keys(per).length) delete state.styles[sel.id][device]; } commit(); pushState(); renderProps(); });
    p.querySelector<HTMLInputElement>('[data-sechide]')?.addEventListener('change', (e) => { if (!sel) return; const on = (e.target as HTMLInputElement).checked; setProp(sel.id, { hidden: on ? undefined : 1 } as any); if (on) { const per = state.styles[sel.id]?.[device]; if (per) { delete per.hidden; if (!Object.keys(per).length) delete state.styles[sel.id][device]; } } commit(); pushState(); renderProps(); setStatus(on ? 'Secção visível.' : 'Secção oculta no rascunho (continua acessível aqui no editor).'); });
    bindLists(p);
    const clearLocal = (bid: string) => { delete state.styles[bid]; };
    p.querySelectorAll<HTMLInputElement>('input[data-bhide]').forEach((i) => i.addEventListener('change', () => { const bid = i.dataset.b!; const per = (state.styles[bid] ??= {}); const o = { ...(per[device] ?? {}) } as any; if (i.checked) delete o.hidden; else o.hidden = 1; if (Object.keys(o).length) per[device] = o; else delete per[device]; commit(); pushState(); renderProps(); }));
    p.querySelectorAll<HTMLSelectElement>('select[data-balign]').forEach((el) => el.addEventListener('change', () => { const bid = el.dataset.b!; const per = (state.styles[bid] ??= {}); const o = { ...(per[device] ?? {}) } as any; if (el.value) o.align = el.value; else delete o.align; if (Object.keys(o).length) per[device] = o; else delete per[device]; commit(); pushState(); renderProps(); }));
    p.querySelectorAll<HTMLElement>('[data-bglobal]').forEach((b) => b.addEventListener('click', () => {
      if (!canGlobal) return setStatus('Não tens permissão para alterar estilos globais.', true);
      const bid = b.dataset.bglobal!; const c = getProps(bid); const d: any = JSON.parse(JSON.stringify(design));
      if (bid === 'mark') { const I = (d.identity ??= {}); if (c.hidden) I.markHidden = 1; else delete I.markHidden; if (c.opacity !== undefined) I.markOpacity = c.opacity; if (c.zoom !== undefined) I.markSize = c.zoom; if (c.offsetX !== undefined) I.markX = c.offsetX; if (c.offsetY !== undefined) I.markY = c.offsetY; }
      else { const T = ((d.layout ??= {}).heroTitle ??= {}); if (c.align) T.align = c.align; if (c.offsetX !== undefined) (T.offsetX ??= {})[device] = c.offsetX; if (c.offsetY !== undefined) (T.offsetY ??= {})[device] = c.offsetY; }
      design = validateDesignLoose(d); clearLocal(bid); commit(); pushState(); renderProps(); setStatus('Aplicado globalmente no rascunho (ainda não publicado).');
    }));
    p.querySelectorAll<HTMLElement>('[data-bstay]').forEach((b) => b.addEventListener('click', () => { setStatus('Os valores ficam só nesta secção.'); }));
    p.querySelectorAll<HTMLElement>('[data-breset]').forEach((b) => b.addEventListener('click', () => { clearLocal(b.dataset.breset!); commit(); pushState(); renderProps(); setStatus('Estilo global reposto neste elemento.'); }));
    p.querySelectorAll<HTMLElement>('[data-borig]').forEach((b) => b.addEventListener('click', () => {
      const bid = b.dataset.borig!; clearLocal(bid); const d: any = JSON.parse(JSON.stringify(design));
      if (bid === 'mark') delete d.identity; else if (d.layout) delete d.layout.heroTitle;
      design = validateDesignLoose(d); commit(); pushState(); renderProps(); setStatus('Posição original reposta (local e global).');
    }));
    p.querySelector('#imgremove')?.addEventListener('click', () => { p.querySelector<HTMLElement>('#imgconfirm')!.hidden = false; (p.querySelector('#imgremove') as HTMLElement).hidden = true; });
    p.querySelector('#imgno')?.addEventListener('click', () => { p.querySelector<HTMLElement>('#imgconfirm')!.hidden = true; (p.querySelector('#imgremove') as HTMLElement).hidden = false; });
    p.querySelector('#imgfirst')?.addEventListener('click', () => { if (!sel) return; state.first = sel.id; commit(); pushState(); renderProps(); setStatus('Fotografia inicial alterada no rascunho (ainda não publicada).'); });
    p.querySelector('#imgyes')?.addEventListener('click', () => { if (!sel) return; const id = sel.id; if (state.images) delete state.images[id]; if (state.first === id) delete state.first; state.removedImages = [...new Set([...(state.removedImages ?? []), id])]; commit(); pushState(); renderProps(); setStatus('Imagem removida no rascunho (podes restaurá-la). Ainda não publicada.'); });
    p.querySelector('#imgrestore')?.addEventListener('click', () => { if (!sel) return; const id = sel.id; state.removedImages = (state.removedImages ?? []).filter((x) => x !== id); if (!state.removedImages.length) delete state.removedImages; commit(); pushState(); renderProps(); setStatus('Imagem restaurada.'); });
    p.querySelector('#imgframe')?.addEventListener('click', () => { if (sel) resetProps(sel.id); renderProps(); });
    p.querySelector('#imgreset')?.addEventListener('click', () => { if (state.images && sel) delete state.images[sel.id]; commit(); pushState(); renderProps(); });
    p.querySelector('[data-open-global]')?.addEventListener('click', () => $('#gl').click());
    p.querySelector('[data-reset-all]')?.addEventListener('click', () => { delete state.styles[sel!.id]; commit(); pushState(); renderProps(); });
    p.querySelectorAll<HTMLInputElement>('input[data-p]').forEach((i) => i.addEventListener('input', () => {
      const k = i.dataset.p as keyof Props; const v = Number(i.value); if (!Number.isFinite(v)) return;
      p.querySelectorAll<HTMLInputElement>(`input[data-p="${k}"]`).forEach((o) => { if (o !== i) o.value = i.value; });
      setProp(i.dataset.b ?? sel!.id, { [k]: v } as Props); dirty = saved = false; refreshBar();
    }));
    p.querySelectorAll<HTMLInputElement>('input[data-p]').forEach((i) => i.addEventListener('change', () => { commit(); renderProps(); }));
    p.querySelectorAll<HTMLInputElement>('input[name=fade]').forEach((r) => r.addEventListener('change', () => { if (r.value === '') { const per = state.styles[sel!.id]?.[device] as any; if (per) { delete per.fade; delete per.fadeExtent; delete per.fadeSoftness; } pushState(); } else setProp(sel!.id, { fade: r.value as Fade }); commit(); renderProps(); }));
    p.querySelector<HTMLSelectElement>('select[data-fit]')?.addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; const per = (state.styles[sel!.id] ??= {}); const o = { ...(per[device] ?? {}) } as any; if (v) o.fit = v; else delete o.fit; per[device] = o; pushState(); commit(); });
    p.querySelector('[data-reset]')?.addEventListener('click', () => { resetProps(sel!.id); renderProps(); });
    p.querySelector('[data-reset-text]')?.addEventListener('click', () => { delete state.texts[sel!.id]?.[lang]; if (state.texts[sel!.id] && !Object.keys(state.texts[sel!.id]).length) delete state.texts[sel!.id]; commit(); pushState(); renderProps(); });
  }

  // ---------- listas editáveis (serviços, equipa…) ----------
  let listInfo: Record<string, { key: string; label: string; removed: boolean }[]> = {};
  /** envia uma fotografia (JPEG/PNG/WebP) para o rascunho; devolve o nome do ficheiro tratado ou null */
  async function uploadMedia(file: File): Promise<string | null> {
    if (file.size > 25_000_000) { setStatus('A fotografia é demasiado grande (máximo 25 MB).', true); return null; }
    setStatus('A processar a fotografia…');
    const data = await b64(file);
    const r = await fetch(`${API}/media`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setStatus(j.error ?? 'Não foi possível carregar a fotografia.', true); return null; }
    return j.file as string;
  }
  const listsHtml = (defs: ListDef[]) => defs.map((d) => {
    const items = listInfo[d.id] ?? [];
    return `<h3 class="sub3">${esc(d.label)}</h3>
    <button class="btn block premium" type="button" data-add="${d.id}">Adicionar ${esc(d.itemLabel)}</button>
    <ul class="items" aria-label="${esc(d.label)}">${items.map((i) => `<li class="${i.removed ? 'gone' : ''}"><button type="button" class="lab" data-focus="${d.id}|${i.key}" title="Ver no website">${esc(i.label)}</button>${d.image && !i.removed ? `<button type="button" class="btn sm" data-photo="${d.id}|${i.key}">Foto…</button>` : ''}<button type="button" class="btn sm" data-rm="${d.id}|${i.key}">${i.removed ? 'Repor' : 'Remover'}</button></li>`).join('') || '<li class="muted small">A carregar a lista…</li>'}</ul>
    <p class="muted small">Também podes passar o cursor sobre um ${esc(d.itemLabel)} no website e clicar em «Remover». Nada é apagado dos dados originais: os removidos podem ser repostos. Tudo fica em rascunho até publicares.</p>`;
  }).join('');
  const defOf = (id: string) => page.registry.lists!.find((l) => l.id === id)!;
  function removeItem(listId: string, key: string) {
    const L = ((state.lists ??= {})[listId] ??= { removed: [], added: [] });
    if (key[0] === 'b') { if (!L.removed.includes(key)) L.removed.push(key); }
    else { L.added = L.added.filter((a) => a.key !== key); for (const k of Object.keys(state.texts)) if (k.startsWith(`${listId}.${key}.`)) delete state.texts[k]; if (state.images) delete state.images[`${listId}.${key}.image`]; }
    if (!L.removed.length && !L.added.length) delete state.lists![listId];
    commit(); pushState(); setStatus('Removido do rascunho (podes desfazer ou repor).');
  }
  function restoreItem(listId: string, key: string) {
    const L = state.lists?.[listId]; if (!L) return; L.removed = L.removed.filter((k) => k !== key);
    if (!L.removed.length && !L.added.length) delete state.lists![listId];
    commit(); pushState(); setStatus('Reposto no rascunho.');
  }
  function openItemModal(def: ListDef) {
    const last = document.activeElement as HTMLElement | null;
    const ov = document.createElement('div'); ov.className = 'wc-modal'; ov.innerHTML = `<form class="wc-dialog" role="dialog" aria-modal="true" aria-labelledby="mt" novalidate>
      <h2 id="mt">Adicionar ${esc(def.itemLabel)}</h2>
      ${def.fields.map((f, i) => `<label class="fld"><span>${esc(f.label).toUpperCase()}</span>${f.long ? `<textarea name="${f.id}" rows="4" maxlength="600" ${i === 0 ? 'required' : ''}></textarea>` : `<input name="${f.id}" maxlength="120" autocomplete="off" ${i === 0 ? 'required' : ''}>`}</label>`).join('')}
      ${def.image ? `<label class="fld"><span>${esc(def.image.label).toUpperCase()} (opcional)</span><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><p class="muted small">JPEG, PNG ou WebP até 25 MB. Confirma que tens direitos sobre a imagem; fotografias de menores exigem autorização.</p>` : ''}
      <p class="muted small">O texto é guardado em português e inglês; podes alterar cada idioma depois, diretamente no website.</p>
      <p class="err" role="alert" hidden></p>
      <div class="row"><button class="btn premium" type="submit">Adicionar ${esc(def.itemLabel)}</button><button class="btn ghost" type="button" data-cancel>Cancelar</button></div></form>`;
    root.append(ov);
    const form = ov.querySelector('form') as HTMLFormElement; const err = ov.querySelector<HTMLElement>('.err')!;
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey, true); last?.focus?.(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
    ov.querySelector('[data-cancel]')!.addEventListener('click', close);
    (form.elements[0] as HTMLElement).focus();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const first = (form.elements.namedItem(def.fields[0].id) as HTMLInputElement).value.trim();
      if (!first) { err.hidden = false; err.textContent = `Preenche o campo ${def.fields[0].label.toUpperCase()}.`; (form.elements[0] as HTMLElement).focus(); return; }
      let img: string | null = null; const file = (form.elements.namedItem('photo') as HTMLInputElement | null)?.files?.[0];
      if (file) { img = await uploadMedia(file); if (!img) { err.hidden = false; err.textContent = 'Não foi possível usar a fotografia. Verifica o formato e o tamanho.'; return; } }
      const key = newItemKey(); const L = ((state.lists ??= {})[def.id] ??= { removed: [], added: [] }); L.added.push({ key });
      for (const f of def.fields) { const v = (form.elements.namedItem(f.id) as HTMLInputElement).value.trim(); state.texts[`${def.id}.${key}.${f.id}`] = { pt: v, en: v }; }
      if (img) (state.images ??= {})[`${def.id}.${key}.image`] = { file: img };
      commit(); pushState(); close(); setStatus(`${def.itemLabel[0].toUpperCase()}${def.itemLabel.slice(1)} adicionado ao rascunho (ainda não publicado).`);
      setTimeout(() => frame.contentWindow?.postMessage({ wc: 1, t: 'focusItem', list: def.id, key }, location.origin), 300);
    });
  }
  function bindLists(p: HTMLElement) {
    p.querySelectorAll<HTMLElement>('[data-add]').forEach((b) => b.addEventListener('click', () => openItemModal(defOf(b.dataset.add!))));
    p.querySelectorAll<HTMLElement>('[data-rm]').forEach((b) => b.addEventListener('click', () => { const [l, k] = b.dataset.rm!.split('|'); (listInfo[l]?.find((i) => i.key === k)?.removed ? restoreItem : removeItem)(l, k); }));
    p.querySelectorAll<HTMLElement>('[data-focus]').forEach((b) => b.addEventListener('click', () => { const [l, k] = b.dataset.focus!.split('|'); frame.contentWindow?.postMessage({ wc: 1, t: 'focusItem', list: l, key: k }, location.origin); }));
    p.querySelectorAll<HTMLElement>('[data-photo]').forEach((b) => b.addEventListener('click', () => {
      const [l, k] = b.dataset.photo!.split('|'); const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/jpeg,image/png,image/webp';
      inp.addEventListener('change', async () => { const f = inp.files?.[0]; if (!f) return; const name = await uploadMedia(f); if (!name) return; setImage(`${l}.${k}.image`, name); commit(); pushState(); setStatus('Fotografia atualizada no rascunho.'); });
      inp.click();
    }));
  }

  // ---------- mensagens do website ----------
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== frame.contentWindow || !e.data || e.data.wc !== 1) return;
    const m = e.data;
    if (m.t === 'ready') {
      frame.contentWindow!.postMessage({ wc: 1, t: 'init', state, design, registry: page.registry, perfil }, location.origin);
      frame.contentWindow!.postMessage({ wc: 1, t: 'mode', mode }, location.origin);
    } else if (m.t === 'select' && ['section', 'image', 'text'].includes(m.kind) && typeof m.id === 'string') {
      const same = sel && sel.id === m.id && sel.kind === m.kind;
      const reg = [...page.registry.sections, ...page.registry.images, ...page.registry.texts].find((x) => x.id === m.id);
      if (!(m.refresh && rightMode === 'global')) { rightMode = 'props'; $('#gl').setAttribute('aria-pressed', 'false'); }
      if (!sel || sel.id !== m.id) manualPos = null;
      sel = { kind: m.kind, id: m.id, label: reg?.label ?? String(m.label ?? m.id), metrics: m.metrics ?? {}, parent: typeof m.parent === 'string' ? m.parent : undefined }; selRect = m.rect && typeof m.rect.x === 'number' ? m.rect : null;
      if (rightMode === 'props') renderProps(!!same);
    } else if (m.t === 'text' && typeof m.id === 'string' && typeof m.value === 'string' && isTextId(page.registry, m.id, state)) {
      (state.texts[m.id] ??= {})[lang] = m.value.slice(0, 2000); dirty = saved = false; refreshBar();
    } else if (m.t === 'social' && mode === 'edit') {
      openSocialEditor(root, { focusId: typeof m.id === 'string' ? m.id : undefined, status: setStatus, preview: (c) => frame.contentWindow?.postMessage({ wc: 1, t: 'socialState', config: c }, location.origin) });
    } else if (m.t === 'style' && typeof m.id === 'string' && m.props && typeof m.props === 'object') {
      const props: Props = {}; for (const k of ['height', 'contentWidth', 'focusX', 'focusY', 'zoom', 'offsetX', 'offsetY'] as const) if (typeof m.props[k] === 'number') props[k] = m.props[k];
      setProp(m.id, props); dirty = saved = false; refreshBar();
    } else if (m.t === 'note' && typeof m.text === 'string') {
      rightMode = 'props'; shownKey = ''; sel = null; const target = typeof m.goto === 'string' ? pages.find((x) => x.id === m.goto) : undefined;
      $('#props').innerHTML = `<h2>Lista partilhada</h2><p class="muted">${esc(m.text)}</p>${target ? `<button class="btn block premium" id="gotopage" type="button">Abrir ${esc(target.label)}</button>` : ''}`;
      $('#props').querySelector('#gotopage')?.addEventListener('click', () => { const sl = $<HTMLSelectElement>('#page'); sl.value = target!.id; sl.dispatchEvent(new Event('change')); });
    } else if (m.t === 'lists' && m.info && typeof m.info === 'object') {
      listInfo = m.info; if (rightMode === 'props' && sel?.kind === 'section' && (page.registry.lists ?? []).some((l) => l.section === sel!.id)) { shownKey = ''; renderProps(); }
    } else if (m.t === 'listRemove' && typeof m.list === 'string' && typeof m.key === 'string' && page.registry.lists?.some((l) => l.id === m.list)) {
      if (!listInfo[m.list]?.find((i) => i.key === m.key)?.removed) removeItem(m.list, m.key);
    } else if (m.t === 'deselect') { if (sel) deselect(false); }
    else if (m.t === 'commit') commit();
  });

  // ---------- barra superior ----------
  $('#page').addEventListener('change', (e) => { page = pages.find((p) => p.id === (e.target as HTMLSelectElement).value)!; load(); });
  $('#lang').addEventListener('change', (e) => { lang = (e.target as HTMLSelectElement).value as 'pt' | 'en'; sel = null; frame.src = `${page.route[lang]}?wc-edit=1`; renderProps(); });
  root.querySelectorAll<HTMLButtonElement>('[data-dev]').forEach((b) => b.addEventListener('click', () => {
    device = b.dataset.dev as Device; root.querySelectorAll('[data-dev]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); fit(); rightMode === 'global' ? renderRight() : sel && renderProps();
    setTimeout(() => { if (sel) frame.contentWindow?.postMessage({ wc: 1, t: 'select', kind: sel.kind, id: sel.id }, location.origin); }, 250);
  }));
  $('#gl').addEventListener('click', () => { rightMode = rightMode === 'global' ? 'props' : 'global'; $('#gl').setAttribute('aria-pressed', String(rightMode === 'global')); renderRight(); dock(); });
  $('#undo').addEventListener('click', () => hi > 0 && restore(hi - 1));
  $('#redo').addEventListener('click', () => hi < history.length - 1 && restore(hi + 1));
  $('#mode').addEventListener('click', (e) => {
    mode = mode === 'edit' ? 'preview' : 'edit'; const b = e.currentTarget as HTMLButtonElement;
    b.setAttribute('aria-pressed', String(mode === 'preview')); b.textContent = mode === 'preview' ? 'Voltar a editar' : 'Pré-visualizar';
    frame.contentWindow?.postMessage({ wc: 1, t: 'mode', mode }, location.origin);
    $('#ed').classList.toggle('previewing', mode === 'preview');
  });
  async function saveDraft() {
    if (loading || state.page !== page.id) { setStatus('A página ainda está a carregar: aguarda um momento e guarda de novo.', true); return false; }
    const parts = splitState(state);
    const r = await fetch(`${API}/visual/${page.id}/draft`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: J(parts.page) });
    if (!r.ok) { setStatus('Não foi possível guardar: ' + ((await r.json().catch(() => ({}))).error ?? r.status), true); return false; }
    const rsh = await fetch(`${API}/visual/shell/draft`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: J(parts.shell) });
    if (!rsh.ok) { setStatus('Não foi possível guardar o cabeçalho/rodapé: ' + ((await rsh.json().catch(() => ({}))).error ?? rsh.status), true); return false; }
    const dj = JSON.stringify(design);
    if (dj !== JSON.stringify(designPub)) {
      const rd = await fetch(`${API}/design/draft`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: dj });
      if (!rd.ok) { setStatus('Não foi possível guardar os estilos globais: ' + ((await rd.json().catch(() => ({}))).error ?? rd.status), true); return false; }
    } else await fetch(`${API}/design/draft`, { method: 'DELETE' });
    saved = true; dirty = false; refreshBar(); setStatus('Rascunho guardado'); return true;
  }
  $('#save').addEventListener('click', saveDraft);
  /** Publicar: guarda o que está no ecrã e publica de uma vez tudo o que está guardado (todas as páginas, estilos globais, redes sociais) num único commit. Sem segundo clique. */
  let publishing = false;
  $('#publish').addEventListener('click', async () => {
    if (publishing) return; publishing = true; const b = $<HTMLButtonElement>('#publish'); b.disabled = true; setStatus('A publicar…');
    try {
      if (!(await saveDraft())) return;
      try { sessionStorage.setItem('wc-pub', page.id); } catch {}
      const r = await fetch(`${API}/publish-all`, { method: 'POST' });
      const rj = await r.json().catch(() => ({}));
      if (!r.ok) { try { sessionStorage.removeItem('wc-pub'); } catch {} return setStatus(r.status === 409 ? 'Não há alterações por publicar.' : 'Erro na publicação: ' + (rj.error ?? r.status), r.status !== 409); }
      setTimeout(() => { try { sessionStorage.removeItem('wc-pub'); } catch {} }, 6000);
      designPub = JSON.parse(JSON.stringify(design)); shellPub = splitState(state).shell; published = JSON.parse(J(state));
      const n = Array.isArray(rj.published) ? rj.published.length : 1;
      setStatus(rj.committed ? `Publicado no GitHub (commit ${String(rj.committed.sha).slice(0, 7)}; ${n} ${n === 1 ? 'item' : 'itens'}). O site atualiza dentro de 1 a 2 minutos.` : 'Publicado no conteúdo local (ambiente de desenvolvimento: não chega ao site online).');
    } finally { publishing = false; b.disabled = false; }
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (sel || rightMode === 'global') && !root.querySelector('.wc-modal')) { if (rightMode === 'global') { rightMode = 'props'; $('#gl').setAttribute('aria-pressed', 'false'); renderRight(); dock(); } else deselect(); } });
  await load(); fit();
}
