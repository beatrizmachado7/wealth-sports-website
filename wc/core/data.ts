/** Dados globais editáveis (Fase 05): parceiros e definições do site (contactos, redes, descrição). Rascunho em .wc-data/data, publicação local em src/data. */
import { validateSocial } from './social.ts';
import { linkTransfermarkt } from '../../src/data/links.ts';
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, copyFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { personPhotoDraftDir, slugify } from './people.ts';

const ROOT = () => process.env.WC_CONTENT_ROOT || process.cwd();
export const DATA_IDS = ['partners', 'site', 'social'] as const;
export type DataId = (typeof DATA_IDS)[number];
const pubFile = (id: DataId) => join(ROOT(), 'src/data', `${id}.json`);
const draftFile = (id: DataId) => join(ROOT(), '.wc-data/data', `${id}.json`);
const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'));

const s = (v: unknown, max: number, label: string, req = false) => { const x = typeof v === 'string' ? v.trim() : ''; if (req && !x) throw new Error(`${label}: campo obrigatório.`); if (x.length > max) throw new Error(`${label}: máximo de ${max} caracteres.`); return x; };
const https = (v: unknown, label: string) => { const x = s(v, 300, label); if (!x) return ''; let u: URL; try { u = new URL(x); } catch { throw new Error(`${label}: endereço inválido.`); } if (u.protocol !== 'https:') throw new Error(`${label}: tem de começar por https://`); return linkTransfermarkt(u.toString()); };

export function view(id: DataId) {
  const published = read(pubFile(id));
  const draft = existsSync(draftFile(id)) ? read(draftFile(id)) : null;
  return { published: id === 'site' ? pickSite(published) : published, draft };
}
const pickSite = (d: any) => ({ tagline: d.tagline ?? '', description: d.description ?? '', email: d.email ?? '', phone: d.phone ?? '', phoneHref: d.phoneHref ?? '', whatsapp: d.whatsapp ?? '', address: { street: d.address?.street ?? '', postalCode: d.address?.postalCode ?? '', city: d.address?.city ?? '', country: d.address?.country ?? '' }, en: { tagline: d.en?.tagline ?? '', description: d.en?.description ?? '' } });

export function validateData(id: DataId, input: any) {
  if (!input || typeof input !== 'object') throw new Error('Pedido inválido.');
  if (id === 'social') return validateSocial(input);
  if (id === 'partners') {
    const items = Array.isArray(input.items) ? input.items : [];
    if (items.length > 24) throw new Error('No máximo 24 parceiros.');
    return { items: items.map((p: any, i: number) => {
      const logo = s(p.logo, 120, 'Logótipo');
      if (logo && !/^draft:p-[a-f0-9]{10,16}\.webp$/.test(logo) && !/^\/parceiros\/[a-z0-9._-]+$/.test(logo)) throw new Error(`Parceiro ${i + 1}: logótipo inválido.`);
      return { name: s(p.name, 60, `Parceiro ${i + 1}: nome`, true), logo, url: https(p.url, `Parceiro ${i + 1}: ligação`), replace: p.replace === true || !logo };
    }) };
  }
  const d = input; const a = d.address ?? {}, en = d.en ?? {};
  const email = s(d.email, 120, 'Email', true); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Email inválido.');
  const phoneHref = s(d.phoneHref, 20, 'Telefone (ligação)'); if (phoneHref && !/^\+?\d{6,18}$/.test(phoneHref)) throw new Error('Telefone (ligação): só dígitos, com + opcional.');
  return { tagline: s(d.tagline, 120, 'Slogan', true), description: s(d.description, 300, 'Descrição', true), email, phone: s(d.phone, 40, 'Telefone'), phoneHref, whatsapp: https(d.whatsapp, 'WhatsApp'),
    address: { street: s(a.street, 120, 'Morada'), postalCode: s(a.postalCode, 20, 'Código postal'), city: s(a.city, 60, 'Cidade'), country: s(a.country, 60, 'País') },
    en: { tagline: s(en.tagline, 120, 'Slogan (EN)'), description: s(en.description, 300, 'Descrição (EN)') } };
}

export function saveDataDraft(id: DataId, input: unknown) {
  const v = validateData(id, input);
  mkdirSync(join(ROOT(), '.wc-data/data'), { recursive: true });
  writeFileSync(draftFile(id), JSON.stringify(v, null, 2));
}
export const discardDataDraft = (id: DataId) => { if (existsSync(draftFile(id))) rmSync(draftFile(id)); };

export function publishData(id: DataId): { status: number; error?: string; ok?: boolean } {
  if (!existsSync(draftFile(id))) return { status: 409, error: 'Não há rascunho para publicar.' };
  const d = read(draftFile(id));
  if (id === 'social') {
    const used = new Set<string>();
    for (const it of d.items) {
      const m = String(it.icon).match(/^draft:(p-[a-f0-9]{10,16}\.webp)$/); if (!m) continue;
      const src = join(personPhotoDraftDir(), m[1]); if (!existsSync(src)) return { status: 409, error: `Ícone em falta no rascunho: ${it.name}` };
      let slug = slugify(it.id) || 'rede'; while (used.has(slug)) slug += '-2'; used.add(slug);
      mkdirSync(join(ROOT(), 'public/social'), { recursive: true });
      copyFileSync(src, join(ROOT(), 'public/social', `${slug}.webp`)); it.icon = `/social/${slug}.webp`;
    }
    writeFileSync(pubFile('social'), JSON.stringify(d, null, 2) + '\n');
  } else if (id === 'partners') {
    const used = new Set<string>();
    for (const p of d.items) {
      const m = p.logo.match(/^draft:(p-[a-f0-9]{10,16}\.webp)$/); if (!m) continue;
      const src = join(personPhotoDraftDir(), m[1]); if (!existsSync(src)) return { status: 409, error: `Logótipo em falta no rascunho: ${p.name}` };
      let slug = slugify(p.name) || 'parceiro'; while (used.has(slug)) slug += '-2'; used.add(slug);
      mkdirSync(join(ROOT(), 'public/parceiros'), { recursive: true });
      copyFileSync(src, join(ROOT(), 'public/parceiros', `${slug}.webp`)); p.logo = `/parceiros/${slug}.webp`;
    }
    writeFileSync(pubFile('partners'), JSON.stringify(d, null, 2) + '\n');
  } else {
    const cur = read(pubFile('site'));
    const next = { ...cur, ...d, address: { ...cur.address, ...d.address }, en: { ...cur.en, ...d.en } };
    writeFileSync(pubFile('site'), JSON.stringify(next, null, 2));
  }
  discardDataDraft(id);
  return { status: 200, ok: true };
}

/** Traduções: o que falta em inglês em notícias, atletas e treinadores (só leitura). */
export function translationGaps(read_: (coll: string) => any[]) {
  const out: { kind: string; id: string; name: string; missing: string[] }[] = [];
  for (const n of read_('noticias')) { const m = [!n.titleEn && 'título', !n.excerptEn && 'resumo', !n.bodyEn && 'texto'].filter(Boolean) as string[]; if (m.length && n.published !== false) out.push({ kind: 'noticias', id: n._id, name: n.title, missing: m }); }
  for (const k of ['atletas', 'treinadores']) for (const a of read_(k)) if (a.published !== false && !a.archived && !a.bioEn) out.push({ kind: k, id: a._id, name: a.name, missing: ['biografia'] });
  return out;
}

/** Pastas da biblioteca de fotografias. */
const LIB_DIRS = [['Atletas', 'src/assets/uploads/atletas'], ['Treinadores', 'src/assets/uploads/treinadores'], ['Equipa', 'src/assets/uploads/equipa'], ['Notícias', 'src/assets/uploads/noticias'], ['Emblemas', 'src/assets/clubs'], ['Parceiros', 'public/parceiros'], ['Editor visual', 'public/media'], ['Redes sociais', 'public/social']] as const;
/** Texto de todos os ficheiros de conteúdo/dados: serve para saber se uma imagem ainda é usada. */
function usageHaystack(): string {
  const out: string[] = [];
  const walk = (d: string) => { const p = join(ROOT(), d); if (!existsSync(p)) return; for (const f of readdirSync(p, { withFileTypes: true })) { if (f.isDirectory()) { if (f.name !== '_arquivo') walk(join(d, f.name)); } else if (/\.(md|json|ts|astro)$/.test(f.name)) out.push(readFileSync(join(ROOT(), d, f.name), 'utf8')); } };
  for (const d of ['src/content', 'src/data', 'src/views', 'src/components']) walk(d);
  for (const f of existsSync(join(ROOT(), '.wc-data/drafts')) ? readdirSync(join(ROOT(), '.wc-data/drafts')) : []) out.push(readFileSync(join(ROOT(), '.wc-data/drafts', f), 'utf8'));
  return out.join('\n');
}
/** Biblioteca de fotografias: ficheiros por pasta, com indicação de uso (um ficheiro usado nunca pode ser removido). */
export function mediaLibrary() {
  const hay = usageHaystack();
  const groups: { group: string; dir: string; files: string[]; used: string[] }[] = [];
  for (const [g, d] of LIB_DIRS) {
    const p = join(ROOT(), d); const files = existsSync(p) ? readdirSync(p).filter((f) => /\.(webp|png|jpe?g|avif)$/i.test(f)).sort() : [];
    groups.push({ group: g, dir: d, files, used: files.filter((f) => hay.includes(f) || hay.includes(f.replace(/\.[a-z0-9]+$/, '') + '.') && d === 'src/assets/clubs') });
  }
  return groups;
}
export const isLibDir = (d: string) => LIB_DIRS.some(([, x]) => x === d);
/** Remove (para a pasta recuperável .wc-data/removidos) uma imagem que já não é usada. */
export function removeLibraryFile(dir: string, name: string): { status: number; error?: string; ok?: boolean } {
  if (!isLibDir(dir) || !/^[A-Za-z0-9._-]{3,100}$/.test(name)) return { status: 400, error: 'Pedido inválido.' };
  const g = mediaLibrary().find((x) => x.dir === dir)!;
  if (!g.files.includes(name)) return { status: 404, error: 'Ficheiro desconhecido.' };
  if (g.used.includes(name)) return { status: 409, error: 'Esta imagem ainda está a ser usada no website. Substitui-a primeiro onde aparece.' };
  const d = join(ROOT(), '.wc-data/removidos', dir.replace(/\//g, '_')); mkdirSync(d, { recursive: true });
  copyFileSync(join(ROOT(), dir, name), join(d, name)); rmSync(join(ROOT(), dir, name));
  return { status: 200, ok: true };
}
