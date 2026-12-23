import { pick } from './helpers';
import { test, expect, type Page } from '@playwright/test';
import { existsSync, rmSync, readFileSync } from 'node:fs';

const A = 'atleta-anton-fisun', B = 'atleta-arnas-voitinovicius', C = 'treinador-antonio-oliveira';
const files = (id: string) => [`.wc-data/drafts/${id}.json`, `src/content/visual/${id}.json`];
test.afterEach(() => { for (const id of [A, B, C]) for (const f of files(id)) if (existsSync(f)) rmSync(f); });
test.describe.configure({ mode: 'serial' });

async function go(page: Page, id: string) {
  if (!page.url().includes('/admin')) await page.goto('/admin/#/editor');
  await page.waitForSelector('#page', { timeout: 30_000 });
  await page.selectOption('#page', id);
  const f = page.frameLocator('#frame');
  await expect(f.locator('[data-wc-id="hero.image"] img').first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(900);
  return f;
}
const pos = (f: any) => f.locator('[data-wc-id="hero.image"] img').first().evaluate((e: HTMLElement) => { const s = getComputedStyle(e); return `${s.objectPosition}|${s.scale}|${s.maskImage}`; });
const prop = (page: Page, k: string) => page.locator(`#props input[type=number][data-p="${k}"]`);

test('ajustar a fotografia do atleta A não altera B nem o treinador C', async ({ page }) => {
  let f = await go(page, B); const b0 = await pos(f);
  f = await go(page, C); const c0 = await pos(f);
  f = await go(page, A); const a0 = await pos(f);
  await pick(page, 'image', 'hero.image');
  await prop(page, 'focusX').fill('12'); await prop(page, 'focusX').dispatchEvent('change');
  await prop(page, 'zoom').fill('140'); await prop(page, 'zoom').dispatchEvent('change');
  await expect.poll(() => pos(f)).toContain('|1.4|');
  expect(await pos(f)).not.toBe(a0);
  const a1 = await pos(f);
  await page.locator('#save, [data-save], button:has-text("Guardar")').first().click(); await page.waitForTimeout(800);
  f = await go(page, B); await expect.poll(() => pos(f)).toBe(b0);
  f = await go(page, C); await expect.poll(() => pos(f)).toBe(c0);
  f = await go(page, A); await expect.poll(() => pos(f)).toBe(a1);
  await page.reload(); f = await go(page, A); await expect.poll(() => pos(f)).toBe(a1);
  f = await go(page, B); await expect.poll(() => pos(f)).toBe(b0);
});

const draftOf = (id: string) => JSON.parse(readFileSync(`.wc-data/drafts/${id}.json`, 'utf8'));

test('remover e restaurar imagem: só no rascunho, sem afetar outras páginas, com confirmação', async ({ page }) => {
  let f = await go(page, A);
  await pick(page, 'image', 'hero.image');
  await page.locator('#imgremove').click();
  await expect(page.locator('#imgconfirm')).toBeVisible();
  await page.locator('#imgno').click(); await expect(page.locator('#imgconfirm')).toBeHidden();
  await page.locator('#imgremove').click(); await page.locator('#imgyes').click();
  await expect(page.locator('#imgrestore')).toBeVisible();
  await expect(page.locator('#imgpick')).toContainText('Adicionar imagem');
  await page.locator('button:has-text("Guardar")').first().click(); await page.waitForTimeout(800);
  expect(draftOf(A).removedImages).toEqual(['hero.image']);
  f = await go(page, B);
  await expect(f.locator('[data-wc-id="hero.image"] img').first()).toBeVisible();
  f = await go(page, A);
  await pick(page, 'image', 'hero.image');
  await page.locator('#imgrestore').click();
  await page.locator('button:has-text("Guardar")').first().click(); await page.waitForTimeout(800);
  expect(draftOf(A).removedImages).toBeUndefined();
  await expect(f.locator('[data-wc-id="hero.image"] img').first()).toBeVisible();
});

test('o servidor recusa um rascunho que pertence a outra página', async ({ page }) => {
  await page.goto('/admin/#/editor');
  const r = await page.evaluate(async ([a, b]) => (await fetch(`/__wc/api/visual/${a}/draft`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version: 1, page: b, texts: {}, styles: { 'hero.image': { desktop: { zoom: 150 } } }, images: {}, lists: {} }) })).status, [A, B]);
  expect(r).toBe(409);
  expect(existsSync(`.wc-data/drafts/${A}.json`)).toBe(false);
});

test('mexer só no foco horizontal mantém o enquadramento vertical original (recorte com base em baixo)', async ({ page }) => {
  const f = await go(page, B);
  const before = await f.locator('[data-wc-id="hero.image"] img').first().evaluate((e) => getComputedStyle(e).objectPosition);
  await pick(page, 'image', 'hero.image');
  await prop(page, 'focusX').fill('30'); await prop(page, 'focusX').dispatchEvent('change');
  await expect.poll(() => f.locator('[data-wc-id="hero.image"] img').first().evaluate((e) => getComputedStyle(e).objectPosition)).toContain('30%');
  const after = await f.locator('[data-wc-id="hero.image"] img').first().evaluate((e) => getComputedStyle(e).objectPosition);
  expect(after.split(' ')[1]).toBe(before.split(' ')[1]);
});

test('Home: cada fotografia do topo ajusta-se sozinha e fica parada no editor', async ({ page }) => {
  rmSync('.wc-data/drafts/home.json', { force: true });
  await page.goto('/admin/#/editor');
  await page.waitForSelector('#page', { timeout: 30_000 });
  await page.selectOption('#page', 'home');
  const f = page.frameLocator('#frame');
  const pics = f.locator('.hero-slides picture');
  await expect(pics.first()).toHaveClass(/is-active/, { timeout: 30_000 });
  await page.waitForTimeout(900);
  const op = (n: number) => pics.nth(n).locator('img').evaluate((e: HTMLElement) => { const s = getComputedStyle(e); return `${s.getPropertyValue('--hx')}/${s.getPropertyValue('--hy')}|${s.getPropertyValue('--hz')}`; });
  const b1 = await op(1);
  // clicar na fotografia seleciona a que está visível (a inicial) e não a última
  await f.locator('.hero-slides').click({ position: { x: 300, y: 200 }, force: true });
  await expect(page.locator('#props h2, .pop-head h2').first()).toContainText('Miguel Patrício');
  await prop(page, 'focusX').fill('10'); await prop(page, 'focusX').dispatchEvent('change');
  await prop(page, 'zoom').fill('150'); await prop(page, 'zoom').dispatchEvent('change');
  await expect.poll(() => op(0)).toContain('|1.5');
  expect(await op(1)).toBe(b1);
  // parada: passados 7 s a fotografia continua a ser a 1.ª
  await page.waitForTimeout(7500);
  await expect(pics.nth(0)).toHaveClass(/is-active/);
  // miniatura 3: passa a editar só a 3.ª
  await page.locator('.slides .slide').nth(2).click();
  await expect(pics.nth(2)).toHaveClass(/is-active/);
  await expect(page.locator('.pop-head h2').first()).toContainText('Fotografia 2 do topo');
  const c2 = await op(2);
  await page.locator('button:has-text("Guardar")').first().click(); await page.waitForTimeout(800);
  const st = draftOf('home').styles;
  expect(st['hero.image.7'].desktop.focusX).toBe(10); expect(st['hero.image.1']).toBeUndefined();
  expect(await op(2)).toBe(c2);
  rmSync('.wc-data/drafts/home.json', { force: true });
});
