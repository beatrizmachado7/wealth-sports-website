// node qa/peek.mjs <url> <largura> <saida.png> [y] [altura] [motion]
import { chromium } from 'playwright';
const [url, w = '1440', out = '/tmp/p.png', y = '0', h = '900', motion] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, reducedMotion: motion ? 'no-preference' : 'reduce', isMobile: +w < 800, hasTouch: +w < 800 });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(url, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
if (y.startsWith('#') || y.startsWith('.')) await p.evaluate((s) => document.querySelector(s)?.scrollIntoView(), y); else await p.evaluate((v) => window.scrollTo(0, +v), y);
await p.waitForTimeout(motion ? 1600 : 400);
await p.screenshot({ path: out });
const fonts = await p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight + ' ' + f.style));
console.log('fontes:', fonts.join(', '), errs.length ? 'ERROS ' + errs : '', 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await b.close();
