import { test, expect } from '@playwright/test';

/* Mapa de Talentos: as legendas das posições não podem ficar espelhadas nem mudar de orientação ao passar o rato. */
const orient = (el: Element) => {
  const m = new DOMMatrixReadOnly(getComputedStyle(el).transform === 'none' ? 'matrix(1,0,0,1,0,0)' : getComputedStyle(el).transform);
  return { det: Math.round((m.a * m.d - m.b * m.c) * 100) / 100, wm: getComputedStyle(el).writingMode };
};

for (const path of ['/', '/en/']) {
  test(`Mapa de Talentos ${path}: legendas sem espelhar e estáveis ao passar o rato (computador)`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    const map = page.locator('.talent-map').first();
    await map.scrollIntoViewIfNeeded();
    const zones = page.locator('.pitch-zone');
    expect(await zones.count()).toBe(6);
    for (let i = 0; i < 6; i++) {
      const label = zones.nth(i).locator('.pitch-zone-label');
      const before = await label.evaluate(orient);
      expect(before.det, 'determinante positivo = não espelhado').toBe(1);
      await zones.nth(i).hover({ force: true });
      await page.waitForTimeout(450);
      expect(await label.evaluate(orient)).toEqual(before);
    }
  });
}

test('Mapa de Talentos no telemóvel: legendas na vertical (alas na horizontal) e sem espelho', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  const labels = page.locator('.pitch-zone-label');
  for (let i = 0; i < 6; i++) {
    const o = await labels.nth(i).evaluate(orient);
    expect(o.det).toBe(1);
    expect(o.wm).toBe((await labels.nth(i).textContent())!.trim().toLowerCase().startsWith('ala') ? 'horizontal-tb' : 'vertical-rl');
  }
});
