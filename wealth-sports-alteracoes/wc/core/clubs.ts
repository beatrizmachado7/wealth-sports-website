/** Clubes (Fase 04): o clube continua a ser o texto do atleta/treinador; aqui gere-se a biblioteca de emblemas (src/assets/clubs/<slug>.*). */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { readCollection } from './content.ts';

const ROOT = () => process.env.WC_CONTENT_ROOT || process.cwd();
const pubDir = () => join(ROOT(), 'src/assets/clubs');
const draftDir = () => join(ROOT(), '.wc-data/clubs');
export const slugClub = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
export const CLUB_ID = /^[a-z0-9][a-z0-9-]{1,60}$/;
const baseName = (club: string) => club.trim().replace(/\s+(?:Sub|S|U)\s?-?\d{2}$/i, '');
const EXT = ['svg', 'png', 'webp', 'avif'];

const pubFile = (slug: string) => { for (const e of EXT) { const p = join(pubDir(), `${slug}.${e}`); if (existsSync(p)) return p; } return null; };
const draftFile = (slug: string) => { const p = join(draftDir(), `${slug}.webp`); return existsSync(p) ? p : null; };
export const clubLogoPath = (slug: string) => draftFile(slug) ?? pubFile(slug);

export function listClubs() {
  const map = new Map<string, { slug: string; name: string; athletes: number; coaches: number }>();
  const add = (club: unknown, key: 'athletes' | 'coaches') => {
    const name = baseName(String(club ?? ''));
    if (!name) return;
    const slug = slugClub(name);
    const c = map.get(slug) ?? { slug, name, athletes: 0, coaches: 0 };
    c[key]++; map.set(slug, c);
  };
  for (const a of readCollection('atletas')) add(a.club, 'athletes');
  for (const t of readCollection('treinadores')) add(t.club, 'coaches');
  const extra = new Set<string>();
  if (existsSync(pubDir())) for (const f of readdirSync(pubDir())) extra.add(f.replace(/\.[a-z0-9]+$/, ''));
  if (existsSync(draftDir())) for (const f of readdirSync(draftDir())) extra.add(f.replace(/\.webp$/, ''));
  for (const s of extra) if (!map.has(s)) map.set(s, { slug: s, name: s.replace(/-/g, ' '), athletes: 0, coaches: 0 });
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt')).map((c) => ({ ...c, hasLogo: !!pubFile(c.slug), hasDraftLogo: !!draftFile(c.slug) }));
}

/** Recebe PNG/JPEG/WebP (nunca SVG: pode conter scripts), recorta transparência e limita a 320 px. */
export async function saveLogoDraft(name: string, b64: string) {
  const clean = String(name ?? '').trim().slice(0, 80);
  const slug = slugClub(baseName(clean));
  if (!clean || !CLUB_ID.test(slug)) throw new Error('Indica o nome do clube.');
  const buf = Buffer.from(String(b64 ?? ''), 'base64');
  if (buf.length < 300 || buf.length > 5_000_000) throw new Error('O emblema deve ter entre 300 B e 5 MB.');
  const ok = (buf[0] === 0xff && buf[1] === 0xd8) || buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' || (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP');
  if (!ok) throw new Error('Formato não aceite: use PNG, JPEG ou WebP (não SVG).');
  const sharp = (await import('sharp')).default;
  let out: Buffer;
  try { out = await sharp(buf, { limitInputPixels: 40_000_000 }).rotate().trim().resize({ width: 320, height: 320, fit: 'inside', withoutEnlargement: true }).webp({ quality: 90, alphaQuality: 100 }).toBuffer(); }
  catch { throw new Error('Não foi possível processar a imagem (ficheiro corrompido).'); }
  mkdirSync(draftDir(), { recursive: true });
  writeFileSync(join(draftDir(), `${slug}.webp`), out);
  return { slug, name: baseName(clean), bytes: out.length, hash: createHash('sha1').update(out).digest('hex').slice(0, 8) };
}

export async function publishLogo(slug: string): Promise<boolean | 'conflict'> {
  const d = draftFile(slug);
  if (!d) return false;
  mkdirSync(pubDir(), { recursive: true });
  const existing = pubFile(slug);
  if (existing && !existing.endsWith('.webp')) {
    const sharp = (await import('sharp')).default;
    const ext = existing.split('.').pop()!;
    if (ext === 'png') writeFileSync(existing, await sharp(readFileSync(d)).png().toBuffer());
    else return 'conflict' as const; // emblema antigo em SVG/AVIF: substituição manual, para não duplicar
  } else copyFileSync(d, join(pubDir(), `${slug}.webp`));
  const { rmSync } = await import('node:fs'); rmSync(d);
  return true;
}

/** Remover um clube sem atletas nem treinadores (Fase 08): o logótipo vai para a pasta de removidos, recuperável. */
export function removeClub(slug: string): { status: number; error?: string; ok?: boolean } {
  const c = listClubs().find((x) => x.slug === slug);
  if (!c) return { status: 404, error: 'Clube desconhecido.' };
  if (c.athletes + c.coaches > 0) return { status: 409, error: `Este clube ainda tem ${c.athletes} atleta(s) e ${c.coaches} treinador(es). Muda-os de clube primeiro.` };
  const pf = pubFile(slug), df = draftFile(slug);
  if (pf) { const d = join(process.env.WC_CONTENT_ROOT || process.cwd(), '.wc-data/removidos/clubes'); mkdirSync(d, { recursive: true }); copyFileSync(pf, join(d, pf.split('/').pop()!)); rmSync(pf); }
  if (df) rmSync(df);
  return { status: 200, ok: true };
}
