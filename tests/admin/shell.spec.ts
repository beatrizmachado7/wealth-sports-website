import { test, expect } from '@playwright/test';
import { MODULES, GROUPS } from '../../src/admin/modules';

test('a barra lateral tem a estrutura pedida, em português', async ({ page }) => {
  await page.goto('/admin/');
  await expect(page.locator('.group')).toHaveText([...GROUPS]);
  for (const m of MODULES) await expect(page.locator(`.nav[data-id="${m.id}"]`)).toContainText(m.label);
  expect(await page.locator('.nav').count()).toBe(15);
  await expect(page.locator('body')).not.toContainText(/analytics/i);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
});

test('a visão geral mostra números reais do conteúdo e nenhuma estatística inventada', async ({ page, request }) => {
  const api = await (await request.get('/__wc/api/overview')).json();
  await page.goto('/admin/');
  const cards = page.locator('.metric');
  await expect(cards).toHaveCount(7);
  await expect(page.locator('.metric', { hasText: 'Atletas ativos' }).locator('strong')).toHaveText(String(api.metrics.athletes));
  await expect(page.locator('.metric', { hasText: 'Treinadores ativos' }).locator('strong')).toHaveText(String(api.metrics.coaches));
  await expect(page.locator('.metric', { hasText: 'Notícias publicadas' }).locator('strong')).toHaveText(String(api.metrics.news));
  await expect(page.locator('.hero-cta')).toContainText('Editor do website');
  await expect(page.locator('body')).not.toContainText(/visitas|tráfego|sessões/i);
});

test('navegar entre módulos, recolher a barra e voltar', async ({ page }) => {
  await page.goto('/admin/');
  await page.locator('.nav[data-id="atletas"]').click();
  await expect(page.locator('#title')).toHaveText('Atletas');
  await expect(page.locator('#pe-rows')).toBeVisible();
  await page.locator('.nav[data-id="highlights"]').click();
  await expect(page.locator('#hl-owner')).toBeVisible();
  await page.locator('#collapse').click();
  await expect(page.locator('#shell')).toHaveClass(/collapsed/);
  await expect(page.locator('.lbl').first()).toBeHidden();
  await page.locator('#collapse').click();
  await expect(page.locator('.lbl').first()).toBeVisible();
});

test('no telemóvel o menu abre numa gaveta e não há scroll horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/');
  await expect(page.locator('aside')).not.toBeInViewport();
  await page.locator('#burger').click();
  await expect(page.locator('aside')).toBeInViewport();
  await page.locator('.nav[data-id="highlights"]').click();
  await expect(page.locator('#title')).toHaveText('Highlights');
  await expect(page.locator('aside')).not.toBeInViewport();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
