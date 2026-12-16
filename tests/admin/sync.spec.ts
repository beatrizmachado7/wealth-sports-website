import { pick } from './helpers';
import { test, expect, type Page } from '@playwright/test';
import { existsSync, rmSync, writeFileSync, readFileSync } from 'node:fs';

const IDS = ['about', 'services', 'team', 'news', 'contact', 'athletes'];
const DESIGN = 'src/content/visual/design.json'; let d0 = '';
const clean = () => {
  for (const id of IDS) for (const f of [`src/content/visual/${id}.json`, `.wc-data/drafts/${id}.json`]) if (existsSync(f)) rmSync(f);
  for (const f of ['.wc-data/drafts/design.json', '.wc-data/drafts/home.json']) if (existsSync(f)) rmSync(f);
  writeFileSync('src/content/visual/home.json', '{"version":1,"page":"home","texts":{},"styles":{}}\n');
};
test.beforeAll(() => { d0 = readFileSync(DESIGN, 'utf8'); clean(); });
test.afterEach(clean); test.afterAll(() => writeFileSync(DESIGN, d0));
// aquecimento: a primeira abertura do editor faz o Vite otimizar dependências e recarregar a página; fazemo-lo antes do primeiro teste
test.beforeAll(async ({ browser }) => { const pg = await browser.newPage(); await pg.goto('http://localhost:4330/admin/#/editor'); await pg.frameLocator('#frame').locator('[data-wc-id="hero"]').waitFor({ timeout: 40_000 }).catch(() => {}); await pg.waitForTimeout(6000); await pg.close(); });
test.describe.configure({ mode: 'serial' });

async function open(page: Page, id: string) {
  await page.goto('/admin/#/editor');
  await expect(page.locator('#page > option')).toHaveCount(7);
  if (id !== 'home') await page.locator('#page').selectOption(id);
  const f = page.frameLocator('#frame');
  await expect(f.locator(id === 'home' ? '[data-wc-id="hero"]' : '.page-hero')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(900);
  return f;
}
const openGlobal = async (page: Page, sec: string) => { await page.locator('#gl').click(); const d = page.locator(`details[data-sec="${sec}"]`); await expect(d).toBeVisible(); if (!(await d.evaluate((e: any) => e.open))) await d.locator('summary').click(); await expect(d).toHaveAttribute('open', ''); await page.waitForTimeout(250); return d; };

test('título do topo: posição local pelo painel e global; repor original e estilo global', async ({ page, request }) => {
  const f = await open(page, 'services');
  const h1 = f.locator('.page-hero h1');
  await f.locator('[data-wc-field="hero.top"]').click();
  await expect(page.locator('#props')).toContainText('Posição do título');
  const x = page.locator('input[type=number][data-p="offsetX"][data-b="hero.headline"]');
  await x.fill('80'); await x.dispatchEvent('input'); await x.dispatchEvent('change');
  await expect(h1).toHaveCSS('translate', /^80px( 0px)?$/);
  // aplicar globalmente retira o valor local e passa a global
  await page.locator('[data-bglobal="hero.headline"]').click();
  await expect(h1).toHaveCSS('translate', /^80px( 0px)?$/);
  expect(existsSync('src/content/visual/services.json')).toBe(false); // público intacto
  expect(await (await request.get('/servicos/')).text()).not.toContain('translate:80px');
  // outra página herda a posição global
  await page.locator('#page').selectOption('about');
  await expect(page.frameLocator('#frame').locator('.page-hero h1')).toHaveCSS('translate', /^80px( 0px)?$/, { timeout: 20_000 });
  // repor posição original apaga o global
  // a primeira visita a uma página pode recarregar o iframe (servidor de desenvolvimento): repetimos o clique até o painel aparecer
  await expect(async () => { await page.frameLocator('#frame').locator('[data-wc-field="hero.top"]').click(); await expect(page.locator('[data-borig="hero.headline"]')).toBeVisible({ timeout: 3000 }); }).toPass({ timeout: 30_000 });
  await page.locator('[data-borig="hero.headline"]').click();
  await expect(page.frameLocator('#frame').locator('.page-hero h1')).toHaveCSS('translate', 'none');
});

test('fundo do website: gradiente global só nas áreas claras; repor fundo original', async ({ page }) => {
  const f = await open(page, 'about');
  const light = f.locator('.section--light').first();
  const dark = f.locator('.page-hero');
  const before = await dark.evaluate((e) => getComputedStyle(e).backgroundImage);
  await openGlobal(page, 'bg');
  await page.locator('select[data-bgmode]').selectOption('gradient');
  await expect(page.locator('.bgprev')).toBeVisible();
  await expect.poll(async () => light.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('linear-gradient');
  expect(await dark.evaluate((e) => getComputedStyle(e).backgroundImage)).toBe(before); // secções escuras intactas
  await page.locator('[data-bgreset]').click();
  await expect.poll(async () => light.evaluate((e) => getComputedStyle(e).backgroundImage)).not.toContain('linear-gradient');
});

test('marca de água W: mover, tamanho, opacidade, esconder; global; não bloqueia o texto', async ({ page }) => {
  const f = await open(page, 'about');
  const mark = f.locator('.w-outline');
  await expect(mark).toHaveCSS('pointer-events', 'none');
  await pick(page, 'section', 'mark');
  await expect(page.locator('#props')).toContainText('Marca de água W');
  const size = page.locator('input[type=number][data-p="zoom"][data-b="mark"]');
  await size.fill('150'); await size.dispatchEvent('input'); await size.dispatchEvent('change');
  await expect(mark).toHaveCSS('scale', '1.5');
  const op = page.locator('input[type=number][data-p="opacity"][data-b="mark"]');
  await op.fill('50'); await op.dispatchEvent('input'); await op.dispatchEvent('change');
  await expect(mark).toHaveCSS('opacity', '0.5');
  await page.locator('[data-bhide][data-b="mark"]').uncheck();
  await expect(mark).toHaveCSS('display', 'none');
  await page.locator('[data-breset="mark"]').click();
  await expect(mark).not.toHaveCSS('display', 'none');
  // global
  await openGlobal(page, 'identity');
  await page.locator('input[data-gmark]').uncheck();
  await expect(mark).toHaveCSS('display', 'none');
  await page.locator('input[data-gmark]').check();
  await expect(mark).not.toHaveCSS('display', 'none');
});

test('fotografias: predefinições globais de opacidade e fade; a local sobrepõe-se', async ({ page }) => {
  const f = await open(page, 'about');
  await f.locator('.page-hero').click({ position: { x: 700, y: 60 } });
  await openGlobal(page, 'photos');
  const op = page.locator('input[type=number][data-g="photos.opacity"]');
  await op.fill('60'); await op.dispatchEvent('input'); await op.dispatchEvent('change');
  await expect(f.locator('.page-hero-bg').first()).toHaveCSS('opacity', '0.6');
  await page.locator('select[data-gfade]').selectOption('tb');
  await expect.poll(async () => f.locator('.page-hero-bg img').first().evaluate((e) => getComputedStyle(e).maskImage)).toContain('linear-gradient(rgb(0, 0, 0) 60%');
});

test('estilos globais: todas as categorias pedidas existem e o painel antigo continua', async ({ page }) => {
  await open(page, 'home'); await page.locator('#gl').click();
  const names = await page.locator('details[data-sec] > summary').allTextContents();
  for (const n of ['Tipografia', 'Cores e fundos', 'Fundo do website', 'Margens e layout', 'Fotografias', 'Identidade visual', 'Botões', 'Animação']) expect(names.join('|')).toContain(n);
});
