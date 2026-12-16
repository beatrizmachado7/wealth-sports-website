/** Leitura do conteúdo do repositório (fonte única). Sem dependências do Astro: serve o servidor de desenvolvimento e, mais tarde, a função Netlify. */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export type Record_ = Record<string, any> & { _id: string };

const root = process.env.WC_CONTENT_ROOT || process.cwd();

function frontmatter(src: string): Record<string, any> {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return m ? (parse(m[1]) ?? {}) : {};
}

export function readCollection(name: string): Record_[] {
  const dir = join(root, 'src/content', name);
  if (!existsSync(dir)) return [];
  const out: Record_[] = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (f.endsWith('.md')) out.push({ ...frontmatter(readFileSync(p, 'utf8')), _id: f.replace(/\.md$/, '') });
    else if (f.endsWith('.json')) out.push({ ...JSON.parse(readFileSync(p, 'utf8')), _id: f.replace(/\.json$/, '') });
  }
  return out;
}

export const isPublished = (r: Record_) => r.published !== false && !r.archived;
