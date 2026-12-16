import { test, expect } from '@playwright/test';
import { PAGES } from '../../wc/core/registry';

/** Auditoria real: cada texto registado de cada página abre em edição com um clique no editor (sem painel a tapar). */
test.describe.configure({ mode: 'serial' });
for (const [pid, def] of Object.entries(PAGES)) {
  test(`clique em cada texto — ${pid}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/admin/#/editor');
    if (pid !== 'home') await page.locator('#page').selectOption(pid);
    const f = page.frameLocator('#frame');
    await expect(f.locator(pid === 'home' ? '[data-wc-id="hero"]' : '.page-hero')).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(1000);
    const bad: string[] = [];
    for (const t of def.registry.texts) {
      const el = f.locator(`[data-wc-field="${t.id}"]`).first();
      if (!(await el.count())) { if (!/^(empty\.|partners)/.test(t.id)) bad.push(`${t.id}: não existe`); continue; }
      try {
        await el.scrollIntoViewIfNeeded({ timeout: 3000 });
        await el.click({ timeout: 4000 });
        const ce = await el.getAttribute('contenteditable');
        if (!ce) bad.push(`${t.id}: clique não abriu edição`);
      } catch (e) { bad.push(`${t.id}: ${String((e as Error).message).split('\n')[0].slice(0, 120)}`); }
      await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    }
    expect(bad).toEqual([]);
  });
}
