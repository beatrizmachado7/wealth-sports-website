/** Área de trabalho do painel numa função serverless: cópia gravável do conteúdo publicado (/tmp) + rascunhos sincronizados com o Blobs. */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import type { Store } from './store.ts';
import type { FileChange } from './github.ts';

/** Pastas do repositório que o painel lê e escreve ao publicar. */
export const CONTENT_DIRS = ['src/content', 'src/data', 'src/assets/uploads', 'src/assets/clubs', 'public/media', 'public/parceiros', 'public/social', 'public/fonts/custom'];
const DRAFTS = '.wc-data';

const walk = (root: string, rel: string): string[] => { const abs = join(root, rel); if (!existsSync(abs)) return []; return readdirSync(abs, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(root, join(rel, e.name)) : [join(rel, e.name)])); };
const sha = (b: Buffer) => createHash('sha1').update(b).digest('hex');
const posix = (p: string) => p.split(sep).join('/');

export class Workspace {
  baseline = new Map<string, string>(); draftsSeen = new Map<string, string>(); draftVersion = '';
  constructor(public bundle: string, public root: string, public store: Store) {}

  /** Copia o conteúdo publicado do pacote da função para a área gravável (só uma vez por instância). */
  hydrateContent() {
    if (this.baseline.size) return;
    for (const d of CONTENT_DIRS) { const from = join(this.bundle, d); if (existsSync(from)) { mkdirSync(dirname(join(this.root, d)), { recursive: true }); cpSync(from, join(this.root, d), { recursive: true }); } }
    this.scan();
  }
  private scan() { this.baseline.clear(); for (const d of CONTENT_DIRS) for (const f of walk(this.root, d)) this.baseline.set(posix(f), sha(readFileSync(join(this.root, f)))); }

  /** Ficheiros publicados alterados desde a última sincronização. */
  changes(): FileChange[] {
    const now = new Map<string, string>(); const out: FileChange[] = [];
    for (const d of CONTENT_DIRS) for (const f of walk(this.root, d)) { const p = posix(f); const b = readFileSync(join(this.root, f)); const h = sha(b); now.set(p, h); if (this.baseline.get(p) !== h) out.push({ path: p, content: b }); }
    for (const p of this.baseline.keys()) if (!now.has(p)) out.push({ path: p, content: null });
    return out;
  }
  markCommitted() { this.scan(); }

  /** Traz os rascunhos do Blobs (se outra instância os alterou). */
  async pullDrafts() {
    const v = (await this.store.get('drafts:version')) ?? '0'; if (v === this.draftVersion) return; this.draftVersion = v;
    rmSync(join(this.root, DRAFTS), { recursive: true, force: true }); this.draftsSeen.clear();
    for (const k of await this.store.list('draft:')) { const rel = k.slice(6); const raw = await this.store.get(k); if (raw === null) continue; const b = Buffer.from(raw, 'base64'); const p = join(this.root, DRAFTS, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, b); this.draftsSeen.set(rel, sha(b)); }
  }
  /** Envia para o Blobs os rascunhos criados, alterados ou apagados nesta chamada. */
  async pushDrafts(): Promise<boolean> {
    const now = new Map<string, string>(); let changed = false;
    for (const f of walk(this.root, DRAFTS)) { const rel = posix(relative(DRAFTS, f)); const b = readFileSync(join(this.root, f)); const h = sha(b); now.set(rel, h); if (this.draftsSeen.get(rel) !== h) { await this.store.set(`draft:${rel}`, b.toString('base64')); changed = true; } }
    for (const rel of this.draftsSeen.keys()) if (!now.has(rel)) { await this.store.del(`draft:${rel}`); changed = true; }
    this.draftsSeen = now;
    if (changed) { this.draftVersion = String(Date.now()) + Math.random().toString(36).slice(2, 6); await this.store.set('drafts:version', this.draftVersion); }
    return changed;
  }
}
export const statSize = (p: string) => statSync(p).size;
