import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import fs from 'node:fs'; import path from 'node:path';
const BASE = 'http://localhost:4321';
const walk = (d, out = []) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { if (['_astro', 'admin', 'fonts'].includes(f.name)) continue; walk(p, out); } else if (f.name.endsWith('.html')) out.push(p); } return out; };
const routes = walk('dist').map((f) => '/' + path.relative('dist', f).replace(/index\.html$/, '').replace(/\.html$/, '')).sort();
const VPS = [320, 360, 390, 430, 768, 1024, 1440, 1920];
const b = await chromium.launch(); const res = []; const hosts = new Set();
for (const r of routes) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
  const o = { route: r, console: [], pageerrors: [], failed: [], overflow: {}, };
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) o.console.push(`${m.type()}: ${m.text().slice(0, 200)}`); });
  p.on('pageerror', (e) => o.pageerrors.push(e.message.slice(0, 200)));
  p.on('request', (q) => { try { const h = new URL(q.url()).host; if (h !== 'localhost:4321') hosts.add(h); } catch {} }); p.on('requestfailed', (q) => o.failed.push(`${q.url().slice(0, 140)} ${q.failure()?.errorText}`));
  p.on('response', (rs) => { if (rs.status() >= 400 && !rs.url().endsWith(r)) o.failed.push(`${rs.status()} ${rs.url().slice(0, 140)}`); });
  const rs = await p.goto(BASE + r, { waitUntil: 'networkidle' }).catch((e) => ({ status: () => 0, err: e.message }));
  o.status = rs.status();
  await p.waitForTimeout(300);
  Object.assign(o, await p.evaluate(async () => {
    await document.fonts.ready;
    const imgs = [...document.images]; const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).map((i) => i.currentSrc.slice(-80));
    const noAlt = imgs.filter((i) => !i.hasAttribute('alt')).length;
    const meta = (s, a = 'content') => document.querySelector(s)?.getAttribute(a) || '';
    const fonts = [...document.fonts].filter((f) => f.status !== 'loaded' && f.status !== 'unloaded').map((f) => f.family + ':' + f.status);
    const links = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')).filter((h) => h.startsWith('/') && !h.startsWith('//'));
    const ext = [...document.querySelectorAll('a[href^="http"]')].map((a) => a.href);
    const hs = [...document.querySelectorAll('h1,h2,h3,h4')].map((h) => +h.tagName[1]); let skips = 0; for (let i = 1; i < hs.length; i++) if (hs[i] - hs[i - 1] > 1) skips++;
    return { title: document.title, desc: meta('meta[name=description]'), canonical: meta('link[rel=canonical]', 'href'), robots: meta('meta[name=robots]'), ogImage: meta('meta[property="og:image"]'), ogTitle: meta('meta[property="og:title"]'), twitter: meta('meta[name="twitter:card"]'), hreflang: [...document.querySelectorAll('link[rel=alternate][hreflang]')].map((l) => l.hreflang + '=' + l.getAttribute('href')), lang: document.documentElement.lang, jsonld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => { try { const j = JSON.parse(s.textContent); return (Array.isArray(j) ? j : [j]).map((x) => x['@type']).join(','); } catch { return 'INVALID'; } }), h1: document.querySelectorAll('h1').length, headingSkips: skips, broken, noAlt, unloadedFonts: fonts, links: [...new Set(links)], ext: [...new Set(ext)], mainCount: document.querySelectorAll('main').length };
  }));
  for (const w of VPS) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(80); o.overflow[w] = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); }
  await p.setViewportSize({ width: 1440, height: 900 });
  try { const a = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze(); o.axe = a.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes[0]?.target?.join(' ').slice(0, 100) })); } catch (e) { o.axe = [{ id: 'axe-error', n: 0, sample: e.message.slice(0, 80) }]; }
  res.push(o); await ctx.close();
}
await b.close();
fs.writeFileSync('docs/qa/phase-01-2a/reports/crawl-after.json', JSON.stringify(res, null, 1));
console.log('routes', res.length, 'hosts externos:', [...hosts]);
