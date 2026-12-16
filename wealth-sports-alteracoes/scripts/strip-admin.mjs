/**
 * O painel /admin/ NÃO pode ser publicado sem início de sessão (regra do projeto).
 * Depois do build removemos a página e os ficheiros que só ela usa, para que o site publicado não contenha o painel.
 * Para um build local com o painel (só testes): WC_KEEP_ADMIN=1 npm run build
 */
import { existsSync, readFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
if (process.env.WC_KEEP_ADMIN === '1') process.exit(0);
// Site do PAINEL (Netlify): o /admin/ fica, protegido pelo início de sessão (função wc). O site público nunca define esta variável.
if (process.env.PUBLIC_WC_ADMIN === '1') { console.log('[strip-admin] site do painel: /admin/ mantido (acesso só com início de sessão).'); process.exit(0); }
const dist = 'dist'; const page = join(dist, 'admin', 'index.html');
if (!existsSync(page)) process.exit(0);
const html = readFileSync(page, 'utf8');
const refs = [...html.matchAll(/\/_astro\/[\w.\-]+/g)].map((m) => m[0]);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const others = walk(dist).filter((f) => /\.(html|js|css)$/.test(f) && !f.includes(join(dist, 'admin')));
const text = others.map((f) => readFileSync(f, 'utf8')).join('\n');
rmSync(join(dist, 'admin'), { recursive: true, force: true });
let n = 0; for (const r of new Set(refs)) { const name = r.split('/').pop(); if (!text.includes(name)) { rmSync(join(dist, r), { force: true }); n++; } }
console.log(`[strip-admin] /admin/ removido do build (${n} ficheiros exclusivos do painel).`);
