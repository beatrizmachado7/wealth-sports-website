// node qa/map.mjs <base> <largura> <pasta> : capturas do mapa antes/depois de interagir + verificação dos dados
import { chromium } from 'playwright';
const [base = 'http://localhost:4322', w = '1440', out = '/tmp'] = process.argv.slice(2);
const mobile = +w < 800;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: +w, height: mobile ? 800 : 900 }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'no-preference' });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
const sec = p.locator('.talent-section'); await sec.scrollIntoViewIfNeeded(); await p.waitForTimeout(900);
await sec.screenshot({ path: `${out}/map-${w}-0.png` });
const zones = ['Guarda-redes', 'Defesas', 'Médios', 'Avançados'];
for (const z of zones) {
  const btn = mobile ? p.locator(`.talent-control[data-zone="${z}"]`) : p.locator(`.pitch-zone[data-zone="${z}"]`);
  if (mobile) await btn.tap(); else await btn.hover();
  await p.waitForTimeout(700);
  const names = await p.locator(`.talent-list[data-zone="${z}"]:not([hidden]) .tl-name`).allInnerTexts();
  console.log(z, names.length, names.join(', '));
}
// persistência: com Médios ativo, mover o rato para a lista não desativa
if (!mobile) {
  await p.locator('.pitch-zone[data-zone="Médios"]').hover(); await p.waitForTimeout(500);
  await p.locator('.talent-list[data-zone="Médios"] li a').first().hover(); await p.waitForTimeout(400);
  console.log('persistência:', await p.locator('.talent-map').getAttribute('data-active'));
}
await sec.screenshot({ path: `${out}/map-${w}-1.png` });
console.log('overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), errs.join(' | '));
await b.close();
