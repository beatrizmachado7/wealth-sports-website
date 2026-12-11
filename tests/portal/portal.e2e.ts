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

test('responsivo: sem overflow horizontal em 390, 768, 1024, 1440 e 1920; menu móvel funciona', async ({ page }) => {
  await login(page, 'admin@wealth.test');
  for (const [w, h] of [[390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const hash of ['#/', '#/atletas', '#/atletas/carlos-exemplo', '#/utilizadores']) {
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
