/**
 * Highlights (Fase 08): vídeos de atletas e treinadores. Fonte única: o campo `highlights` do ficheiro de cada pessoa.
 * Só se acrescentam, editam, reordenam ou removem vídeos; o resto da ficha fica intacto.
 * Destinos aceites: YouTube e Vimeo (https). Nada de outros esquemas ou domínios.
 */
import { writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readPublished, serialize, listIds, type Kind } from './people.ts';

export const CATEGORIES = ['Highlights', 'Golos', 'Assistências', 'Entrevistas', 'Seleção'];
const ROOT = () => process.env.WC_CONTENT_ROOT || process.cwd();
const file = (k: Kind, id: string) => join(ROOT(), 'src/content', k, `${id}.md`);
const YT = /^(?:www\.|m\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)$/;

/** Devolve o endereço normalizado e o fornecedor, ou lança erro em português. */
export function checkVideoUrl(raw: unknown): { url: string; provider: 'youtube' | 'vimeo' } {
  let u: URL; try { u = new URL(String(raw ?? '').trim()); } catch { throw new Error('Endereço do vídeo inválido. Cola o link completo do YouTube ou do Vimeo.'); }
  if (u.protocol !== 'https:') throw new Error('O endereço do vídeo tem de começar por https://');
  if (YT.test(u.hostname)) {
    const id = u.hostname.endsWith('youtu.be') ? u.pathname.slice(1) : u.searchParams.get('v') ?? (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1] ?? '');
    if (!/^[\w-]{11}$/.test(id)) throw new Error('Não encontrei o identificador do vídeo no link do YouTube.');
    return { url: `https://www.youtube.com/watch?v=${id}`, provider: 'youtube' };
  }
  if (/^(www\.)?vimeo\.com$/.test(u.hostname) && /^\/\d{5,12}/.test(u.pathname)) return { url: `https://vimeo.com${u.pathname.match(/^\/\d+/)![0]}`, provider: 'vimeo' };
  throw new Error('Só se aceitam vídeos do YouTube ou do Vimeo.');
}

export function listOwners() {
  const out: { kind: Kind; id: string; name: string; published: boolean; items: any[] }[] = [];
  for (const kind of ['atletas', 'treinadores'] as Kind[]) for (const id of listIds(kind)) {
    const p = readPublished(kind, id); if (!p) continue;
    out.push({ kind, id, name: String(p.front.name ?? id), published: p.front.published !== false, items: (p.front.highlights ?? []).map((h: any) => ({ title: h.title, titleEn: h.titleEn ?? '', category: h.category ?? 'Highlights', url: h.url, provider: h.provider, published: h.published !== false, date: h.date ?? '' })) });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'pt'));
}

/** Substitui a lista de vídeos de uma pessoa. Cada item traz `i` (posição original) para preservar campos que o painel não mostra (miniatura, crédito…). */
export function saveHighlights(kind: Kind, id: string, input: any) {
  if (kind !== 'atletas' && kind !== 'treinadores') throw new Error('Tipo inválido.');
  const pub = readPublished(kind, id); if (!pub || !existsSync(file(kind, id))) throw new Error('Pessoa desconhecida.');
  const items = Array.isArray(input?.items) ? input.items : [];
  if (items.length > 40) throw new Error('No máximo 40 vídeos por pessoa.');
  const old: any[] = pub.front.highlights ?? [];
  const seen = new Set<string>();
  const next = items.map((it: any, n: number) => {
    const title = typeof it?.title === 'string' ? it.title.trim() : '';
    if (!title) throw new Error(`Vídeo ${n + 1}: o título é obrigatório.`);
    if (title.length > 120) throw new Error(`Vídeo ${n + 1}: título demasiado longo (máx. 120).`);
    const titleEn = typeof it.titleEn === 'string' ? it.titleEn.trim().slice(0, 120) : '';
    const category = CATEGORIES.includes(it.category) ? it.category : 'Highlights';
    let v; try { v = checkVideoUrl(it.url); } catch (e) { throw new Error(`Vídeo ${n + 1}: ${(e as Error).message}`); }
    if (seen.has(v.url)) throw new Error(`Vídeo ${n + 1}: este vídeo já está na lista.`); seen.add(v.url);
    const base = Number.isInteger(it.i) && old[it.i] ? old[it.i] : {};
    const o: any = { ...base, title, category, provider: v.provider, url: v.url, published: it.published !== false };
    if (titleEn) o.titleEn = titleEn; else delete o.titleEn;
    if (!o.date) o.date = new Date().toISOString().slice(0, 10);
    return o;
  });
  const front = { ...pub.front, highlights: next };
  writeFileSync(file(kind, id), serialize(kind, front, pub.body));
  return next.length;
}
