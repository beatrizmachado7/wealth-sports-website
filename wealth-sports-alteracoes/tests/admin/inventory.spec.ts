import { test, expect } from '@playwright/test';
import { PAGES, SHELL } from '../../wc/core/registry';

/** Inventário real: para cada página e idioma, cada elemento registado existe no website e abre a edição ao clicar. */
const IDS = Object.keys(PAGES);
for (const lang of ['pt', 'en'] as const) {
  for (const id of IDS) {
    test(`inventário ${id} (${lang}): textos, secções e fotografias registados existem na página`, async ({ page, request }) => {
      const def = PAGES[id];
      const res = await request.get(def.route[lang] + '?wc-edit=1'); expect(res.status()).toBe(200);
      const html = await res.text();
      const missing: string[] = [];
      const reg = def.registry;
      for (const t of [...reg.texts, ...SHELL.registry.texts]) if (!html.includes(`data-wc-field="${t.id}"`)) missing.push('texto ' + t.id);
      for (const s of [...reg.sections, ...SHELL.registry.sections]) if (!html.includes(`data-wc-id="${s.id}"`)) missing.push('secção ' + s.id);
      for (const i of reg.images) if (!html.includes(`data-wc-id="${i.id}"`)) missing.push('imagem ' + i.id);
      for (const l of [...(reg.links ?? []), ...(SHELL.registry.links ?? [])]) if (!html.includes(`data-wc-link="${l.id}"`)) missing.push('ligação ' + l.id);
      // «chamada final» só existe nas páginas que a mostram;  «Parceiros» precisa de parceiros publicados com logótipo; «sem notícias» só quando não há notícias
      const cond = (m: string) => /shell\.closing\.cta/.test(m) || /shell\.closing/.test(m) && !html.includes('class="closing-cta') || /partners/.test(m) && id === 'home' || /empty\./.test(m) && id === 'news';
      expect(missing.filter((m) => !cond(m)), `elementos registados que não aparecem em ${def.route[lang]}`).toEqual([]);
    });
  }
}

test.afterAll(async () => { await new Promise((r) => setTimeout(r, 2000)); });
test('cada rede social e cada texto do rodapé abre a edição por clique (computador)', async ({ page }) => {
  await page.goto('/admin/#/editor');
  const f = page.frameLocator('#frame');
  await expect(f.locator('[data-wc-id="hero"]')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(900);
  for (const id of ['instagram', 'youtube', 'facebook', 'linkedin']) {
    await f.locator(`#footer .footer-social a[data-wc-social="${id}"]`).click();
    await expect(page.getByRole('dialog', { name: 'Editar rede social' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Editar rede social' })).toBeHidden();
  }
  for (const id of ['shell.footer.tagline', 'shell.footer.explore', 'shell.footer.contact', 'shell.footer.presence', 'shell.cta.label', 'shell.nav.athletes.label']) {
    await f.locator(`[data-wc-field="${id}"]`).click();
    await expect(f.locator(`[data-wc-field="${id}"]`)).toHaveAttribute('contenteditable', /.+/);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); // 1.º Esc termina o texto, 2.º fecha o painel que podia tapar o elemento seguinte
  }
});

test('mapa de talentos: o texto das etiquetas ao passar o cursor continua na vertical (sem rotação)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const tm = page.locator('#talent, [data-wc-id="talent"]').first(); await tm.scrollIntoViewIfNeeded();
  const cards = page.locator('[data-wc-id="talent"] .tm-card, [data-wc-id="talent"] .tm-name, [data-wc-id="talent"] .athlete-card'); 
  const n = await cards.count(); expect(n).toBeGreaterThan(0);
  await cards.first().hover(); await page.waitForTimeout(500);
  const rot = await page.locator('[data-wc-id="talent"] :is(.tm-name,.tm-card h3,.card-text h3)').first().evaluate((e) => { let el: Element | null = e; const out: string[] = []; while (el && el !== document.body) { const t = getComputedStyle(el).transform; if (t && t !== 'none') out.push(t); el = el.parentElement; } return out; });
  for (const t of rot) { const m = t.match(/matrix\(([^)]+)\)/); if (m) { const [a, b] = m[1].split(',').map(Number); expect(Math.abs(Math.atan2(b, a)) * 180 / Math.PI).toBeLessThan(1); } }
});

test('chamada final («A tua próxima jogada»): todos os textos abrem em edição e guardam no rascunho shell', async ({ page }) => {
  await page.goto('/admin/#/editor'); await page.locator('#page').selectOption('services');
  const f = page.frameLocator('#frame');
  await expect(f.locator('.page-hero')).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(900);
  for (const id of ['top', 'accent', 'contacts', 'phone', 'whatsapp', 'msg']) {
    const el = f.locator(`[data-wc-field="shell.closing.${id}"]`);
    await el.scrollIntoViewIfNeeded(); await el.click();
    await expect(el).toHaveAttribute('contenteditable', /.+/);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  }
});
