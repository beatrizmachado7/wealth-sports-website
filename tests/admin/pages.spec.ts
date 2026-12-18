import { pick } from './helpers';
import { test, expect, type Page } from '@playwright/test';
import { existsSync, rmSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const PAGES = [['home', 'Página inicial'], ['about', 'Sobre'], ['services', 'Serviços'], ['team', 'Equipa'], ['news', 'Notícias'], ['contact', 'Contactos'], ['athletes', 'Atletas (diretório)']];
const DESIGN = 'src/content/visual/design.json'; let d0 = '';
const clean = () => {
  for (const [id] of PAGES) { if (id === 'home') continue; for (const f of [`src/content/visual/${id}.json`]) if (existsSync(f)) rmSync(f); }
  for (const [id] of PAGES) if (existsSync(`.wc-data/drafts/${id}.json`)) rmSync(`.wc-data/drafts/${id}.json`);
  if (existsSync('public/media')) for (const f of readdirSync('public/media')) if (f.startsWith('m-')) rmSync('public/media/' + f);
  writeFileSync('src/content/visual/home.json', '{"version":1,"page":"home","texts":{},"styles":{}}\n');
};
test.beforeAll(() => { d0 = readFileSync(DESIGN, 'utf8'); clean(); });
test.afterEach(clean);
test.afterAll(() => writeFileSync(DESIGN, d0));
test.describe.configure({ mode: 'serial' });

async function open(page: Page, id = 'home') {
  await page.goto('/admin/#/editor');
  await expect(page.locator("#page > option")).toHaveCount(PAGES.length);
  await expect(page.locator("#page optgroup").first()).toBeAttached();
  if (id !== 'home') await page.locator('#page').selectOption(id);
  const f = page.frameLocator('#frame');
  await expect(f.locator(id === 'home' ? '[data-wc-id="hero"]' : '.page-hero')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(900);
  return f;
}

for (const [id, label] of PAGES.slice(1)) {
  test(`${label}: abre o website real, mostra o inventário e edita o título do topo em PT e EN`, async ({ page }) => {
    let f = await open(page, id);
    const h1 = f.locator('.page-hero h1 [data-wc-field="hero.top"]');
    const orig = (await h1.innerText()).trim();
    await h1.click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('TITULO TESTE');
    await f.locator('.page-hero').click({ position: { x: 5, y: 5 } });
    await expect(h1).toHaveText('TITULO TESTE');
    await page.locator('#undo').click();
    await expect(h1).toHaveText(orig);
    await page.locator('#redo').click();
    await page.locator('#lang').selectOption('en'); await page.waitForTimeout(1500);
    f = page.frameLocator('#frame');
    await expect(f.locator('html')).toHaveAttribute('lang', /en/);
    const en = f.locator('.page-hero h1 [data-wc-field="hero.top"]');
    await expect(en).not.toHaveText('TITULO TESTE'); // o texto PT não contamina o EN
  });
}

test('substituir fotografia do topo: valida, aplica no rascunho, repõe o original e não toca no público', async ({ page, request }) => {
  const bad = await request.post('/__wc/api/media', { data: { data: Buffer.from('não sou uma imagem'.repeat(100)).toString('base64') } });
  expect(bad.status()).toBe(400);
  const png = await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#336699' } }).png().toBuffer();
  const f = await open(page, 'about');
  await f.locator('.page-hero').click({ position: { x: 700, y: 60 } });
  await pick(page, 'image', 'hero.image');
  await expect(page.locator('#imgpick')).toBeVisible();
  await page.locator('#imgfile').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('#status')).toContainText('Fotografia substituída');
  const img = f.locator('[data-wc-id="hero.image"] img');
  await expect(img).toHaveAttribute('src', /\/__wc\/api\/media\/m-[a-f0-9]+\.webp/);
  await page.locator('#save').click(); await expect(page.locator('#status')).toContainText('Rascunho guardado');
  expect(existsSync('src/content/visual/about.json')).toBe(false); // público intacto
  const html = await (await request.get('/sobre/')).text();
  expect(html).not.toContain('/media/m-');
  await page.locator('#imgreset').click();
  await expect(img).not.toHaveAttribute('src', /__wc\/api\/media/);
});

test('publicar uma fotografia substituída copia-a para o site e a página gerada usa-a', async ({ page, request }) => {
  const png = await sharp({ create: { width: 800, height: 500, channels: 3, background: '#aa3344' } }).png().toBuffer();
  const f = await open(page, 'about');
  await f.locator('.page-hero').click({ position: { x: 700, y: 60 } });
  await pick(page, 'image', 'hero.image');
  await page.locator('#imgfile').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('#status')).toContainText('Fotografia substituída');
  await page.locator('#publish').click();
  await expect.poll(() => existsSync('src/content/visual/about.json'), { timeout: 15_000 }).toBe(true);
  const file = JSON.parse(readFileSync('src/content/visual/about.json', 'utf8')).images['hero.image'].file;
  expect(existsSync('public/media/' + file)).toBe(true);
  await page.waitForTimeout(1500);
  expect(await (await request.get('/sobre/')).text()).toContain('/media/' + file);
});

test('hero da página inicial: miniaturas mostram cada fotografia', async ({ page }) => {
  const f = await open(page, 'home');
  await pick(page, 'image', 'hero.image');
  const th = page.locator('.slides .slide');
  await expect.poll(async () => th.count(), { timeout: 10_000 }).toBeGreaterThan(1);
  await th.nth(1).click();
  await expect(f.locator('.hero-slides picture').nth(1)).toHaveClass(/is-active/);
  await expect(f.locator('.hero-slides picture').nth(0)).not.toHaveClass(/is-active/);
});
