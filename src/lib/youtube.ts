/**
 * Vídeos do canal oficial de YouTube da Wealth, obtidos automaticamente em cada build.
 * - Com a variável YOUTUBE_API_KEY: todos os vídeos do canal (YouTube Data API v3).
 * - Sem chave: os 15 vídeos mais recentes (feed RSS público do canal).
 * Em caso de erro de rede, o site continua a funcionar só com os vídeos adicionados no CMS.
 */
import site from '../data/site.json';

export interface YouTubeVideo { id: string; title: string; date: string; thumbnail: string }

const CHANNEL = (site as { youtubeChannelId?: string }).youtubeChannelId ?? '';
let cache: Promise<YouTubeVideo[]> | null = null;

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

async function withTimeout(url: string, init: RequestInit = {}, ms = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctrl.signal }); } finally { clearTimeout(timer); }
}

async function bestThumb(id: string) {
  const max = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  try { const r = await withTimeout(max, { method: 'HEAD' }, 6000); if (r.ok) return max; } catch {}
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

async function fromApi(key: string): Promise<YouTubeVideo[]> {
  const playlist = 'UU' + CHANNEL.slice(2);
  const out: YouTubeVideo[] = [];
  let page = '';
  do {
    const u = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,status&maxResults=50&playlistId=${playlist}&key=${key}${page ? `&pageToken=${page}` : ''}`;
    const j = await (await withTimeout(u)).json();
    if (j.error) throw new Error(j.error.message);
    for (const it of j.items ?? []) {
      if (it.status?.privacyStatus && it.status.privacyStatus !== 'public') continue;
      const sn = it.snippet; const id = sn?.resourceId?.videoId;
      if (!id) continue;
      out.push({ id, title: sn.title, date: (sn.publishedAt || '').slice(0, 10), thumbnail: '' });
    }
    page = j.nextPageToken ?? '';
  } while (page);
  return out;
}

async function fromRss(): Promise<YouTubeVideo[]> {
  const xml = await (await withTimeout(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`)).text();
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => {
    const e = m[1];
    return {
      id: e.match(/<yt:videoId>([^<]+)</)?.[1] ?? '',
      title: decode(e.match(/<title>([^<]*)</)?.[1] ?? ''),
      date: (e.match(/<published>([^<]+)</)?.[1] ?? '').slice(0, 10),
      thumbnail: '',
    };
  }).filter((v) => v.id);
}

export function getChannelVideos(): Promise<YouTubeVideo[]> {
  if (cache) return cache;
  cache = (async () => {
    if (!CHANNEL || process.env.YOUTUBE_SYNC === 'off') return [];
    try {
      const key = process.env.YOUTUBE_API_KEY;
      const list = key ? await fromApi(key) : await fromRss();
      await Promise.all(list.map(async (v) => { v.thumbnail = await bestThumb(v.id); }));
      console.log(`[youtube] ${list.length} vídeos obtidos (${key ? 'API' : 'RSS'})`);
      return list;
    } catch (err) {
      console.warn('[youtube] Não foi possível obter os vídeos do canal:', (err as Error).message);
      return [];
    }
  })();
  return cache;
}

export const normalizeTitle = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

export function categoryFromTitle(title: string) {
  const t = normalizeTitle(title);
  if (/\b(GOLO|GOLOS|GOAL|GOALS)\b/.test(t)) return 'Golos' as const;
  if (/\b(ASSIST|ASSISTS|ASSISTENCIA|ASSISTENCIAS)\b/.test(t)) return 'Assistências' as const;
  if (/\b(ENTREVISTA|INTERVIEW)\b/.test(t)) return 'Entrevistas' as const;
  if (/\b(SELECAO|NATIONAL TEAM)\b/.test(t)) return 'Seleção' as const;
  return 'Highlights' as const;
}

/** true se o título do vídeo contém algum dos nomes/alcunhas do atleta (palavras completas, sem acentos) */
export function matchesAthlete(title: string, aliases: string[]) {
  const t = ` ${normalizeTitle(title)} `;
  return aliases.some((a) => { const n = normalizeTitle(a); return n.length > 2 && t.includes(` ${n} `); });
}
