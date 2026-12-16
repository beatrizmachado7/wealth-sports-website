import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
const b = await chromium.launch();
for (const w of [1440, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  for (const u of ['/', '/en/', '/contactos/', '/atletas/', '/atletas/miguel-patricio/', '/treinadores/antonio-oliveira/', '/atletas/anton-fisun/']) {
    await p.goto('http://localhost:4321' + u, { waitUntil: 'networkidle' });
    if (u === '/') { await p.locator(w < 800 ? '.pitch-zone' : '.pitch-zone').first().click(); }
    const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa']).analyze();
    console.log(w, u, r.violations.map(v => `${v.id}(${v.nodes.length}): ${v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | ')}`).join('\n   ') || 'ok');
  }
  await ctx.close();
}
await b.close();
