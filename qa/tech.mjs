import { chromium } from 'playwright';
const b = await chromium.launch();
for (const [w,h,touch] of [[1440,900,false],[390,800,true]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  const p = await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
  const m = p.locator('[data-talent-map]'); await m.scrollIntoViewIfNeeded(); await p.waitForTimeout(1800);
  const t = p.locator('.tech-area');
  if (touch) await t.tap(); else await t.hover();
  await p.waitForTimeout(1200);
  console.log(w, await m.getAttribute('data-active'), await t.getAttribute('aria-pressed'), await p.locator('#talent-tec').isVisible(), errs);
  await p.screenshot({ path: `qa/screens/roster/map-tech-${w}.png` });
  // keyboard
  await p.locator('.pitch-zone').last().focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  console.log('kbd', await p.evaluate(()=>document.activeElement?.dataset.zone), await m.getAttribute('data-active'));
  await ctx.close();
}
await b.close();
