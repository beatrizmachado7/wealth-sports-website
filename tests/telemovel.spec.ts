import { test, expect, devices, type Page } from '@playwright/test';

const PAGES = ['/', '/en/', '/atletas/', '/atletas/miguel-patricio/', '/sobre/', '/servicos/', '/equipa/', '/noticias/', '/noticias/miguel-patricio-primeiro-golo-primeira-liga/', '/contactos/', '/privacidade/', '/en/contact/'];
const ctx = (n: string) => { const { defaultBrowserType, ...d } = devices[n] as any; void defaultBrowserType; return d; };
/** altura e largura onde o toque é mesmo recebido pelo elemento (inclui a margem invisível à volta) */
const alvo = (page: Page) => page.evaluate(() => {
  const bad: string[] = [];
  for (const e of document.querySelectorAll<HTMLElement>('.site-header a,.site-header button,.site-footer a,.text-link,.pv-more,.pv-links a,.pv-return,.pv-see,.marquee-toggle,.filter-btn,.closing-cta a,.contact-details a,.athlete-tools button')) {
    const s = getComputedStyle(e); if (s.visibility === 'hidden' || !e.offsetParent) continue; e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' as ScrollBehavior }); const r = e.getBoundingClientRect(); if (!r.width) continue;
    const x = r.left + r.width / 2, y = r.top + r.height / 2; if (y < 0 || y > innerHeight) continue; let up = 0, dn = 0; const mine = (yy: number) => { const t = document.elementFromPoint(x, yy); return !!t && (t === e || e.contains(t)); };
    if (!mine(y)) continue; while (up < 30 && mine(y - up - 1)) up++; while (dn < 30 && mine(y + dn + 1)) dn++; if (up + dn + 1 < 34) bad.push(`${e.className || e.tagName} «${e.textContent!.trim().slice(0, 24)}» ${up + dn + 1}px`);
  }
  return bad;
});

for (const dev of ['iPhone SE', 'iPhone 15', 'iPhone 15 Pro Max', 'iPhone 15 landscape', 'Pixel 7', 'Galaxy S9+', 'Pixel 7 landscape', 'iPad Mini'])
  test(`${dev}: todas as páginas sem scroll lateral, campos sem zoom automático, cabeçalho normal e botões fáceis de tocar`, async ({ browser }) => {
    test.setTimeout(180_000); const c = await browser.newContext({ ...ctx(dev), reducedMotion: 'reduce' }); const page = await c.newPage(); const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message));
    for (const u of PAGES) {
      await page.goto('http://localhost:4321' + u); await page.evaluate(() => document.fonts.ready);
      const m = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, head: document.querySelector('.site-header')!.getBoundingClientRect().height, fields: [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]),select,textarea')].map((e) => parseFloat(getComputedStyle(e).fontSize)), logo: [...document.querySelectorAll<HTMLImageElement>('.site-header img,.site-footer .brand img')].filter((i) => i.naturalWidth && i.offsetWidth).map((i) => Math.abs(i.offsetWidth / i.offsetHeight / (i.naturalWidth / i.naturalHeight) - 1)) }));
      expect(m.over, u).toBeLessThanOrEqual(0); expect(m.head, u).toBeLessThanOrEqual(90); for (const f of m.fields) expect(f, u).toBeGreaterThanOrEqual(16); for (const l of m.logo) expect(l, `${u} logótipo`).toBeLessThan(.03);
      expect(await alvo(page), u).toEqual([]);
    }
    expect(errs).toEqual([]); await c.close();
  });

for (const dev of ['iPhone 15', 'Pixel 7', 'iPhone 15 landscape'])
  test(`${dev}: menu, mapa, filtros, pesquisa, vídeo e formulário funcionam ao toque`, async ({ browser }) => {
    const c = await browser.newContext({ ...ctx(dev), reducedMotion: 'reduce' }); const page = await c.newPage(); const go = (u: string) => page.goto('http://localhost:4321' + u);
    await go('/'); await page.locator('#menu-toggle').tap(); const menu = page.locator('#mobile-menu'); await expect(menu).toBeVisible();
    const last = menu.locator('.mobile-menu-contact'); await last.scrollIntoViewIfNeeded(); const b = (await last.boundingBox())!; expect(b.y + b.height).toBeLessThanOrEqual(page.viewportSize()!.height); await last.tap(); await expect(page).toHaveURL(/contactos/);
    await go('/'); await page.locator('.pitch-zone[data-zone="LWB"]').tap(); await expect(page.locator('.talent-list:not([hidden]) .talent-list-title')).toHaveText('Ala Esquerdo');
    await go('/atletas/'); await page.locator('.filter-btn', { hasText: 'Alas' }).tap(); await expect(page.locator('.athlete-card:visible')).toHaveCount(4); await page.locator('.filter-btn', { hasText: 'Todos' }).tap();
    await expect(page.locator('#clear-search')).toBeHidden(); await page.locator('#athlete-search').fill('patricio'); await expect(page.locator('.athlete-card:visible')).toHaveCount(1); await page.locator('#clear-search').tap(); await expect(page.locator('#athlete-search')).toHaveValue('');
    await go('/atletas/miguel-patricio/'); await page.route(/vsports|youtube/, (r) => r.abort()); const [pop] = await Promise.all([c.waitForEvent('page'), page.locator('.pv-video').tap()]); expect(pop).toBeTruthy(); // no telemóvel abre a página do vídeo
    await go('/contactos/'); await page.locator('.contact-form button[type=submit]').tap(); await expect(page.locator('#contact-name')).toBeFocused(); await expect(page.locator('#contact-name')).toHaveAttribute('aria-invalid', 'true');
    await c.close();
  });

test('Cabeçalho: uma altura de 160 px gravada no painel deixa de criar a faixa preta', async () => {
  const { visualCss, validateState } = (await import('../wc/core/visual')) as any; const { SHELL } = await import('../wc/core/registry');
  const st = (h: number) => ({ version: 1, page: 'shell', texts: {}, styles: { 'shell.header': { mobile: { height: h } } }, images: {}, lists: {} });
  expect(visualCss(st(160), SHELL.registry)).not.toContain('160px'); expect(visualCss(st(80), SHELL.registry)).toContain('80px'); void validateState;
});

for (const dev of ['iPhone SE', 'iPhone 15', 'Pixel 7', 'Galaxy S9+'])
  test(`${dev}: pesquisa e ordenação dos atletas com o texto inteiro`, async ({ browser }) => {
    const c = await browser.newContext(ctx(dev)); const page = await c.newPage(); await page.goto('http://localhost:4321/atletas/'); await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => { const w = (e: Element, t: string) => { const s = getComputedStyle(e), x = document.createElement('canvas').getContext('2d')!; x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - x.measureText(t).width; }; const s = document.querySelector<HTMLSelectElement>('#athlete-sort')!, i = document.querySelector<HTMLInputElement>('#athlete-search')!; return [...[...s.options].map((o) => w(s, o.text)), w(i, i.placeholder)]; });
    for (const f of r) expect(f).toBeGreaterThan(4); await c.close();
  });
