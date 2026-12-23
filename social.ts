/**
 * Redes sociais (Wealth Control): configuração única em src/data/social.json.
 * Usada pelo cabeçalho, rodapé e secção «Segue-nos» do site e pelo editor (mesma função de desenho nos dois lados).
 * Só se aceitam ícones da biblioteca aprovada ou imagens PNG/JPEG/WebP carregadas (nunca SVG nem código livre).
 */
import { linkTransfermarkt } from '../../src/data/links.ts';

export type SocialItem = { id: string; name: string; url: string; icon: string; size: number; color: string; visible: boolean };
export type SocialConfig = { spacing: number; items: SocialItem[] };

/** Biblioteca de ícones aprovada (caminhos SVG 24×24, preenchimento). */
export const SOCIAL_ICONS: { id: string; label: string; d: string }[] = [
  { id: 'instagram', label: 'Instagram', d: 'M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1.1.4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1.1.4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1.1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1.1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 1.8c-3.1 0-3.5 0-4.7.1-1.1.1-1.7.2-2.1.4-.5.2-.9.4-1.2.8-.4.4-.6.7-.8 1.2-.2.4-.3 1-.4 2.1C2.7 8.5 2.7 8.9 2.7 12s0 3.5.1 4.7c.1 1.1.2 1.7.4 2.1.2.5.4.9.8 1.2.4.4.7.6 1.2.8.4.2 1 .3 2.1.4 1.2.1 1.6.1 4.7.1s3.5 0 4.7-.1c1.1-.1 1.7-.2 2.1-.4.5-.2.9-.4 1.2-.8.4-.4.6-.7.8-1.2.2-.4.3-1 .4-2.1.1-1.2.1-1.6.1-4.7s0-3.5-.1-4.7c-.1-1.1-.2-1.7-.4-2.1-.2-.5-.4-.9-.8-1.2-.4-.4-.7-.6-1.2-.8-.4-.2-1-.3-2.1-.4C15.5 4 15.1 4 12 4zm0 3.1a4.9 4.9 0 1 1 0 9.8 4.9 4.9 0 0 1 0-9.8zm0 8.1a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zm6.2-8.3a1.1 1.1 0 1 1-2.3 0 1.1 1.1 0 0 1 2.3 0z' },
  { id: 'youtube', label: 'YouTube', d: 'M23.5 6.5a3 3 0 0 0-2.1-2.1C19.5 3.9 12 3.9 12 3.9s-7.5 0-9.4.5A3 3 0 0 0 .5 6.5C0 8.4 0 12 0 12s0 3.6.5 5.5a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.5.5-5.5s0-3.6-.5-5.5zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z' },
  { id: 'facebook', label: 'Facebook', d: 'M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v2.9h-1.5c-1.5 0-2 .9-2 1.9V12h3.3l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12z' },
  { id: 'linkedin', label: 'LinkedIn', d: 'M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.4V9h3.4v1.6h.1c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2zM5.3 7.4a2.1 2.1 0 1 1 0-4.1 2.1 2.1 0 0 1 0 4.1zM7.1 20.5H3.6V9h3.5v11.5zM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0z' },
  { id: 'x', label: 'X', d: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z' },
  { id: 'mail', label: 'Email', d: 'M2 5h20a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2.4V17h18V7.4l-9 6.100zM4.300 7 12 12.200 19.700 7z' },
  { id: 'phone', label: 'Telefone', d: 'M6.600 10.800a15.100 15.100 0 0 0 6.600 6.600l2.200-2.200a1 1 0 0 1 1-.25 11.400 11.400 0 0 0 3.600.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.500a1 1 0 0 1 1 1c0 1.250.2 2.450.57 3.600a1 1 0 0 1-.25 1z' },
  { id: 'globe', label: 'Website', d: 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm7.900 10h-3.300a17.500 17.500 0 0 0-1.400-6.100A9 9 0 0 1 19.900 11zM12 3.100c.9 1.100 1.800 3.400 2.100 7.900H9.900C10.200 6.500 11.100 4.200 12 3.100zM4.100 13h3.300c.1 2.200.6 4.300 1.400 6.100A9 9 0 0 1 4.100 13zm3.300-2H4.100a9 9 0 0 1 4.700-6.100A17.500 17.500 0 0 0 7.400 11zM12 20.900c-.9-1.100-1.800-3.400-2.100-7.900h4.200c-.3 4.500-1.200 6.800-2.100 7.900zm3.200-1.800c.8-1.800 1.300-3.900 1.400-6.100h3.300a9 9 0 0 1-4.700 6.100z' },
  { id: 'link', label: 'Ligação', d: 'M10.600 13.400a1 1 0 0 1 0-1.400l3.500-3.500a3 3 0 1 1 4.200 4.200l-2 2a1 1 0 0 1-1.400-1.400l2-2a1 1 0 0 0-1.400-1.400L12 13.400a1 1 0 0 1-1.400 0zm2.800-2.800a1 1 0 0 1 0 1.400l-3.500 3.500a3 3 0 0 1-4.200-4.200l2-2a1 1 0 0 1 1.400 1.400l-2 2a1 1 0 0 0 1.400 1.400L12 10.600a1 1 0 0 1 1.400 0z' },
];
export const ICON_IDS = new Set(SOCIAL_ICONS.map((i) => i.id));
export const SOCIAL_LIMITS = { size: [12, 40], spacing: [0, 40], items: 12 } as const;
export const SOCIAL_SIZE_DEF = 16;
const HEX = /^#[0-9a-fA-F]{6}$/;
const clamp = (v: unknown, [a, b]: readonly [number, number], d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Math.min(b, Math.max(a, n))) : d; };

/** Ligações aceites: https, mailto e tel. Nada de javascript:, data: ou ligações sem protocolo. */
export function safeUrl(v: unknown): string {
  const x = typeof v === 'string' ? v.trim() : '';
  if (!x) return '';
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(x)) return x;
  if (/^tel:\+?[0-9 ()-]{5,24}$/i.test(x)) return x;
  try { const u = new URL(x); if (u.protocol === 'https:' && u.hostname.includes('.')) return linkTransfermarkt(u.toString()); } catch {}
  return '';
}

/** Valida e normaliza a configuração (lança erro com mensagem em português). */
export function validateSocial(input: any): SocialConfig {
  if (!input || typeof input !== 'object' || !Array.isArray(input.items)) throw new Error('Pedido inválido.');
  if (input.items.length > SOCIAL_LIMITS.items) throw new Error(`No máximo ${SOCIAL_LIMITS.items} redes sociais.`);
  const seen = new Set<string>();
  const items = input.items.map((r: any, i: number): SocialItem => {
    const name = typeof r?.name === 'string' ? r.name.trim() : '';
    if (!name) throw new Error(`Rede ${i + 1}: o nome é obrigatório.`);
    if (name.length > 40) throw new Error(`Rede ${i + 1}: o nome tem no máximo 40 caracteres.`);
    const url = safeUrl(r.url);
    if (!url) throw new Error(`${name}: endereço inválido. Usa https://…, mailto:… ou tel:…`);
    let id = typeof r.id === 'string' && /^[a-z0-9-]{2,30}$/.test(r.id) ? r.id : `rede-${Date.now().toString(36)}${i}`;
    while (seen.has(id)) id += '-2'; seen.add(id);
    const icon = typeof r.icon === 'string' ? r.icon : 'link';
    if (!ICON_IDS.has(icon) && !/^draft:p-[a-f0-9]{10,16}\.webp$/.test(icon) && !/^\/social\/[a-z0-9-]{2,40}\.webp$/.test(icon)) throw new Error(`${name}: ícone inválido.`);
    const color = typeof r.color === 'string' && HEX.test(r.color) ? r.color.toLowerCase() : '';
    return { id, name, url, icon, size: clamp(r.size, SOCIAL_LIMITS.size, SOCIAL_SIZE_DEF), color, visible: r.visible !== false };
  });
  return { spacing: clamp(input.spacing, SOCIAL_LIMITS.spacing, 4), items };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** Endereço da imagem de um ícone carregado (rascunhos só aparecem no editor). */
export type IconSrc = (icon: string) => string;
export function iconSvg(item: SocialItem, src: IconSrc = (i) => i): string {
  const px = item.size;
  const lib = SOCIAL_ICONS.find((i) => i.id === item.icon);
  if (lib) return `<svg viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true" focusable="false"><path fill="currentColor" d="${lib.d}"/></svg>`;
  return `<img src="${esc(src(item.icon))}" width="${px}" height="${px}" alt="" style="width:${px}px;height:${px}px;object-fit:contain" loading="lazy">`;
}
/** HTML dos itens (<li>) — o mesmo no build e no editor. Só gera os visíveis. */
export function socialLis(cfg: SocialConfig, opt: { src?: IconSrc; text?: boolean } = {}): string {
  return cfg.items.filter((i) => i.visible && i.url).map((i) => {
    const ext = i.url.startsWith('https:');
    const st = i.color ? ` style="color:${i.color}"` : '';
    return `<li data-wc-social-li="${i.id}"><a href="${esc(i.url)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''} aria-label="${esc(i.name)}" data-wc-social="${i.id}" data-wc-label="Rede social: ${esc(i.name)}"${st}>${opt.text ? esc(i.name) : iconSvg(i, opt.src)}</a></li>`;
  }).join('');
}
