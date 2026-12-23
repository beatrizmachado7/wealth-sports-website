import { pick } from './helpers';
import { test, expect } from '@playwright/test';
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
const ORD = 'src/data/ordem-atletas.json', HOME = 'src/content/visual/home.json', AMARAL = 'src/content/atletas/fabio-amaral.md';
const orig = new Map([ORD, HOME, AMARAL].map((f) => [f, readFileSync(f, 'utf8')]));
const clean = () => { for (const [f, t] of orig) if (readFileSync(f, 'utf8') !== t) writeFileSync(f, t); for (const f of ['.wc-data/drafts/home.json', '.wc-data/people/atletas/fabio-amaral.json', '.wc-data/drafts/shell.json']) if (existsSync(f)) rmSync(f); };
test.beforeAll(clean); test.afterEach(clean);
test.describe.configure({ mode: 'serial' });

test('Ordenar atletas: setas, «1.º», publicar e persistir no site', async ({ page, request }) => {
  await page.waitForTimeout(500); await page.goto('/admin/#/atletas'); await page.locator('#pe-ord').click();
  const names = page.locator('#ord-list li b'); await expect(names.first()).toHaveText('Miguel Patrício');
  const n = await names.count(); await expect(page.locator('#ord-pub')).toBeDisabled();
  await page.locator('#ord-list li[data-id="rui-batalha"] [data-mv="first"]').click(); await expect(names.first()).toHaveText('Rui Batalha');
  await page.locator('#ord-list li[data-id="rui-batalha"] [data-mv="down"]').click(); await expect(names.nth(1)).toHaveText('Rui Batalha');
  await page.locator('#ord-list li[data-id="marlon-junior"]').dragTo(page.locator('#ord-list li[data-id="arnas-voitinovicius"]')); await expect(names.nth(2)).toHaveText('Marlon Júnior');
  await page.locator('#ord-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado');
  const o = JSON.parse(readFileSync(ORD, 'utf8')).ordem; expect(o.slice(0, 3)).toEqual(['miguel-patricio', 'rui-batalha', 'marlon-junior']); expect(o.length).toBe(n);
  await expect.poll(async () => { const h = await (await request.get('/atletas/')).text(); return [...h.matchAll(/data-name="([^"]+)"/g)].slice(0, 3).map((m) => m[1]).join(); }, { timeout: 20_000 }).toBe('Miguel Patrício,Rui Batalha,Marlon Júnior');
  const bad = await page.evaluate(async () => (await fetch('/__wc/api/people/ordem/publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ordem: ['nao-existe'] }) })).status); expect(bad).toBe(409);
});

test('Posições de ala: escolher no painel, publicar e aparecer no mapa e nos filtros', async ({ page, request }) => {
  await page.goto('/admin/#/atletas/fabio-amaral'); await expect(page.locator('[name="position"] option', { hasText: /^Ala / })).toHaveText(['Ala Esquerdo', 'Ala Direito']);
  await page.selectOption('[name="position"]', 'Ala Direito'); await page.locator('#pe-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado');
  expect(readFileSync(AMARAL, 'utf8')).toContain('position: Ala Direito');
  await expect.poll(async () => (await (await request.get('/atletas/')).text()).includes('data-filter-group="Alas"'), { timeout: 20_000 }).toBe(true);
  const h = await (await request.get('/')).text(); const z = h.slice(h.indexOf('id="talent-ala"'), h.indexOf('id="talent-ava"')); expect(z).toContain('Fábio Amaral'); expect((await request.get('/atletas/fabio-amaral/')).status()).toBe(200);
});

test('Trocar a fotografia de um atleta no painel: o perfil deixa de usar o recorte antigo', async ({ page, request }) => {
  const novo = 'src/assets/uploads/atletas/fabio-amaral.webp';
  try {
    expect(await (await request.get('/atletas/fabio-amaral/')).text()).toContain('is-cutout');
    await page.waitForTimeout(3000); /* o servidor de desenvolvimento recarrega depois do teste anterior */ await page.goto('/admin/#/atletas/fabio-amaral'); await expect(page.locator('#pe-ph img')).toBeVisible(); await page.waitForTimeout(800); await page.locator('#pe-file').setInputFiles('src/assets/uploads/agencia/fabio-amaral-jogo.jpg'); await expect(page.locator('#pe-msg')).toContainText('Fotografia carregada', { timeout: 15_000 });
    await page.locator('#pe-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado'); expect(readFileSync(AMARAL, 'utf8')).toContain('semRecorte: true');
    // a página em si confirma-se com `npm run build`: o servidor de desenvolvimento não apanha imagens novas a quente
  } finally { clean(); if (existsSync(novo)) rmSync(novo); }
});

test('Homepage: escolher a fotografia inicial no editor, ajustar a do Miguel e publicar', async ({ page, request }) => {
  await page.goto('/admin/#/editor'); await page.waitForSelector('#page'); await page.selectOption('#page', 'home');
  const f = page.frameLocator('#frame'); await expect(f.locator('.hero-slides picture').first()).toHaveClass(/is-active/, { timeout: 30_000 }); await page.waitForTimeout(900);
  await expect(async () => { await pick(page, 'image', 'hero.image.7'); await expect(page.locator('#imgfirst')).toBeDisabled({ timeout: 1500 }); }).toPass({ timeout: 20_000 }); await expect(page.locator('.slides .slide')).toHaveCount(7);
  await page.locator('#props input[type=number][data-p="focusX"]').fill('80'); await page.locator('#props input[type=number][data-p="focusX"]').dispatchEvent('change');
  await page.locator('.slides .slide').nth(3).click(); await expect(f.locator('[data-wc-id="hero.image.3"]')).toHaveClass(/is-active/);
  await expect(page.locator('#imgfirst')).toBeEnabled(); await page.locator('#imgfirst').click(); await expect(page.locator('#imgfirst')).toBeDisabled();
  await page.locator('#publish').click();
  await expect.poll(() => JSON.parse(readFileSync(HOME, 'utf8')).first, { timeout: 15_000 }).toBe('hero.image.3');
  const st = JSON.parse(readFileSync(HOME, 'utf8')).styles; expect(st['hero.image.7'].desktop.focusX).toBe(80); expect(st['hero.image.2'].desktop.focusX).toBe(16);
  await expect.poll(async () => (await (await request.get('/')).text()).match(/<picture[^>]*data-wc-id="(hero\.image\.\d)"/)?.[1], { timeout: 20_000 }).toBe('hero.image.3');
});

test('Novo perfil no editor: nome, dados e fotografia continuam editáveis', async ({ page }) => {
  await page.goto('/admin/#/editor'); await page.waitForSelector('#page'); await page.selectOption('#page', 'atleta-miguel-patricio');
  const f = page.frameLocator('#frame'); const img = f.locator('.pv-media img'); await expect(img).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(900);
  for (const id of ['hero.first', 'hero.rest', 'back', 'cta.highlights', 'stat.position', 'stat.birth', 'stat.height', 'stat.foot', 'stat.country', 'stat.competition']) await expect(f.locator(`[data-wc-field="${id}"]`)).toHaveCount(1);
  await pick(page, 'image', 'hero.image'); const z = page.locator('#props input[type=number][data-p="zoom"]'); await z.fill('120'); await z.dispatchEvent('change');
  await expect.poll(() => img.evaluate((e) => getComputedStyle(e).scale)).toBe('1.2');
});

test('Ligação transfermarkt.pt escrita no painel é publicada em transfermarkt.com, com parâmetros e fragmento', async ({ page, request }) => {
  await page.waitForTimeout(3000); await page.goto('/admin/#/atletas/fabio-amaral'); const i = page.locator('[name="links.transfermarkt"], [name="transfermarkt"], [name$="transfermarkt"]').first(); await expect(i).toBeVisible(); await expect(i).not.toHaveValue(/transfermarkt\.pt/);
  await i.fill('https://www.transfermarkt.pt/x/profil/spieler/9?a=1&b=2#z'); await page.locator('#pe-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado');
  expect(readFileSync(AMARAL, 'utf8')).toContain('https://www.transfermarkt.com/x/profil/spieler/9?a=1&b=2#z');
  await expect.poll(async () => (await (await request.get('/atletas/fabio-amaral/')).text()).replace(/&(amp|#38);/g, '&').includes('href="https://www.transfermarkt.com/x/profil/spieler/9?a=1&b=2#z"'), { timeout: 20_000 }).toBe(true);
});

test('Fotografia inicial: o ajuste do computador não mexe no do telemóvel nem nas outras fotografias', async ({ page }) => {
  await page.waitForTimeout(3000); await page.goto('/admin/#/editor'); await page.waitForSelector('#page'); await page.selectOption('#page', 'home'); const f = page.frameLocator('#frame');
  await expect(f.locator('.hero-slides picture').first()).toHaveClass(/is-active/, { timeout: 30_000 }); await page.waitForTimeout(900);
  const css = (n: number) => f.locator('.hero-slides picture').nth(n).locator('img').evaluate((e) => { const s = getComputedStyle(e); return `${s.objectPosition}|${s.scale}`; });
  const other = await css(1); await page.locator('[data-device="mobile"], [data-dev="mobile"]').first().click(); await page.waitForTimeout(900); const mob = await css(0); expect(mob).toBe('44% 34%|1.18');
  await page.locator('[data-device="desktop"], [data-dev="desktop"]').first().click(); await page.waitForTimeout(900);
  await pick(page, 'image', 'hero.image.7'); const x = page.locator('#props input[type=number][data-p="focusX"]'); await x.fill('70'); await x.dispatchEvent('change');
  await expect.poll(() => css(0)).toContain('70% 30%'); expect(await css(1)).toBe(other);
  await page.locator('[data-device="mobile"], [data-dev="mobile"]').first().click(); await page.waitForTimeout(900); expect(await css(0)).toBe(mob);
});
