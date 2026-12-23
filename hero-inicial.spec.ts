import { test, expect } from '@playwright/test';

/** Rosto do Miguel na IMG_4955, em fração da imagem original. */
const ROSTO = { x0: .415, x1: .52, y0: .215, y1: .345 };

for (const url of ['/', '/en/'])
  test(`Topo da Homepage ${url}: a IMG_4955 é a única imagem visível desde o primeiro instante, em cada recarregamento`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' }); const page = await ctx.newPage();
    await page.addInitScript(() => { const seen: string[] = ((window as any).__seen = []); const tick = () => { document.querySelectorAll<HTMLElement>('.hero-slides picture').forEach((p) => { const c = getComputedStyle(p); if (c.display !== 'none' && +c.opacity > .01) { const id = p.dataset.wcId!; if (!seen.includes(id)) seen.push(id); } }); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    for (let i = 0; i < 4; i++) {
      if (i) await page.reload(); else await page.goto('http://localhost:4321' + url);
      await page.waitForTimeout(2500);
      expect(await page.evaluate(() => (window as any).__seen)).toEqual(['hero.image.7']);
      const im = page.locator('.hero-slides picture').first().locator('img'); expect(await im.evaluate((e: any) => e.currentSrc)).toContain('hero-miguel-patricio'); await expect(im).toHaveAttribute('loading', 'eager'); await expect(im).toHaveAttribute('fetchpriority', 'high');
    }
    // mesmo ritmo (6,5 s) e a seguir vem a que já era a primeira
    await page.waitForFunction(() => document.querySelector('.hero-slides picture.is-active')?.getAttribute('data-wc-id') === 'hero.image.1', null, { timeout: 7000 });
    // sair e voltar atrás: recomeça na inicial
    await page.goto('http://localhost:4321/sobre/'); await page.goBack(); await expect(page.locator('.hero-slides picture').first()).toHaveClass(/is-active/);
    await expect(page.locator('.hero-slides')).toHaveCount(1); await ctx.close();
  });

for (const [w, h] of [[320, 640], [375, 812], [390, 844], [430, 932], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]] as const)
  test(`Topo da Homepage ${w}×${h}: rosto visível, sem texto por cima e sem distorção`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const url of ['/', '/en/']) {
      await page.goto(url); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200);
      const r = await page.evaluate((R) => {
        const im = document.querySelector<HTMLImageElement>('.hero-slides picture img')!, c = getComputedStyle(im), b = im.getBoundingClientRect(), hero = document.querySelector('.hero')!.getBoundingClientRect(), head = document.querySelector('header')!.getBoundingClientRect();
        const z = b.width / im.offsetWidth, k = Math.max(b.width / im.naturalWidth, b.height / im.naturalHeight), [px, py] = c.objectPosition.split(' ').map((v) => parseFloat(v) / 100); void z;
        const ox = b.left + (b.width - im.naturalWidth * k) * px, oy = b.top + (b.height - im.naturalHeight * k) * py;
        const f = { l: ox + R.x0 * im.naturalWidth * k, r: ox + R.x1 * im.naturalWidth * k, t: oy + R.y0 * im.naturalHeight * k, b: oy + R.y1 * im.naturalHeight * k };
        const txt = [...document.querySelectorAll('.hero h1 .ln, .hero-foot small')].map((e) => { const g = document.createRange(); g.selectNodeContents(e); const q = g.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; });
        return { fit: c.objectFit, f, hero: [hero.left, Math.max(hero.top, head.bottom), hero.right, hero.bottom], hit: txt.some((q) => q[0] < f.r && q[2] > f.l && q[1] < f.b && q[3] > f.t) };
      }, ROSTO);
      expect(r.fit).toBe('cover'); expect(r.f.l).toBeGreaterThanOrEqual(r.hero[0]); expect(r.f.r).toBeLessThanOrEqual(r.hero[2]); expect(r.f.t).toBeGreaterThanOrEqual(r.hero[1]); expect(r.f.b).toBeLessThanOrEqual(r.hero[3]); expect(r.hit).toBe(false);
    }
  });

test('A fotografia de jogo só existe no topo da Homepage', async ({ page }) => {
  for (const u of ['/atletas/miguel-patricio/', '/en/athletes/miguel-patricio/', '/atletas/', '/sobre/', '/noticias/']) { await page.goto(u); expect(await page.content()).not.toContain('hero-miguel-patricio'); }
});
