/* Wealth Sports — interações do site (progressive enhancement). */
const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll<T>(s)];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
type I18n = { lang: string; form: Record<string, string>; count: string; countOne: string; blocked: string; openMenu: string; closeMenu: string };
const I18N: I18n = JSON.parse(document.getElementById('i18n-data')?.textContent || '{}');

/* Menu móvel ------------------------------------------------------------ */
const toggle = $<HTMLButtonElement>('#menu-toggle');
const menu = $<HTMLElement>('#mobile-menu');
function setMenu(open: boolean) {
  if (!toggle || !menu) return;
  menu.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? I18N.closeMenu : I18N.openMenu);
}
toggle?.addEventListener('click', () => setMenu(menu!.hidden));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu && !menu.hidden) { setMenu(false); toggle?.focus(); }
});
window.matchMedia('(min-width: 971px)').addEventListener('change', (e) => e.matches && setMenu(false));

/* Scroll reveal --------------------------------------------------------- */
(window as unknown as { __wsReady?: boolean }).__wsReady = true;
/* Tipografia cinética: os títulos de secção entram palavra a palavra (só com movimento permitido) */
if (!reduceMotion && document.documentElement.classList.contains('motion-ok')) {
  $$<HTMLElement>('[data-reveal] h2.display').forEach((h) => {
    let i = 0;
    const walk = (node: Node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === Node.TEXT_NODE) {
          const parts = (n.textContent || '').split(/(\s+)/);
          if (parts.every((p) => !p.trim())) return;
          const frag = document.createDocumentFragment();
          parts.forEach((p) => {
            if (!p) return;
            if (!p.trim()) { frag.appendChild(document.createTextNode(p)); return; }
            const w = document.createElement('span'); w.className = 'kw';
            const inner = document.createElement('span'); inner.className = 'kw-i'; inner.textContent = p;
            inner.style.setProperty('--wi', String(i++));
            w.appendChild(inner); frag.appendChild(w);
          });
          n.parentNode!.replaceChild(frag, n);
        } else if (n.nodeType === Node.ELEMENT_NODE && (n as Element).tagName !== 'BR') walk(n);
      });
    };
    walk(h);
    h.classList.add('is-split');
  });
}
const revealables = $$('[data-reveal],[data-stagger]');
if (!reduceMotion && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  revealables.forEach((el) => io.observe(el));
} else revealables.forEach((el) => el.classList.add('is-visible'));

/* Plantel: filtros, pesquisa, ordenação e "mostrar mais" ---------------- */
const grid = $<HTMLElement>('[data-roster-grid]');
if (grid) {
  const cards = $$<HTMLAnchorElement>('.athlete-card', grid);
  const pageSize = Number(grid.dataset.pageSize || 12);
  const state = { group: 'Todos', order: 'default', count: pageSize };
  const params = new URLSearchParams(location.search);
  if (params.get('posicao')) state.group = params.get('posicao')!;
  const sort = $<HTMLSelectElement>('#athlete-sort')!;
  const count = $('#roster-count')!;
  const more = $<HTMLButtonElement>('#load-more')!;
  const empty = $('#no-results')!;

  const canAnim = () => !reduceMotion && document.documentElement.classList.contains('motion-ok');
  const update = (animate = false) => {
    const before = new Map<HTMLElement, DOMRect>();
    if (animate && canAnim()) cards.forEach((c) => { if (!c.hidden) before.set(c, c.getBoundingClientRect()); });
    const groupsOf = (c: HTMLElement) => (c.dataset.group ?? '').split('|');
    let list = cards.filter((c) => state.group === 'Todos' || groupsOf(c).includes(state.group));
    if (state.order === 'az') list.sort((a, b) => a.dataset.name!.localeCompare(b.dataset.name!, 'pt'));
    else if (state.order === 'za') list.sort((a, b) => b.dataset.name!.localeCompare(a.dataset.name!, 'pt'));
    else {
      // num filtro: primeiro quem tem ali a posição 1, depois quem também lá joga; por fim, os lugares fixos
      const other = (c: HTMLElement) => (state.group !== 'Todos' && groupsOf(c)[0] !== state.group ? 1 : 0);
      list.sort((a, b) => other(a) - other(b) || Number(a.dataset.order) - Number(b.dataset.order));
      const fixed = list.map((c) => ({ c, at: JSON.parse(c.dataset.places ?? '{}')[state.group] as number | undefined })).filter((x) => x.at).sort((a, b) => a.at! - b.at!);
      for (const { c, at } of fixed) { list.splice(list.indexOf(c), 1); list.splice(at! - 1, 0, c); }
    }
    list.forEach((c) => { const names = JSON.parse(c.dataset.positions ?? 'null'); const el = c.querySelector('.tm-pos'); if (names && el) el.textContent = names[state.group] ?? names[groupsOf(c)[0]]; });
    cards.forEach((c) => { c.hidden = true; });
    list.forEach((c, i) => { grid.appendChild(c); c.hidden = i >= state.count; c.classList.add('is-visible'); });
    if (animate && canAnim()) {
      let n = 0;
      list.forEach((c) => {
        if (c.hidden) return;
        const prev = before.get(c);
        if (prev) {
          const now = c.getBoundingClientRect();
          const dx = prev.left - now.left, dy = prev.top - now.top;
          if (dx || dy) c.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.22,.8,.2,1)' });
        } else {
          const ph = c.querySelector<HTMLElement>('.tm-photo'), inf = c.querySelector<HTMLElement>('.tm-info');
          const delay = Math.min(n++, 10) * 45;
          ph?.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 640, delay, easing: 'cubic-bezier(.22,.8,.2,1)', fill: 'backwards' });
          inf?.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: delay + 120, easing: 'ease-out', fill: 'backwards' });
        }
      });
    }
    count.textContent = (list.length === 1 ? I18N.countOne : I18N.count).replace('{n}', String(list.length));
    more.hidden = list.length <= state.count;
    empty.hidden = list.length > 0;
    $$<HTMLButtonElement>('[data-filter-group]').forEach((b) => {
      const on = b.dataset.filterGroup === state.group;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on));
    });
  };
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const g = t.closest<HTMLButtonElement>('[data-filter-group]');
    if (g) { state.group = g.dataset.filterGroup!; state.count = pageSize; update(true); }
    if (t.closest('#reset-search')) { Object.assign(state, { group: 'Todos', order: 'default', count: pageSize }); sort.value = 'default'; update(true); }
    if (t.closest('#load-more')) {
      const firstHidden = cards.find((c) => c.hidden && c.parentElement === grid);
      state.count += pageSize; update(true);
      firstHidden?.focus({ preventScroll: true });
    }
  });
  sort.addEventListener('change', () => { state.order = sort.value; state.count = pageSize; update(true); });
  // Guardar o estado ao abrir um perfil; a fotografia recebe o nome da transição partilhada em "pageswap".
  let openedCard: HTMLAnchorElement | null = null;
  grid.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('.athlete-card');
    if (!a) return;
    try { sessionStorage.setItem('ws-dir', JSON.stringify({ ...state, y: scrollY })); } catch { }
    openedCard = a; // o nome da transição é atribuído em "pageswap", só ao cartão que realmente abre
  });
  // Ao voltar atrás, repõe filtro, ordenação, "mostrar mais" e posição de scroll.
  let restoreY = -1;
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const saved = JSON.parse(sessionStorage.getItem('ws-dir') || 'null');
    if (saved && nav?.type === 'back_forward' && !params.get('posicao')) {
      Object.assign(state, { group: saved.group, order: saved.order, count: saved.count });
      sort.value = state.order; restoreY = saved.y;
    }
  } catch { }
  update();
  if (restoreY >= 0) requestAnimationFrame(() => scrollTo(0, restoreY));
  const clearNames = () => grid.querySelectorAll<HTMLElement>('.tm-photo').forEach((p) => p.style.removeProperty('view-transition-name'));
  // Garante que existe no máximo UM elemento com o nome "athlete-photo": nomes duplicados invalidam a transição
  // ("Transition was aborted because of invalid state"). O nome só é definido quando a navegação vai mesmo
  // acontecer com transição e é sempre limpo ao voltar (incluindo restauro da cache de histórico).
  addEventListener('pageswap', (e: any) => {
    clearNames();
    if (e.viewTransition && openedCard && !reduceMotion) openedCard.querySelector<HTMLElement>('.tm-photo')?.style.setProperty('view-transition-name', 'athlete-photo');
  });
  addEventListener('pageshow', () => { openedCard = null; clearNames(); });
}

/* Filtro de categorias de vídeo no perfil -------------------------------- */
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-video-filter]');
  if (!b) return;
  const cat = b.dataset.videoFilter;
  $$<HTMLButtonElement>('[data-video-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  $$<HTMLButtonElement>('.video-grid [data-video]').forEach((c) => { c.hidden = cat !== 'all' && c.dataset.category !== cat; });
});

/* Modal de vídeo --------------------------------------------------------- */
const TRUSTED = ['www.youtube-nocookie.com', 'www.youtube.com', 'player.vimeo.com', 'vsports.pt', 'www.vsports.pt'];
const PHONE = window.matchMedia('(max-width: 900px) and (pointer: coarse)');
const dialog = $<HTMLDialogElement>('#video-dialog');
let lastTrigger: HTMLElement | null = null;
function closeVideo() {
  if (dialog?.open) dialog.close();
}
function openVideo(btn: HTMLElement) {
  if (!dialog) return;
  const { title = '', embed = '', url = '', note = '', provider = '' } = btn.dataset;
  // Telemóveis: o leitor embebido do YouTube dentro da janela falhava (ecrã preto). Abrimos o vídeo
  // diretamente na app/página do YouTube, que é o comportamento mais fiável num telemóvel.
  if (PHONE.matches && url && provider !== 'file') { window.open(url, '_blank', 'noopener'); return; }
  lastTrigger = btn;
  $('#dialog-title')!.textContent = title;
  $('#dialog-note')!.textContent = note;
  const ext = $<HTMLAnchorElement>('#dialog-external')!;
  ext.href = url || '#'; ext.hidden = !url;
  const media = $('#dialog-media')!;
  media.replaceChildren();
  let ok = false;
  try {
    const u = new URL(embed, location.href);
    if (provider === 'file' && u.origin === location.origin) {
      const v = document.createElement('video');
      v.src = u.href; v.controls = true; v.playsInline = true; v.preload = 'metadata';
      media.appendChild(v); ok = true;
    } else if (u.protocol === 'https:' && TRUSTED.includes(u.hostname)) {
      const f = document.createElement('iframe');
      f.src = u.href; f.title = title;
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      f.setAttribute('allowfullscreen', '');
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      media.appendChild(f); ok = true;
    }
  } catch { ok = false; }
  if (!ok) {
    const p = document.createElement('p');
    p.textContent = I18N.blocked;
    media.appendChild(p);
  }
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
    document.body.classList.add('dialog-open');
    $<HTMLButtonElement>('#dialog-close')?.focus();
  } else if (url) window.open(url, '_blank', 'noopener');
}
document.addEventListener('click', (e) => {
  const v = (e.target as HTMLElement).closest<HTMLElement>('[data-video]');
  if (v) openVideo(v);
});
$('#dialog-close')?.addEventListener('click', closeVideo);
dialog?.addEventListener('click', (e) => { if (e.target === dialog) closeVideo(); });
dialog?.addEventListener('close', () => {
  $('#dialog-media')!.replaceChildren();
  document.body.classList.remove('dialog-open');
  lastTrigger?.focus();
});

/* Formulário de contacto (Netlify Forms + validação) --------------------- */
const form = $<HTMLFormElement>('#contact-form');
if (form) {
  const status = $('#form-status')!;
  const button = $<HTMLButtonElement>('button[type="submit"]', form)!;
  const messages: Record<string, string> = I18N.form;
  let lastSent = 0;
  const validate = () => {
    let first: HTMLElement | null = null;
    $$<HTMLInputElement>('input[name], textarea[name], select[name]', form).forEach((el) => {
      if (['form-name', 'bot-field'].includes(el.name)) return;
      if (el.type !== 'checkbox') el.value = el.value.trim() === '' ? '' : el.value;
      const valid = el.checkValidity();
      el.setAttribute('aria-invalid', String(!valid));
      const err = form.querySelector(`#err-${el.name}`);
      if (err) err.textContent = valid ? '' : messages[el.name] || el.validationMessage;
      if (!valid && !first) first = el;
    });
    (first as HTMLElement | null)?.focus();
    return !first;
  };
  const show = (kind: 'success' | 'error', text: string) => {
    status.hidden = false;
    status.className = `form-status is-${kind}`;
    status.textContent = text;
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.hidden = true;
    if (!validate()) return;
    if (Date.now() - lastSent < 30_000) { show('error', I18N.form.wait); return; }
    button.setAttribute('aria-busy', 'true'); button.disabled = true;
    try {
      const body = new URLSearchParams(new FormData(form) as unknown as Record<string, string>).toString();
      const res = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
      if (!res.ok) throw new Error(String(res.status));
      lastSent = Date.now();
      form.reset();
      $$('[aria-invalid]', form).forEach((el) => el.removeAttribute('aria-invalid'));
      show('success', I18N.form.ok);
    } catch {
      show('error', I18N.form.err);
    } finally {
      button.removeAttribute('aria-busy'); button.disabled = false;
    }
  });
}

/* Slideshow do hero (galeria do site atual) ------------------------------- */
const heroEl = document.querySelector<HTMLElement>('[data-hero]');
if (heroEl) {
  const slides = [...heroEl.querySelectorAll<HTMLElement>('.hero-slides picture')];
  const dots = [...heroEl.querySelectorAll<HTMLButtonElement>('[data-slide]')];
  let current = 0;
  let timer: number | undefined;
  const alive = (k: number) => !slides[k]?.hasAttribute('data-wc-gone');
  const next = (from: number, step: number) => { let k = from; for (let n = 0; n < slides.length; n++) { k = (k + step + slides.length) % slides.length; if (alive(k)) return k; } return from; };
  const show = (i: number) => {
    current = (i + slides.length) % slides.length;
    slides.forEach((s, k) => {
      s.classList.toggle('is-active', k === current);
      if (k === current) s.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; });
    });
    dots.forEach((d, k) => d.setAttribute('aria-current', String(k === current)));
  };
  const start = () => {
    if (reduceMotion || slides.filter((_, k) => alive(k)).length < 2) return;
    window.clearInterval(timer);
    // No editor (html.wc-edit) a fotografia escolhida fica parada: só alterna na pré-visualização e no site.
    timer = window.setInterval(() => { if (!document.hidden && !document.documentElement.classList.contains('wc-edit')) show(next(current, 1)); }, 6500);
  };
  dots.forEach((d) => d.addEventListener('click', () => { show(Number(d.dataset.slide)); start(); }));
  // Os restantes slides só são descarregados depois do carregamento inicial (não competem com a imagem LCP).
  const ready = () => slides.forEach((s) => s.classList.add('is-ready'));
  const afterLoad = () => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(ready, { timeout: 3000 }) : setTimeout(ready, 1500));
  if (document.readyState === 'complete') afterLoad(); else addEventListener('load', afterLoad, { once: true });
  if (!alive(0)) show(next(0, 1));
  // ao voltar atrás o navegador pode repor a página a meio da sequência: recomeça sempre na fotografia inicial
  addEventListener('pageshow', (e) => { if (e.persisted) { show(alive(0) ? 0 : next(0, 1)); start(); } });
  start();
}

/* Faixa animada: velocidade lenta e constante (calculada pela largura real) + botão de pausa */
for (const mq of $$('[data-marquee]')) {
  const track = $<HTMLElement>('.marquee-content', mq);
  const btn = $<HTMLButtonElement>('[data-marquee-toggle]', mq);
  const setSpeed = () => {
    if (!track) return;
    const half = track.scrollWidth / 2; // a animação percorre metade do conteúdo
    const seconds = Math.min(90, Math.max(40, half / 38)); // ~38 px/s
    track.style.setProperty('--mq-dur', `${seconds.toFixed(1)}s`);
  };
  setSpeed();
  document.fonts?.ready.then(setSpeed);
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; setSpeed(); } }, { passive: true });
  btn?.addEventListener('click', () => {
    const paused = mq.classList.toggle('is-paused');
    btn.setAttribute('aria-pressed', String(paused));
    btn.setAttribute('aria-label', (paused ? btn.dataset.labelPlay : btn.dataset.labelPause) || '');
  });
}

/* Parallax discreto em fotografias selecionadas (hero e capas de notícias).
   Só com movimento permitido; usa rAF e só mexe no que está visível. */
if (!reduceMotion && document.documentElement.classList.contains('motion-ok')) {
  const hero = $<HTMLElement>('[data-hero]');
  const covers = $$<HTMLElement>('[data-parallax-group] img.news-cover');
  const visible = new Set<HTMLElement>();
  const vio = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? visible.add(e.target as HTMLElement) : visible.delete(e.target as HTMLElement))));
  covers.forEach((c) => vio.observe(c));
  let ticking = false;
  const frame = () => {
    ticking = false;
    const vh = innerHeight;
    if (hero) {
      const y = Math.min(scrollY, vh);
      hero.style.setProperty('--hero-shift', `${(y * 0.05).toFixed(1)}px`); // máx. ~5% da altura do ecrã
    }
    visible.forEach((img) => {
      const r = img.getBoundingClientRect();
      const p = (r.top + r.height / 2 - vh / 2) / vh; // -0,5 … 0,5
      img.style.setProperty('--py', `${(p * -14).toFixed(1)}px`);
    });
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  frame();
}

/* Perfil: parallax discreto (a fotografia e o fundo movem-se a velocidades diferentes) ----- */
{
  const hero = $<HTMLElement>('.pv');
  if (hero && !reduceMotion && matchMedia('(min-width: 971px)').matches) {
    let tick = false;
    const run = () => {
      tick = false;
      const y = Math.min(scrollY, hero.offsetHeight);
      hero.style.setProperty('--py', `${(y * 0.06).toFixed(1)}px`);
    };
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(run); } }, { passive: true });
  }
}

/* Transições entre páginas: uma transição interrompida (voltar atrás a meio, nova navegação, separador em
   segundo plano) termina com AbortError/InvalidStateError — comportamento esperado do browser. Tratamos
   as promessas para não gerar rejeições não tratadas; outros erros continuam a ser visíveis. */
const benignVT = (err: any) => { if (!err || !['AbortError', 'InvalidStateError'].includes(err.name)) throw err; };
for (const ev of ['pageswap', 'pagereveal'] as const) {
  addEventListener(ev, (e: any) => {
    const vt = e.viewTransition;
    if (!vt) return;
    vt.ready?.catch(benignVT);
    vt.updateCallbackDone?.catch(benignVT);
    vt.finished?.catch(benignVT);
  });
}

/* Wealth Control: o agente do editor só existe em desenvolvimento e no site do PAINEL (PUBLIC_WC_ADMIN=1); o site público não o inclui. */
if (import.meta.env.DEV || import.meta.env.PUBLIC_WC_ADMIN === "1") { void import("../admin/agent.ts"); }
