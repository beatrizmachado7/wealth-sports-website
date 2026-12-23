import { test, expect } from '@playwright/test';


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

/** cabeça de cada jogador em fração da fotografia original: [x0, x1, y0, y1] */
const CABECA: Record<number, number[]> = { 7: [.415, .52, .215, .345], 1: [.46, .63, .03, .2], 2: [.29, .44, .06, .21], 3: [.46, .58, .19, .32], 4: [.42, .54, .18, .3], 5: [.37, .59, .06, .29], 6: [.34, .52, .11, .27] };
for (const [w, h] of [[320, 640], [390, 844], [430, 932], [844, 390], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]] as const)
  test(`Topo da Homepage ${w}×${h}: as 7 fotografias com proporção original, sem ampliação, cabeça visível e sem texto por cima`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const url of ['/', '/en/']) {
      await page.goto(url); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200);
      const rs = await page.evaluate(async (C) => {
        const hero = document.querySelector('.hero-slides')!.getBoundingClientRect(), txt = [...document.querySelectorAll('.hero h1 .ln, .hero-foot small')].map((e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }); const out = [];
        for (const p of document.querySelectorAll<HTMLElement>('.hero-slides picture')) {
          p.classList.add('is-ready'); const im = p.querySelector('img')!; im.loading = 'eager'; await im.decode(); const b = im.getBoundingClientRect(), n = +p.dataset.wcSlide!, [x0, x1, y0, y1] = C[n]; const o = new Image(); o.src = im.currentSrc; await o.decode();
          const f = { l: b.left + x0 * b.width, r: b.left + x1 * b.width, t: b.top + y0 * b.height, b: b.top + y1 * b.height };
          out.push({ n, prop: Math.abs(b.width / b.height - o.naturalWidth / o.naturalHeight), k: b.width / parseFloat(getComputedStyle(im).getPropertyValue('--mw')), zoom: b.height / hero.height, topo: b.top - hero.top, fundo: b.bottom - hero.bottom, dentro: f.l >= hero.left - 1 && f.r <= hero.right + 1 && f.t >= hero.top - 1 && f.b <= hero.bottom + 1, hit: txt.some((q) => q.left < f.r && q.right > f.l && q.top < f.b && q.bottom > f.t) });
        }
        return out;
      }, CABECA);
      expect(rs).toHaveLength(7);
      for (const r of rs) { const m = `fotografia ${r.n}`; expect(r.prop, m).toBeLessThan(.01); expect(r.k, m).toBeLessThanOrEqual(1.001); expect(r.zoom, m).toBeLessThanOrEqual(1.52); expect(r.topo, m).toBeLessThanOrEqual(1); expect(r.fundo, m).toBeGreaterThanOrEqual(-1); expect(r.dentro, m).toBe(true); expect(r.hit, m).toBe(false); }
    }
  });

test('Topo da Homepage: a animação não amplia as fotografias e a transição mantém-se', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' }); const page = await c.newPage(); await page.goto('http://localhost:4321/'); await page.waitForTimeout(1500);
  for (const y of [0, 200, 400]) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(120); const s = await page.evaluate(() => { const i = document.querySelector<HTMLImageElement>('.hero-slides picture img')!; return i.getBoundingClientRect().width / i.offsetWidth; }); expect(s).toBeCloseTo(1, 3); }
  expect(await page.locator('.hero-slides picture').first().evaluate((e) => getComputedStyle(e).transition)).toContain('opacity 1.6s'); await c.close();
});

test('A fotografia de jogo só existe no topo da Homepage', async ({ page }) => {
  for (const u of ['/atletas/miguel-patricio/', '/en/athletes/miguel-patricio/', '/atletas/', '/sobre/', '/noticias/']) { await page.goto(u); expect(await page.content()).not.toContain('hero-miguel-patricio'); }
});
