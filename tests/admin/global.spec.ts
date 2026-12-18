import { test, expect, type Page } from '@playwright/test';
import { readFileSync, writeFileSync, existsSync, rmSync, readdirSync } from 'node:fs';

const PUB = 'src/content/visual/design.json';
const DRAFT = '.wc-data/drafts/design.json';
const HOME = 'src/content/visual/home.json';
let o1 = '', o2 = '';
test.beforeAll(() => { o1 = readFileSync(PUB, 'utf8'); o2 = readFileSync(HOME, 'utf8'); });
test.afterEach(() => {
  writeFileSync(PUB, o1); writeFileSync(HOME, o2);
  for (const f of [DRAFT, '.wc-data/drafts/home.json']) if (existsSync(f)) rmSync(f);
  if (existsSync('public/fonts/custom')) for (const f of readdirSync('public/fonts/custom')) rmSync('public/fonts/custom/' + f);
});
test.describe.configure({ mode: 'serial' });

async function open(page: Page) {
  await page.goto('/admin/#/editor');
  const f = page.frameLocator('#frame');
  await expect(f.locator('[data-wc-id="hero"]')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#status')).toContainText(/Sem alterações|Rascunho carregado/);
  await page.waitForTimeout(800);
  await page.locator('#gl').click();
  return f;
}
const g = (page: Page, path: string) => page.locator(`#props input[type=number][data-g="${path}"]`);
const setNum = async (page: Page, path: string, v: number) => { const i = g(page, path); await i.fill(String(v)); await i.dispatchEvent('input'); await i.dispatchEvent('change'); };
const role = (page: Page, r: string) => page.locator(`#props details[data-role="${r}"]`).evaluate((d: HTMLDetailsElement) => { d.open = true; });
const css = (f: ReturnType<Page['frameLocator']>, sel: string, p: string) => f.locator(sel).first().evaluate((e, p) => (getComputedStyle(e) as any)[p], p);

test('o botão «Estilos globais» existe e os controlos de edição locais continuam disponíveis', async ({ page }) => {
  const f = await open(page);
  await expect(page.locator('#gl')).toBeVisible();
  await expect(page.locator('#props')).toContainText('ÂMBITO: GLOBAL');
  await f.locator('[data-wc-id="about"]').click({ position: { x: 20, y: 20 } });
  await expect(page.locator('#props')).toContainText('ÂMBITO: LOCAL');
  await expect(page.locator('#props input[data-p="padTop"]').first()).toBeVisible();
  await expect(page.locator('#undo, #redo, #save, #mode, #publish, #lang, [data-dev="mobile"]')).toHaveCount(7);
});

test('tamanho global de H2 por dispositivo, repor propriedade e desfazer', async ({ page }) => {
  const f = await open(page);
  const sel = '.section-bar h2';
  const before = await css(f, sel, 'fontSize');
  await page.locator('#props details[data-sec="typo"] summary').click().catch(() => {});
  await role(page, 'h2');
  await setNum(page, 'typography.h2.size.desktop', 60);
  await expect.poll(() => css(f, sel, 'fontSize')).toBe('60px');
  // equivalentes herdam: o título de outra secção também muda
  expect(await f.locator('.section-bar h2, .section-intro h2').evaluateAll((els) => els.map((e) => getComputedStyle(e).fontSize))).toEqual(expect.arrayContaining(['60px']));
  await page.locator('#props [data-reset="typography.h2.size.desktop"]').click();
  await expect.poll(() => css(f, sel, 'fontSize')).toBe(before);
  await setNum(page, 'typography.h2.size.desktop', 70);
  await expect.poll(() => css(f, sel, 'fontSize')).toBe('70px');
  await page.locator('#undo').click();
  await expect.poll(() => css(f, sel, 'fontSize')).toBe(before);
  await page.locator('#redo').click();
  await expect.poll(() => css(f, sel, 'fontSize')).toBe('70px');
});

test('limites: tamanhos absurdos são cortados e o tablet/telemóvel mantêm o seu valor próprio', async ({ page }) => {
  const f = await open(page);
  await role(page, 'h2');
  await setNum(page, 'typography.h2.size.desktop', 500);
  await expect.poll(() => css(f, '.section-bar h2', 'fontSize')).toBe('80px');
  await page.locator('[data-dev="mobile"]').click(); await page.waitForTimeout(700);
  const m = await css(f, '.section-bar h2', 'fontSize');
  expect(parseFloat(m)).toBeLessThan(45); // o valor do telemóvel não herdou os 80px do computador
  await expect(g(page, 'typography.h2.size.mobile')).toHaveValue('30');
});

test('fonte global de títulos e de texto: todos os equivalentes mudam, os outros papéis ficam', async ({ page }) => {
  const f = await open(page);
  await role(page, 'h2');
  await page.locator('#props select[data-gfont="h2"]').selectOption('gotham');
  await expect.poll(() => css(f, '.section-bar h2', 'fontFamily')).toContain('Gotham');
  expect(await css(f, '.hero h1', 'fontFamily')).toContain('Albertus Nova'); // H1 independente
  await role(page, 'body');
  await page.locator('#props select[data-gfont="body"]').selectOption('albertus-light');
  await expect.poll(() => css(f, '.feature-about .right p', 'fontFamily')).toContain('Albertus MT Std');
  expect(await css(f, '.service-row h3, .news-card h3', 'fontFamily')).toContain('Gotham'); // H3 não acompanha o corpo
});

test('margens, altura do topo, botões e cores globais', async ({ page }) => {
  const f = await open(page);
  await page.locator('#props details[data-sec="layout"] summary').click();
  await setNum(page, 'layout.gutter.desktop', 90);
  await expect.poll(() => f.locator('html').evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--page-gutter').trim())).toBe('90px');
  await page.locator('#props details[data-sec="buttons"] summary').click();
  await setNum(page, 'buttons.radius', 12);
  await f.locator('body').evaluate(() => { const a = document.createElement('a'); a.className = 'action'; a.id = 'probe-action'; a.textContent = 'x'; document.body.append(a); }); // a página inicial não tem botões: sonda com o mesmo componente
  await expect.poll(() => f.locator('#probe-action').evaluate((e) => getComputedStyle(e).borderRadius)).toBe('12px');
  await page.locator('#props details[data-sec="colors"] summary').click();
  const c = page.locator('#props input[data-gc="gold"]'); await c.fill('#336699'); await c.dispatchEvent('change');
  await expect.poll(() => f.locator('html').evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--gold').trim())).toBe('#336699');
});

test('rascunho global isolado do público; só publica ao confirmar; repor estilos originais', async ({ page, request }) => {
  const f = await open(page);
  await role(page, 'h2');
  await setNum(page, 'typography.h2.size.desktop', 66);
  await page.locator('#save').click();
  await expect(page.locator('#status')).toContainText('Rascunho guardado');
  expect(existsSync(DRAFT)).toBe(true);
  expect(readFileSync(PUB, 'utf8')).toBe(o1); // o publicado não mudou
  const html = await (await request.get('/')).text();
  expect(html).toMatch(/<style[^>]*data-wc-design[^>]*><\/style>/); // o site público continua sem estilos globais
  await page.reload();
  await open(page);
  await expect(page.locator('#status')).toContainText('Rascunho carregado');
  await role(page, 'h2');
  await expect(g(page, 'typography.h2.size.desktop')).toHaveValue('66');
  await page.locator('#gres-all').click();
  await expect.poll(() => page.locator('#status').textContent()).toBeTruthy();
  await expect.poll(() => css(page.frameLocator('#frame'), '.section-bar h2', 'fontSize')).not.toBe('66px');
  void f;
});

test('publicar estilos globais grava o conteúdo local e o site gerado usa-os', async ({ page, request }) => {
  await open(page);
  await role(page, 'h2');
  await setNum(page, 'typography.h2.size.desktop', 52);
  await page.locator('#publish').click();
  await expect.poll(() => readFileSync(PUB, 'utf8').includes('"h2"'), { timeout: 15_000 }).toBe(true);
  const j = JSON.parse(readFileSync(PUB, 'utf8'));
  expect(j.typography.h2.size.desktop).toBe(52);
  await page.waitForTimeout(1500);
  const html = await (await request.get('/')).text();
  expect(html).toContain('--text-h2:52px');
});

test('PT e EN: as duas versões recebem os mesmos estilos globais; navegar na pré-visualização mantém-nos', async ({ page }) => {
  const f = await open(page);
  await role(page, 'h1');
  await setNum(page, 'typography.h1.size.desktop', 90);
  await page.locator('#lang').selectOption('en'); await page.waitForTimeout(1500);
  await expect(page.frameLocator('#frame').locator('html')).toHaveAttribute('lang', /en/);
  await expect.poll(() => page.frameLocator('#frame').locator('html').evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text-h1').trim())).toBe('90px');
  await page.locator('#mode').click(); // pré-visualizar
  await page.frameLocator('#frame').locator('a[href*="atletas"], a[href*="athletes"]').first().click();
  await page.waitForTimeout(2000);
  await expect.poll(() => page.frameLocator('#frame').locator('.page-hero h1').first().evaluate((e) => getComputedStyle(e).fontSize), { timeout: 15_000 }).toBe('90px');
  void f;
});

test('tipos de letra carregados: recusa ficheiros falsos e sem direitos; pré-visualiza, adiciona e aplica', async ({ page, request }) => {
  const bad = await request.post('/__wc/api/fonts', { data: { label: 'Falsa', data: Buffer.from('x'.repeat(5000)).toString('base64'), rights: true } });
  expect(bad.status()).toBe(400);
  const real = readFileSync('public/fonts/Gotham-Book.woff2');
  const norights = await request.post('/__wc/api/fonts', { data: { label: 'Sem direitos', data: real.toString('base64'), rights: false } });
  expect(norights.status()).toBe(400);
  const f = await open(page);
  await page.locator('#props details[data-sec="typo"] summary').click().catch(() => {});
  await page.locator('#ffile').setInputFiles('public/fonts/Gotham-Book.woff2');
  await page.locator('#fname').fill('Teste Gotham');
  await page.locator('#fup').click();
  await expect(page.locator('#status')).toContainText('confirma', { ignoreCase: true }); // sem checkbox de direitos
  await page.locator('#frights').check(); await page.locator('#fup').click();
  await expect(page.locator('#fprev')).toBeVisible();
  await expect(page.locator('#fadd')).toBeVisible();
  await page.locator('#fadd').click();
  await role(page, 'h3');
  const opt = page.locator('#props select[data-gfont="h3"] option', { hasText: 'Teste Gotham' });
  await expect(opt).toHaveCount(1);
  await page.locator('#props select[data-gfont="h3"]').selectOption({ label: 'Teste Gotham (carregado)' });
  await expect.poll(() => css(f, '.service-row h3, .news-card h3', 'fontFamily')).toContain('WC c-teste-gotham');
});

test('o painel de administração tem a identidade Wealth e tipografia própria', async ({ page }) => {
  await page.goto('/admin/');
  await expect(page.locator('#shell .logo-full')).toBeVisible();
  expect(await page.locator('#title').evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Albertus Nova');
  expect(await page.locator('body').evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Gotham');
  expect(await page.locator('body').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(5, 7, 6)');
});

test('alterar um estilo global não desfaz um texto já editado (regressão)', async ({ page }) => {
  const f = await open(page);
  const t = f.locator('[data-wc-field="hero.title.top"]');
  await t.click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('TEXTO MANTIDO');
  await f.locator('[data-wc-field="about.text"]').click(); await page.waitForTimeout(400);
  await page.locator('#gl').click();
  await role(page, 'h2'); await setNum(page, 'typography.h2.size.desktop', 58);
  await expect.poll(() => css(f, '.section-bar h2', 'fontSize')).toBe('58px');
  await expect(t).toHaveText('TEXTO MANTIDO');
});
