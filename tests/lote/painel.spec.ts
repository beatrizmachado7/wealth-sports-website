import { test, expect, type Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { ambiente, id, nome, cor } from './ambiente.ts';

/** Painel real (página construída) sobre a aplicação real do servidor, com GitHub e Netlify simulados. */
let A: Awaited<ReturnType<typeof ambiente>>; let web: Server; let url = ''; let posts: string[] = []; let cortar = 0;
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const SHOTS = process.env.LOTE_CAPTURAS;
const captura = async (p: Page, n: string) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.waitForTimeout(500); await p.screenshot({ path: join(SHOTS, n + '.png') }); } };
test.beforeAll(async () => {
  if (!existsSync('dist/admin/index.html')) throw new Error('Falta o painel construído: corre primeiro WC_KEEP_ADMIN=1 npm run build');
  A = await ambiente();
  web = createServer((req, res) => { const ch: Buffer[] = []; req.on('data', (c) => ch.push(c)); req.on('end', async () => {
    const u = new URL(req.url!, url);
    if (u.pathname.startsWith('/__wc/api')) {
      if (req.method !== 'GET') posts.push(u.pathname.replace('/__wc/api', ''));
      const r: Response = await A.app.handle(new Request(url + req.url, { method: req.method, headers: req.headers as any, body: ch.length ? Buffer.concat(ch) : undefined }));
      if (cortar && u.pathname.endsWith('/publicar')) { cortar--; req.socket.destroy(); return; } // o servidor trabalhou, mas a resposta perdeu-se
      res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const f = join('dist', u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname); if (!existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f));
  }); });
  await new Promise<void>((r) => web.listen(0, r)); url = `http://localhost:${(web.address() as any).port}`;
});
test.afterAll(() => { web.close(); A.fim(); });
test.beforeEach(async ({ context }) => { await A.limpar(); posts = []; cortar = 0; process.env.WC_CONTENT_ROOT = A.app.area; const [n, v] = A.admin.split('='); await context.addCookies([{ name: n, value: v, url }]); });
const abrir = async (page: Page, hash = 'atletas') => { await page.goto(`${url}/admin/#/${hash}`); const b = page.locator('#lote-open'); await expect(b).toBeVisible(); return b; };
const cartao = (page: Page, n: number) => page.locator(`.lote-card[data-id="${id(n)}"]`);

test('zero rascunhos: botão desligado e explicação, na página inicial e na lista de atletas', async ({ page }) => {
  for (const h of ['visao-geral', 'atletas']) { const b = await abrir(page, h); await expect(b).toBeDisabled(); await expect(page.locator('.lote-bar')).toContainText('Não há rascunhos de atletas por publicar'); await expect(page.locator('.lote-bar')).toContainText('Atletas 0'); }
  await page.goto(`${url}/admin/#/treinadores`); await expect(page.locator('#pe-rows')).toBeAttached(); await expect(page.locator('.lote-bar')).toHaveCount(0);
});

test('20 fichas: rever, escolher, cancelar, publicar com duplo clique; um só commit; «enviado» distinto de «atualizado»', async ({ page }) => {
  test.slow(); for (let n = 1; n <= 20; n++) await A.rascunho(n, n % 5 === 0 ? { club: 'Clube Novo', competition: 'Liga Nova' } : {}, { foto: cor(n, 62), png: n % 4 === 0 ? cor(n, 72) : undefined }); await A.rascunho(24, {}, { png: null });
  const c0 = A.gh.pushed.length; let b = await abrir(page, 'visao-geral'); await expect(b).toContainText('21'); await expect(page.locator('.metric', { hasText: 'Atletas por publicar' })).toContainText('21'); await captura(page, '1-pagina-inicial'); b = await abrir(page, 'atletas'); await expect(b).toContainText('Publicar todas as alterações'); await expect(b).toContainText('21'); await captura(page, '2-lista-atletas');
  await b.click(); const d = page.locator('dialog.lote'); await expect(d.locator('.lote-card')).toHaveCount(21); await expect(d).toContainText('ATLETAS'); await expect(page.locator('#lote-go')).toHaveText('Publicar 21 atletas'); expect(posts).toEqual([]);
  await expect(cartao(page, 1).locator('.lote-img img')).toHaveCount(2); await expect.poll(() => cartao(page, 1).locator('.lote-img img').evaluateAll((l) => l.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true); await captura(page, '3-revisao');
  await cartao(page, 24).scrollIntoViewIfNeeded(); await expect(cartao(page, 24)).toContainText('Removida');
  await page.locator('#lote-none').click(); await expect(page.locator('#lote-go')).toBeDisabled(); await expect(page.locator('#lote-count')).toHaveText('0 de 21 selecionados'); await page.locator('#lote-all').click(); await expect(page.locator('#lote-count')).toHaveText('21 de 21 selecionados'); await cartao(page, 24).locator('[data-pick]').uncheck(); await expect(page.locator('#lote-go')).toHaveText('Publicar 20 atletas');
  await d.locator('footer [data-close]').click(); await expect(d).toHaveCount(0); expect(A.gh.pushed.length).toBe(c0); expect(posts).toEqual([]); expect(await A.pendentes()).toHaveLength(21);
  await b.click(); await cartao(page, 24).locator('[data-pick]').uncheck(); await page.locator('#lote-go').dblclick(); await expect(d.locator('.lote-ok')).toContainText('20 atletas enviados para publicação'); await expect(page.locator('#lote-live')).toContainText('ainda não está atualizado'); await captura(page, '5-enviado');
  expect(posts.filter((p) => p === '/lote/atletas/publicar')).toHaveLength(1); expect(posts.some((p) => /\/publish$/.test(p))).toBe(false); expect(A.gh.pushed.length).toBe(c0 + 1); expect(await A.pendentes()).toEqual([id(24)]);
  A.gh.deployTo(A.bundle); await expect(page.locator('#lote-live')).toContainText('já está atualizado', { timeout: 20_000 }); await captura(page, '6-atualizado');
  await d.locator('footer [data-close]').click(); await expect(page.locator('#lote-open')).toContainText('1'); await page.reload(); await expect(page.locator('#lote-open')).toContainText('1');
});

test('menor, oculto e ficha alterada depois do rascunho pedem confirmação; nada fica visível sem querer', async ({ page }) => {
  await A.rascunho(21, { club: 'Clube do Menor' }); await A.rascunho(22, { published: true }); await A.rascunho(23, { club: 'Normal' }); const p = `src/content/atletas/${id(20)}.md`; await A.rascunho(20, { club: 'Rascunho antigo' }); await new Promise((r) => setTimeout(r, 1100)); A.gh.external(p, A.gh.read(p)!.toString().replace(/height: \d+/, 'height: 201')); const c0 = A.gh.pushed.length;
  await (await abrir(page)).click(); await expect(page.locator('#lote-go')).toHaveText('Publicar 1 atleta'); await expect(cartao(page, 22)).toContainText('Passa a aparecer no site'); await expect(cartao(page, 20)).toContainText('alterada depois de este rascunho'); await expect(cartao(page, 20)).toContainText('201');
  await page.locator('#lote-all').click(); await expect(page.locator('#lote-go')).toBeDisabled(); await expect(page.locator('#lote-need')).toContainText('Falta confirmar'); await captura(page, '4-confirmacoes');
  for (const n of [20, 21, 22]) await cartao(page, n).locator('[data-ok]').check(); await page.locator('#lote-go').click(); await expect(page.locator('.lote-ok')).toContainText('4 atletas enviados'); expect(A.gh.pushed.length).toBe(c0 + 1);
});

test('conflito, problema e ligação perdida: mensagens claras e nunca dois commits', async ({ page }) => {
  await A.rascunho(5, { competition: 'A' }); await A.rascunho(6, { competition: 'A' }); const c0 = A.gh.pushed.length; await (await abrir(page)).click(); await expect(page.locator('.lote-card')).toHaveCount(2);
  await A.rascunho(6, { competition: 'B' }); await page.locator('#lote-go').click(); await expect(page.locator('.notice.err')).toContainText('Nada foi publicado'); await expect(page.locator('.notice.err')).toContainText(nome(6)); await captura(page, '7-conflito'); expect(A.gh.pushed.length).toBe(c0);
  await page.locator('#lote-again').click(); await expect(cartao(page, 6)).toContainText('B'); cortar = 9; await page.locator('#lote-go').click(); await expect(page.locator('.notice.err')).toContainText('ligação falhou'); cortar = 0; await page.locator('#lote-again').click(); await expect(page.locator('.lote-ok')).toContainText('2 atletas enviados'); expect(A.gh.pushed.length).toBe(c0 + 1); expect(await A.pendentes()).toEqual([]);
});

test('telemóvel: revisão em ecrã inteiro, sem deslize lateral, botões fáceis de tocar', async ({ browser }) => {
  for (const n of [9, 10]) await A.rascunho(n, { club: 'Clube Novo' }, { foto: cor(n, 60), png: cor(n, 70) }); const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); const [n, v] = A.admin.split('='); await c.addCookies([{ name: n, value: v, url }]); const page = await c.newPage();
  const b = await abrir(page); await captura(page, '8-telemovel-lista'); await b.tap(); await expect(page.locator('.lote-card')).toHaveCount(2); await expect.poll(() => page.locator('.lote-img img').evaluateAll((l) => l.length === 7 && l.slice(0, 4).every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true); await captura(page, '9-telemovel-revisao');
  expect(await page.evaluate(() => { const b = document.querySelector('.lote-body')!; return [b.scrollWidth - b.clientWidth, innerWidth, Math.round(document.querySelector('dialog.lote')!.getBoundingClientRect().left), Math.round(document.querySelector('dialog.lote')!.getBoundingClientRect().width)]; })).toEqual([0, 390, 0, 390]); for (const s of ['#lote-go', '.lote footer [data-close]', '.lote-pick']) expect((await page.locator(s).first().boundingBox())!.height).toBeGreaterThanOrEqual(40);
  await page.keyboard.press('Escape'); await expect(page.locator('dialog.lote')).toHaveCount(0); expect(await A.pendentes()).toHaveLength(2); await c.close();
});
