/**
 * Atletas: leitura/escrita dos ficheiros src/content/atletas/<slug>.md (frontmatter YAML + biografia PT).
 * O frontmatter é editado com o documento YAML original, para não reformatar campos que não mudaram.
 */
import { parseDocument } from 'yaml';
import type { ContentBackend } from './content-backend.ts';

export const DIR = 'src/content/atletas/';
export const PHOTO_DIR = 'src/assets/uploads/atletas/';
export const FEET = ['Direito', 'Esquerdo', 'Ambos'] as const;
export const PROVIDERS = ['youtube', 'vimeo', 'vsports', 'file'] as const;
export const VIDEO_CATEGORIES = ['Highlights', 'Golos', 'Assistências', 'Entrevistas', 'Seleção'] as const;

export interface Position { id: string; pt: string; en: string; group: string }
export interface Video { title: string; titleEn?: string; category: string; provider: string; url: string; embed?: string; date?: string; thumbnail?: string; credit?: string; published?: boolean }
export interface AthleteData {
  name: string; position: string; group: string; nationality: string; club: string; competition: string;
  birthDate?: string; height?: number; foot?: string; photo?: string; photoAlt?: string;
  featured: boolean; order: number; published: boolean; archived: boolean; status: string;
  links: { transfermarkt?: string; zerozero?: string; instagram?: string };
  achievements: { season?: string; title: string }[];
  highlights: Video[]; youtubeAliases: string[]; positionEn?: string; bioEn?: string; legacyUrl?: string;
}
export interface Athlete { id: string; data: AthleteData; body: string }

export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
export const validSlug = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 80;

export const split = (raw: string) => {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  return m ? { fm: m[1], body: m[2] } : { fm: '', body: raw };
};

const iso = (v: unknown): string | undefined => {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return typeof v === 'string' && v ? v : undefined;
};

export function toAthlete(id: string, raw: string): Athlete {
  const { fm, body } = split(raw);
  const d: any = parseDocument(fm).toJS() ?? {};
  const data: AthleteData = {
    name: d.name ?? '', position: d.position ?? '', group: d.group ?? '', nationality: d.nationality ?? '', club: d.club ?? '', competition: d.competition ?? '',
    birthDate: iso(d.birthDate), height: typeof d.height === 'number' ? d.height : undefined, foot: d.foot || undefined,
    photo: d.photo || undefined, photoAlt: d.photoAlt || undefined,
    featured: !!d.featured, order: typeof d.order === 'number' ? d.order : 100, published: d.published !== false, archived: !!d.archived, status: d.status ?? 'validar',
    links: { transfermarkt: d.links?.transfermarkt || undefined, zerozero: d.links?.zerozero || undefined, instagram: d.links?.instagram || undefined },
    achievements: Array.isArray(d.achievements) ? d.achievements : [],
    highlights: Array.isArray(d.highlights) ? d.highlights.map((h: any) => ({ ...h, date: iso(h.date), thumbnail: h.thumbnail })) : [],
    youtubeAliases: Array.isArray(d.youtubeAliases) ? d.youtubeAliases : [],
    positionEn: d.positionEn || undefined, bioEn: d.bioEn || undefined, legacyUrl: d.legacyUrl || undefined,
  };
  return { id, data, body: body.replace(/^\n+/, '').replace(/\s+$/, '') };
}

const clean = (v: any): any => {
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== '').map(([k, x]) => [k, clean(x)]));
  return v;
};
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Normaliza o valor lido do YAML como toAthlete() (datas em texto), para comparar com o que veio do formulário. */
const normalize = (k: string, v: any) => (k === 'highlights' && Array.isArray(v) ? v.map((h: any) => ({ ...h, date: iso(h.date) })) : v ?? (k === 'links' ? {} : []));

/** Gera o ficheiro .md: parte do ficheiro existente (se houver) e só altera o que mudou. */
export function serializeAthlete(a: Athlete, existingRaw?: string | null): string {
  const { fm, body: oldBody } = existingRaw ? split(existingRaw) : { fm: '', body: '' };
  const doc = parseDocument(fm || 'name: x');
  const cur: any = doc.toJS() ?? {};
  const d = a.data;
  const optional = new Set(['birthDate', 'height', 'foot', 'photo', 'photoAlt', 'positionEn', 'bioEn', 'legacyUrl']);
  const fields: [string, unknown][] = [
    ['name', d.name], ['position', d.position], ['group', d.group], ['nationality', d.nationality], ['club', d.club], ['competition', d.competition],
    ['birthDate', d.birthDate], ['height', d.height], ['foot', d.foot], ['photo', d.photo], ['photoAlt', d.photoAlt],
    ['featured', d.featured], ['order', d.order], ['published', d.published], ['status', d.status],
    ['links', clean(d.links)], ['achievements', clean(d.achievements)], ['highlights', clean(d.highlights)],
    ['youtubeAliases', d.youtubeAliases], ['positionEn', d.positionEn], ['legacyUrl', d.legacyUrl], ['bioEn', d.bioEn],
  ];
  for (const [k, v] of fields) {
    const before = k === 'birthDate' ? iso(cur[k]) : ['links', 'achievements', 'highlights'].includes(k) ? clean(normalize(k, cur[k])) : cur[k];
    if ((v === undefined || v === '') && optional.has(k)) { if (doc.has(k)) doc.delete(k); continue; }
    if (k === 'highlights' && !(v as unknown[]).length && !doc.has(k)) continue;
    if (k === 'youtubeAliases' && !(v as unknown[]).length) { if (doc.has(k)) doc.delete(k); continue; }
    if (k === 'achievements' && !(v as unknown[]).length) { if (doc.has(k)) doc.delete(k); continue; }
    if (k === 'bioEn' ? String(before ?? '').trim() !== String(v ?? '').trim() : !eq(before, v)) doc.set(k, v);
  }
  if (d.archived) doc.set('archived', true); else if (doc.has('archived')) doc.delete('archived');
  const out = doc.toString({ lineWidth: 0, flowCollectionPadding: false }).replace(/\s+$/, '');
  const body = a.body.replace(/\s+$/, '');
  // Corpo igual ao existente (ignorando espaços): preserva o texto original byte a byte
  if (existingRaw && body.replace(/\s+/g, ' ') === oldBody.replace(/\s+/g, ' ').trim()) return `---\n${out}\n---\n${oldBody}`;
  return `---\n${out}\n---\n\n${body}\n`;
}

export function ytId(url: string): string {
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1).split('/')[0];
    if (!/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname)) return '';
    return u.searchParams.get('v') || (['shorts', 'embed'].includes(u.pathname.split('/')[1]) ? u.pathname.split('/')[2] : '') || '';
  } catch { return ''; }
}

const httpUrl = (v: unknown) => { try { const u = new URL(String(v)); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; } };
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Valida e normaliza o que vem do browser. Devolve erros por campo em português. */
export function validateAthlete(input: any, positions: Position[]): { data?: AthleteData; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const name = text(input?.name, 120);
  if (!name) errors.name = 'Indique o nome do atleta.';
  const pos = positions.find((p) => p.pt === input?.position);
  if (!pos) errors.position = 'Escolha uma posição da lista.';
  const height = input?.height === '' || input?.height == null ? undefined : Number(input.height);
  if (height !== undefined && (!Number.isInteger(height) || height < 120 || height > 230)) errors.height = 'Altura em centímetros entre 120 e 230.';
  const foot = input?.foot || undefined;
  if (foot && !(FEET as readonly string[]).includes(foot)) errors.foot = 'Pé preferencial inválido.';
  const birthDate = input?.birthDate || undefined;
  if (birthDate && !(/^\d{4}-\d{2}-\d{2}$/.test(birthDate) && !Number.isNaN(Date.parse(birthDate)))) errors.birthDate = 'Data inválida (AAAA-MM-DD).';
  const links: AthleteData['links'] = {};
  for (const k of ['transfermarkt', 'zerozero', 'instagram'] as const) {
    const v = text(input?.links?.[k], 500);
    if (v) { if (!httpUrl(v)) errors[`links.${k}`] = 'Indique um endereço http(s) válido.'; else links[k] = v; }
  }
  const order = input?.order === '' || input?.order == null ? 100 : Number(input.order);
  if (!Number.isInteger(order) || order < 0 || order > 9999) errors.order = 'Ordem entre 0 e 9999.';
  const highlights: Video[] = [];
  const seen = new Set<string>();
  (Array.isArray(input?.highlights) ? input.highlights : []).forEach((h: any, i: number) => {
    const provider = (PROVIDERS as readonly string[]).includes(h?.provider) ? h.provider : 'youtube';
    const url = text(h?.url, 500);
    const title = text(h?.title, 200);
    if (!title) errors[`highlights.${i}.title`] = 'Título em falta.';
    if (!httpUrl(url) && provider !== 'file') errors[`highlights.${i}.url`] = 'Endereço inválido.';
    if (provider === 'youtube') {
      const id = ytId(url);
      if (!id) errors[`highlights.${i}.url`] = 'Endereço de YouTube inválido.';
      else if (seen.has(id)) errors[`highlights.${i}.url`] = 'Este vídeo já está associado ao atleta.';
      seen.add(id);
    }
    const category = (VIDEO_CATEGORIES as readonly string[]).includes(h?.category) ? h.category : 'Highlights';
    const date = h?.date || undefined;
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) errors[`highlights.${i}.date`] = 'Data inválida.';
    highlights.push({ title, titleEn: text(h?.titleEn, 200) || undefined, category, provider, url, embed: text(h?.embed, 500) || undefined, date, thumbnail: h?.thumbnail || undefined, credit: text(h?.credit, 200) || undefined, ...(h?.published === false ? { published: false } : {}) });
  });
  const achievements = (Array.isArray(input?.achievements) ? input.achievements : []).map((a: any) => ({ season: text(a?.season, 40) || undefined, title: text(a?.title, 200) })).filter((a: any) => a.title);
  if (Object.keys(errors).length || !pos) return { errors };
  const data: AthleteData = {
    name, position: pos.pt, group: pos.group, nationality: text(input.nationality, 60), club: text(input.club, 120), competition: text(input.competition, 160),
    birthDate, height, foot, photo: input.photo || undefined, photoAlt: text(input.photoAlt, 200) || undefined,
    featured: !!input.featured, order, published: !!input.published, archived: !!input.archived, status: input.status === 'confirmado' ? 'confirmado' : 'validar',
    links, achievements, highlights,
    youtubeAliases: (Array.isArray(input.youtubeAliases) ? input.youtubeAliases : []).map((s: unknown) => text(s, 80)).filter(Boolean),
    positionEn: text(input.positionEn, 80) || undefined, bioEn: typeof input.bioEn === 'string' ? input.bioEn.slice(0, 20000).trim() || undefined : undefined, legacyUrl: input.legacyUrl || undefined,
  };
  return { data, errors };
}

export async function listAthletes(c: ContentBackend): Promise<Athlete[]> {
  const files = (await c.list(DIR)).filter((f) => f.endsWith('.md'));
  const out: Athlete[] = [];
  for (const f of files) {
    const raw = await c.readText(DIR + f);
    if (raw !== null) out.push(toAthlete(f.slice(0, -3), raw));
  }
  return out;
}
export const athleteState = (d: AthleteData): 'publicado' | 'arquivado' | 'rascunho' => (d.archived ? 'arquivado' : d.published ? 'publicado' : 'rascunho');

/** Texto sanitizado: o portal só aceita Markdown simples (sem HTML nem scripts). */
export function sanitizeMarkdown(s: unknown, max = 30000): string {
  if (typeof s !== 'string') return '';
  return s.replace(/<\/?[a-zA-Z!][^>]*>/g, '').replace(/\[([^\]]*)\]\(\s*(?!https?:\/\/|mailto:|\/)[^)]*\)/gi, '$1').slice(0, max).replace(/\r\n/g, '\n');
}
