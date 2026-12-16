import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion:'reduce' });
const p = await ctx.newPage();
await p.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
await p.locator('[data-talent-map]').scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
for (const z of ['Guarda-redes','Defesas','Médios','Avançados']) {
  await p.locator(`.pitch-zone[data-zone="${z}"]`).click(); await p.waitForTimeout(900);
  await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=500){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,40))}});
  await p.locator('[data-talent-map]').scrollIntoViewIfNeeded(); await p.waitForTimeout(600);
  await p.locator(`.talent-list[data-zone="${z}"]`).screenshot({ path: `qa/screens/roster/zone-${z}.png` });
}
await b.close();
