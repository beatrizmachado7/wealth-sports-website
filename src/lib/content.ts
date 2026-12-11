import { getCollection, type CollectionEntry } from 'astro:content';
import { getChannelVideos, matchesAthlete, categoryFromTitle, normalizeTitle, type YouTubeVideo } from './youtube';

export type Athlete = CollectionEntry<'atletas'>;
type ManualHighlight = Athlete['data']['highlights'][number];
/** Vídeo pronto a mostrar: do CMS (manual) ou do canal de YouTube (automático). Miniatura local (ImageMetadata) ou remota (URL). */
export type Highlight = Omit<ManualHighlight, 'thumbnail'> & { thumbnail?: ManualHighlight['thumbnail'] | string; auto?: boolean };

let channel: YouTubeVideo[] = [];
const ytId = (url: string) => { try { const u = new URL(url); return u.searchParams.get('v') || (u.hostname === 'youtu.be' ? u.pathname.slice(1) : u.pathname.split('/').pop()) || ''; } catch { return ''; } };
const fromChannel = (v: YouTubeVideo): Highlight => ({
  title: v.title, category: categoryFromTitle(v.title), provider: 'youtube', url: `https://www.youtube.com/watch?v=${v.id}`,
  date: v.date, thumbnail: v.thumbnail, credit: 'Wealthsports Management (YouTube oficial)', published: true, auto: true,
});
export const aliasesOf = (a: Athlete) => [a.data.name, ...(a.data.youtubeAliases ?? [])];

const sortAthletes = (a: Athlete, b: Athlete) =>
  Number(b.data.featured) - Number(a.data.featured) || a.data.order - b.data.order || a.data.name.localeCompare(b.data.name, 'pt');

export async function getAthletes() {
  channel = await getChannelVideos();
  const all = await getCollection('atletas', ({ data }) => data.published);
  return all.sort(sortAthletes);
}

export async function getNews() {
  const all = await getCollection('noticias', ({ data }) => data.published);
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export async function getTeam() {
  const all = await getCollection('equipa', ({ data }) => data.published);
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** Vídeos do atleta = vídeos do canal de YouTube cujo título tem o nome/alcunha do atleta + vídeos adicionados no CMS (sem duplicados). */
export function visibleHighlights(a: Athlete): Highlight[] {
  const manual = a.data.highlights.filter((h) => h.published !== false) as Highlight[];
  const hidden = new Set(a.data.highlights.filter((h) => h.published === false && h.provider === 'youtube').map((h) => ytId(h.url)));
  const seen = new Set(manual.filter((h) => h.provider === 'youtube').map((h) => ytId(h.url)));
  const auto = channel.filter((v) => !seen.has(v.id) && !hidden.has(v.id) && matchesAthlete(v.title, aliasesOf(a))).map(fromChannel);
  // o mesmo vídeo pode existir duas vezes (cópia manual antiga + canal, ou reenvio no YouTube): fica só o mais recente
  const titles = new Set<string>();
  return [...manual, ...auto]
    .sort((x, y) => (y.date || '').localeCompare(x.date || ''))
    .filter((h) => { const k = normalizeTitle(h.title); if (titles.has(k)) return false; titles.add(k); return true; });
}

/** Últimos vídeos do canal (para a homepage), com o atleta associado quando o título o identifica. */
export async function latestChannelVideos(athletes: Athlete[], limit = 4) {
  const vids = await getChannelVideos();
  // não mostrar vídeos de atletas que já não estão publicados no site
  const hiddenAthletes = await getCollection('atletas', ({ data }) => !data.published);
  const list = vids.filter((v) => !hiddenAthletes.some((h) => matchesAthlete(v.title, aliasesOf(h)))).map((v) => ({ v: fromChannel(v), a: athletes.find((a) => matchesAthlete(v.title, aliasesOf(a))) }));
  if (list.length) return list.sort((x, y) => (y.v.date || '').localeCompare(x.v.date || '')).slice(0, limit);
  return athletes.flatMap((a) => visibleHighlights(a).map((v) => ({ a, v }))).filter(({ v }) => v.date).sort((x, y) => (y.v.date || '').localeCompare(x.v.date || '')).slice(0, limit);
}

/** Converte o URL público do vídeo num URL de embed seguro. Devolve null se não for possível. */
export function embedUrl(h: Highlight): string | null {
  try {
    if (h.embed) return new URL(h.embed).href;
    const u = new URL(h.url);
    if (h.provider === 'youtube') {
      let id = u.searchParams.get('v');
      if (!id && u.hostname === 'youtu.be') id = u.pathname.slice(1);
      if (!id && u.pathname.startsWith('/shorts/')) id = u.pathname.split('/')[2];
      return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&autoplay=1` : null;
    }
    if (h.provider === 'vimeo') {
      const id = u.pathname.split('/').filter(Boolean).pop();
      return id ? `https://player.vimeo.com/video/${id}?dnt=1&autoplay=1` : null;
    }
    if (h.provider === 'file') return h.url;
  } catch {
    return null;
  }
  return null;
}

export const providerLabel: Record<string, string> = { youtube: 'YouTube', vimeo: 'Vimeo', vsports: 'VSPORTS', file: 'Vídeo' };

const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function formatDate(d?: Date | string | null) {
  if (!d) return '';
  const date = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getUTCDate()).padStart(2, '0')} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export const pad = (n: number) => String(n).padStart(2, '0');

export function splitName(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return [parts[0], ''];
  return [parts[0], parts.slice(1).join(' ')];
}

export const normalize = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Logótipos de clubes (PNG gerados pelo portal), indexados pelo nome do clube em minúsculas. */
let clubLogos: Promise<Map<string, ImageMetadata>> | undefined;
export function getClubLogos() {
  clubLogos ??= getCollection('clubes', ({ data }) => data.published && !data.archived).then(
    (clubs) => new Map(clubs.filter((c) => c.data.logo).map((c) => [c.data.name.trim().toLowerCase(), c.data.logo!] as [string, ImageMetadata])),
  );
  return clubLogos;
}

export async function getCoaches() {
  const all = await getCollection('treinadores', ({ data }) => data.published && !data.archived);
  return all.sort((a, b) => Number(b.data.featured) - Number(a.data.featured) || a.data.order - b.data.order || a.data.name.localeCompare(b.data.name, 'pt'));
}
