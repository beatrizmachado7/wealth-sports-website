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
  const state = { group: 'Todos', query: '', order: 'default', count: pageSize };
  const params = new URLSearchParams(location.search);
  if (params.get('posicao')) state.group = params.get('posicao')!;
  const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const search = $<HTMLInputElement>('#athlete-search')!;
  const sort = $<HTMLSelectElement>('#athlete-sort')!;
  const count = $('#roster-count')!;
  const more = $<HTMLButtonElement>('#load-more')!;
  const empty = $('#no-results')!;

  const update = () => {
    const q = norm(state.query);
    let list = cards.filter((c) => (state.group === 'Todos' || c.dataset.group === state.group) && (!q || (c.dataset.search || '').includes(q)));
    if (state.order === 'az') list.sort((a, b) => a.dataset.name!.localeCompare(b.dataset.name!, 'pt'));
    else if (state.order === 'za') list.sort((a, b) => b.dataset.name!.localeCompare(a.dataset.name!, 'pt'));
    else list.sort((a, b) => Number(a.dataset.order) - Number(b.dataset.order));
    cards.forEach((c) => { c.hidden = true; });
    list.forEach((c, i) => { grid.appendChild(c); c.hidden = i >= state.count; c.classList.add('is-visible'); });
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
    if (g) { state.group = g.dataset.filterGroup!; state.count = pageSize; update(); }
    if (t.closest('#clear-search')) { state.query = ''; search.value = ''; state.count = pageSize; update(); search.focus(); }
    if (t.closest('#reset-search')) { Object.assign(state, { group: 'Todos', query: '', order: 'default', count: pageSize }); search.value = ''; sort.value = 'default'; update(); }
    if (t.closest('#load-more')) {
      const firstHidden = cards.find((c) => c.hidden && c.parentElement === grid);
      state.count += pageSize; update();
      firstHidden?.focus({ preventScroll: true });
    }
  });
  search.addEventListener('input', () => { state.query = search.value; state.count = pageSize; update(); });
  sort.addEventListener('change', () => { state.order = sort.value; state.count = pageSize; update(); });
  update();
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
  const show = (i: number) => {
    current = (i + slides.length) % slides.length;
    slides.forEach((s, k) => {
      s.classList.toggle('is-active', k === current);
      if (k === current) s.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; });
    });
    dots.forEach((d, k) => d.setAttribute('aria-current', String(k === current)));
  };
  const start = () => {
    if (reduceMotion || slides.length < 2) return;
    window.clearInterval(timer);
    timer = window.setInterval(() => { if (!document.hidden) show(current + 1); }, 6500);
  };
  dots.forEach((d) => d.addEventListener('click', () => { show(Number(d.dataset.slide)); start(); }));
  // pré-carrega o slide seguinte
  slides[1]?.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; });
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
      hero.style.setProperty('--hero-shift', `${(y * 0.06).toFixed(1)}px`); // máx. ~6% da altura do ecrã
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
