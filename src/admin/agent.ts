/**
 * Agente de edição: corre DENTRO do website real (iframe) só em desenvolvimento e só quando o URL tem ?wc-edit=1 e a página está dentro do painel.
 * Fala com o painel por postMessage: valida origem, origem da janela e tipos de mensagem permitidos.
 * Os elementos editáveis são identificados por data-wc-id / data-wc-field (identificadores estáveis), nunca por seletores CSS.
 * Nada disto existe no site publicado.
 */
import { designCss, type DesignState } from '../../wc/core/design.ts';
import { localizeHref } from '../../wc/core/registry.ts';
import { socialLis, validateSocial } from '../../wc/core/social.ts';
import { visualCss, BREAKPOINT, type VisualState, type Registry, type Device, type Props } from '../../wc/core/visual.ts';

if (window.parent !== window && /[?&]wc-edit=1/.test(location.search)) start();

function start() {
  const html = document.documentElement;
  let state: VisualState | null = null;
  let registry: Registry | null = null;
  let mode: 'edit' | 'preview' = 'edit';
  let selected: { kind: 'section' | 'image' | 'text'; id: string } | null = null;
  const lang = (html.lang || 'pt').startsWith('en') ? 'en' : 'pt';
  const device = (): Device => (innerWidth <= BREAKPOINT.mobile ? 'mobile' : innerWidth <= BREAKPOINT.tablet ? 'tablet' : 'desktop');
  const post = (m: Record<string, unknown>) => parent.postMessage({ wc: 1, ...m }, location.origin);

  // o CSS "publicado" da página é substituído pelo CSS ao vivo (gerado do estado em edição)
  document.querySelectorAll('style').forEach((s) => { if (s.textContent?.includes('data-wc-id')) s.remove(); });
  document.querySelectorAll('style[data-wc-design]').forEach((s) => s.remove());
  const liveDesign = document.createElement('style'); liveDesign.id = 'wc-design-live'; document.head.append(liveDesign);
  const live = document.createElement('style'); live.id = 'wc-live'; document.head.append(live);
  const ui = document.createElement('style');
  ui.textContent = `
    /* as animações de entrada não devem esconder conteúdo no editor; só se garante a visibilidade (as transformações do site mantêm-se, para a pré-visualização ser igual à página pública) */
    html.wc-edit [data-reveal]:not(.w-outline),html.wc-edit [data-reveal] *:not(.w-outline),html.wc-edit [data-stagger] *:not(.w-outline){opacity:1!important;clip-path:none!important}
    html.wc-edit [data-wc-field]{cursor:text;white-space:pre-line}
    html.wc-edit [data-wc-field]:hover{outline:1px dashed #e6c18a;outline-offset:3px}
    html.wc-edit [data-wc-field]:empty:before,html.wc-edit [data-wc-field][data-wc-empty]:before{content:'Escreve aqui…';opacity:.45}
    html.wc-edit [data-wc-field][contenteditable]{outline:2px solid #e6c18a;outline-offset:3px}
    html.wc-edit [data-wc-id]:hover{outline:1px solid #e6c18a55;outline-offset:-1px}
    html body [data-wc-item][hidden]{display:none}
    html.wc-edit [data-wc-item]:hover{outline:1px dashed #e6c18a88;outline-offset:-3px}
    html.wc-edit .wc-sel-image{cursor:grab}html.wc-edit .wc-sel-image.wc-grabbing{cursor:grabbing}
    #wc-del{position:fixed;z-index:2147483647;display:none;background:#141615;color:#e6c18a;border:1px solid #e6c18a;border-radius:3px;font:700 11px/1 system-ui;padding:6px 9px;cursor:pointer;letter-spacing:.04em;text-transform:uppercase}
    #wc-del:hover{background:#e6c18a;color:#141615}
    #wc-hint{position:fixed;z-index:2147483645;display:none;background:#e6c18a;color:#141615;font:700 11px/1 system-ui;padding:4px 7px;border-radius:3px;white-space:nowrap;pointer-events:none;letter-spacing:.02em}
    html.wc-edit [data-wc-id]:hover,html.wc-edit [data-wc-social],html.wc-edit [data-wc-link]{cursor:pointer}
    #wc-box{position:fixed;border:2px solid #e6c18a;pointer-events:none;z-index:2147483646;display:none}
    #wc-box b{position:absolute;left:-2px;top:-22px;background:#e6c18a;color:#141615;font:700 11px/1 system-ui;padding:4px 7px;border-radius:3px 3px 0 0;white-space:nowrap}
    .wc-h{position:fixed;background:#e6c18a;border:1px solid #242820;border-radius:4px;z-index:2147483647;touch-action:none;display:none}
    .wc-h.m{width:28px;height:28px;cursor:move;color:#141615;font:700 16px/26px system-ui;text-align:center;user-select:none}
    .wc-h.v{width:64px;height:12px;cursor:ns-resize}.wc-h.r{width:12px;height:64px;cursor:ew-resize}`;
  document.head.append(ui);
  const box = document.createElement('div'); box.id = 'wc-box'; document.body.append(box);
  const hint = document.createElement('div'); hint.id = 'wc-hint'; document.body.append(hint);
  const hv = document.createElement('div'); hv.className = 'wc-h v'; hv.dataset.wcHandle = 'height'; hv.setAttribute('role', 'slider'); hv.setAttribute('aria-label', 'Altura da secção');
  const hr = document.createElement('div'); hr.className = 'wc-h r'; hr.dataset.wcHandle = 'width'; hr.setAttribute('role', 'slider'); hr.setAttribute('aria-label', 'Largura do conteúdo');
  const hm = document.createElement('div'); hm.className = 'wc-h m'; hm.dataset.wcHandle = 'move'; hm.textContent = '✥'; hm.setAttribute('role', 'button'); hm.setAttribute('aria-label', 'Mover o título');
  document.body.append(hv, hr, hm);

  // ---- listas (serviços, equipa…): remover/repor itens do site e acrescentar itens novos ----
  const rekey = (node: HTMLElement, listId: string, key: string) => {
    const re = new RegExp(`^${listId}\\.[bn][a-z0-9-]*\\.`);
    node.querySelectorAll<HTMLElement>('[data-wc-field],[data-wc-photo]').forEach((n) => {
      if (n.dataset.wcField) { n.dataset.wcField = n.dataset.wcField.replace(re, `${listId}.${key}.`); n.dataset.wcDefault = ''; n.textContent = ''; n.removeAttribute('data-wc-rep'); }
      if (n.dataset.wcPhoto) n.remove();
    });
    node.dataset.wcItem = key; node.dataset.wcPhotoOrig = '0'; node.classList.remove('has-photo'); node.removeAttribute('hidden'); node.removeAttribute('id');
  };
  const applyLists = () => {
    document.querySelectorAll<HTMLElement>('[data-wc-list]').forEach((box) => {
      const id = box.dataset.wcList!; const L = state?.lists?.[id]; const removed = new Set(L?.removed ?? []); const added = (L?.added ?? []).map((a) => a.key);
      const items = () => [...box.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !!c.dataset.wcItem);
      const tpl = items().find((i) => i.dataset.wcItem![0] === 'b') ?? items()[0];
      for (const it of items()) { const k = it.dataset.wcItem!; if (k[0] === 'n' && !added.includes(k)) it.remove(); }
      if (tpl) for (const k of added) {
        let it = items().find((x) => x.dataset.wcItem === k);
        if (!it) { it = tpl.cloneNode(true) as HTMLElement; rekey(it, id, k); }
        box.append(it);
      }
      let n = 0;
      for (const it of items()) { const k = it.dataset.wcItem!; const gone = removed.has(k); it.hidden = gone; if (!gone) { n++; it.querySelectorAll<HTMLElement>('[data-wc-num]').forEach((x) => { x.textContent = pad2(n); }); } }
    });
  };
  const reportLists = () => {
    if (!registry?.lists?.length) return;
    const info: Record<string, { key: string; label: string; removed: boolean }[]> = {};
    for (const def of registry.lists) {
      const box = document.querySelector<HTMLElement>(`[data-wc-list="${def.id}"]`); if (!box) continue;
      info[def.id] = [...box.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !!c.dataset.wcItem).map((it) => {
        const key = it.dataset.wcItem!; const f = it.querySelector<HTMLElement>(`[data-wc-field="${def.id}.${key}.${def.labelField}"]`);
        return { key, label: (f?.textContent ?? '').trim() || '(sem texto)', removed: it.hidden };
      });
    }
    const j = JSON.stringify(info); if (j !== lastLists) { lastLists = j; post({ t: 'lists', info }); }
  };
  let lastLists = '';
  /** fotografias substituídas: guarda o HTML original para repor quando a substituição é removida */
  const origHtml = new Map<string, string>();
  /* Foto de perfil (PNG) do atleta: a do rascunho da ficha vê-se já aqui; se lá foi removida, mostra-se a imagem habitual. */
  let perfil: { src: string } | null = null;
  const setPerfil = (p: typeof perfil) => {
    const box = document.querySelector<HTMLElement>('[data-wc-id="hero.image"][data-pf-src]');
    if (box && p?.src !== perfil?.src) { box.innerHTML = origHtml.get('perfil') ?? ''; delete box.dataset.pfSrc; origHtml.delete('perfil'); }
    perfil = p;
  };
  const applyPerfil = (rep?: string) => {
    let box = document.querySelector<HTMLElement>('.pv-media[data-wc-id="hero.image"]'); if (!perfil) return;
    if (!box) { const at = document.querySelector('.pv-id'); if (!at || !perfil.src) return; box = document.createElement('picture'); box.className = 'pv-media is-cutout'; Object.assign(box.dataset, { wcId: 'hero.image', wcLabel: 'Fotografia', wcKind: 'image', wcOwner: document.querySelector<HTMLElement>('[data-wc-owner]')?.dataset.wcOwner ?? '' }); at.before(box); }
    if (box.dataset.pfCut === undefined) box.dataset.pfCut = box.classList.contains('is-cutout') ? '1' : '';
    const src = perfil.src || (rep ? '' : box.dataset.wcPng ? box.dataset.wcUsual ?? '' : '');
    if (src) { if (box.dataset.pfSrc !== src) { if (!origHtml.has('perfil')) origHtml.set('perfil', box.innerHTML); const im = document.createElement('img'); im.src = src; im.alt = ''; box.replaceChildren(im); box.dataset.pfSrc = src; } }
    box.classList.toggle('is-cutout', perfil.src ? true : rep ? false : box.dataset.wcPng ? box.dataset.wcUsualCut === '1' : box.dataset.pfCut === '1');
  };
  const applyImages = () => {
    const imgs = { ...(state?.images ?? {}) };
    if (perfil?.src) delete imgs['hero.image']; // o PNG da ficha vale sobre a imagem trocada no editor, tal como no site
    document.querySelectorAll<HTMLElement>('[data-wc-kind="image"]').forEach((box) => {
      const id = box.dataset.wcId!; const rep = imgs[id];
      if (rep && /^m-[a-f0-9]{10,16}\.webp$/.test(rep.file)) {
        if (!origHtml.has(id)) origHtml.set(id, box.innerHTML);
        const src = (parent as any).__WC_MEDIA?.[rep.file] ?? `/__wc/api/media/${rep.file}`; // __WC_MEDIA só existe na demonstração
        if (box.dataset.wcRep !== rep.file) { box.innerHTML = ''; const im = document.createElement('img'); im.src = src; im.alt = ''; im.className = 'is-active'; if (box.dataset.wcSlide) { const old = box.getAttribute('style') ?? ''; box.dataset.wcStyle ??= old; im.addEventListener('load', () => { box.style.setProperty('--ar', String(im.naturalWidth / im.naturalHeight)); box.style.setProperty('--mw', `${im.naturalWidth}px`); }); } box.append(im); box.dataset.wcRep = rep.file; }
      } else if (origHtml.has(id) && box.dataset.wcRep) { box.innerHTML = origHtml.get(id)!; if (box.dataset.wcStyle !== undefined) { box.setAttribute('style', box.dataset.wcStyle); delete box.dataset.wcStyle; } delete box.dataset.wcRep; origHtml.delete(id); }
      const ph = box.closest<HTMLElement>('.page-hero'); if (ph) ph.classList.toggle('has-bg', !!box.dataset.wcRep || ph.dataset.wcBg === '1');
    });
    applyPerfil(imgs['hero.image']?.file);
    // fotografias dos itens de lista (ex.: membros da equipa)
    document.querySelectorAll<HTMLElement>('[data-wc-list-image] > [data-wc-item]').forEach((item) => {
      const list = (item.parentElement as HTMLElement).dataset.wcList!; const id = `${list}.${item.dataset.wcItem}.image`; const rep = imgs[id];
      let pic = item.querySelector<HTMLElement>(':scope > [data-wc-photo]');
      if (rep && /^m-[a-f0-9]{10,16}\.webp$/.test(rep.file)) {
        if (!pic) { pic = document.createElement('picture'); pic.dataset.wcPhoto = id; pic.dataset.wcCreated = '1'; item.prepend(pic); }
        if (pic.dataset.wcRep !== rep.file) {
          if (!origHtml.has(id)) origHtml.set(id, pic.innerHTML);
          pic.innerHTML = ''; const im = document.createElement('img'); im.src = (parent as any).__WC_MEDIA?.[rep.file] ?? `/__wc/api/media/${rep.file}`; im.alt = ''; pic.append(im); pic.dataset.wcRep = rep.file;
        }
        item.classList.add('has-photo');
      } else if (pic && pic.dataset.wcRep) {
        if (pic.dataset.wcCreated) pic.remove(); else { pic.innerHTML = origHtml.get(id) ?? pic.innerHTML; delete pic.dataset.wcRep; }
        origHtml.delete(id); item.classList.toggle('has-photo', item.dataset.wcPhotoOrig === '1');
      }
    });
  };
  const apply = () => {
    applyLists();
    applyImages();
    if (!state || !registry) return;
    live.textContent = visualCss(state, registry);
    document.querySelectorAll<HTMLElement>('[data-wc-field]').forEach((el) => {
      if (el === document.activeElement) return;
      const v = state!.texts[el.dataset.wcField!]?.[lang];
      if (v !== undefined) el.textContent = v; else el.innerHTML = el.dataset.wcDefault ?? el.innerHTML;
    });
    document.querySelectorAll<HTMLAnchorElement>('[data-wc-link]').forEach((a) => {
      a.dataset.wcOrigHref ??= a.getAttribute('href') ?? '';
      const l = state!.links?.[a.dataset.wcLink!];
      if (l) { a.setAttribute('href', localizeHref(l.href, lang)); if (l.newTab) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } else { a.removeAttribute('target'); a.removeAttribute('rel'); } }
      else { a.setAttribute('href', a.dataset.wcOrigHref); a.removeAttribute('target'); a.removeAttribute('rel'); }
    });
    place(); reportLists();
  };

  const el = (kind: string, id: string) => (kind === 'text' ? document.querySelector<HTMLElement>(`[data-wc-field="${CSS.escape(id)}"]`) : document.querySelector<HTMLElement>(`[data-wc-id="${CSS.escape(id)}"]`));
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const label = (e: HTMLElement) => {
    const f = e.dataset.wcField; const m = f?.match(/^([a-z]+)\.([bn][a-z0-9-]*)\.([a-z0-9]+)$/);
    const def = m && registry?.lists?.find((l) => l.id === m[1]); const fd = def && def.fields.find((x) => x.id === m![3]);
    if (def && fd) return `${cap(def.itemLabel)}: ${fd.label.toLowerCase()}`;
    return e.dataset.wcLabel || e.dataset.wcField || e.dataset.wcId || '';
  };
  const pad2 = (n: number) => String(n).padStart(2, '0');

  function metrics(kind: string, id: string) {
    const e = el(kind, id); if (!e) return {};
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    const shell = e.querySelector<HTMLElement>(':scope > .shell');
    const hero = id === 'hero' && device() !== 'desktop' ? e.querySelector<HTMLElement>('.hero-slides')?.getBoundingClientRect().height : undefined;
    const sl = [...(e.dataset.wcSlide ? e.parentElement! : e).querySelectorAll<HTMLElement>(':scope > picture')];
    const slides = sl.length > 1 ? sl.map((x) => x.querySelector('img')?.currentSrc || x.querySelector('img')?.src || '') : undefined;
    const slide = sl.findIndex((x) => (e.dataset.wcSlide ? x === e : x.classList.contains('is-active')));
    /* topo da Homepage: medidas do enquadramento real (100% = fotografia inteira em altura) */
    const simg = e.dataset.wcSlide ? e.querySelector('img') : null; const slideM = simg ? (() => {
      const c = getComputedStyle(simg), box = e.getBoundingClientRect(), w = simg.offsetWidth, h = simg.offsetHeight, v = (k: string, d: number) => { const x = parseFloat(c.getPropertyValue(k)); return Number.isFinite(x) ? Math.round(x * 100) : d; };
      return { zoom: Math.round((h / Math.max(1, box.height)) * 100), focusX: v('--hx', 100), focusY: v('--hy', 20), shownW: w, srcW: Math.round(parseFloat(c.getPropertyValue('--mw')) || simg.naturalWidth), room: { x: box.width - w, y: box.height - h } };
    })() : {};
    return {
      slideIds: sl.length > 1 ? sl.map((x) => x.dataset.wcId ?? '') : undefined, slides, slide: Math.max(0, slide),
      height: Math.round(hero ?? r.height), padTop: Math.round(parseFloat(cs.paddingTop) || 0), padBottom: Math.round(parseFloat(cs.paddingBottom) || 0),
      contentWidth: Math.round(shell?.getBoundingClientRect().width ?? r.width), opacity: Math.round((parseFloat(cs.opacity) || 1) * 100),
      offsetX: (() => { const t = getComputedStyle(e).translate; const v = parseFloat(t === 'none' ? '0' : t.split(' ')[0]); return Number.isFinite(v) ? Math.round(v) : 0; })(),
      offsetY: (() => { const t = getComputedStyle(e).translate; const v = parseFloat(t === 'none' ? '0' : (t.split(' ')[1] ?? '0')); return Number.isFinite(v) ? Math.round(v) : 0; })(),
      zoom: (() => { const im = e.querySelector('img'); const z = im ? parseFloat(getComputedStyle(im).scale) : NaN; return Number.isFinite(z) ? Math.round(z * 100) : 100; })(),
      focusX: parseFloat((e.querySelector('img') && getComputedStyle(e.querySelector('img')!).objectPosition.split(' ')[0]) || '50') || 50,
      focusY: parseFloat((e.querySelector('img') && getComputedStyle(e.querySelector('img')!).objectPosition.split(' ')[1]) || '50') || 50,
      ...slideM,
    };
  }

  function select(kind: 'section' | 'image' | 'text', id: string, refresh = false) {
    selected = { kind, id };
    document.querySelectorAll('.wc-sel-image').forEach((x) => x.classList.remove('wc-sel-image'));
    if (kind === 'image') document.querySelector<HTMLElement>(`[data-wc-id="${CSS.escape(id)}"]`)?.classList.add('wc-sel-image');
    const e = el(kind, id);
    const par = e?.parentElement?.closest<HTMLElement>('[data-wc-id]:not([data-wc-kind="image"])');
    const r0 = e?.getBoundingClientRect();
    post({ t: 'select', refresh, kind, id, label: e ? label(e) : id, device: device(), metrics: metrics(kind, id), parent: par?.dataset.wcId, rect: r0 ? { x: r0.left, y: r0.top, w: r0.width, h: r0.height } : undefined });
    place();
  }

  /** bloco posicionável associado à seleção (o próprio bloco, ou o bloco do título quando se seleciona um texto dele) */
  function blockOf(): string | null {
    if (!selected || !registry) return null;
    if (selected.kind === 'section') return registry.sections.some((x) => x.id === selected!.id && x.mode === 'block') ? selected.id : null;
    if (selected.kind === 'text') return registry.sections.find((x) => x.mode === 'block' && x.forTexts?.includes(selected!.id))?.id ?? null;
    return null;
  }
  function place() {
    if (!selected || mode !== 'edit') { box.style.display = hv.style.display = hr.style.display = hm.style.display = 'none'; return; }
    const e = el(selected.kind, selected.id); if (!e) return;
    const r = e.getBoundingClientRect();
    const b = box.style; b.display = 'block'; b.left = r.left + 'px'; b.top = r.top + 'px'; b.width = r.width + 'px'; b.height = r.height + 'px';
    box.innerHTML = `<b>${label(e).replace(/</g, '&lt;')}</b>`;
    const bid = blockOf();
    const isBlock = selected.kind === 'section' && !!registry?.sections.some((x) => x.id === selected!.id && x.mode === 'block');
    const sec = selected.kind === 'section' && !isBlock;
    hv.style.display = sec ? 'block' : 'none'; hr.style.display = sec ? 'block' : 'none';
    const be = bid ? el('section', bid) : null;
    if (be && (isBlock || selected.kind === 'text')) { const br = be.getBoundingClientRect(); hm.style.display = 'block'; hm.style.left = Math.max(2, br.left - 30) + 'px'; hm.style.top = Math.max(2, br.top) + 'px'; } else hm.style.display = 'none';
    if (sec) {
      hv.style.left = r.left + r.width / 2 - 32 + 'px'; hv.style.top = Math.min(r.bottom, innerHeight) - 14 + 'px';
      hr.style.left = Math.min(r.right, innerWidth) - 14 + 'px'; hr.style.top = Math.max(r.top, 0) + Math.min(r.height, innerHeight) / 2 - 32 + 'px';
    }
  }

  // ---- seleção por clique (captura) ----
  document.addEventListener('click', (ev) => {
    if (mode !== 'edit') {
      // pré-visualização: navegar entre páginas do mesmo website mantém o agente (e os estilos globais em rascunho) ativo
      const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
      if (a && a.origin === location.origin && !a.hash.length && !a.target && !(parent as any).__WC_DEMO) { ev.preventDefault(); const u = new URL(a.href); u.searchParams.set('wc-edit', '1'); location.href = u.toString(); }
      return;
    }
    const t = ev.target as HTMLElement;
    if ((t as HTMLElement).dataset?.wcHandle) return;
    ev.preventDefault(); ev.stopPropagation();
    const so = t.closest<HTMLElement>('[data-wc-social]'); if (so) { post({ t: 'social', id: so.dataset.wcSocial }); return; }
    const field = t.closest<HTMLElement>('[data-wc-field]');
    if (field) { startText(field); return; }
    const note = t.closest<HTMLElement>('[data-wc-note]'); if (note) { post({ t: 'note', text: note.dataset.wcNote, goto: note.dataset.wcGoto }); return; }
    // fotografia: o clique dentro da área de uma imagem registada seleciona-a, mesmo que haja texto por cima
    const imgs = [...document.querySelectorAll<HTMLElement>('[data-wc-kind="image"]')];
    // fotografias do topo da Home: só a que está visível (ativa) é escolhida; as outras ficam por baixo
    const hit = imgs.find((i) => { if (i.dataset.wcSlide ? !i.classList.contains('is-active') : !!i.querySelector(':scope > [data-wc-slide]')) return false; const r = i.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; });
    if (hit) return select('image', hit.dataset.wcId!);
    const sec = t.closest<HTMLElement>('[data-wc-id]');
    if (sec) select('section', sec.dataset.wcId!); else deselect();
  }, true);
  function deselect() { selected = null; document.querySelectorAll('.wc-sel-image').forEach((x) => x.classList.remove('wc-sel-image')); place(); post({ t: 'deselect' }); }
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && mode === 'edit') { const ce = document.querySelector<HTMLElement>('[contenteditable]'); if (ce) { ce.blur(); ce.removeAttribute('contenteditable'); post({ t: 'commit' }); } else deselect(); } });
  // etiqueta ao passar o cursor: diz o que se vai editar
  const hintOf = (t: HTMLElement): string => {
    if (t.closest('[data-wc-social]')) return 'Editar rede social';
    const lk = t.closest<HTMLElement>('[data-wc-link]'); if (lk) return lk.dataset.wcLinkKind === 'button' ? 'Editar botão' : 'Editar ligação';
    const f = t.closest<HTMLElement>('[data-wc-field]'); if (f) return /title|titulo/.test(f.dataset.wcField ?? '') ? 'Editar título' : 'Editar texto';
    const im = t.closest<HTMLElement>('[data-wc-kind="image"]'); if (im) return /logo/.test(im.dataset.wcId ?? '') ? 'Editar logótipo' : 'Editar fotografia';
    const sec = t.closest<HTMLElement>('[data-wc-id]'); return sec ? 'Editar secção' : '';
  };
  document.addEventListener('mousemove', (ev) => {
    if (mode !== 'edit') { hint.style.display = 'none'; return; }
    const h = hintOf(ev.target as HTMLElement); if (!h) { hint.style.display = 'none'; return; }
    hint.textContent = h; hint.style.display = 'block'; hint.style.left = Math.min(innerWidth - 150, ev.clientX + 12) + 'px'; hint.style.top = Math.min(innerHeight - 24, ev.clientY + 14) + 'px';
  });
  // formulários nunca são enviados a partir do editor
  document.addEventListener('submit', (e) => e.preventDefault(), true);

  // ---- edição direta de texto ----
  function startText(f: HTMLElement) {
    document.querySelectorAll<HTMLElement>('[contenteditable]').forEach((x) => { if (x !== f) x.removeAttribute('contenteditable'); });
    f.setAttribute('contenteditable', 'plaintext-only');
    if (f.contentEditable !== 'plaintext-only') f.setAttribute('contenteditable', 'true');
    f.focus();
    select('text', f.dataset.wcField!);
  }
  document.addEventListener('input', (ev) => {
    const f = (ev.target as HTMLElement).closest?.('[data-wc-field]') as HTMLElement | null; if (!f) return;
    const raw = getComputedStyle(f).textTransform === 'none' ? f.innerText : (f.textContent ?? ''); // innerText devolveria as maiúsculas do CSS
    const value = raw.replace(/\u00a0/g, ' ').replace(/\n$/, '');
    if (value.trim() === '') { f.setAttribute('data-wc-empty', ''); f.querySelectorAll('br').forEach((b) => b.remove()); } else f.removeAttribute('data-wc-empty');
    post({ t: 'text', id: f.dataset.wcField, value });
    place();
  });
  document.addEventListener('paste', (ev) => {
    const f = (ev.target as HTMLElement).closest?.('[data-wc-field]'); if (!f) return;
    ev.preventDefault();
    const text = ev.clipboardData?.getData('text/plain') ?? '';
    document.execCommand('insertText', false, text);
  });
  document.addEventListener('focusout', (ev) => {
    const f = (ev.target as HTMLElement).closest?.('[data-wc-field]'); if (!f) return;
    f.removeAttribute('contenteditable'); post({ t: 'commit' }); reportLists();
  });

  // ---- redimensionar secções com o cursor ----
  let mdrag: null | { id: string; x: number; y: number; ox: number; oy: number } = null;
  let drag: null | { kind: 'height' | 'width'; id: string; start: number; x: number; y: number } = null;
  document.addEventListener('pointerdown', (ev) => {
    const h0 = (ev.target as HTMLElement).dataset?.wcHandle;
    if (h0 === 'move') {
      const bid = blockOf(); if (!bid) return; ev.preventDefault();
      const m: any = metrics('section', bid); mdrag = { id: bid, x: ev.clientX, y: ev.clientY, ox: m.offsetX ?? 0, oy: m.offsetY ?? 0 };
      (ev.target as HTMLElement).setPointerCapture(ev.pointerId); return;
    }
    const h = h0 as 'height' | 'width' | undefined;
    if (!h || !selected) return;
    ev.preventDefault();
    const m: any = metrics('section', selected.id);
    drag = { kind: h, id: selected.id, start: h === 'height' ? m.height : m.contentWidth, x: ev.clientX, y: ev.clientY };
    (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
  });
  document.addEventListener('pointermove', (ev) => {
    if (mdrag) { post({ t: 'style', id: mdrag.id, device: device(), props: { offsetX: Math.max(-600, Math.min(600, Math.round(mdrag.ox + ev.clientX - mdrag.x))), offsetY: Math.max(-600, Math.min(600, Math.round(mdrag.oy + ev.clientY - mdrag.y))) } }); return; }
    if (!drag || !state) return;
    const props: Props = drag.kind === 'height' ? { height: Math.round(drag.start + (ev.clientY - drag.y)) } : { contentWidth: Math.round(drag.start + 2 * (ev.clientX - drag.x)) };
    post({ t: 'style', id: drag.id, device: device(), props });
  });
  document.addEventListener('pointerup', () => { if (drag || mdrag) { drag = null; mdrag = null; post({ t: 'commit' }); } });
  addEventListener('resize', place); addEventListener('scroll', place, { passive: true });

  // ---- botão «Remover» sobre cada item de lista (só no editor) ----
  const del = document.createElement('button'); del.id = 'wc-del'; del.type = 'button'; document.body.append(del);
  let delTarget: { list: string; key: string } | null = null;
  document.addEventListener('mousemove', (ev) => {
    if (mode !== 'edit') { del.style.display = 'none'; return; }
    const it = (ev.target as HTMLElement).closest?.<HTMLElement>('[data-wc-list] > [data-wc-item]');
    if (!it || it.hidden) { if (!(ev.target as HTMLElement).closest?.('#wc-del')) del.style.display = 'none'; return; }
    const list = (it.parentElement as HTMLElement).dataset.wcList!; const def = registry?.lists?.find((l) => l.id === list);
    delTarget = { list, key: it.dataset.wcItem! }; del.textContent = `Remover ${def?.itemLabel ?? 'item'}`;
    const r = it.getBoundingClientRect(); del.style.display = 'block'; del.style.left = Math.max(4, Math.min(innerWidth - 150, r.right - 140)) + 'px'; del.style.top = Math.max(4, r.top + 8) + 'px';
  });
  del.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (delTarget) post({ t: 'listRemove', list: delTarget.list, key: delTarget.key }); del.style.display = 'none'; });
  // ---- arrastar a fotografia selecionada para a posicionar ----
  let pdrag: null | { id: string; x: number; y: number; fx: number; fy: number; w: number; h: number; room?: { x: number; y: number }; moved: boolean } = null;
  document.addEventListener('pointerdown', (ev) => {
    if (mode !== 'edit' || selected?.kind !== 'image' || (ev.target as HTMLElement).closest?.('[data-wc-field],#wc-del') || (ev.target as HTMLElement).dataset?.wcHandle) return;
    const e = el('image', selected.id); if (!e) return; const r = e.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return;
    const m: any = metrics('image', selected.id);
    pdrag = { id: selected.id, x: ev.clientX, y: ev.clientY, fx: m.focusX ?? 50, fy: m.focusY ?? 50, w: r.width, h: r.height, room: m.room, moved: false };
  }, true);
  document.addEventListener('pointermove', (ev) => {
    if (!pdrag) return;
    const dx = ev.clientX - pdrag.x, dy = ev.clientY - pdrag.y; if (!pdrag.moved && Math.hypot(dx, dy) < 4) return;
    pdrag.moved = true; document.querySelector('.wc-sel-image')?.classList.add('wc-grabbing');
    const c = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
    post({ t: 'style', id: pdrag.id, device: device(), props: pdrag.room ? { focusX: Math.abs(pdrag.room.x) < 2 ? pdrag.fx : c(pdrag.fx + (dx / pdrag.room.x) * 100), focusY: Math.abs(pdrag.room.y) < 2 ? pdrag.fy : c(pdrag.fy + (dy / pdrag.room.y) * 100) } : { focusX: c(pdrag.fx - (dx / pdrag.w) * 100), focusY: c(pdrag.fy - (dy / pdrag.h) * 100) } });
  });
  document.addEventListener('pointerup', () => { if (pdrag?.moved) { post({ t: 'commit' }); document.querySelector('.wc-grabbing')?.classList.remove('wc-grabbing'); } pdrag = null; });
  // ---- mensagens do painel ----
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== parent || !e.data || e.data.wc !== 1) return;
    const m = e.data;
    if ((m.t === 'init' || m.t === 'state') && m.design) { try { liveDesign.textContent = designCss(m.design as DesignState, { fontBase: '/__wc/api/fonts/', fontUrl: (f) => (parent as any).__WC_FONTS?.[f] ?? `/__wc/api/fonts/${f}` }); } catch { /* estado inválido: ignora */ } place(); }
    if (m.t === 'init' || m.t === 'state') { if (m.state) state = m.state; if (m.registry) registry = m.registry; if (m.t === 'init') setPerfil(m.perfil ?? null); apply(); if (selected) select(selected.kind, selected.id, true); }
    else if (m.t === 'socialState' && m.config) {
      try {
        const cfg = validateSocial(m.config);
        const src = (i: string) => (i.startsWith('draft:') ? `/__wc/api/people/photo-draft/${i.slice(6)}` : i);
        document.querySelectorAll<HTMLElement>('[data-wc-social-list]').forEach((ul) => {
          const text = ul.dataset.wcSocialList === 'text';
          const lis = socialLis(cfg, { src, text });
          ul.innerHTML = text ? lis.replace(/<\/?li[^>]*>/g, '') : lis;
          if (!text) ul.style.gap = cfg.spacing + 'px';
        });
      } catch {}
    }
    else if (m.t === 'mode' && (m.mode === 'edit' || m.mode === 'preview')) {
      mode = m.mode; html.classList.toggle('wc-edit', mode === 'edit');
      if (mode === 'preview') { document.querySelectorAll('[contenteditable]').forEach((x) => x.removeAttribute('contenteditable')); selected = null; const fs = state?.first && document.querySelector<HTMLElement>(`[data-wc-slide][data-wc-id="${CSS.escape(state.first)}"]`); if (fs) { const sib = [...fs.parentElement!.querySelectorAll<HTMLElement>(':scope > picture')]; document.querySelectorAll<HTMLButtonElement>('[data-hero] [data-slide]')[sib.indexOf(fs)]?.click(); } }
      place();
    } else if (m.t === 'slide' && typeof m.id === 'string' && Number.isInteger(m.i)) {
      const box0 = el('image', m.id); const box = box0?.dataset.wcSlide ? box0.parentElement : box0; const sl = box ? [...box.querySelectorAll<HTMLElement>(':scope > picture')] : [];
      if (sl.length > 1) {
        const k = ((m.i % sl.length) + sl.length) % sl.length;
        sl.forEach((x, j) => { x.classList.add('is-ready'); x.classList.toggle('is-active', j === k); });
        document.querySelectorAll<HTMLElement>('[data-hero] [data-slide]').forEach((d, j) => d.setAttribute('aria-current', String(j === k)));
      }
    } else if (m.t === 'deselect') { selected = null; document.querySelectorAll('.wc-sel-image').forEach((x) => x.classList.remove('wc-sel-image')); place();
    } else if (m.t === 'focusItem' && typeof m.list === 'string' && typeof m.key === 'string') {
      const it = document.querySelector<HTMLElement>(`[data-wc-list="${CSS.escape(m.list)}"] > [data-wc-item="${CSS.escape(m.key)}"]`); it?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } else if (m.t === 'select' && typeof m.id === 'string' && ['section', 'image', 'text'].includes(m.kind)) {
      const target = el(m.kind, m.id); target?.scrollIntoView({ block: 'center' }); select(m.kind, m.id);
    }
  });
  document.querySelectorAll<HTMLElement>('.page-hero').forEach((h) => { h.dataset.wcBg = h.classList.contains('has-bg') ? '1' : '0'; });
  html.classList.add('wc-edit');
  const inv = [...document.querySelectorAll<HTMLElement>('[data-wc-id]')].filter((e, i, all) => all.findIndex((x) => x.dataset.wcId === e.dataset.wcId) === i).map((e) => ({ id: e.dataset.wcId!, label: label(e), kind: e.dataset.wcKind === 'image' ? 'image' : 'section' }));
  post({ t: 'ready', inventory: inv, lang, device: device() });
}
