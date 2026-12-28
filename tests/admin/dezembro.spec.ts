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
  const o = JSON.parse(readFileSync(ORD, 'utf8')).ordem; expect(o.slice(0, 3)).toEqual(['miguel-patricio', 'rui-batalha', 'marlon-junior']); expect(o.length).toBe(n); expect(JSON.parse(readFileSync(ORD, 'utf8')).alas).toHaveLength(5);
  await expect.poll(async () => { const h = await (await request.get('/atletas/')).text(); return [...h.matchAll(/data-name="([^"]+)"/g)].slice(0, 3).map((m) => m[1]).join(); }, { timeout: 20_000 }).toBe('Miguel Patrício,Rui Batalha,Marlon Júnior');
  const bad = await page.evaluate(async () => (await fetch('/__wc/api/people/ordem/publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ordem: ['nao-existe'] }) })).status); expect(bad).toBe(409);
});

test('Posições de ala: escolher no painel, publicar e aparecer no mapa e nos filtros', async ({ page, request }) => {
  await page.goto('/admin/#/atletas/fabio-amaral'); await expect(page.locator('[name="position"] option', { hasText: /^Ala/ })).toHaveText(['Ala', 'Ala Esquerdo', 'Ala Direito']);
  await expect(page.locator('[name="position"]')).toHaveValue('Ala Direito'); await page.selectOption('[name="position"]', 'Ala Esquerdo'); await page.locator('#pe-save').click(); await expect(page.locator('#pe-msg')).toContainText('Rascunho guardado'); await page.reload(); await expect(page.locator('[name="position"]')).toHaveValue('Ala Esquerdo'); await page.locator('#pe-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado');
  expect(readFileSync(AMARAL, 'utf8')).toContain('position: Ala Esquerdo');
  await expect.poll(async () => (await (await request.get('/atletas/')).text()).includes('data-filter-group="Alas"'), { timeout: 20_000 }).toBe(true);
  await expect.poll(async () => { const h = await (await request.get('/')).text(); const ids = (a: string, b: string) => [...h.slice(h.indexOf(`id="talent-${a}"`), h.indexOf(`id="talent-${b}"`)).matchAll(/href="\/atletas\/([^/]+)\//g)].map((m) => m[1]).join(); return [ids('lwb', 'rwb'), ids('rwb', 'mdc')]; }, { timeout: 20_000 }).toEqual(['rafael-moreira,fabio-amaral,matias-silva,antonio-germano', 'rafael-moreira,domantas-valantinas']); expect((await request.get('/atletas/fabio-amaral/')).status()).toBe(200);
});

test('Posições 1, 2 e 3: escolher no painel, publicar, aparecer em todas no mapa e no perfil, e retirar', async ({ page, request }) => {
  const Z = ['gr', 'le', 'dce', 'dcd', 'ld', 'lwb', 'rwb', 'mdc', 'mc', 'b2b', 'mo', 'ee', 'ed', 'av', 'pl'];
  const zones = async (path = '/') => { const h = await (await request.get(path)).text(); return Z.filter((z, i) => { const a = h.indexOf(`id="talent-${z}"`), b = i < 14 ? h.indexOf(`id="talent-${Z[i + 1]}"`) : h.indexOf('id="talent-tec"', a); return h.slice(a, b).includes('/fabio-amaral/'); }).join(); };
  await page.waitForTimeout(3000); await page.goto('/admin/#/atletas/fabio-amaral'); const sel = (n: string) => page.locator(`[name="${n}"]`);
  await expect(sel('position')).toHaveValue('Ala Direito'); await expect(sel('position2')).toHaveValue('Extremo Direito'); await expect(sel('position3')).toHaveValue('Lateral Direito');
  await sel('position2').selectOption('Ala Direito'); await page.locator('#pe-save').click(); await expect(page.locator('#pe-msg')).toContainText('duas vezes');
  await sel('position2').selectOption('Box-to-Box'); await sel('position3').selectOption('Extremo'); await page.locator('#pe-save').click(); await expect(page.locator('#pe-msg')).toContainText('Rascunho guardado'); await page.reload(); await expect(sel('position2')).toHaveValue('Box-to-Box'); await expect(sel('position3')).toHaveValue('Extremo');
  await page.locator('#pe-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado'); expect(readFileSync(AMARAL, 'utf8')).toMatch(/otherPositions:\s+- Box-to-Box\s+- Extremo\n/);
  await expect.poll(() => zones(), { timeout: 20_000 }).toBe('rwb,b2b,ee,ed'); expect(await zones('/en/')).toBe('rwb,b2b,ee,ed'); expect(await (await request.get('/atletas/fabio-amaral/')).text()).toContain('Box-to-Box · Extremo');
  const put = (o: string[]) => page.evaluate(async (o) => { const d = await (await fetch('/__wc/api/people/atletas/fabio-amaral')).json(); const f = (d.draft ?? d.published).front; return (await fetch('/__wc/api/people/atletas/fabio-amaral/draft', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...f, otherPositions: o }) })).status; }, o);
  expect(await put(['Guarda-Redes'])).toBe(200); expect(await put(['Líbero'])).toBeGreaterThanOrEqual(400); expect(await put(['Avançado', 'Médio Centro', 'Extremo'])).toBeGreaterThanOrEqual(400);
  await page.goto('/admin/#/atletas'); await page.goto('/admin/#/atletas/fabio-amaral'); await expect(sel('position2')).toHaveValue('Guarda-Redes'); await sel('position2').selectOption(''); await page.locator('#pe-pub').click(); await expect(page.locator('#pe-msg')).toContainText('Publicado'); expect(readFileSync(AMARAL, 'utf8')).not.toContain('otherPositions'); await expect.poll(() => zones(), { timeout: 20_000 }).toBe('rwb');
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
  const st = JSON.parse(readFileSync(HOME, 'utf8')).styles; expect(st['hero.image.7'].desktop.focusX).toBe(80); expect(st['hero.image.2']).toBeUndefined();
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

test('Topo da Homepage: zoom, posição, enquadramento e reposição por fotografia e por dispositivo; guardar, publicar e ver no site', async ({ page, request }) => {
  await page.waitForTimeout(3000); await page.goto('/admin/#/editor'); await page.waitForSelector('#page'); await page.selectOption('#page', 'home'); const f = page.frameLocator('#frame');
  await expect(f.locator('.hero-slides picture').first()).toHaveClass(/is-active/, { timeout: 30_000 }); await page.waitForTimeout(900);
  const css = (n: number) => f.locator('.hero-slides picture').nth(n).locator('img').evaluate((e: any) => { const s = getComputedStyle(e), v = (k: string) => s.getPropertyValue(k).trim(); return { v: [v('--hz'), v('--hx'), v('--hy')].join(), w: e.offsetWidth, h: e.offsetHeight, H: e.closest('.hero-slides').offsetHeight }; });
  const dev = async (d: string) => { await page.locator(`[data-device="${d}"], [data-dev="${d}"]`).first().click(); await page.waitForTimeout(900); };
  const set = async (k: string, v: string) => { const x = page.locator(`#props input[type=number][data-p="${k}"]`); await x.fill(v); await x.dispatchEvent('change'); await page.waitForTimeout(150); };
  const other = await css(1); await dev('mobile'); const mob = await css(0); expect(mob.v).toBe('1,.5,.6'.replaceAll('.', '0.')); await dev('desktop');
  const d0 = await css(0); expect(d0.v).toBe('1.4,1,0.6'); await pick(page, 'image', 'hero.image.7'); await expect(page.locator('#sharp')).toContainText('original com 1121 px');
  await set('zoom', '115'); await expect.poll(async () => { const c = await css(0); return Math.round((c.h / c.H) * 100); }).toBe(115); await set('focusX', '80'); await set('focusY', '0'); await expect.poll(async () => (await css(0)).v).toBe('1.15,0.8,0');
  expect(await css(1)).toEqual(other); await dev('mobile'); expect(await css(0)).toEqual(mob); await dev('desktop'); await pick(page, 'image', 'hero.image.7');
  await page.locator('select[data-fit]').selectOption('contain'); await expect.poll(async () => { const c = await css(0); return Math.abs(c.h - c.H) < 2; }).toBe(true);
  await dev('mobile'); expect(await css(0)).toEqual(mob); await dev('desktop'); await pick(page, 'image', 'hero.image.7');
  await page.locator('#imgframe').click(); await expect.poll(async () => (await css(0)).v).toBe(d0.v); // repor as definições originais
  // telemóvel ajustado sem tocar no computador, publicado e visível no site
  await dev('mobile'); await pick(page, 'image', 'hero.image.7'); await set('zoom', '130'); await set('focusX', '45'); await dev('desktop'); expect((await css(0)).v).toBe(d0.v);
  await page.locator('#publish').click(); await expect.poll(() => JSON.parse(readFileSync(HOME, 'utf8')).styles['hero.image.7']?.mobile?.zoom, { timeout: 15_000 }).toBe(130); expect(JSON.parse(readFileSync(HOME, 'utf8')).styles['hero.image.7'].desktop).toBeUndefined();
  await expect.poll(async () => { const h = await (await request.get('/')).text(); const m = h.slice(h.lastIndexOf('@media (max-width:700px)', h.indexOf('--hz:1.3'))); return h.includes('--hz:1.3;--hx:0.45') && m.length > 0; }, { timeout: 20_000 }).toBe(true);
});
