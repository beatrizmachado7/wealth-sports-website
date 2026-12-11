import { test, expect, type Page } from '@playwright/test';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const ROOT = '/tmp/wealth-portal-e2e';
const SHOTS = 'docs/wealth-management-portal/screenshots';
const PW = 'palavra-passe-segura-123';
test.describe.configure({ mode: 'serial' });

async function login(page: Page, email: string, pw = PW) {
  await page.goto('/admin/');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Palavra-passe').fill(pw);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

test('sem sessão: só aparece o login, sem dados privados; /admin não é indexável', async ({ page }) => {
  await page.goto('/admin/#/atletas');
  await expect(page.getByRole('heading', { name: 'Wealth Management Portal' })).toBeVisible();
  expect(await page.content()).not.toContain('Tiago Luís');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  const r = await page.request.get('/api/athletes');
  expect(r.status()).toBe(401);
  await page.screenshot({ path: `${SHOTS}/01-login.png` });
});

test('configurar o primeiro administrador e iniciar sessão; login errado é recusado', async ({ page }) => {
  await page.goto('/admin/');
  await page.getByRole('link', { name: /Configurar o primeiro administrador/ }).click();
  await page.getByLabel('Código de configuração').fill('codigo-errado');
  await page.getByLabel('Nome').fill('Beatriz Teste');
  await page.getByLabel('E-mail').fill('admin@wealth.test');
  await page.getByLabel('Palavra-passe').fill(PW);
  await page.getByRole('button', { name: 'Criar administrador' }).click();
  await expect(page.getByText('Código de configuração inválido')).toBeVisible();
  await page.getByLabel('Código de configuração').fill('codigo-e2e');
  await page.getByRole('button', { name: 'Criar administrador' }).click();
  await expect(page.getByText('Administrador criado')).toBeVisible();
  await login(page, 'admin@wealth.test', 'errada-errada-errada');
  await expect(page.getByText('E-mail ou palavra-passe incorretos')).toBeVisible();
  await login(page, 'admin@wealth.test');
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
});

test('visão geral mostra valores reais (iguais aos ficheiros) e navegação funcional', async ({ page }) => {
  await login(page, 'admin@wealth.test');
  const files = readdirSync(`${ROOT}/src/content/atletas`).filter((f) => f.endsWith('.md'));
  const active = files.filter((f) => { const t = readFileSync(`${ROOT}/src/content/atletas/${f}`, 'utf8'); return !/^published:\s*false/m.test(t) && !/^archived:\s*true/m.test(t); }).length;
  await expect(page.locator('.stat', { hasText: 'ATLETAS ATIVOS' }).locator('b')).toHaveText(String(active));
  await expect(page.locator('.stat', { hasText: 'NOTÍCIAS PUBLICADAS' }).locator('b')).toHaveText('3');
  await expect(page.getByText(/analytics|visitantes/i)).toHaveCount(0);
  for (const label of ['Atletas', 'Treinadores', 'Clubes', 'Notícias', 'Highlights', 'Fotografias', 'Páginas', 'Equipa', 'Parceiros', 'Traduções', 'Contactos', 'Utilizadores', 'Definições', 'Visão geral']) await expect(page.locator('.nav').getByText(label, { exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/02-visao-geral.png`, fullPage: true });
});

test('lista de atletas: pesquisa, filtros, paginação', async ({ page }) => {
  await login(page, 'admin@wealth.test');
  await page.locator('.nav').getByText('Atletas', { exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(20);
  await page.getByLabel('Pesquisar por nome ou clube').fill('juventude');
  await page.getByRole('button', { name: 'Filtrar' }).click();
  await expect(page.locator('tbody tr').first()).toContainText(/Juventude/i);
  const n = await page.locator('tbody tr').count();
  expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(20);
  await page.getByLabel('Pesquisar por nome ou clube').fill('');
  await page.getByLabel('Posição', { exact: true }).selectOption('Guarda-Redes');
  await expect(page.locator('tbody tr')).toHaveCount(4);
  await page.goto('/admin/#/atletas');
  await page.getByRole('button', { name: 'Seguinte' }).click();
  await expect(page.getByText(/Página 2 de 2/)).toBeVisible();
  await page.goto('/admin/#/atletas');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/03-atletas.png`, fullPage: true });
});

test('criar atleta: rascunho, fotografia, publicar; o ficheiro só existe depois de publicar', async ({ page }) => {
  await login(page, 'admin@wealth.test');
  await page.goto('/admin/#/atletas/novo');
  await page.getByRole('button', { name: 'Guardar rascunho' }).click();
  await expect(page.getByText('Escolha uma posição da lista')).toBeVisible();
  await page.locator('#f-name').fill('Carlos Exemplo');
  await page.getByLabel('Posição principal').selectOption('Extremo Direito');
  await expect(page.getByText('Grupo no site: Avançados')).toBeVisible();
  await page.getByLabel('Clube atual').fill('Clube Teste FC');
  await page.getByLabel('Altura (cm)').fill('178');
  await page.screenshot({ path: `${SHOTS}/04-editor-geral.png`, fullPage: true });
  await page.getByRole('button', { name: 'Guardar rascunho' }).click();
  await expect(page.getByText('Rascunho guardado')).toBeVisible();
  await expect(page).toHaveURL(/#\/atletas\/carlos-exemplo/);
  expect(existsSync(`${ROOT}/src/content/atletas/carlos-exemplo.md`)).toBe(false);

  await page.getByRole('tab', { name: 'Fotografias' }).click();
  const jpg = await sharp({ create: { width: 900, height: 1200, channels: 3, background: '#556677' } }).jpeg().toBuffer();
  writeFileSync('/tmp/foto-e2e.jpg', jpg);
  await page.locator('#file').setInputFiles('/tmp/foto-e2e.jpg');
  await expect(page.getByText('Fotografia carregada')).toBeVisible();
  await expect(page.locator('#photo-img')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/05-editor-fotografias.png`, fullPage: true });

  await page.getByRole('tab', { name: 'Biografia' }).click();
  await page.locator('textarea[aria-label="Biografia em português"]').fill('Extremo direito de **grande velocidade**.');
  await page.locator('textarea[aria-label="Biografia em inglês"]').fill('Fast right winger.');
  await page.screenshot({ path: `${SHOTS}/06-editor-biografia.png`, fullPage: true });

  await page.getByRole('tab', { name: 'Vídeos' }).click();
  await page.getByRole('button', { name: 'Adicionar vídeo' }).click();
  await page.getByLabel('Título').fill('BEST OF | CARLOS EXEMPLO');
  await page.getByLabel('Endereço do vídeo (YouTube)').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await page.screenshot({ path: `${SHOTS}/07-editor-videos.png`, fullPage: true });

  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByText('Publicado com sucesso')).toBeVisible();
  const md = readFileSync(`${ROOT}/src/content/atletas/carlos-exemplo.md`, 'utf8');
  expect(md).toContain('group: Avançados'); expect(md).toContain('published: true'); expect(md).toContain('dQw4w9WgXcQ'); expect(md).toContain('grande velocidade');
  const photo = await sharp(`${ROOT}/src/assets/uploads/atletas/carlos-exemplo.jpg`).metadata();
  expect(photo.format).toBe('jpeg');
});

test('alterações por guardar: aviso ao sair; cancelar mantém a edição', async ({ page }) => {
  await login(page, 'admin@wealth.test');
  await page.goto('/admin/#/atletas/carlos-exemplo');
  await page.getByLabel('Clube atual').fill('Outro Clube');
  await page.locator('.nav').getByText('Atletas', { exact: true }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('Alterações por guardar');
  await dlg.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByLabel('Clube atual')).toHaveValue('Outro Clube');
  await page.locator('.nav').getByText('Atletas', { exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sair sem guardar' }).click();
  await expect(page.getByRole('heading', { name: 'Atletas', exact: true })).toBeVisible();
});

test('arquivar e restaurar com confirmação', async ({ page }) => {
  await login(page, 'admin@wealth.test');
  await page.goto('/admin/#/atletas/carlos-exemplo');
  await page.getByRole('button', { name: 'Arquivar perfil' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Arquivar' }).click();
  await expect(page.getByText('Perfil arquivado')).toBeVisible();
  expect(readFileSync(`${ROOT}/src/content/atletas/carlos-exemplo.md`, 'utf8')).toMatch(/archived: true/);
  await page.getByRole('button', { name: 'Restaurar perfil' }).click();
  await expect(page.getByText('Perfil restaurado')).toBeVisible();
  await page.getByRole('button', { name: 'Histórico' }).click();
  await expect(page.getByRole('dialog')).toContainText('restaurar');
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
});

test('utilizadores: convite, papel EDITOR sem permissões de administrador', async ({ page, browser }) => {
  await login(page, 'admin@wealth.test');
  await page.locator('.nav').getByText('Utilizadores', { exact: true }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Editora Teste');
  await page.locator('#inv').getByLabel('E-mail').fill('editora@wealth.test');
  await page.getByRole('button', { name: 'Gerar convite' }).click();
  const link = await page.locator('code.link').innerText();
  await page.screenshot({ path: `${SHOTS}/08-utilizadores.png`, fullPage: true });
  const ctx = await browser.newContext(); const p2 = await ctx.newPage();
  await p2.goto(link.replace(/^https?:\/\/[^/]+/, 'http://localhost:4322'));
  await p2.locator('input[name=password]').fill(PW); await p2.locator('input[name=again]').fill(PW);
  await p2.getByRole('button', { name: 'Guardar' }).click();
  await login(p2, 'editora@wealth.test');
  await expect(p2.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
  await expect(p2.locator('.nav').getByText('Utilizadores', { exact: true })).toHaveCount(0);
  await p2.goto('/admin/#/atletas/carlos-exemplo');
  await expect(p2.getByRole('button', { name: 'Guardar rascunho' })).toBeVisible();
  await expect(p2.getByRole('button', { name: 'Publicar', exact: true })).toHaveCount(0);
  await expect(p2.getByRole('button', { name: 'Enviar para aprovação' })).toBeVisible();
  expect((await p2.request.get('/api/users')).status()).toBe(403);
  expect((await p2.request.post('/api/athletes/carlos-exemplo/publish')).status()).toBe(403);
  await ctx.close();
});

const png = () => sharp({ create: { width: 640, height: 640, channels: 3, background: '#3a5a8a' } }).jpeg().toBuffer();
const dlgConfirm = async (page: Page, name: string) => page.locator('dialog').getByRole('button', { name }).click();

test('todos os módulos estão operacionais: menu sem «Em breve» e páginas carregam sem erros', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await login(page, 'admin@wealth.test');
  await expect(page.getByText('Em breve')).toHaveCount(0);
  for (const [hash, h1] of [['#/m/noticias', 'Notícias'], ['#/m/equipa', 'Equipa'], ['#/m/treinadores', 'Treinadores'], ['#/m/clubes', 'Clubes'], ['#/modulo/paginas', 'Páginas legais'], ['#/modulo/parceiros', 'Parceiros'], ['#/modulo/definicoes', 'Definições'], ['#/modulo/contactos', 'Contactos'], ['#/modulo/traducoes', 'Traduções'], ['#/fotografias', 'Fotografias'], ['#/highlights', 'Highlights']]) {
    await page.goto('/admin/' + hash);
    await expect(page.locator('main h1').first()).toHaveText(h1);
  }
  expect(errors).toEqual([]);
  await page.goto('/admin/#/m/noticias'); await expect(page.locator('tbody tr')).toHaveCount(3);
  await page.screenshot({ path: `${SHOTS}/10-noticias-lista.png`, fullPage: true });
  await page.goto('/admin/#/m/equipa'); await expect(page.locator('tbody tr')).toHaveCount(4);
  await page.goto('/admin/#/fotografias'); await expect(page.locator('.gitem').first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/14-fotografias.png` });
  await page.goto('/admin/#/highlights'); await expect(page.locator('tbody tr').first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/15-highlights.png` });
  await page.goto('/admin/#/modulo/traducoes'); await expect(page.getByText(/Traduções em falta|Não há traduções em falta/)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/16-traducoes.png`, fullPage: true });
});

test('notícia: criar pela interface, carregar capa e publicar; o ficheiro só existe depois de publicar', async ({ page }, info) => {
  await login(page, 'admin@wealth.test');
  await page.goto('/admin/#/m/noticias/novo');
  await page.locator('#f-title').fill('Vitória histórica em Dezembro');
  await page.locator('#f-date').fill('2026-12-09');
  await page.locator('#f-excerpt').fill('Resumo da notícia criada nos testes.');
  await page.locator('[data-p="__body"]').fill('Texto completo da notícia de teste.');
  await page.locator('#save').click();
  await expect(page).toHaveURL(/#\/m\/noticias\/2026-12-vitoria-historica-em-dezembro/);
  expect(existsSync(`${ROOT}/src/content/noticias/2026-12-vitoria-historica-em-dezembro.md`)).toBe(false);
  await page.locator('[data-up="cover"]').setInputFiles({ name: 'capa.jpg', mimeType: 'image/jpeg', buffer: await png() });
  await expect(page.locator('.toast')).toContainText('Imagem carregada');
  await expect(page.locator('img.imgprev')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/11-noticia-editor.png`, fullPage: true });
  await page.locator('#publish').click(); await dlgConfirm(page, 'Publicar');
  await expect(page.locator('.toast').last()).toContainText('Publicado');
  const md = readFileSync(`${ROOT}/src/content/noticias/2026-12-vitoria-historica-em-dezembro.md`, 'utf8');
  expect(md).toMatch(/published: true/); expect(md).toMatch(/Texto completo da notícia de teste\./); expect(md).toMatch(/cover: \.\.\/\.\.\/assets\/uploads\/noticias\//);
  expect(readdirSync(`${ROOT}/src/assets/uploads/noticias`).some((f) => f.startsWith('2026-12-vitoria'))).toBe(true);
  // validação visível
  await page.goto('/admin/#/m/noticias/novo'); await page.locator('#save').click();
  await expect(page.locator('.err').first()).toBeVisible();
  void info;
});

test('clube: o logótipo é convertido em PNG transparente 256×256', async ({ page }) => {
  await login(page, 'admin@wealth.test');
  await page.goto('/admin/#/m/clubes/novo');
  await page.locator('#f-name').fill('CD Exemplo'); await page.locator('#f-country').fill('Portugal');
  await page.locator('#save').click();
  await expect(page).toHaveURL(/#\/m\/clubes\/cd-exemplo/);
  const logo = await sharp({ create: { width: 800, height: 300, channels: 3, background: '#ffffff' } }).composite([{ input: await sharp({ create: { width: 180, height: 180, channels: 3, background: '#117733' } }).png().toBuffer(), left: 310, top: 60 }]).jpeg().toBuffer();
  await page.locator('[data-up="logo"]').setInputFiles({ name: 'logo.jpg', mimeType: 'image/jpeg', buffer: logo });
  await expect(page.locator('.toast')).toContainText('Imagem carregada');
  await page.locator('#save').click();
  await page.locator('#publish').click(); await dlgConfirm(page, 'Publicar');
  await expect(page.locator('.toast').last()).toContainText('Publicado');
  const f = readdirSync(`${ROOT}/src/assets/uploads/clubes`).find((x) => x.startsWith('cd-exemplo'))!;
  const meta = await sharp(`${ROOT}/src/assets/uploads/clubes/${f}`).metadata();
  expect([meta.format, meta.width, meta.height, meta.hasAlpha]).toEqual(['png', 256, 256, true]);
  await page.screenshot({ path: `${SHOTS}/12-clube-editor.png`, fullPage: true });
  await page.goto('/admin/#/m/clubes'); await expect(page.getByText('CD Exemplo')).toBeVisible();
});

test('contactos e parceiros: editar e publicar altera apenas o que mudou', async ({ page }) => {
  await login(page, 'admin@wealth.test');
  const before = JSON.parse(readFileSync(`${ROOT}/src/data/site.json`, 'utf8'));
  await page.goto('/admin/#/modulo/contactos');
  await page.locator('#f-email').fill('geral@wealthsports.pt');
  await page.locator('#save').click(); await expect(page.locator('.toast').last()).toContainText('Rascunho guardado');
  await page.screenshot({ path: `${SHOTS}/13-contactos.png`, fullPage: true });
  await page.locator('#publish').click(); await dlgConfirm(page, 'Publicar');
  await expect(page.locator('.toast').last()).toContainText('Publicado');
  const after = JSON.parse(readFileSync(`${ROOT}/src/data/site.json`, 'utf8'));
  expect(after.email).toBe('geral@wealthsports.pt');
  expect({ ...after, email: before.email }).toEqual(before);
  // parceiros
  const n = JSON.parse(readFileSync(`${ROOT}/src/data/partners.json`, 'utf8')).items.length;
  await page.goto('/admin/#/modulo/parceiros');
  await page.locator('[data-add="items"]').click();
  await page.locator('#f-items_' + n + '_name').fill('Parceiro Novo');
  await page.locator('#save').click(); await expect(page.locator('.toast').last()).toContainText('Rascunho guardado');
  await page.locator('#publish').click(); await dlgConfirm(page, 'Publicar');
  await expect(page.locator('.toast').last()).toContainText('Publicado');
  expect(JSON.parse(readFileSync(`${ROOT}/src/data/partners.json`, 'utf8')).items.length).toBe(n + 1);
});

test('editor sem permissão de administrador: não vê Publicar nos módulos', async ({ page }) => {
  await login(page, 'editora@wealth.test');
  await page.goto('/admin/#/m/noticias/novo');
  await expect(page.locator('#save')).toBeVisible(); await expect(page.locator('#publish')).toHaveCount(0); await expect(page.locator('#submit')).toBeVisible();
  const r = await page.request.post('/api/m/noticias/x/publish', { headers: { 'x-csrf-token': 'x' } });
  expect([401, 403]).toContain(r.status());
});

test('responsivo: sem overflow horizontal em 390, 768, 1024, 1440 e 1920; menu móvel funciona', async ({ page }) => {
  await login(page, 'admin@wealth.test');
  for (const [w, h] of [[390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const hash of ['#/', '#/atletas', '#/atletas/carlos-exemplo', '#/utilizadores', '#/m/noticias', '#/m/noticias/novo', '#/m/clubes/novo', '#/modulo/contactos', '#/modulo/parceiros', '#/modulo/traducoes', '#/fotografias', '#/highlights']) {
      await page.goto('/admin/' + hash); await page.waitForTimeout(250);
      const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(o, `overflow ${w}px ${hash}`).toBeLessThanOrEqual(0);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/#/'); 
  await expect(page.locator('.side')).not.toBeInViewport();
  await page.getByRole('button', { name: 'Abrir menu' }).click();
  await expect(page.locator('.side')).toBeInViewport();
  await page.screenshot({ path: `${SHOTS}/09-mobile-menu.png` });
});
