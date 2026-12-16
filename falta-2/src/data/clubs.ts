/**
 * Clubes — fonte única. O campo "club" do atleta continua a ser texto livre (ex.: "SL Benfica", "Estrela da Amadora Sub 23");
 * aqui separa-se o nome principal do sufixo (escalão) e procura-se o emblema oficial local em src/assets/clubs/<slug>.(svg|png|webp).
 * Regra: sem emblema verificado → só o nome. Nunca se inventa um emblema.
 */
import type { ImageMetadata } from 'astro';
const logos = import.meta.glob<{ default: ImageMetadata }>('../assets/clubs/*.{svg,png,webp,avif}', { eager: true });
export const slugClub = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
export function parseClub(club?: string, lang: 'pt' | 'en' = 'pt') {
  const raw = (club ?? '').trim();
  if (!raw) return null;
  const m = raw.match(/^(.*?)\s+(?:Sub|S|U)\s?-?(\d{2})$/i);
  const name = m ? m[1] : raw;
  const suffix = m ? (lang === 'en' ? `U${m[2]}` : `Sub-${m[2]}`) : '';
  const hit = Object.entries(logos).find(([p]) => p.includes(`/${slugClub(name)}.`));
  return { name, suffix, logo: hit?.[1].default };
}
