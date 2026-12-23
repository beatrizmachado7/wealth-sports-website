import { pick } from './helpers';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync, mkdirSync, mkdtempSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';

/* Dois atletas numa cópia: tudo o que o teste escreve é reposto no fim. */
const A = 'rui-batalha', B = 'fabio-amaral', PERFIL = 'src/assets/uploads/perfil';
const md = (id: string) => `src/content/atletas/${id}.md`, dr = (id: string) => `.wc-data/people/atletas/${id}.json`;
const orig = new Map([A, B, 'miguel-patricio'].map((i) => [md(i), readFileSync(md(i), 'utf8')]));
const mine = () => (existsSync(PERFIL) ? readdirSync(PERFIL).filter((f) => f.startsWith(A) || f.startsWith(B)) : []);
const clean = () => { for (const [f, t] of orig) if (readFileSync(f, 'utf8') !== t) writeFileSync(f, t); for (const i of [A, B]) { rmSync(dr(i), { force: true }); rmSync(`.wc-data/drafts/atleta-${i}.json`, { force: true }); } for (const f of mine()) rmSync(join(PERFIL, f)); };
const T = mkdtempSync(join(tmpdir(), 'png-')); for (const d of ['1', '2']) mkdirSync(join(T, d));
/** recorte de teste: fundo transparente, «camisola» com uma risca branca opaca */
const cut = (fill: string) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="700" height="1000"><circle cx="350" cy="200" r="130" fill="#b88"/><rect x="120" y="340" width="460" height="660" fill="${fill}"/><rect x="310" y="340" width="80" height="660" fill="#fff"/></svg>`)).png().toBuffer();
const V1 = join(T, '1/recorte.png'), V2 = join(T, '2/recorte.png'), VB = join(T, 'b.png');
test.beforeAll(async () => { clean(); writeFileSync(V1, await cut('#c00')); writeFileSync(V2, await cut('#00c')); writeFileSync(VB, await cut('#0a0'));
  writeFileSync(join(T, 'opaco.png'), await sharp({ create: { width: 700, height: 1000, channels: 3, background: '#fff' } }).png().toBuffer()); writeFileSync(join(T, 'jpg.png'), await sharp({ create: { width: 700, height: 1000, channels: 3, background: '#fff' } }).jpeg().toBuffer());
  writeFileSync(join(T, 'cortado.png'), readFileSync(V1).subarray(0, 3000)); writeFileSync(join(T, 'pequeno.png'), await sharp(V1).resize(70).png().toBuffer()); });
test.afterAll(clean);
test.describe.configure({ mode: 'serial', retries: 0 });
const open = async (page: Page, id: string) => { await page.goto('about:blank'); await expect(async () => { await page.goto(`/admin/#/atletas/${id}`); await expect(page.locator('#pf')).toBeVisible({ timeout: 4000 }); }).toPass({ timeout: 40_000 }); await page.waitForTimeout(700); };
/** cor da camisola, da risca e do canto na imagem mostrada */
const px = (page: Page, sel: string) => page.locator(sel).first().evaluate(async (e: any) => { await e.decode(); const c = document.createElement('canvas'); c.width = e.naturalWidth; c.height = e.naturalHeight; const x = c.getContext('2d')!; x.drawImage(e, 0, 0); const g = (a: number, b: number) => [...x.getImageData(Math.round(a * c.width), Math.round(b * c.height), 1, 1).data]; return { camisola: g(.25, .7), risca: g(.5, .7), canto: g(.03, .03) }; });
const RED = { camisola: [204, 0, 0, 255], risca: [255, 255, 255, 255], canto: [0, 0, 0, 0] }, BLUE = { ...RED, camisola: [0, 0, 204, 255] };

test('Campo vazio: opcional, «Carregar PNG», sem mudar nada', async ({ page }) => {
  await open(page, A); await expect(page.locator('#pf-pick')).toHaveText('Carregar PNG'); await expect(page.locator('#pf-rm')).toBeHidden(); await expect(page.locator('#pf-empty')).toBeVisible();
  await page.goto('/admin/#/treinadores/antonio-oliveira'); await expect(page.locator('#pe-form')).toBeVisible(); await expect(page.locator('#pf')).toHaveCount(0);
});

test('Carregar, pré-visualizar, recusar ficheiros inválidos, guardar rascunho e reabrir', async ({ page }) => {
  await open(page, A); await page.locator('#pf-file').setInputFiles(V1); await expect(page.locator('#pf-msg')).toContainText('PNG carregado (700 × 1000 px)');
  await expect(page.locator('.pf-box img')).toHaveCount(2); expect(await px(page, '.pf-d img')).toEqual(RED); await expect(page.locator('#pf-pick')).toHaveText('Substituir'); await expect(page.locator('#pf-rm')).toBeVisible();
  for (const [f, m] of [['jpg.png', 'não é um PNG'], ['opaco.png', 'não tem fundo transparente'], ['cortado.png', 'danificado'], ['pequeno.png', 'demasiado pequeno']]) {
    await page.locator('#pf-file').setInputFiles(join(T, f)); await expect(page.locator('#pf-msg')).toContainText(m); await expect(page.locator('#pf-msg')).toContainText('A imagem anterior mantém-se'); await expect(page.locator('#pf-msg')).toHaveAttribute('role', 'alert'); expect(await px(page, '.pf-d img')).toEqual(RED);
  }
  await page.locator('#pe-save').click(); await expect(page.locator('#pe-msg')).toContainText('Rascunho guardado');
  expect(JSON.parse(readFileSync(dr(A), 'utf8')).front.perfilPng).toMatch(/^draft:c-[a-f0-9]{12}\.png$/); expect(readFileSync(md(A), 'utf8')).toBe(orig.get(md(A))); expect(mine()).toEqual([]);
  await open(page, A); expect(await px(page, '.pf-m img')).toEqual(RED);
  // o rascunho vê-se no editor visual, com transparência, e a posição e o tamanho ajustam-se
  await page.goto('/admin/#/editor'); await page.waitForSelector('#page'); await page.selectOption('#page', `atleta-${A}`);
  const im = page.frameLocator('#frame').locator('.pv-media.is-cutout img'); await expect(im).toHaveAttribute('src', /perfil-file/, { timeout: 30_000 }); await page.waitForTimeout(900);
  expect((await im.evaluate(async (e: any) => { await e.decode(); return [e.naturalWidth, e.naturalHeight, getComputedStyle(e).objectFit]; }))).toEqual([700, 1000, 'contain']);
  await pick(page, 'image', 'hero.image'); await expect(page.locator('#pfnote')).toBeVisible(); await expect(page.locator('#imgpick')).toBeHidden(); const z = page.locator('#props input[type=number][data-p="zoom"]'); await z.fill('115'); await z.dispatchEvent('change'); await expect.poll(() => im.evaluate((e) => getComputedStyle(e).scale)).toBe('1.15');
});

test('Publicar, substituir por outro PNG com o mesmo nome e manter; o outro atleta e o Miguel não mudam', async ({ page }) => {
  await open(page, A); await page.locator('#pe-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado'); const [f1] = mine(); expect(f1).toMatch(new RegExp(`^${A}-[a-f0-9]{12}\\.png$`));
  const general = readFileSync(md(A), 'utf8').match(/^photo: .*$/m)![0].replace(/"/g, ''); expect(orig.get(md(A))!.replace(/"/g, '')).toContain(general); expect(readFileSync(md(A), 'utf8')).not.toContain('semRecorte');
  await page.waitForTimeout(4500);
  await open(page, B); await page.locator('#pf-file').setInputFiles(VB); await expect(page.locator('#pf-msg')).toContainText('PNG carregado'); await page.locator('#pe-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado'); await page.waitForTimeout(4500);
  const b = mine().find((f) => f.startsWith(B))!; const sum = () => createHash('sha1').update(readFileSync(join(PERFIL, b))).digest('hex'), s0 = sum(), mdB = readFileSync(md(B), 'utf8');
  await open(page, A); expect(await px(page, '.pf-d img')).toEqual(RED); await page.locator('#pf-file').setInputFiles(V2); await expect(page.locator('#pf-msg')).toContainText('PNG carregado'); expect(await px(page, '.pf-d img')).toEqual(BLUE);
  await page.locator('#pe-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado'); await page.waitForTimeout(4500);
  const f2 = mine().filter((f) => f.startsWith(A)); expect(f2).toHaveLength(1); expect(f2[0]).not.toBe(f1); await open(page, A); expect(await px(page, '.pf-d img')).toEqual(BLUE);
  expect(sum()).toBe(s0); expect(readFileSync(md(B), 'utf8')).toBe(mdB); expect(readFileSync(md('miguel-patricio'), 'utf8')).toBe(orig.get(md('miguel-patricio')));
});

test('Remover: descartar repõe, publicar volta à imagem habitual e só mexe neste atleta', async ({ page }) => {
  await open(page, A); await page.locator('#pf-rm').click(); await expect(page.locator('#pf-empty')).toBeVisible(); await page.locator('#pe-save').click(); await expect(page.locator('#pe-msg')).toContainText('Rascunho guardado');
  await open(page, A); await expect(page.locator('#pf-empty')).toBeVisible(); page.on('dialog', (d) => d.accept()); await page.locator('#pe-disc').click(); await page.waitForTimeout(2500); await open(page, A); expect(await px(page, '.pf-d img')).toEqual(BLUE);
  await page.locator('#pf-rm').click(); await page.locator('#pe-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado');
  expect(readFileSync(md(A), 'utf8')).not.toContain('perfilPng'); expect(mine()).toHaveLength(1); expect(mine()[0]).toContain(B);
});
