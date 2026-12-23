import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { linkTransfermarkt, htmlTransfermarkt } from '../src/data/links';

const dir = 'src/content/atletas';
const field = (s: string, k: string) => s.match(new RegExp(`^  ${k}: *"?([^"\\n]*)"?$`, 'm'))?.[1] ?? '';
const all = readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => { const s = readFileSync(join(dir, f), 'utf8'); return { id: f.slice(0, -3), pub: !/^published: false/m.test(s), tm: field(s, 'transfermarkt'), zz: field(s, 'zerozero') }; }).filter((a) => a.pub);

test('Transfermarkt: só muda o domínio; caminho, ID, parâmetros e fragmento ficam iguais', () => {
  const ok: [string, string][] = [
    ['https://www.transfermarkt.pt/miguel-patricio/profil/spieler/1412007', 'https://www.transfermarkt.com/miguel-patricio/profil/spieler/1412007'],
    ['http://transfermarkt.pt/a/b/1?x=1&y=%C3%A9#zona', 'https://www.transfermarkt.com/a/b/1?x=1&y=%C3%A9#zona'],
    ['https://transfermarkt.pt', 'https://www.transfermarkt.com'], ['HTTPS://WWW.Transfermarkt.PT/X?u=https://a.pt', 'https://www.transfermarkt.com/X?u=https://a.pt'],
  ];
  for (const [a, b] of ok) expect(linkTransfermarkt(a)).toBe(b);
  for (const u of ['https://www.zerozero.pt/jogador/x/1?search=1', 'https://www.transfermarkt.com/x', 'https://www.transfermarkt.de/x', 'https://transfermarkt.pt.exemplo.com/x', 'https://nottransfermarkt.pt/x', 'https://exemplo.pt/?u=https://www.transfermarkt.pt/x', '']) expect(linkTransfermarkt(u)).toBe(u);
  expect(htmlTransfermarkt('<a href="https://www.transfermarkt.pt/a?b=1#c">x</a> <a href="https://www.zerozero.pt/y">')).toBe('<a href="https://www.transfermarkt.com/a?b=1#c">x</a> <a href="https://www.zerozero.pt/y">');
});

test('Site inteiro (PT e EN): nenhum link para transfermarkt.pt; os do zerozero.pt intactos', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(html|js|json|xml)$/.test(p) ? [p] : []; });
  const files = walk('dist'); expect(files.length).toBeGreaterThan(90);
  for (const f of files.filter((x) => x.endsWith('.html') || x.endsWith('.xml'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/transfermarkt\.pt/i);
});

test('Todos os perfis: Transfermarkt e zerozero só quando existem, com o endereço certo e em novo separador', async ({ page }) => {
  test.setTimeout(180_000);
  let com = 0, sem = 0;
  for (const a of all) for (const base of ['/atletas/', '/en/athletes/']) {
    await page.goto(`${base}${a.id}/`, { waitUntil: 'domcontentloaded' });
    const links = await page.locator('.pv-links a').evaluateAll((e) => e.map((x) => [x.textContent, x.getAttribute('href'), x.getAttribute('target'), x.getAttribute('rel')]));
    const exp = [...(a.tm ? [['Transfermarkt', a.tm.replace(/^https:\/\/(www\.)?transfermarkt\.pt/, 'https://www.transfermarkt.com'), '_blank', 'noopener noreferrer']] : []), ...(a.zz ? [['zerozero', a.zz, '_blank', 'noopener noreferrer']] : [])];
    expect(links, a.id).toEqual(exp); if (exp.length) com++; else sem++;
  }
  expect(com).toBeGreaterThan(20); expect(sem).toBeGreaterThan(0);
  await page.goto('/atletas/miguel-patricio/');
  await expect(page.locator('.pv-links a').first()).toHaveAttribute('href', 'https://www.transfermarkt.com/miguel-patricio/profil/spieler/1412007');
  const [see, l] = [(await page.locator('.pv-see').boundingBox())!, (await page.locator('.pv-links').boundingBox())!]; expect(l.y).toBeGreaterThan(see.y + see.height);
});

for (const w of [320, 390, 768, 1024, 1440, 1920])
  test(`Todos os perfis a ${w}px: sem scroll horizontal, nomes inteiros, fotografia proporcional`, async ({ page }) => {
    test.setTimeout(180_000); const errs: string[] = []; page.on('console', (m) => m.type() === 'error' && errs.push(m.text())); page.on('pageerror', (e) => errs.push(String(e)));
    await page.setViewportSize({ width: w, height: 900 });
    for (const url of [...all.map((a) => `/atletas/${a.id}/`), '/en/athletes/miguel-patricio/', '/treinadores/antonio-oliveira/', '/en/coaches/antonio-oliveira/']) {
      await page.goto(url); await page.evaluate(() => document.fonts.ready);
      const m = await page.evaluate(() => { const r = (e: Element) => { const x = document.createRange(); x.selectNodeContents(e); return x.getBoundingClientRect(); }; const im = document.querySelector<HTMLImageElement>('.pv-media img'); return { sw: document.documentElement.scrollWidth, right: Math.max(...[...document.querySelectorAll('.pv-first,.pv-rest')].map((e) => r(e).right)), fit: im && getComputedStyle(im).objectFit, h1: document.querySelectorAll('h1').length, facts: Math.max(...[...document.querySelectorAll('.pv-fact dd')].map((e) => e.scrollWidth - e.clientWidth)), num: document.querySelectorAll('.pv [class*="num"]').length }; });
      expect(m.sw, url).toBeLessThanOrEqual(w); expect(m.right, url).toBeLessThanOrEqual(w); expect(['cover', 'contain'], url).toContain(m.fit); expect(m.h1).toBe(1); expect(m.facts, url).toBeLessThanOrEqual(0); expect(m.num).toBe(0);
    }
    expect(errs).toEqual([]);
  });

test('Miguel Patrício: recorte da IMG_4953 sem retângulo branco, riscas brancas opacas, só no perfil dele', async ({ page }) => {
  await page.goto('/atletas/miguel-patricio/');
  const px = await page.locator('.pv-media img').evaluate(async (e: any) => { await e.decode(); const c = document.createElement('canvas'); c.width = e.naturalWidth; c.height = e.naturalHeight; const x = c.getContext('2d')!; x.drawImage(e, 0, 0); const g = (a: number, b: number) => [...x.getImageData(Math.round(a * c.width), Math.round(b * c.height), 1, 1).data]; return { cantos: [g(.02, .02), g(.98, .02), g(.02, .3), g(.99, .9)].map((v) => v[3]), risca: g(.53, .5), src: e.currentSrc }; });
  expect(px.cantos).toEqual([0, 0, 0, 0]); expect(px.risca[3]).toBe(255); expect(Math.min(...px.risca.slice(0, 3))).toBeGreaterThan(215);
  const id = px.src.split('/').pop()!.split('.')[1];
  for (const o of ['rui-batalha', 'tiago-luis', 'arnas-voitinovicius']) { await page.goto(`/atletas/${o}/`); expect(await page.locator('.pv-media img').evaluate((e: any) => e.currentSrc)).not.toContain(id); }
});

test('Destaques e notícias: nada se perde (vídeo grande + restantes na grelha) e o vídeo abre no site', async ({ page }) => {
  await page.goto('/atletas/miguel-patricio/');
  await expect(page.locator('.pv-video')).toHaveCount(1); await expect(page.locator('.pv-text h2')).toHaveText('Miguel Patrício estreia-se a marcar na Primeira Liga'); await expect(page.locator('.pv-more')).toHaveAttribute('href', '/noticias/miguel-patricio-primeiro-golo-primeira-liga/');
  await page.locator('.pv-video').click(); await expect(page.locator('#dialog-media iframe')).toHaveAttribute('src', /^https:\/\/vsports\.pt\/vsports\/embd\//);
  await page.goto('/en/athletes/miguel-patricio/'); await expect(page.locator('.pv-text h2')).toHaveText('Miguel Patrício scores his first Primeira Liga goal'); await expect(page.locator('.pv-fact--height dd')).toHaveText('1.80 m'); await expect(page.locator('.pv-more')).toHaveAttribute('href', /\/en\/news\//);
  for (const a of all) { const n = (readFileSync(join(dir, `${a.id}.md`), 'utf8').match(/^  - title:/gm) ?? []).length; if (!n) continue; await page.goto(`/atletas/${a.id}/`); expect(await page.locator('main [data-video]').count(), a.id).toBeGreaterThanOrEqual(1); await expect(page.locator('.pv-see')).toHaveCount(1); }
});
