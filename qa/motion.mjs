// node qa/motion.mjs <url> <largura> <pasta> : fotogramas da entrada do hero + estado após scroll
import { chromium } from 'playwright';
const [url, w = '1440', out = '/tmp'] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: +w, height: +w < 800 ? 800 : 900 }, reducedMotion: 'no-preference', isMobile: +w < 800, hasTouch: +w < 800 });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(url, { waitUntil: 'domcontentloaded' });
for (const t of [150, 450, 800, 1600]) { await p.waitForTimeout(t === 150 ? 150 : t - [150, 450, 800, 1600][[150, 450, 800, 1600].indexOf(t) - 1]); await p.screenshot({ path: `${out}/hero-${w}-${t}.png` }); }
// scroll completo para disparar revelações e depois verificar que nada ficou escondido
await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { scrollTo(0, y); await new Promise(r => setTimeout(r, 80)); } });
await p.waitForTimeout(1500);
const hidden = await p.evaluate(() => [...document.querySelectorAll('[data-reveal],[data-stagger]')].filter(e => !e.classList.contains('is-visible')).map(e => e.className));
const heroOk = await p.evaluate(() => getComputedStyle(document.querySelector('.hero-title .ln')).transform);
console.log('não revelados:', hidden.length, hidden.slice(0, 5), 'hero transform:', heroOk, 'fallback:', await p.evaluate(() => document.documentElement.className), errs.join(' | '));
await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(500);
await b.close();
