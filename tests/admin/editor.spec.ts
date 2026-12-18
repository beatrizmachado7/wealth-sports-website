import { pick } from './helpers';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';

const PUB = 'src/content/visual/home.json';
const DRAFT = '.wc-data/drafts/home.json';
let original = '';
test.beforeAll(() => { original = readFileSync(PUB, 'utf8'); });
test.afterEach(() => { writeFileSync(PUB, original); if (existsSync(DRAFT)) rmSync(DRAFT); });
test.describe.configure({ mode: 'serial' });

async function open(page: Page) {
  await page.goto('/admin/#/editor');
  const f = page.frameLocator('#frame');
  await expect(f.locator('[data-wc-id="hero"]')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#status')).toContainText(/Sem alterações|Rascunho carregado/);
  await page.waitForTimeout(800); // o agente envia "ready" e recebe o estado
  return f;
}
const frameEl = (page: Page, sel: string) => page.frameLocator('#frame').locator(sel);
const prop = (page: Page, k: string) => page.locator(`#props input[type=number][data-p="${k}"]`);

test('o editor mostra o website real e o inventário de secções', async ({ page }) => {
  const f = await open(page);
  await expect(f.locator('.site-header')).toBeVisible();
  await expect(page.locator('#shell')).toBeHidden(); // o editor não mostra a barra lateral normal
});

test('editar um título diretamente, desfazer, refazer e repor o original', async ({ page }) => {
  const f = await open(page);
  const t = f.locator('[data-wc-field="hero.title.top"]');
  const original = (await t.innerText()).trim();
  await t.click();
  await expect(t).toHaveAttribute('contenteditable', /.+/);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('NOVO TITULO');
  await f.locator('[data-wc-field="about.text"]').click(); // tira o foco → regista no histórico
  await expect(t).toHaveText('NOVO TITULO');
  await expect(page.locator('#status')).toContainText('por guardar');
  await page.locator('#undo').click();
  await expect(t).toHaveText(original);
  await page.locator('#redo').click();
  await expect(t).toHaveText('NOVO TITULO');
  await t.click(); await page.waitForTimeout(200);
  await page.locator('#props [data-reset-text]').click();
  await expect(t).toHaveText(original);
});

test('apagar todo o texto mostra um marcador só no editor; colar é sempre texto simples', async ({ page }) => {
  const f = await open(page);
  const t = f.locator('[data-wc-field="social.title"]');
  await t.scrollIntoViewIfNeeded(); await t.click();
  await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Delete');
  expect(await t.evaluate((e) => getComputedStyle(e, '::before').content)).toContain('Escreve aqui');
  await page.evaluate(() => navigator.clipboard?.writeText?.('x').catch(() => {}));
  await t.evaluate((e) => { const dt = new DataTransfer(); dt.setData('text/html', '<b onclick=alert(1)>negrito</b>'); dt.setData('text/plain', 'colado simples'); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  await expect(t).toHaveText('colado simples');
  expect(await t.evaluate((e) => e.querySelector('b'))).toBeNull();
});

test('fotografia: opacidade, fade em cada direção e foco, sem tocar nos textos', async ({ page }) => {
  const f = await open(page);
  await pick(page, 'image', 'hero.image');
  await expect(page.locator('#props h2')).toContainText('Fotografia do hero');
  const img = f.locator('[data-wc-id="hero.image"]');
  const pic = f.locator('[data-wc-id="hero.image"] img').first();
  await prop(page, 'opacity').fill('40'); await prop(page, 'opacity').dispatchEvent('change');
  await expect.poll(() => img.evaluate((e) => getComputedStyle(e).opacity)).toBe('0.4');
  expect(await f.locator('.hero h1').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  const masks: string[] = [];
  for (const [v, dir] of [['lr', 'to right'], ['rl', 'to left'], ['tb', 'linear-gradient(rgb'], ['bt', 'to top']] as const) { // «cima para baixo» é a direção predefinida e o navegador omite-a
    await page.locator(`#props input[name=fade][value=${v}]`).check({ force: true });
    await expect.poll(() => pic.evaluate((e) => getComputedStyle(e).maskImage || (getComputedStyle(e) as any).webkitMaskImage)).toContain(dir);
    masks.push(v);
  }
  expect(masks).toHaveLength(4);
  await page.locator('#props input[name=fade][value=none]').check({ force: true });
  await expect.poll(() => pic.evaluate((e) => getComputedStyle(e).maskImage)).toBe('none');
  await prop(page, 'focusX').fill('10'); await prop(page, 'focusX').dispatchEvent('change');
  await expect.poll(() => f.locator('[data-wc-id="hero.image"] img').first().evaluate((e) => getComputedStyle(e).objectPosition)).toContain('10%');
});

test('redimensionar uma secção com o cursor e pelos campos numéricos', async ({ page }) => {
  const f = await open(page);
  await frameEl(page, '[data-wc-id="talent"]').scrollIntoViewIfNeeded();
  await pick(page, 'section', 'talent');
  await expect(page.locator('#props h2')).toContainText('Mapa de talentos');
  const sec = f.locator('[data-wc-id="talent"]');
  const h0 = (await sec.boundingBox())!.height;
  const handle = f.locator('.wc-h.v');
  await expect(handle).toBeVisible();
  const hb = (await handle.boundingBox())!;
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down(); await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2 + 120, { steps: 6 }); await page.mouse.up();
  await expect.poll(async () => (await sec.boundingBox())!.height).toBeGreaterThan(h0 + 20);
  await prop(page, 'padTop').fill('200'); await prop(page, 'padTop').dispatchEvent('change');
  await expect.poll(() => sec.evaluate((e) => getComputedStyle(e).paddingTop)).toBe('200px');
  // limites: nunca valores negativos nem absurdos
  await prop(page, 'padTop').fill('-50'); await prop(page, 'padTop').dispatchEvent('change');
  const s = await (await page.request.put('/__wc/api/visual/home/draft', { data: { version: 1, page: 'home', texts: {}, styles: { talent: { desktop: { padTop: -50, height: 99999 } } } } })).json();
  expect(s.ok).toBe(true);
  const saved = JSON.parse(readFileSync(DRAFT, 'utf8'));
  expect(saved.styles.talent.desktop.padTop).toBe(0);
  expect(saved.styles.talent.desktop.height).toBe(1400);
});

test('valores por dispositivo são independentes e o desktop não é alterado pelo telemóvel', async ({ page }) => {
  const f = await open(page);
  await pick(page, 'section', 'about');
  await prop(page, 'padBottom').fill('300'); await prop(page, 'padBottom').dispatchEvent('change');
  await page.locator('[data-dev="mobile"]').click();
  await page.waitForTimeout(600);
  await pick(page, 'section', 'about');
  await prop(page, 'padBottom').fill('20'); await prop(page, 'padBottom').dispatchEvent('change');
  const sec = f.locator('[data-wc-id="about"]');
  await expect.poll(() => sec.evaluate((e) => getComputedStyle(e).paddingBottom)).toBe('20px');
  await page.locator('[data-dev="desktop"]').click(); await page.waitForTimeout(600);
  await expect.poll(() => sec.evaluate((e) => getComputedStyle(e).paddingBottom)).toBe('300px');
  await page.locator('[data-dev="tablet"]').click(); await page.waitForTimeout(600);
  await expect.poll(() => sec.evaluate((e) => getComputedStyle(e).paddingBottom)).toBe('300px'); // herda do desktop
});

test('guardar rascunho, recarregar e recuperar; o publicado não muda', async ({ page }) => {
  const f = await open(page);
  const field = f.locator('[data-wc-field="social.title"]');
  await field.scrollIntoViewIfNeeded(); await field.click();
  await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('TEXTO DE RASCUNHO');
  await f.locator('[data-wc-field="about.text"]').click();
  await page.locator('#save').click();
  await expect(page.locator('#status')).toContainText('Rascunho guardado');
  expect(readFileSync(PUB, 'utf8')).toBe(original);
  await page.reload();
  const f2 = await open(page);
  await expect(page.locator('#status')).toContainText('Rascunho carregado');
  await expect(f2.locator('[data-wc-field="social.title"]')).toHaveText('TEXTO DE RASCUNHO');
  // o site público continua com o texto original
  const pub = await (await page.request.get('/')).text();
  expect(pub).not.toContain('TEXTO DE RASCUNHO');
});

test('publicar (local) grava no conteúdo e o site passa a mostrar a alteração, em CSS gerado só de propriedades permitidas', async ({ page }) => {
  const f = await open(page);
  await pick(page, 'image', 'hero.image');
  await prop(page, 'opacity').fill('55'); await prop(page, 'opacity').dispatchEvent('change');
  await page.locator('#publish').click();
  await expect(page.locator('#status')).toContainText('Publicado no conteúdo local');
  const saved = JSON.parse(readFileSync(PUB, 'utf8'));
  expect(saved.styles['hero.image'].desktop.opacity).toBe(55);
  await expect.poll(async () => (await (await page.request.get('/')).text()).includes('opacity:0.55')).toBe(true);
  expect(existsSync(DRAFT)).toBe(false);
});

test('mensagens de origem não confiável e tipos desconhecidos são ignorados; pré-visualização permite navegar', async ({ page }) => {
  const f = await open(page);
  await page.evaluate(() => window.postMessage({ wc: 1, t: 'text', id: 'hero.title.top', value: 'HACK' }, '*'));
  await page.waitForTimeout(300);
  await expect(f.locator('[data-wc-field="hero.title.top"]')).not.toHaveText('HACK');
  await page.locator('#mode').click();
  await expect(page.locator('#mode')).toHaveAttribute('aria-pressed', 'true');
  await expect(f.locator('.wc-h.v')).toBeHidden();
  await expect(f.locator('[data-wc-field][contenteditable]')).toHaveCount(0);
  // formulários nunca são enviados a partir do editor
  const blocked = await f.locator('body').evaluate(() => { let prevented = false; const form = document.createElement('form'); document.body.append(form); document.addEventListener('submit', (e) => { prevented = e.defaultPrevented; }); form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); return prevented; });
  expect(blocked).toBe(true);
});

test('o site público (pré-visualização produzida) não contém controlos do editor', async ({ request }) => {
  const html = await (await request.get('/')).text();
  // em desenvolvimento o agente existe, mas só ativa com ?wc-edit=1 dentro do painel
  expect(html).not.toContain('wc-live');
});
