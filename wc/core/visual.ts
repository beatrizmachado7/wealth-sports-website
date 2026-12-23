/**
 * Esquema fechado das propriedades visuais do Wealth Control.
 * Usado em três sítios com o mesmo código: no build do site (gera o CSS publicado), na API (valida o que se grava) e no editor (pré-visualização ao vivo).
 * Nunca se guarda HTML, CSS ou JavaScript livres: só os números e opções abaixo.
 */
export const DEVICES = ['desktop', 'tablet', 'mobile'] as const;
import { linkTransfermarkt } from '../../src/data/links.ts';

export type Device = (typeof DEVICES)[number];
/** Pontos de quebra iguais aos do site: tablet ≤ 970px, telemóvel ≤ 700px (os valores herdam de desktop → tablet → telemóvel). */
export const BREAKPOINT: Record<Exclude<Device, 'desktop'>, number> = { tablet: 970, mobile: 700 };
export const PREVIEW_WIDTH: Record<Device, number> = { desktop: 1440, tablet: 820, mobile: 390 };

export const FADES = ['none', 'lr', 'rl', 'tb', 'bt'] as const;
export type Fade = (typeof FADES)[number];
export const FADE_LABEL: Record<Fade, string> = { none: 'Sem fade', lr: 'Esquerda para direita', rl: 'Direita para esquerda', tb: 'Cima para baixo', bt: 'Baixo para cima' };

/** Propriedades de uma secção */
export type SectionProps = { height?: number; padTop?: number; padBottom?: number; contentWidth?: number; /** cor de fundo #rrggbb */ bg?: string; hidden?: number };
/** Propriedades de uma fotografia */
export type ImageProps = { opacity?: number; fade?: Fade; fadeExtent?: number; fadeSoftness?: number; focusX?: number; focusY?: number; fit?: 'cover' | 'contain'; zoom?: number };
/** Propriedades de um bloco (título do topo, marca de água): posição, alinhamento, visibilidade */
export type BlockProps = { offsetX?: number; offsetY?: number; align?: 'left' | 'center' | 'right'; hidden?: number };
export type Props = SectionProps & ImageProps & BlockProps;
export type PerDevice = Partial<Record<Device, Props>>;
export type VisualState = { version: 1; page: string; texts: Record<string, Partial<Record<'pt' | 'en', string>>>; styles: Record<string, PerDevice>; /** fotografias substituídas: id do elemento → ficheiro WebP já processado (m-<hash>.webp) */ images?: Record<string, { file: string }>; /** fotografias removidas no rascunho (id do elemento): ficam escondidas, o ficheiro original nunca é apagado */ removedImages?: string[]; /** fotografia inicial do topo da Home (hero.image.<n>) */ first?: string; /** listas editáveis (serviços, equipa…): itens do site removidos e itens acrescentados */ lists?: Record<string, { removed: string[]; added: { key: string }[] }>; /** destinos de botões e ligações registados: página do site (/…), https, mailto ou tel */ links?: Record<string, { href: string; newTab?: boolean }> };

export const emptyState = (page: string): VisualState => ({ version: 1, page, texts: {}, styles: {}, images: {}, lists: {} });

/** Limites razoáveis: evitam alturas negativas, sobreposições e conteúdo inacessível. */
export const LIMITS: Record<keyof Props, [number, number]> = {
  height: [160, 1400], padTop: [0, 400], padBottom: [0, 400], contentWidth: [320, 1600],
  offsetX: [-600, 600], offsetY: [-600, 600], hidden: [0, 1], opacity: [0, 100], fadeExtent: [5, 100], fadeSoftness: [0, 100], focusX: [0, 100], focusY: [0, 100], zoom: [50, 300],
} as any;

/** O cabeçalho tem limites próprios: com o mínimo geral (160 px), mexer na altura deixava uma faixa preta no telemóvel. */
export const HEADER_HEIGHT: [number, number] = [56, 120];

/** Lista editável: itens do site (b0, b1…, na ordem dos dados originais) e itens acrescentados no editor (n-xxxxxx). */
export type ListDef = { id: string; label: string; itemLabel: string; fields: { id: string; label: string; long?: boolean }[]; image?: { label: string }; section: string; /** nome do campo usado como etiqueta do item */ labelField: string };
export type Registry = { sections: { id: string; label: string; mode: 'min' | 'hero' | 'block'; /** textos cujo painel mostra também a posição deste bloco */ forTexts?: string[] }[]; images: { id: string; label: string; /** enquadramento de origem, usado enquanto não houver um guardado no painel */ def?: Partial<Record<Device, { focusX: number; focusY: number; zoom?: number }>> }[]; links?: { id: string; label: string }[]; texts: { id: string; label: string }[]; lists?: ListDef[] };

const KEY_BASE = /^b\d{1,3}$/; const KEY_NEW = /^n-[a-z0-9]{6,10}$/;
export const isListKey = (k: string) => KEY_BASE.test(k) || KEY_NEW.test(k);
export const newItemKey = () => 'n-' + Math.random().toString(36).slice(2, 8).padEnd(6, '0');
/** Chaves dos itens de uma lista pela ordem de apresentação. Com showRemoved (só no editor) os itens removidos também vêm, marcados. */
export function listKeys(state: VisualState, listId: string, baseCount: number, showRemoved = false): { key: string; removed: boolean }[] {
  const L = state.lists?.[listId]; const removed = new Set(L?.removed ?? []);
  const out: { key: string; removed: boolean }[] = [];
  for (let i = 0; i < baseCount; i++) { const k = `b${i}`; if (!removed.has(k) || showRemoved) out.push({ key: k, removed: removed.has(k) }); }
  for (const a of L?.added ?? []) out.push({ key: a.key, removed: false });
  return out;
}
/** Um id de texto é válido se estiver no registo ou for um campo de um item de lista (ex.: services.b2.title, team.n-ab12cd.name). */
export function isTextId(registry: Registry, id: string, state?: VisualState): boolean {
  if (registry.texts.some((t) => t.id === id)) return true;
  const m = id.match(/^([a-z]+)\.([bn][a-z0-9-]*)\.([a-z0-9]+)$/); if (!m) return false;
  const def = registry.lists?.find((l) => l.id === m[1]); if (!def || !isListKey(m[2]) || !def.fields.some((f) => f.id === m[3])) return false;
  return m[2][0] === 'b' || !state || !!state.lists?.[m[1]]?.added.some((a) => a.key === m[2]);
}

export const MEDIA_FILE = /^m-[a-f0-9]{10,16}\.webp$/;
const ID = /^[a-z0-9][a-z0-9._-]{0,60}$/;
const clamp = (n: number, [a, b]: [number, number]) => Math.min(b, Math.max(a, n));

/** Valida e normaliza um estado; descarta o que não faz parte do esquema. Lança erro em estruturas inválidas. */
/** Destino aceite para botões e ligações: página do site («/…» sem «//»), https, mailto ou tel. */
export function linkHref(v: unknown): string {
  const x = typeof v === 'string' ? v.trim() : '';
  if (!x || x.length > 300) return '';
  if (/^\/(?!\/)[A-Za-z0-9\-._~\/#?=&%]*$/.test(x)) return x;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(x)) return x;
  if (/^tel:\+?[0-9 ()-]{5,24}$/i.test(x)) return x;
  try { const u = new URL(x); if (u.protocol === 'https:' && u.hostname.includes('.')) return linkTransfermarkt(u.toString()); } catch {}
  return '';
}
export function validate(input: any, registry: Registry): VisualState {
  if (!input || typeof input !== 'object' || input.version !== 1 || typeof input.page !== 'string') throw new Error('Estado inválido');
  const known = new Set([...registry.sections.map((s) => s.id), ...registry.images.map((i) => i.id)]);
  const out = emptyState(input.page);
  for (const def of registry.lists ?? []) {
    const L: any = input.lists?.[def.id]; if (!L || typeof L !== 'object') continue;
    const removed = [...new Set((Array.isArray(L.removed) ? L.removed : []).filter((k: any) => typeof k === 'string' && KEY_BASE.test(k)))].slice(0, 80) as string[];
    const seen = new Set<string>(); const added: { key: string }[] = [];
    for (const a of Array.isArray(L.added) ? L.added : []) { const k = a?.key; if (typeof k === 'string' && KEY_NEW.test(k) && !seen.has(k) && added.length < 40) { seen.add(k); added.push({ key: k }); } }
    if (removed.length || added.length) (out.lists ??= {})[def.id] = { removed, added };
  }
  for (const [id, v] of Object.entries(input.texts ?? {})) {
    if (!ID.test(id) || !isTextId(registry, id, out)) continue;
    const o: any = {};
    for (const l of ['pt', 'en'] as const) if (typeof (v as any)?.[l] === 'string') o[l] = String((v as any)[l]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, 2000);
    if (Object.keys(o).length) out.texts[id] = o;
  }
  for (const [id, per] of Object.entries(input.styles ?? {})) {
    if (!ID.test(id) || !known.has(id)) continue;
    const dev: PerDevice = {};
    for (const d of DEVICES) {
      const p = (per as any)?.[d];
      if (!p || typeof p !== 'object') continue;
      const o: any = {};
      for (const k of Object.keys(LIMITS) as (keyof Props)[]) if (typeof p[k] === 'number' && Number.isFinite(p[k])) o[k] = Math.round(clamp(p[k], k === 'height' && id === 'shell.header' ? HEADER_HEIGHT : LIMITS[k]));
      if (id === 'shell.header' && p.height === 160) delete o.height; // valor antigo gravado por engano pelo mínimo geral
      if (FADES.includes(p.fade)) o.fade = p.fade;
      if (p.align === 'left' || p.align === 'center' || p.align === 'right') o.align = p.align;
      if (p.fit === 'cover' || p.fit === 'contain') o.fit = p.fit;
      if (typeof p.bg === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.bg)) o.bg = p.bg.toLowerCase();
      if (Object.keys(o).length) dev[d] = o;
    }
    if (Object.keys(dev).length) out.styles[id] = dev;
  }
  for (const l of registry.links ?? []) { const v: any = input.links?.[l.id]; const href = linkHref(v?.href); if (href) (out.links ??= {})[l.id] = { href, ...(v.newTab === true ? { newTab: true } : {}) }; }
  const imgIds = new Set(registry.images.map((i) => i.id));
  const itemImage = (id: string) => { const m = id.match(/^([a-z]+)\.([bn][a-z0-9-]*)\.image$/); if (!m) return false; const d = registry.lists?.find((l) => l.id === m[1]); return !!d?.image && isListKey(m[2]) && (m[2][0] === 'b' || !!out.lists?.[m[1]]?.added.some((a) => a.key === m[2])); };
  for (const [id, v] of Object.entries(input.images ?? {})) { const f = (v as any)?.file; if ((imgIds.has(id) || itemImage(id)) && typeof f === 'string' && MEDIA_FILE.test(f)) (out.images ??= {})[id] = { file: f }; }
  /** uma fotografia removida não pode ter também uma substituta: a remoção só vale para ids conhecidos */
  const rem = [...new Set((Array.isArray(input.removedImages) ? input.removedImages : []).filter((id: any) => typeof id === 'string' && (imgIds.has(id) || itemImage(id)) && !out.images?.[id]))].slice(0, 80) as string[];
  if (rem.length) out.removedImages = rem;
  if (typeof input.first === 'string' && /^hero\.image\.\d+$/.test(input.first) && imgIds.has(input.first)) out.first = input.first;
  return out;
}

/** O atributo repetido sobe a especificidade para vencer regras antigas do site, sem !important. */
const sel = (id: string) => `body [data-wc-id="${id}"][data-wc-id]`;
/** Perfis de atletas/treinadores partilham o mesmo modelo: as regras de fotografia só valem para o elemento DESTE perfil (data-wc-owner). */
const PROFILE = /^(atleta|treinador)-[a-z0-9][a-z0-9-]{0,60}$/;
const imgSel = (id: string, page: string) => (PROFILE.test(page) ? `body [data-wc-owner="${page}"][data-wc-id="${id}"][data-wc-id]` : SLIDE_ID.test(id) ? `${sel(id)}[data-wc-slide]` : sel(id));

/** Máscara de fade: o lado indicado primeiro fica opaco, o seguinte desvanece até ficar transparente. */
export function fadeMask(dir: Fade, extent = 40, softness = 50): string {
  if (dir === 'none') return 'none';
  const to = { lr: 'to right', rl: 'to left', tb: 'to bottom', bt: 'to top' }[dir];
  const start = 100 - extent; // onde começa o desvanecimento
  const s = softness / 100; // 0 = corte quase seco, 1 = curva suave
  const stops: string[] = [`#000 ${start}%`];
  for (const t of [0.25, 0.5, 0.75]) {
    const lin = 1 - t, smooth = 1 - t * t * (3 - 2 * t);
    const a = lin * (1 - s) + smooth * s;
    stops.push(`rgba(0,0,0,${a.toFixed(3)}) ${(start + extent * t).toFixed(1)}%`);
  }
  stops.push('transparent 100%');
  return `linear-gradient(${to},${stops.join(',')})`;
}

function decls(id: string, p: Props, mode: 'min' | 'hero' | 'image' | 'block', device: Device): string[] {
  const d: string[] = [];
  const set = (k: string, v: string | number) => d.push(`${k}:${v}`);
  if (mode === 'image') {
    if (p.opacity !== undefined) set('opacity', (p.opacity / 100).toFixed(2));
    return d;
  }
  if (mode === 'block') {
    if (p.hidden) { set('display', 'none'); return d; }
    if (p.opacity !== undefined) set('opacity', (p.opacity / 100).toFixed(2));
    if (p.offsetX !== undefined || p.offsetY !== undefined) set('translate', `${p.offsetX ?? 0}px ${p.offsetY ?? 0}px`);
    if (p.zoom !== undefined) set('scale', (p.zoom / 100).toFixed(2));
    if (p.align) set('text-align', p.align);
    if (p.padTop !== undefined) set('padding-top', `${p.padTop}px`);
    if (p.padBottom !== undefined) set('padding-bottom', `${p.padBottom}px`);
    return d;
  }
  if (p.hidden) return d; // tratado em visualCss (no editor a secção fica esbatida, não desaparece)
  if (p.bg) set('background-color', p.bg);
  if (p.height !== undefined) {
    if (mode === 'hero') { if (device === 'desktop') { set('height', `${p.height}px`); set('min-height', `${p.height}px`); } else set('--foto', `${p.height}px`); }
    else set('min-height', `${p.height}px`);
  }
  if (p.padTop !== undefined) set('padding-top', `${p.padTop}px`);
  if (p.padBottom !== undefined) set('padding-bottom', `${p.padBottom}px`);
  return d;
}

/** Fotografias do topo da Homepage: usam enquadramento real (variáveis lidas em system.css), não «scale» sobre a imagem já cortada. */
export const SLIDE_ID = /^hero\.image\.\d+$/;
const frame = (p: ImageProps) => {
  const o: string[] = []; const n = (v: number) => String(Math.round(v) / 100);
  if (p.fit === 'contain') o.push('--hz:1', '--fill:0px'); else if (p.fit === 'cover') o.push('--hz:1', '--fill:100cqw'); else if (p.zoom !== undefined) o.push(`--hz:${n(p.zoom)}`);
  if (p.focusX !== undefined) o.push(`--hx:${n(p.focusX)}`); if (p.focusY !== undefined) o.push(`--hy:${n(p.focusY)}`);
  return o;
};

/** Gera o CSS (só propriedades da lista fechada) a partir do estado. Mesma função no build e no editor. */
export function visualCss(state: VisualState, registry: Registry): string {
  const modes = new Map<string, 'min' | 'hero' | 'image' | 'block'>();
  registry.sections.forEach((s) => modes.set(s.id, s.mode));
  registry.images.forEach((i) => modes.set(i.id, 'image'));
  const bucket: Record<Device, string[]> = { desktop: [], tablet: [], mobile: [] };
  /* enquadramento de origem, por dispositivo: perde para o ajuste próprio feito no painel nesse dispositivo (vem depois) */
  for (const i of registry.images) for (const dev of DEVICES) { const p = i.def?.[dev]; if (p) bucket[dev].push(`${imgSel(i.id, state.page)} img{${[...frame(p), dev === 'desktop' ? '' : '--fill:min(100cqw,calc(var(--full) * 1.5))'].filter(Boolean).join(';')}}`); }
  for (const [id, per] of Object.entries(state.styles)) {
    const mode = modes.get(id);
    if (!mode) continue;
    for (const dev of DEVICES) {
      let p = per[dev];
      if (!p) continue;
      if (id === 'shell.header' && p.height !== undefined && (p.height > HEADER_HEIGHT[1] || p.height < HEADER_HEIGHT[0])) p = { ...p, height: undefined };
      const rules: string[] = [];
      const base = decls(id, p, mode, dev);
      if (p.hidden && (mode === 'min' || mode === 'hero')) rules.push(`html:not(.wc-edit) ${sel(id)}{display:none}`, `html.wc-edit ${sel(id)}{opacity:.35}`);
      if (base.length) rules.push(`${mode === 'image' ? imgSel(id, state.page) : sel(id)}{${base.join(';')}}`);
      if (mode === 'image') {
        const img: string[] = [];
        const slide = SLIDE_ID.test(id);
        if (p.fade !== undefined || p.fadeExtent !== undefined || p.fadeSoftness !== undefined) {
          const m = fadeMask(p.fade ?? 'lr', p.fadeExtent ?? 40, p.fadeSoftness ?? 50);
          if (slide) rules.push(`${imgSel(id, state.page)}{-webkit-mask-image:${m};mask-image:${m}}`); else img.push(`-webkit-mask-image:${m}`, `mask-image:${m}`);
        }
        if (slide) img.push(...frame(p));
        else if (p.focusX !== undefined || p.focusY !== undefined) img.push(`object-position:${p.focusX ?? 50}% ${p.focusY ?? 50}%`);
        if (p.fit && !slide) img.push(`object-fit:${p.fit}`);
        if (p.zoom !== undefined && !slide) img.push(`scale:${(p.zoom / 100).toFixed(2)}`, `transform-origin:${p.focusX ?? 50}% ${p.focusY ?? 50}%`);
        if (img.length) rules.push(`${imgSel(id, state.page)} img{${img.join(';')}}`);
      } else if (p.contentWidth !== undefined) rules.push(`${sel(id)}>.shell{max-width:${p.contentWidth}px;margin-inline:auto}`);
      bucket[dev].push(...rules);
    }
  }
  const out: string[] = [];
  /** imagens removidas: escondidas no site publicado; no editor ficam um espaço tracejado, para se poderem repor ou voltar a adicionar */
  for (const id of state.removedImages ?? []) {
    const target = /^[a-z]+\.[bn][a-z0-9-]*\.image$/.test(id) ? `body [data-wc-photo="${id}"][data-wc-photo]` : imgSel(id, state.page);
    out.push(`html:not(.wc-edit) ${target}{display:none}`, `html.wc-edit ${target}{opacity:.16;outline:2px dashed #c7ae81;outline-offset:-2px}`);
  }
  if (bucket.desktop.length) out.push(bucket.desktop.join('\n'));
  if (bucket.tablet.length) out.push(`@media (max-width:${BREAKPOINT.tablet}px){\n${bucket.tablet.join('\n')}\n}`);
  if (bucket.mobile.length) out.push(`@media (max-width:${BREAKPOINT.mobile}px){\n${bucket.mobile.join('\n')}\n}`);
  return out.join('\n');
}

/** Texto final de um campo: o editado (se existir) ou o original. */
export const textOf = (state: VisualState, id: string, lang: 'pt' | 'en', fallback: string) => state.texts[id]?.[lang] ?? fallback;
