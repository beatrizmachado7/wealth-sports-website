// Capturas de QA: node qa/shots.mjs <pasta> [url-base] [páginas]
import { chromium } from 'playwright';
const out = process.argv[2] || 'qa/screens/tmp';
const base = process.argv[3] || 'http://localhost:4321';
const pages = (process.argv[4] || '/').split(',');
const widths = (process.env.W || '360,390,768,1024,1440,1920').split(',').map(Number);
import fs from 'node:fs'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
for (const w of widths) {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 800 ? 800 : 900 }, deviceScaleFactor: 1, reducedMotion: process.env.MOTION ? 'no-preference' : 'reduce', hasTouch: w < 800, isMobile: w < 800 });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  for (const path of pages) {
    await p.goto(base + path, { waitUntil: 'networkidle' });
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } window.scrollTo(0, 0); await new Promise(r => setTimeout(r, 600)); });
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const name = (path === '/' ? 'home' : path.replace(/\//g, '_').replace(/^_|_$/g, '')) + `-${w}.jpg`;
    await p.screenshot({ path: `${out}/${name}`, fullPage: true, type: 'jpeg', quality: 78 });
    console.log(name, 'overflow:', ov, errs.length ? 'ERROS: ' + errs.join(' | ') : '');
  }
  await ctx.close();
}
await b.close();
