import { test, expect } from '@playwright/test';

test('Homepage: Miguel Patrício é sempre a primeira fotografia; as outras 6 mantêm-se', async ({ page }) => {
  for (const url of ['/', '/en/']) {
    await page.goto(url); await page.reload();
    const pics = page.locator('.hero-slides picture');
    await expect(pics).toHaveCount(7);
    await expect(pics.first()).toHaveClass(/is-active/);
    await expect(pics.first()).toHaveAttribute('data-wc-id', 'hero.image.7');
    expect(await pics.first().locator('img').getAttribute('src')).toContain('hero-miguel-patricio');
    expect(await pics.evaluateAll((e) => e.slice(1).map((x) => (x as HTMLElement).dataset.wcId))).toEqual([1, 2, 3, 4, 5, 6].map((n) => `hero.image.${n}`));
  }
});

for (const w of [320, 375, 390, 430, 768]) for (const url of ['/', '/en/'])
  test(`Cidades numa só linha, centradas e sem cortes: ${w}px ${url}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 }); await page.goto(url); await page.evaluate(() => document.fonts.ready);
    const m = await page.locator('.hero-foot small').evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); const tops = new Set([...e.querySelectorAll('.nowrap')].map((x) => Math.round(x.getBoundingClientRect().top))); return { l: b.left, r: b.right, lines: tops.size, fs: parseFloat(getComputedStyle(e).fontSize), sw: document.documentElement.scrollWidth, t: e.textContent }; });
    expect(m.lines).toBe(1); expect(m.l).toBeGreaterThanOrEqual(10); expect(m.r).toBeLessThanOrEqual(w - 10);
    expect(Math.abs(m.l - (w - m.r))).toBeLessThan(4); expect(m.sw).toBeLessThanOrEqual(w); expect(m.fs).toBeGreaterThanOrEqual(9);
    expect(m.t).toContain(url === '/' ? 'Lisboa · Porto · Vilnius · São Paulo · Toronto' : 'Lisbon · Porto · Vilnius · São Paulo · Toronto');
    console.log(w, url, m.fs.toFixed(1));
  });

test('Atletas: Miguel Patrício em primeiro lugar, sem filtros', async ({ page }) => {
  for (const url of ['/atletas/', '/en/athletes/']) {
    await page.goto(url);
    const n = await page.locator('.athlete-card .tm-name').allTextContents();
    expect(n.slice(0, 4)).toEqual(['Miguel Patrício', 'Arnas Voitinovičius', 'Tiago Luís', 'Marlon Júnior']);
  }
});

for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 640]] as const)
  test(`Mapa de talentos: faixas Ala/Extremo de ponta a ponta e nada muda ao passar o rato (${w}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await page.goto('/');
    const map = page.locator('[data-talent-map]'); await page.locator('.pitch-wrap').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 200)); await page.waitForTimeout(400);
    await expect(page.locator('.pitch-zone')).toHaveCount(6);
    const wide = page.locator('.pitch-zone[data-zone="Ala/Extremo"]'); await expect(wide).toHaveCount(2); await expect(wide).toHaveText(['ALA/EXTREMO', 'ALA/EXTREMO']);
    const [L, R, P] = [(await wide.nth(0).boundingBox())!, (await wide.nth(1).boundingBox())!, (await page.locator('.pitch-zones').boundingBox())!];
    expect(Math.abs(L.y - P.y)).toBeLessThan(1); expect(Math.abs(R.y + R.height - P.y - P.height)).toBeLessThan(1);
    expect(L.width).toBeCloseTo(P.width, 0); expect(R.width).toBeCloseTo(P.width, 0); for (const n of [0, 1]) { const t = (await wide.nth(n).locator('.pitch-zone-label').boundingBox())!; expect(Math.abs(t.x + t.width / 2 - P.x - P.width / 2)).toBeLessThan(2); } expect(L.height).toBeGreaterThanOrEqual(24);
    // etiquetas sem sobreposição e dentro do campo
    const labs = await page.locator('.pitch-zone-label').evaluateAll((e) => e.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
    for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) { const [a, b] = [labs[i], labs[j]]; expect(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]).toBe(true); }
    const snap = () => map.evaluate((m) => JSON.stringify([m.getAttribute('data-active'), m.getBoundingClientRect().height, [...m.querySelectorAll('.pitch-zone,.talent-list:not([hidden]) .tm-card')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(Math.round); })]));
    // abre com o Miguel Patrício como primeiro jogador
    await expect(page.locator('.talent-list:not([hidden]) .tm-card .tm-name').first()).toHaveText('Miguel Patrício');
    const s0 = await snap();
    for (const k of ['Defesas', 'Ala/Extremo', 'Médios', 'Avançados']) { const b = page.locator(`.pitch-zone[data-zone="${k}"]`).last(); await b.hover({ position: { x: 14, y: k.startsWith('Ala') ? 8 : P.height / 2 } }); await page.waitForTimeout(120); expect(await snap()).toBe(s0); }
    await page.locator('.pitch-zone[data-zone="Avançados"]').focus(); expect(await snap()).toBe(s0);
    await page.locator('.pitch-zone[data-zone="Avançados"]').click(); await expect(map).toHaveAttribute('data-active', 'Avançados');
    await page.locator('.pitch-zone[data-zone="Médios"]').click({ position: { x: 20, y: P.height / 2 } });
    await expect(map).toHaveAttribute('data-active', 'Médios');
    const c = page.locator('.talent-list:not([hidden]) .tm-card'); await expect(c.first().locator('.tm-name')).toHaveText('Miguel Patrício');
    for (const n of [0, 1]) {
      await page.locator('.pitch-zone[data-zone="Avançados"]').click(); await expect(page.locator('.talent-list:not([hidden]) .tm-pos', { hasText: 'Extremo' })).toHaveCount(0);
      await wide.nth(n).click(); await expect(map).toHaveAttribute('data-active', 'Ala/Extremo'); await expect(page.locator('.pitch-zone[aria-pressed="true"]')).toHaveCount(2);
      await expect(page.locator('.talent-list:not([hidden]) .tm-name')).toHaveCount(4); await expect(page.locator('.talent-list:not([hidden]) .tm-pos', { hasText: 'Extremo' })).toHaveCount(4);
    }
    await page.locator('.pitch-zone[data-zone="Médios"]').click({ position: { x: 20, y: P.height / 2 } });
    await c.first().click(); await expect(page).toHaveURL(/miguel-patricio/);
  });

for (const w of [320, 360, 390, 768, 1024, 1440])
  test(`Mapa de talentos em EN a ${w}px: legendas sem se tocarem`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 }); await page.goto('/en/'); await page.evaluate(() => document.fonts.ready);
    const l = await page.locator('.pitch-zone-label').evaluateAll((e) => e.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })); expect(l).toHaveLength(6);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) expect(l[i][2] <= l[j][0] || l[j][2] <= l[i][0] || l[i][3] <= l[j][1] || l[j][3] <= l[i][1], `${i}/${j}`).toBe(true);
  });
