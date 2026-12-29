/**
 * Atletas e treinadores no Wealth Control (Fase 04).
 * Fonte única: ficheiros em src/content/<atletas|treinadores>/<id>.md. As alterações ficam em rascunho (.wc-data/people) até "Publicar (local)".
 * Validação fechada: só os campos conhecidos são aceites; o resto do ficheiro original (vídeos, conquistas, ligações antigas…) é preservado.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, readdirSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { parse, stringify } from 'yaml';
import { POSITIONS } from '../../src/data/positions.ts';
import { sortAtletas } from '../../src/data/ordem.ts';
import { linkTransfermarkt } from '../../src/data/links.ts';
import { COUNTRIES } from '../../src/data/countries.ts';

export type Kind = 'atletas' | 'treinadores' | 'noticias' | 'equipa';
export const KINDS: Kind[] = ['atletas', 'treinadores', 'noticias', 'equipa'];
const PF = (k: Kind) => (k === 'noticias' ? 'cover' : 'photo');
const JSON_KIND = (k: Kind) => k === 'equipa';
export const NEWS_TYPES = ['Notícia', 'Convocatória', 'Transferência', 'Renovação', 'Marco de carreira'];
const ROOT = () => process.env.WC_CONTENT_ROOT || process.cwd();
const contentDir = (k: Kind) => join(ROOT(), 'src/content', k);
const draftDir = (k: Kind) => join(ROOT(), '.wc-data/people', k);
const photoPubDir = (k: Kind) => join(ROOT(), 'src/assets/uploads', k);
export const personPhotoDraftDir = () => join(ROOT(), '.wc-data/people/photos');
export const ID_RE = /^[a-z0-9][a-z0-9-]{1,59}$/;
export const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 60);
export const PHOTO_RE = /^p-[a-f0-9]{10,16}\.webp$/;

/* ---------- Foto de perfil (PNG transparente), só para o topo da página individual do atleta ----------
   Rascunho: .wc-data/people/perfil/c-<conteúdo>.png · Publicada: src/assets/uploads/perfil/<atleta>-<conteúdo>.png
   O nome vem do conteúdo (nunca do nome do ficheiro carregado): dois PNG diferentes com o mesmo nome dão ficheiros diferentes, e a cache não mostra o antigo. */
const PNG_DRAFT_RE = /^draft:(c-([a-f0-9]{12})\.png)$/;
export const perfilDraftDir = () => join(ROOT(), '.wc-data/people/perfil');
const perfilPubDir = () => join(ROOT(), 'src/assets/uploads/perfil');
const perfilPub = (rel: unknown): string | null => { const n = String(rel ?? '').match(/^\.\.\/\.\.\/assets\/uploads\/perfil\/([a-z0-9-]+\.png)$/)?.[1]; return n ? join(perfilPubDir(), n) : null; };

/** Valida o PNG e grava-o no rascunho. Os píxeis e a transparência ficam como vieram: sem recorte, sem fundo e sem perda de qualidade. */
export async function savePerfilPng(buf: Buffer): Promise<{ perfilPng: string; width: number; height: number }> {
  if (buf.length > 8_000_000) throw new Error('O PNG é demasiado grande. Exporta-o com 2000 px de altura, no máximo.');
  if (buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('Este ficheiro não é um PNG. Exporta o recorte em PNG com fundo transparente.');
  const sharp = (await import('sharp')).default;
  let out: Buffer, alpha: Buffer, width = 0, height = 0;
  try {
    const r = await sharp(buf, { limitInputPixels: 80_000_000 }).toColourspace('srgb').ensureAlpha().resize({ width: 2600, height: 2600, fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 9, palette: false }).toBuffer({ resolveWithObject: true });
    out = r.data; ({ width, height } = r.info);
    alpha = await sharp(out).extractChannel(3).raw().toBuffer();
  } catch { throw new Error('Não foi possível ler o PNG: o ficheiro está danificado ou incompleto.'); }
  if (height < 400 || width < 200) throw new Error(`O PNG é demasiado pequeno (${width} × ${height} px). Precisa de ter pelo menos 200 × 400 px.`);
  let clear = 0, solid = 0; for (const a of alpha) { if (a < 10) clear++; else if (a > 200) solid++; }
  if (clear < alpha.length * 0.01) throw new Error('Este PNG não tem fundo transparente e ia aparecer com um retângulo atrás do jogador. Exporta o recorte sem fundo.');
  if (solid < alpha.length * 0.01) throw new Error('Este PNG está vazio: não tem nenhuma imagem visível.');
  const file = `c-${createHash('sha1').update(out).digest('hex').slice(0, 12)}.png`;
  mkdirSync(perfilDraftDir(), { recursive: true }); writeFileSync(join(perfilDraftDir(), file), out);
  return { perfilPng: `draft:${file}`, width, height };
}
/** Ficheiro em uso: o do rascunho, se houver rascunho (mesmo que lá tenha sido removido); senão, o publicado. */
export function perfilPath(id: string): string | null {
  const d = readDraft('atletas', id); const v = (d ?? readPublished('atletas', id))?.front?.perfilPng;
  const m = String(v ?? '').match(PNG_DRAFT_RE); const p = m ? join(perfilDraftDir(), m[1]) : perfilPub(v);
  return p && existsSync(p) ? p : null;
}
/** Apaga um PNG de rascunho que já nenhuma ficha usa. */
function dropDraftPng(v: unknown) {
  const m = String(v ?? '').match(PNG_DRAFT_RE); if (!m) return;
  if (listIds('atletas').some((i) => readDraft('atletas', i)?.front?.perfilPng === v)) return;
  rmSync(join(perfilDraftDir(), m[1]), { force: true });
}

/** Onde se confirma que uma imagem existe. Por omissão, no disco; a publicação em lote confirma no armazenamento dos rascunhos e no GitHub. */
export interface PersonFiles { draftPhoto(name: string): boolean; draftPng(name: string): boolean; publishedPng(name: string): boolean }
const LOCAL_FILES: PersonFiles = {
  draftPhoto: (n) => existsSync(join(personPhotoDraftDir(), n)),
  draftPng: (n) => existsSync(join(perfilDraftDir(), n)),
  publishedPng: (n) => existsSync(join(perfilPubDir(), n)),
};

export interface PersonDraft { front: Record<string, any>; body: string; isNew: boolean; savedAt?: string }

const file = (k: Kind, id: string) => join(contentDir(k), `${id}.${JSON_KIND(k) ? 'json' : 'md'}`);
const dfile = (k: Kind, id: string) => join(draftDir(k), `${id}.json`);

export function splitMd(src: string): { front: Record<string, any>; body: string } {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  return m ? { front: parse(m[1]) ?? {}, body: m[2].replace(/^\s+/, '').replace(/\s+$/, '') } : { front: {}, body: src.trim() };
}
export function serialize(k: Kind, front: Record<string, any>, body: string) { return JSON_KIND(k) ? JSON.stringify(front, null, 2) + '\n' : joinMd(front, body); }
export function joinMd(front: Record<string, any>, body: string) {
  return `---\n${stringify(front, { lineWidth: 0 }).trimEnd()}\n---\n\n${body.trim()}\n`;
}

export function readPublished(k: Kind, id: string) {
  const f = file(k, id);
  if (!existsSync(f)) return null;
  return JSON_KIND(k) ? { front: JSON.parse(readFileSync(f, 'utf8')), body: '' } : comLinks(splitMd(readFileSync(f, 'utf8')));
}
/** fichas antigas: o painel já mostra (e grava) o endereço .com do Transfermarkt */
export function comLinks<T extends { front: Record<string, any> }>(d: T): T {
  const l = d.front?.links; if (l && typeof l.transfermarkt === 'string') l.transfermarkt = linkTransfermarkt(l.transfermarkt);
  if (typeof d.front?.sourceUrl === 'string') d.front.sourceUrl = linkTransfermarkt(d.front.sourceUrl);
  return d;
}
export function readDraft(k: Kind, id: string): PersonDraft | null {
  const f = dfile(k, id);
  return existsSync(f) ? comLinks(JSON.parse(readFileSync(f, 'utf8'))) : null;
}
export function listIds(k: Kind) {
  const set = new Set<string>();
  if (existsSync(contentDir(k))) for (const f of readdirSync(contentDir(k))) if (f.endsWith('.md') || f.endsWith('.json')) set.add(f.replace(/\.(md|json)$/, ''));
  if (existsSync(draftDir(k))) for (const f of readdirSync(draftDir(k))) if (f.endsWith('.json')) set.add(f.slice(0, -5));
  return [...set].sort();
}

export const ageOf = (birth?: unknown, now = new Date()) => {
  const d = birth instanceof Date ? birth : new Date(String(birth ?? ''));
  if (!birth || isNaN(+d)) return null;
  let a = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--;
  return a;
};

const str = (v: unknown, max: number, label: string, required = false) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (required && !s) throw new Error(`${label}: campo obrigatório.`);
  if (s.length > max) throw new Error(`${label}: máximo de ${max} caracteres.`);
  return s;
};
const url = (v: unknown, label: string) => {
  const s = str(v, 300, label);
  if (!s) return '';
  let u: URL; try { u = new URL(s); } catch { throw new Error(`${label}: endereço inválido.`); }
  if (u.protocol !== 'https:') throw new Error(`${label}: o endereço tem de começar por https://`);
  return linkTransfermarkt(u.toString());
};
const focus = (v: unknown, label: string) => {
  const s = str(v, 12, label);
  if (!s) return undefined;
  if (!/^\d{1,3}% \d{1,3}%$/.test(s) || s.split(/% ?/).slice(0, 2).some((n) => +n > 100)) throw new Error(`${label}: use o formato «50% 20%».`);
  return s;
};

/** Valida o que vem do painel e junta-o ao que já existia no ficheiro (campos não editáveis são preservados). */
export function validatePerson(k: Kind, input: any, base: Record<string, any> = {}, current: Record<string, any> | null = base, has: PersonFiles = LOCAL_FILES): PersonDraft['front'] & { __body: string } {
  if (!input || typeof input !== 'object') throw new Error('Pedido inválido.');
  const f: Record<string, any> = { ...base };
  if (k === 'noticias' || k === 'equipa') return validateOther(k, input, f) as any;
  f.name = str(input.name, 80, 'Nome', true);
  const countries = Array.isArray(input.countries) ? input.countries.map((c: unknown) => String(c).toUpperCase()) : [];
  for (const c of countries) if (!COUNTRIES[c]) throw new Error(`País desconhecido: ${c}`);
  f.countries = [...new Set(countries)].slice(0, 3);
  f.club = str(input.club, 80, 'Clube');
  f.clubUnknown = !!input.clubUnknown && !f.club;
  if (k === 'atletas') {
    const pos = str(input.position, 40, 'Posição', true);
    if (!POSITIONS.some((p) => p.pt === pos)) throw new Error('Posição não reconhecida.');
    f.position = pos;
    /* sem o campo no pedido, mantém-se o que estava; a posição principal nunca se repete aqui */
    const others = [...new Set((Array.isArray(input.otherPositions) ? input.otherPositions : f.otherPositions ?? []).map(String))].filter((x) => x !== pos);
    if (others.some((x) => !POSITIONS.some((p) => p.pt === x))) throw new Error('Outras posições: posição não reconhecida.');
    if (others.length > 2) throw new Error('Outras posições: no máximo 2 (posição 2 e posição 3).');
    if (others.length) f.otherPositions = others; else delete f.otherPositions;
    f.competition = str(input.competition, 80, 'Competição');
    const bd = str(input.birthDate, 10, 'Data de nascimento');
    if (bd) { if (!/^\d{4}-\d{2}-\d{2}$/.test(bd) || isNaN(+new Date(bd))) throw new Error('Data de nascimento inválida (AAAA-MM-DD).'); const a = ageOf(bd); if (a == null || a < 5 || a > 60) throw new Error('Data de nascimento fora do intervalo esperado.'); f.birthDate = bd; } else delete f.birthDate;
    const h = input.height === '' || input.height == null ? null : Number(input.height);
    if (h != null) { if (!Number.isFinite(h) || h < 100 || h > 230) throw new Error('Altura: entre 100 e 230 cm.'); f.height = Math.round(h); } else delete f.height;
    const foot = str(input.foot, 12, 'Pé');
    if (foot && !['Direito', 'Esquerdo', 'Ambidestro'].includes(foot)) throw new Error('Pé: Direito, Esquerdo ou Ambidestro.');
    if (foot) f.foot = foot; else delete f.foot;
    f.featured = !!input.featured;
    const hf = Array.isArray(input.hideFields) ? input.hideFields.filter((x: unknown) => ['birthDate', 'height', 'foot'].includes(String(x))) : [];
    f.hideFields = [...new Set(hf)];
    /* sem o campo no pedido, mantém-se o que estava; vazio = remover */
    if (input.perfilPng !== undefined) {
      const png = input.perfilPng; const m = typeof png === 'string' ? png.match(PNG_DRAFT_RE) : null;
      if (!png) delete f.perfilPng;
      else if (m) { if (!has.draftPng(m[1])) throw new Error('A foto de perfil (PNG) perdeu-se antes de ser guardada. Carrega-a de novo.'); f.perfilPng = png; }
      else if (perfilPub(png) && has.publishedPng(perfilPub(png)!.split(sep).pop()!) && png === current?.perfilPng) f.perfilPng = png;
      else throw new Error('Foto de perfil inválida: carrega o PNG pelo painel.');
    }
    delete f.role; delete f.roleEn;
  } else {
    f.role = str(input.role, 60, 'Função', true);
    f.roleEn = str(input.roleEn, 60, 'Função (EN)') || f.role;
  }
  f.focus = focus(input.focus, 'Foco da fotografia'); if (!f.focus) delete f.focus;
  f.focusMobile = focus(input.focusMobile, 'Foco da fotografia (telemóvel)'); if (!f.focusMobile) delete f.focusMobile;
  const alt = str(input.photoAlt, 160, 'Texto alternativo da fotografia'); if (alt) f.photoAlt = alt; else delete f.photoAlt;
  const o = Number(input.order); if (!Number.isFinite(o) || o < 0 || o > 9999) throw new Error('Ordem: entre 0 e 9999.'); f.order = Math.round(o);
  f.published = !!input.published;
  if (!['validar', 'confirmado'].includes(input.status)) throw new Error('Estado editorial inválido.');
  f.status = input.status;
  const L = input.links ?? {};
  const links: Record<string, string> = {};
  for (const key of ['transfermarkt', 'zerozero', 'instagram']) { const u = url(L[key], `Ligação ${key}`); if (u) links[key] = u; }
  f.links = links;
  const en = str(input.bioEn, 4000, 'Biografia (EN)'); if (en) f.bioEn = en; else delete f.bioEn;
  if (typeof input.photo === 'string' && input.photo) {
    const m = input.photo.match(/^draft:(p-[a-f0-9]{10,16}\.webp)$/);
    if (m) f.photo = input.photo; else if (input.photo !== base.photo) throw new Error('Fotografia inválida: carregue-a pelo painel.');
  }
  if (f.published === false && input.archived) f.archived = true; else delete f.archived;
  (f as any).__body = str(input.body, 6000, 'Biografia (PT)');
  return f as any;
}

function validateOther(k: 'noticias' | 'equipa', input: any, f: Record<string, any>) {
  const o = Number(input.order ?? 10);
  if (k === 'equipa') {
    f.name = str(input.name, 80, 'Nome', true); f.role = str(input.role, 80, 'Função', true);
    const re = str(input.roleEn, 80, 'Função (EN)'); if (re) f.roleEn = re; else delete f.roleEn;
    const em = str(input.email, 120, 'Email'); if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new Error('Email inválido.'); f.email = em;
    if (!Number.isFinite(o) || o < 0 || o > 9999) throw new Error('Ordem: entre 0 e 9999.'); f.order = Math.round(o);
  } else {
    f.title = str(input.title, 160, 'Título', true);
    const dt = str(input.date, 10, 'Data', true); if (!/^\d{4}-\d{2}-\d{2}$/.test(dt) || isNaN(+new Date(dt))) throw new Error('Data inválida (AAAA-MM-DD).'); f.date = dt;
    const ty = str(input.type, 30, 'Tipo') || 'Notícia'; if (!NEWS_TYPES.includes(ty)) throw new Error('Tipo de notícia inválido.'); f.type = ty;
    f.excerpt = str(input.excerpt, 400, 'Resumo', true);
    const ath = Array.isArray(input.athletes) ? input.athletes.map(String) : [];
    for (const a of ath) if (!ID_RE.test(a) || !existsSync(join(contentDir('atletas'), `${a}.md`))) throw new Error(`Atleta desconhecido: ${a}`);
    f.athletes = [...new Set(ath)].slice(0, 10);
    const sn = str(input.sourceName, 80, 'Fonte'); if (sn) f.sourceName = sn; else delete f.sourceName;
    const su = url(input.sourceUrl, 'Ligação da fonte'); if (su) f.sourceUrl = su; else delete f.sourceUrl;
    for (const [key, max, label] of [['titleEn', 160, 'Título (EN)'], ['excerptEn', 400, 'Resumo (EN)'], ['bodyEn', 8000, 'Texto (EN)']] as const) { const v = str(input[key], max, label); if (v) f[key] = v; else delete f[key]; }
  }
  f.published = !!input.published;
  if (typeof input.photo === 'string' && input.photo) {
    const m = input.photo.match(/^draft:(p-[a-f0-9]{10,16}\.webp)$/);
    const cur = base_pf(k, f);
    if (m) f[PF(k)] = input.photo; else if (input.photo !== cur) throw new Error('Fotografia inválida: carregue-a pelo painel.');
  } else if (!input.photo) delete f[PF(k)];
  delete f.archived;
  (f as any).__body = k === 'noticias' ? str(input.body, 12000, 'Texto (PT)') : '';
  return f;
}
const base_pf = (k: Kind, f: Record<string, any>) => f[PF(k)];

export function personView(k: Kind, id: string) {
  const pub = readPublished(k, id);
  const dr = readDraft(k, id);
  const f = dr?.front ?? pub?.front ?? {};
  const age = k === 'atletas' ? ageOf(f.birthDate) : null;
  return {
    id, name: f.name ?? f.title ?? id, position: f.position ?? f.role ?? (k === 'noticias' ? `${f.type ?? ''} · ${String(f.date ?? '').slice(0, 10)}` : ''), club: f.club ?? '', status: f.status ?? 'validar',
    published: f.published !== false && !f.archived, archived: !!f.archived, hasDraft: !!dr, isNew: !pub,
    minor: age != null && age < 18, hasPhoto: !!(f.photo ?? f.cover),
  };
}

export function photoPath(k: Kind, id: string): string | null {
  const dr = readDraft(k, id);
  const ph: string | undefined = dr?.front?.[PF(k)] ?? readPublished(k, id)?.front?.[PF(k)];
  if (!ph) return null;
  const d = String(ph).match(/^draft:(p-[a-f0-9]{10,16}\.webp)$/);
  if (d) { const p = join(personPhotoDraftDir(), d[1]); return existsSync(p) ? p : null; }
  const p = resolve(contentDir(k), ph);
  const base = resolve(ROOT(), 'src/assets') + sep;
  return p.startsWith(base) && existsSync(p) ? p : null;
}

export function saveDraft(k: Kind, id: string, input: any): PersonDraft {
  if (!ID_RE.test(id)) throw new Error('Identificador inválido.');
  const pub = readPublished(k, id);
  const prevDraft = readDraft(k, id);
  const base = (prevDraft?.front ?? pub?.front ?? {}) as Record<string, any>;
  const v: any = validatePerson(k, input, base, pub?.front ?? null);
  const body = v.__body; delete v.__body;
  const d: PersonDraft = { front: v, body, isNew: !pub, savedAt: new Date().toISOString() };
  mkdirSync(draftDir(k), { recursive: true });
  writeFileSync(dfile(k, id), JSON.stringify(d, null, 2));
  if (k === 'atletas') dropDraftPng(prevDraft?.front?.perfilPng);
  return d;
}
export function discardDraft(k: Kind, id: string) { if (!existsSync(dfile(k, id))) return; const png = k === 'atletas' ? readDraft(k, id)?.front?.perfilPng : null; rmSync(dfile(k, id)); dropDraftPng(png); }

export type PublishPlan = {
  front: Record<string, any>; body: string;
  /** imagens do rascunho a copiar para o site: nome no rascunho → caminho no repositório */
  photo?: { draft: string; path: string }; png?: { draft: string; path: string };
  /** PNG anterior deste atleta, a apagar (caminho no repositório) */
  removePng?: string;
};
/**
 * Regras de publicação de uma ficha, sem tocar em ficheiros. É a mesma função para a publicação individual e para o lote:
 * proteção de menores, imagens obrigatoriamente presentes, nomes finais das fotografias e PNG anterior a apagar.
 */
export function planPublication(k: Kind, id: string, d: { front: Record<string, any>; body: string }, published: Record<string, any> | null, opts: { confirmMinor?: boolean }, has: PersonFiles = LOCAL_FILES): { status: number; code?: string; error?: string; plan?: PublishPlan } {
  const front = { ...d.front };
  if (k === 'atletas') {
    const age = ageOf(front.birthDate);
    if (age != null && age < 18 && front.published !== false) {
      if (!(front.hideFields ?? []).includes('birthDate')) return { status: 409, code: 'minor-hide', error: 'Atleta menor: oculte a data de nascimento antes de publicar.' };
      if (!opts.confirmMinor) return { status: 409, code: 'minor-confirm', error: 'Atleta menor: é preciso confirmar a revisão legal / autorização do responsável.' };
    }
  }
  const plan: PublishPlan = { front, body: d.body };
  const pf = PF(k);
  const m = typeof front[pf] === 'string' ? front[pf].match(/^draft:(p-[a-f0-9]{10,16}\.webp)$/) : null;
  if (m) {
    if (!has.draftPhoto(m[1])) return { status: 409, error: 'Fotografia em falta no rascunho. Carregue-a de novo.' };
    plan.photo = { draft: m[1], path: `src/assets/uploads/${k}/${id}.webp` };
    front[pf] = `../../assets/uploads/${k}/${id}.webp`;
    if (k === 'atletas' || k === 'treinadores') front.semRecorte = true; // fotografia nova: o recorte antigo (sem fundo) deixa de se usar no perfil
  }
  if (k === 'atletas') {
    const old = perfilPub(published?.perfilPng);
    const mp = String(front.perfilPng ?? '').match(PNG_DRAFT_RE);
    if (mp) {
      if (!has.draftPng(mp[1])) return { status: 409, error: 'Foto de perfil (PNG) em falta no rascunho. Carrega-a de novo.' };
      plan.png = { draft: mp[1], path: `src/assets/uploads/perfil/${id}-${mp[2]}.png` };
      front.perfilPng = `../../assets/uploads/perfil/${id}-${mp[2]}.png`;
    }
    if (old && old !== perfilPub(front.perfilPng)) plan.removePng = `src/assets/uploads/perfil/${old.split(sep).pop()}`; // só o PNG anterior deste atleta (continua no histórico do GitHub)
  }
  return { status: 200, plan };
}

/** Publicação local: escreve o ficheiro do conteúdo (e a fotografia). Menores: exige ocultar a data de nascimento e confirmação explícita. */
export function publishDraft(k: Kind, id: string, opts: { confirmMinor?: boolean }) {
  const d = readDraft(k, id);
  if (!d) return { status: 409, error: 'Não há rascunho para publicar.' };
  const { plan, ...fail } = planPublication(k, id, d, readPublished(k, id)?.front ?? null, opts);
  if (!plan) return fail;
  const put = (from: string, path: string) => { const to = join(ROOT(), path); mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to); };
  if (plan.photo) put(join(personPhotoDraftDir(), plan.photo.draft), plan.photo.path);
  if (plan.png) put(join(perfilDraftDir(), plan.png.draft), plan.png.path);
  if (plan.removePng) rmSync(join(ROOT(), plan.removePng), { force: true });
  mkdirSync(contentDir(k), { recursive: true });
  writeFileSync(file(k, id), serialize(k, plan.front, plan.body));
  discardDraft(k, id);
  return { status: 200, ok: true };
}

/** Arquivar/restaurar: escreve diretamente `published`/`archived` no ficheiro (nunca apaga conteúdo). */
export function setArchived(k: Kind, id: string, archived: boolean) {
  const pub = readPublished(k, id);
  if (!pub) return false;
  const front = { ...pub.front, published: !archived };
  if (archived) front.archived = true; else delete front.archived;
  writeFileSync(file(k, id), serialize(k, front, pub.body));
  const dr = readDraft(k, id);
  if (dr) { dr.front.published = !archived; if (archived) dr.front.archived = true; else delete dr.front.archived; writeFileSync(dfile(k, id), JSON.stringify(dr, null, 2)); }
  return true;
}

/** Remover (Fase 08): fichas arquivadas, ou publicadas com confirmação explícita (`confirm: true`, pedida pelo painel depois de um aviso). Nada é apagado: o ficheiro e a fotografia vão para `src/content/_arquivo/removidos`, de onde se podem recuperar. */
export function removePerson(k: Kind, id: string, confirmed = false): { status: number; error?: string; ok?: boolean } {
  const pub = readPublished(k, id);
  if (!pub) return { status: 404, error: 'Esta ficha ainda não existe no repositório (descarta o rascunho em vez de remover).' };
  if (!confirmed && (pub.front.published !== false || pub.front.archived !== true)) return { status: 409, error: 'Arquiva primeiro ou confirma a remoção: só se removem fichas arquivadas sem confirmação explícita.' };
  const dest = join(ROOT(), 'src/content/_arquivo/removidos', k); mkdirSync(dest, { recursive: true });
  copyFileSync(file(k, id), join(dest, `${id}.${JSON_KIND(k) ? 'json' : 'md'}`));
  const ph = photoPath(k, id);
  if (ph && ph.startsWith(photoPubDir(k))) { const pd = join(dest, 'fotografias'); mkdirSync(pd, { recursive: true }); copyFileSync(ph, join(pd, ph.split(sep).pop()!)); }
  const png = k === 'atletas' ? perfilPub(pub.front.perfilPng) : null;
  if (png && existsSync(png)) { const pd = join(dest, 'fotografias'); mkdirSync(pd, { recursive: true }); copyFileSync(png, join(pd, png.split(sep).pop()!)); }
  rmSync(file(k, id)); discardDraft(k, id);
  if (png) rmSync(png, { force: true });
  if (ph && ph.startsWith(photoPubDir(k)) && existsSync(ph)) rmSync(ph);
  return { status: 200, ok: true };
}

/* ---------- Ordem dos atletas no site (src/data/ordem-atletas.json) ---------- */
const orderFile = () => join(ROOT(), 'src/data/ordem-atletas.json');
export function readOrder(): string[] { try { const o = JSON.parse(readFileSync(orderFile(), 'utf8')).ordem; return Array.isArray(o) ? o.filter((x: unknown): x is string => typeof x === 'string' && ID_RE.test(x)) : []; } catch { return []; } }
/** Atletas publicados, pela ordem em que aparecem no site. */
export function orderView() {
  const items = listIds('atletas').flatMap((id) => { const f = readPublished('atletas', id)?.front; return f && f.published !== false && !f.archived ? [{ id, name: String(f.name ?? id), order: Number(f.order ?? 100), featured: !!f.featured, position: String(f.position ?? ''), club: String(f.club ?? '') }] : []; });
  return sortAtletas(items, readOrder(), (x) => x).map(({ id, name, position, club }) => ({ id, name, position, club }));
}
export function publishOrder(input: any) {
  const ids: unknown[] = Array.isArray(input?.ordem) ? input.ordem : [];
  const known = new Set(orderView().map((x) => x.id));
  if (!ids.length || ids.some((x) => typeof x !== 'string' || !known.has(x)) || new Set(ids).size !== ids.length) throw new Error('A lista de atletas mudou entretanto: recarrega a página e ordena de novo.');
  // atletas publicados que não vieram na lista (ex.: acrescentados noutro separador) ficam no fim, sem se perderem
  const ordem = [...(ids as string[]), ...orderView().map((x) => x.id).filter((id) => !ids.includes(id))];
  mkdirSync(join(ROOT(), 'src/data'), { recursive: true });
  let rest: Record<string, unknown> = {}; try { rest = JSON.parse(readFileSync(orderFile(), 'utf8')); } catch { /* ficheiro ainda não existe */ } // conserva a lista «alas»
  writeFileSync(orderFile(), JSON.stringify({ ...rest, ordem }, null, 2) + '\n');
  return ordem;
}
