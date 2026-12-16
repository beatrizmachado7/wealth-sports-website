// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import wealthControl from './wc/astro-integration.mjs';

/** Gera dist/_redirects (301) a partir dos URLs antigos do WordPress. */
function legacyRedirects() {
  return {
    name: 'wealth-legacy-redirects',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const out = fileURLToPath(dir);
        const lines = [
          '# Gerado automaticamente — redirecionamentos 301 do site WordPress anterior',
          '/agentes/            /equipa/        301',
          '/agentes             /equipa/        301',
          '/politica-privacidade/  /privacidade/  301',
          '/politica-privacidade   /privacidade/  301',
          '/politica-de-cookies/   /cookies/      301',
          '/politica-de-cookies    /cookies/      301',
          '/404-2/              /               301',
          '/atleta/             /atletas/       301',
          '/wp-sitemap.xml      /sitemap-index.xml 301',
          '/feed/*              /noticias/      301',
          '/wp-admin/*          /admin/         302',
          '/wp-login.php        /admin/         302',
          '/creditos/           /               301',
          '/en/credits/         /en/            301',
        ];
        const base = 'src/content/atletas';
        for (const f of readdirSync(base)) {
          const src = readFileSync(`${base}/${f}`, 'utf8');
          const legacy = src.match(/^legacyUrl:\s*"?([^"\n]+)"?/m)?.[1];
          const published = !/^published:\s*false/m.test(src);
          const slug = f.replace(/\.md$/, '');
          if (legacy) {
            const target = published ? `/atletas/${slug}/` : '/atletas/';
            lines.push(`${legacy.padEnd(60)} ${target} 301`);
            lines.push(`${legacy.replace(/\/$/, '').padEnd(60)} ${target} 301`);
          }
        }
        const gone = JSON.parse(readFileSync('src/data/retirados.json', 'utf8')).atletas;
        for (const g of gone) {
          for (const from of [`/atletas/${g.slug}/`, `/atletas/${g.slug}`, `/en/athletes/${g.slug}/`, `/en/athletes/${g.slug}`, ...(g.legacy ?? []), ...(g.legacy ?? []).map((l) => l.replace(/\/$/, ''))]) {
            lines.push(`${from.padEnd(60)} ${from.startsWith('/en/') ? '/en/athletes/' : '/atletas/'} 301`);
          }
        }
        lines.push('/en/*                /en/404/        404');
        writeFileSync(`${out}/_redirects`, lines.join('\n') + '\n');
      },
    },
  };
}

export default defineConfig({
  site: process.env.SITE_URL || 'https://wealthsports.pt',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  // Miniaturas do YouTube descarregadas e otimizadas no build (sem pedidos ao Google no browser)
  image: { domains: ['i.ytimg.com'] },
  devToolbar: { enabled: false },
  integrations: [
    sitemap({ filter: (page) => !page.includes('/admin') && !page.includes('/obrigado') && !page.includes('/thank-you') && !page.includes('/404') }),
    legacyRedirects(),
    wealthControl(),
  ],
});
