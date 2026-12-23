/**
 * Estilos globais do Wealth Control (Fase 03.1).
 * Uma única configuração validada → CSS com as variáveis do sistema de design que o site já usa (global.css / typography.css / motion.css).
 * Guardam-se só diferenças em relação ao predefinido: sem alterações, não se gera CSS e o site fica exatamente como está.
 * Nunca há CSS/JS livres: só números dentro de limites, cores hexadecimais e identificadores de tipos de letra conhecidos.
 */
import { fadeMask } from './visual.ts';
export type Dev = 'desktop' | 'tablet' | 'mobile';
export const DEVS: Dev[] = ['desktop', 'tablet', 'mobile'];
export const ROLES = ['h1', 'h2', 'h3', 'h4', 'italic', 'body', 'nav', 'button'] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = { h1: 'Título principal (H1)', h2: 'Título de secção (H2)', h3: 'Título secundário (H3)', h4: 'Título de cartão (H4)', italic: 'Itálico editorial', body: 'Texto corrido', nav: 'Navegação', button: 'Botões' };

export type FontDef = { id: string; label: string; family: string; builtin: boolean; file?: string; format?: string; weight?: number; italic?: boolean };
/** Tipos de letra realmente instalados em /public/fonts (verificado ficheiro a ficheiro). */
export const BUILTIN_FONTS: FontDef[] = [
  { id: 'albertus-nova', label: 'Albertus Nova Bold', family: "'Albertus Nova','Times New Roman',Georgia,serif", builtin: true },
  { id: 'albertus-light', label: 'Albertus MT Std Light', family: "'Albertus MT Std','Albertus Nova',Georgia,serif", builtin: true },
  { id: 'albertus-italic', label: 'Albertus MT Std Italic', family: "'Albertus MT Std','Albertus Nova',Georgia,serif", builtin: true, italic: true },
  { id: 'gotham', label: 'Gotham (Book e Bold)', family: "'Gotham','Helvetica Neue',Arial,sans-serif", builtin: true },
];
export const DEFAULT_FONT: Record<Role, string> = { h1: 'albertus-nova', h2: 'albertus-nova', h3: 'gotham', h4: 'gotham', italic: 'albertus-italic', body: 'gotham', nav: 'gotham', button: 'gotham' };

export type RoleStyle = { font?: string; size?: Partial<Record<Dev, number>>; weight?: number; lineHeight?: number; letterSpacing?: number };
export type DesignState = {
  version: 1;
  fonts: FontDef[];                       // só tipos de letra carregados pelo administrador
  typography: Partial<Record<Role, RoleStyle>>;
  colors: Partial<Record<ColorKey, string>>;
  layout: { gutter?: Partial<Record<Dev, number>>; maxWidth?: number; heroHeight?: Partial<Record<Dev, number>>; sectionSpace?: Partial<Record<Dev, number>>; heroTitle?: HeroTitle };
  /** Fundo do website: cor sólida (a cor «Fundo claro» em Cores) ou gradiente nas áreas claras */
  background?: Background;
  /** Predefinições das fotografias de topo (as locais de cada fotografia sobrepõem-se) */
  photos?: PhotoDefaults;
  /** Marca de água W (página «A agência») */
  identity?: Identity;
  buttons: { height?: number; padX?: number; radius?: number };
  motion: Partial<Record<MotionKey, number>>;
};
export type HeroTitle = { align?: 'left' | 'center' | 'right'; offsetX?: Partial<Record<Dev, number>>; offsetY?: Partial<Record<Dev, number>> };
export type Background = { mode: 'gradient'; from: string; mid: string; to: string; angle: number; midPos: number; opacity: number };
export type PhotoDefaults = { opacity?: number; fade?: 'none' | 'lr' | 'rl' | 'tb' | 'bt'; fadeExtent?: number; fadeSoftness?: number; focusX?: number; focusY?: number };
export type Identity = { markHidden?: 1; markOpacity?: number; markSize?: number; markX?: number; markY?: number };
export const emptyDesign = (): DesignState => ({ version: 1, fonts: [], typography: {}, colors: {}, layout: {}, buttons: {}, motion: {} });
/** Predefinições (= aspeto atual do site): gradiente claro plano, sem fade extra, marca de água a 100 %. */
export const BG_DEF: Background = { mode: 'gradient', from: '#f4f4f4', mid: '#f4f4f4', to: '#f4f4f4', angle: 180, midPos: 50, opacity: 100 };
export const BG_LIMITS = { angle: [0, 360], midPos: [5, 95], opacity: [0, 100] } as const;
export const PHOTO_LIMITS = { opacity: [0, 100], fadeExtent: [5, 100], fadeSoftness: [0, 100], focusX: [0, 100], focusY: [0, 100] } as const;
export const IDENTITY_LIMITS = { markOpacity: [0, 100], markSize: [40, 220], markX: [-600, 600], markY: [-600, 600] } as const;
export const HEROTITLE_LIMITS = { offset: [-400, 400] } as const;

export const COLORS = {
  gold: { label: 'Dourado principal', group: 'Marca e acento', def: '#a07e54', css: '--gold' },
  gold2: { label: 'Dourado escuro', group: 'Marca e acento', def: '#88643d', css: '--gold2' },
  goldLight: { label: 'Dourado claro', group: 'Marca e acento', def: '#b8956a', css: '--gold-light' },
  bg: { label: 'Fundo principal', group: 'Fundos', def: '#050706', css: '--bg' },
  bg2: { label: 'Fundo secundário', group: 'Fundos', def: '#111312', css: '--bg2' },
  bg3: { label: 'Fundo terciário', group: 'Fundos', def: '#1a1b1a', css: '--bg3' },
  paper: { label: 'Fundo claro (papel)', group: 'Fundos', def: '#f4f4f4', css: '--paper' },
  white: { label: 'Texto sobre escuro', group: 'Texto', def: '#fafafa', css: '--white' },
  ink: { label: 'Texto sobre claro', group: 'Texto', def: '#050706', css: '--ink' },
} as const;
export type ColorKey = keyof typeof COLORS;

export const MOTION = {
  fast: { label: 'Interações (botões, ligações)', def: 260, css: '--t-fast' },
  med: { label: 'Entrada de secções', def: 700, css: '--t-med' },
  slow: { label: 'Animação de fotografias', def: 1100, css: '--t-slow' },
  heading: { label: 'Título do topo de página', def: 600, css: '--motion-heading' },
} as const;
export type MotionKey = keyof typeof MOTION;

/** Valores medidos no site (computador 1440 / tablet 820 / telemóvel 390). */
export const SIZE_DEF: Record<'h1' | 'h2' | 'h3' | 'h4' | 'body' | 'nav' | 'button', Record<Dev, number>> = {
  h1: { desktop: 64, tablet: 50, mobile: 40 }, h2: { desktop: 44, tablet: 36, mobile: 30 }, h3: { desktop: 22, tablet: 20, mobile: 18 },
  h4: { desktop: 18, tablet: 17, mobile: 16 }, body: { desktop: 16, tablet: 15, mobile: 15 }, nav: { desktop: 10, tablet: 15, mobile: 15 }, button: { desktop: 11, tablet: 11, mobile: 11 },
};
export const SIZE_LIMITS: Record<keyof typeof SIZE_DEF, Record<Dev, [number, number]>> = {
  h1: { desktop: [32, 110], tablet: [28, 80], mobile: [24, 56] }, h2: { desktop: [24, 80], tablet: [22, 60], mobile: [20, 44] }, h3: { desktop: [16, 40], tablet: [15, 32], mobile: [14, 28] },
  h4: { desktop: [13, 30], tablet: [13, 26], mobile: [13, 22] }, body: { desktop: [14, 22], tablet: [14, 20], mobile: [14, 19] }, nav: { desktop: [9, 18], tablet: [12, 22], mobile: [12, 22] }, button: { desktop: [10, 18], tablet: [10, 18], mobile: [10, 17] },
};
export const LAYOUT_DEF = { gutter: { desktop: 50, tablet: 36, mobile: 20 }, heroHeight: { desktop: 460, tablet: 400, mobile: 360 }, sectionSpace: { desktop: 96, tablet: 80, mobile: 56 }, maxWidth: 1340 };
export const LAYOUT_LIMITS = { gutter: [12, 120], heroHeight: [240, 700], sectionSpace: [24, 200], maxWidth: [960, 1600] } as const;
export const BUTTON_DEF = { height: 52, padX: 26, radius: 0 };
export const BUTTON_LIMITS = { height: [40, 80], padX: [12, 64], radius: [0, 40] } as const;
export const WEIGHTS = [300, 400, 500, 600, 700, 800];
/** Valores aproximados do site por papel (os componentes têm ajustes próprios; ver docs). Valor igual ao predefinido = sem alteração. */
export const LH_DEF: Record<Role, number> = { h1: 1.05, h2: 1.05, h3: 1.2, h4: 1.2, italic: 1.05, body: 1.8, nav: 1.5, button: 1.2 };
export const LS_DEF: Record<Role, number> = { h1: -0.01, h2: -0.01, h3: 0.02, h4: 0, italic: 0, body: 0, nav: 0.13, button: 0.14 };
export const LH_LIMITS = [0.9, 2.2] as const;   // altura de linha (múltiplo)
export const LS_LIMITS = [-0.05, 0.3] as const; // espaçamento entre letras (em)

const clamp = (v: unknown, [a, b]: readonly [number, number]) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : undefined; };
const HEX = /^#[0-9a-fA-F]{6}$/;
const SAFE_ID = /^[a-z0-9-]{2,40}$/;

export function validateDesign(raw: any): DesignState {
  if (!raw || raw.version !== 1) throw new Error('Versão de estilos globais inválida');
  const out = emptyDesign();
  for (const f of Array.isArray(raw.fonts) ? raw.fonts.slice(0, 12) : []) {
    if (!f || !SAFE_ID.test(f.id ?? '') || !/^[\w .-]{1,40}$/.test(f.label ?? '') || !/^[a-z0-9-]{3,60}\.(woff2|woff|otf|ttf)$/.test(f.file ?? '') || f.rights !== true) continue;
    const ext = f.file.split('.').pop();
    out.fonts.push({ id: f.id, label: f.label, family: `'WC ${f.id}'`, builtin: false, file: f.file, format: ({ woff2: 'woff2', woff: 'woff', otf: 'opentype', ttf: 'truetype' } as any)[ext], weight: clamp(f.weight ?? 400, [100, 900]) ?? 400, italic: !!f.italic, ...{ rights: true } } as FontDef);
  }
  const known = new Set([...BUILTIN_FONTS.map((f) => f.id), ...out.fonts.map((f) => f.id)]);
  for (const r of ROLES) {
    const t = raw.typography?.[r]; if (!t || typeof t !== 'object') continue;
    const s: RoleStyle = {};
    if (typeof t.font === 'string' && known.has(t.font) && t.font !== DEFAULT_FONT[r]) s.font = t.font;
    if (r in SIZE_DEF && t.size && typeof t.size === 'object') {
      const lim = SIZE_LIMITS[r as keyof typeof SIZE_DEF]; const sz: any = {};
      for (const d of DEVS) { const v = clamp(t.size[d], lim[d]); if (v !== undefined && v !== SIZE_DEF[r as keyof typeof SIZE_DEF][d]) sz[d] = Math.round(v); }
      if (Object.keys(sz).length) s.size = sz;
    }
    if (WEIGHTS.includes(Number(t.weight))) s.weight = Number(t.weight);
    const lh = clamp(t.lineHeight, LH_LIMITS); if (lh !== undefined && Math.round(lh * 100) / 100 !== LH_DEF[r]) s.lineHeight = Math.round(lh * 100) / 100;
    const ls = clamp(t.letterSpacing, LS_LIMITS); if (ls !== undefined && Math.round(ls * 1000) / 1000 !== LS_DEF[r]) s.letterSpacing = Math.round(ls * 1000) / 1000;
    if (Object.keys(s).length) out.typography[r] = s;
  }
  for (const k of Object.keys(COLORS) as ColorKey[]) { const v = raw.colors?.[k]; if (typeof v === 'string' && HEX.test(v) && v.toLowerCase() !== COLORS[k].def) out.colors[k] = v.toLowerCase(); }
  const L = raw.layout ?? {};
  for (const k of ['gutter', 'heroHeight', 'sectionSpace'] as const) {
    const o: any = {};
    for (const d of DEVS) { const v = clamp(L[k]?.[d], LAYOUT_LIMITS[k]); if (v !== undefined && Math.round(v) !== LAYOUT_DEF[k][d]) o[d] = Math.round(v); }
    if (Object.keys(o).length) out.layout[k] = o;
  }
  const mw = clamp(L.maxWidth, LAYOUT_LIMITS.maxWidth); if (mw !== undefined && Math.round(mw) !== LAYOUT_DEF.maxWidth) out.layout.maxWidth = Math.round(mw);
  for (const k of ['height', 'padX', 'radius'] as const) { const v = clamp(raw.buttons?.[k], BUTTON_LIMITS[k]); if (v !== undefined && Math.round(v) !== BUTTON_DEF[k]) out.buttons[k] = Math.round(v); }
  for (const k of Object.keys(MOTION) as MotionKey[]) { const v = clamp(raw.motion?.[k], [0, 2500]); if (v !== undefined && Math.round(v) !== MOTION[k].def) out.motion[k] = Math.round(v); }
  const ht = L.heroTitle;
  if (ht && typeof ht === 'object') {
    const h: HeroTitle = {};
    if (['left', 'center', 'right'].includes(ht.align)) h.align = ht.align;
    for (const k of ['offsetX', 'offsetY'] as const) { const o: any = {}; for (const d of DEVS) { const v = clamp(ht[k]?.[d], HEROTITLE_LIMITS.offset); if (v !== undefined && Math.round(v) !== 0) o[d] = Math.round(v); } if (Object.keys(o).length) h[k] = o; }
    if (Object.keys(h).length) out.layout.heroTitle = h;
  }
  const bg = raw.background;
  if (bg && typeof bg === 'object' && bg.mode === 'gradient') {
    const col = (v: any, d: string) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);
    const b: Background = { mode: 'gradient', from: col(bg.from, BG_DEF.from), mid: col(bg.mid, BG_DEF.mid), to: col(bg.to, BG_DEF.to), angle: Math.round(clamp(bg.angle, BG_LIMITS.angle) ?? BG_DEF.angle), midPos: Math.round(clamp(bg.midPos, BG_LIMITS.midPos) ?? BG_DEF.midPos), opacity: Math.round(clamp(bg.opacity, BG_LIMITS.opacity) ?? 100) };
    if (JSON.stringify(b) !== JSON.stringify(BG_DEF)) out.background = b;
  }
  const ph = raw.photos;
  if (ph && typeof ph === 'object') {
    const o: PhotoDefaults = {};
    for (const k of Object.keys(PHOTO_LIMITS) as (keyof typeof PHOTO_LIMITS)[]) { const v = clamp(ph[k], PHOTO_LIMITS[k]); if (v !== undefined) o[k] = Math.round(v); }
    if (['none', 'lr', 'rl', 'tb', 'bt'].includes(ph.fade)) o.fade = ph.fade;
    if (Object.keys(o).length) out.photos = o;
  }
  const idt = raw.identity;
  if (idt && typeof idt === 'object') {
    const o: Identity = {};
    if (idt.markHidden === 1) o.markHidden = 1;
    for (const k of Object.keys(IDENTITY_LIMITS) as (keyof typeof IDENTITY_LIMITS)[]) { const v = clamp(idt[k], IDENTITY_LIMITS[k]); if (v !== undefined) o[k] = Math.round(v); }
    if (Object.keys(o).length) out.identity = o;
  }
  return out;
}
export const isEmptyDesign = (d: DesignState) => !d.fonts.length && !Object.keys(d.typography).length && !Object.keys(d.colors).length && !Object.keys(d.layout).length && !Object.keys(d.buttons).length && !Object.keys(d.motion).length && !d.background && !d.photos && !d.identity;

/** Seletores dos componentes reais do site para cada papel tipográfico (os mesmos que typography.css e global.css já usam). */
const SEL: Record<Role, string[]> = {
  h1: ['.page-hero h1', '.profile-hero h1.profile-name', '.profile-hero h1.profile-name .ln', '.profile-hero h1.profile-name .ln>span', '.hero h1'],
  h2: ['h2.display', '.section-bar h2', '.section-intro h2', '.feature-about h2', '.closing-cta h2', '.profile-summary h2', '.big-quote', '.contact-details h2', '.profile-next h2', '.social-strip h2', '.news-empty h2', '.prose h2', '.dialog-head h2', '.video-empty h3', '.no-results h2', '.no-results h3', '.ceo-quote blockquote h2'],
  h3: ['.service-row h2', '.service-row h3', '.prose h3', '.value-card h3', '.contact-details h3', '.video-card h3', '.video-card h2', '.video-strip .video-body h3', '.news-card h2', '.news-card h3', '.news-full-card h2', '.service-detail h2', '.video-body h3', '.contact-form h3'],
  h4: ['.athlete-card .card-text h3', '.athlete-card h3', '.card-text h3', '.tm-card h3', '.tm-name', '.team-card h3'],
  italic: ['.outline', '.outline-dark', '.card-top b', '.ceo-quote cite'],
  body: ['.prose p', '.text-panel p', '.about-second p', '.ceo-quote blockquote p', '.lead', '.service-row p', '.news-card p', '.value-card p', '.feature-about .right p'],
  nav: ['.desktop-nav a', '.mobile-menu a', '.lang-switch'],
  button: ['.action'],
};
const pre = (sels: string[]) => sels.map((s) => `html body ${s}`).join(',');
const TOKEN: Partial<Record<Role, string>> = { h1: '--text-h1', h2: '--text-h2', h3: '--text-h3', h4: '--text-card', body: '--text-body' };
const MQ: Record<Dev, string> = { desktop: '(min-width:971px)', tablet: '(min-width:701px) and (max-width:970px)', mobile: '(max-width:700px)' };

export function designCss(d: DesignState, opt: { fontBase?: string; fontUrl?: (file: string) => string } = {}): string {
  if (isEmptyDesign(d)) return '';
  const base = opt.fontBase ?? '/fonts/custom/';
  const out: string[] = [];
  const fontsById = new Map([...BUILTIN_FONTS, ...d.fonts].map((f) => [f.id, f]));
  for (const f of d.fonts) out.push(`@font-face{font-family:${f.family};src:url('${opt.fontUrl ? opt.fontUrl(f.file!) : base + f.file}') format('${f.format}');font-weight:${f.weight};font-style:${f.italic ? 'italic' : 'normal'};font-display:swap}`);
  const root: string[] = [];
  for (const k of Object.keys(d.colors) as ColorKey[]) root.push(`${COLORS[k].css}:${d.colors[k]}`);
  for (const k of Object.keys(d.motion) as MotionKey[]) root.push(`${MOTION[k].css}:${d.motion[k]}ms`);
  const bodyChanged = !!d.typography.body?.font;
  if (bodyChanged) root.push(`--font-body:${fontsById.get(d.typography.body!.font!)!.family}`);
  if (d.layout.maxWidth) out.push(`@media (min-width:1440px){html:root{--shell:min(${d.layout.maxWidth}px,calc(100% - 2 * var(--page-gutter)))}}`);
  if (root.length) out.push(`html:root{${root.join(';')}}`);
  for (const dev of DEVS) {
    const v: string[] = []; const rules: string[] = [];
    for (const r of ROLES) { const px = d.typography[r]?.size?.[dev]; if (px === undefined) continue; if (TOKEN[r]) v.push(`${TOKEN[r]}:${px}px`); else rules.push(`${pre(SEL[r])}{font-size:${px}px}`); }
    if (d.layout.gutter?.[dev] !== undefined) v.push(`--page-gutter:${d.layout.gutter[dev]}px`);
    if (d.layout.heroHeight?.[dev] !== undefined) v.push(`--hero-height:${d.layout.heroHeight[dev]}px`, `--hero-height-compact:${Math.round(d.layout.heroHeight[dev]! * 0.63)}px`);
    if (d.layout.sectionSpace?.[dev] !== undefined) v.push(`--section-space:${d.layout.sectionSpace[dev]}px`);
    if (v.length) rules.unshift(`html:root{${v.join(';')}}`);
    if (rules.length) out.push(`@media ${MQ[dev]}{${rules.join('')}}`);
  }
  for (const r of ROLES) {
    const t = d.typography[r] ?? {}; const decl: string[] = [];
    const pin = t.font ?? (bodyChanged && ['h3', 'h4', 'nav', 'button'].includes(r) ? DEFAULT_FONT[r] : undefined);
    if (pin && r !== 'body') decl.push(`font-family:${fontsById.get(pin)!.family}`);
    if (t.weight) decl.push(`font-weight:${t.weight}`);
    if (t.lineHeight) decl.push(`line-height:${t.lineHeight}`);
    if (t.letterSpacing !== undefined) decl.push(`letter-spacing:${t.letterSpacing}em`);
    if (r === 'body' && t.font) decl.push(`font-family:${fontsById.get(t.font)!.family}`);
    if (decl.length) out.push(`${pre(SEL[r])}{${decl.join(';')}}`);
  }
  // ---- fundo claro em gradiente (só áreas claras; secções escuras não mudam) ----
  if (d.background) {
    const g = d.background; const rgba = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${(g.opacity / 100).toFixed(2)})`; };
    out.push(`html body :is(.section--light,.profile-summary,.profile-next){background:linear-gradient(${g.angle}deg,${rgba(g.from)} 0%,${rgba(g.mid)} ${g.midPos}%,${rgba(g.to)} 100%),var(--paper)}`);
  }
  // ---- predefinições das fotografias de topo ----
  if (d.photos) {
    const p = d.photos, box: string[] = [], img: string[] = [];
    if (p.opacity !== undefined) box.push(`opacity:${(p.opacity / 100).toFixed(2)}`);
    if (p.fade !== undefined || p.fadeExtent !== undefined || p.fadeSoftness !== undefined) { const m = fadeMask(p.fade ?? 'lr', p.fadeExtent ?? 40, p.fadeSoftness ?? 50); img.push(`-webkit-mask-image:${m}`, `mask-image:${m}`); }
    if (p.focusX !== undefined || p.focusY !== undefined) img.push(`object-position:${p.focusX ?? 50}% ${p.focusY ?? 50}%`);
    if (box.length) out.push(`html body :is(.page-hero-bg,.hero .hero-slides,.profile-media,.pv-media){${box.join(';')}}`);
    if (img.length) out.push(`html body :is(.page-hero-bg,.hero .hero-slides,.profile-media,.pv-media) img{${img.join(';')}}`);
  }
  // ---- marca de água W ----
  if (d.identity) {
    const i = d.identity, m: string[] = [];
    if (i.markHidden) m.push('display:none');
    if (i.markOpacity !== undefined) m.push(`opacity:${(i.markOpacity / 100).toFixed(2)}`);
    if (i.markSize !== undefined) m.push(`scale:${(i.markSize / 100).toFixed(2)}`);
    if (i.markX !== undefined || i.markY !== undefined) m.push(`translate:${i.markX ?? 0}px ${i.markY ?? 0}px`);
    if (m.length) out.push(`html body .fig-panel--mark .w-outline{${m.join(';')}}`);
  }
  // ---- posição global do título do topo ----
  const hT = d.layout.heroTitle;
  if (hT) {
    const T = ':is(.page-hero .shell h1,.hero h1,.profile-hero h1.profile-name)';
    if (hT.align) out.push(`html body :is(.page-hero,.profile-hero) .shell,html body .hero .hero-grid{text-align:${hT.align}}`);
    for (const dev of DEVS) { const x = hT.offsetX?.[dev], y = hT.offsetY?.[dev]; if (x !== undefined || y !== undefined) out.push(`@media ${MQ[dev]}{html body ${T}{translate:${x ?? 0}px ${y ?? 0}px}}`); }
  }
  const b = d.buttons, bd: string[] = [];
  if (b.height) bd.push(`min-height:${b.height}px`);
  if (b.padX !== undefined) bd.push(`padding-inline:${b.padX}px`);
  if (b.radius !== undefined) bd.push(`border-radius:${b.radius}px`);
  if (bd.length) out.push(`html body .action{${bd.join(';')}}`);
  return out.join('\n');
}
