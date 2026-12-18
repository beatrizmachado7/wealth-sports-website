import { test, expect, type Page } from '@playwright/test';
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';

const PUB = 'src/data/social.json';
const DRAFT = '.wc-data/data/social.json';
let original = '', homePub = '';
test.beforeAll(() => { original = readFileSync(PUB, 'utf8'); homePub = readFileSync('src/content/visual/home.json', 'utf8'); });
test.afterEach(() => { writeFileSync(PUB, original); writeFileSync('src/content/visual/home.json', homePub); for (const d of [DRAFT, '.wc-data/drafts/home.json', '.wc-data/drafts/shell.json']) if (existsSync(d)) rmSync(d); });
// restaurar ficheiros faz o servidor de desenvolvimento recarregar as páginas: esperamos que isso termine antes do teste seguinte
test.afterAll(async () => { await new Promise((r) => setTimeout(r, 4000)); });
test.describe.configure({ mode: 'serial' });

async function open(page: Page) {
  await page.goto('/admin/#/editor');
  const f = page.frameLocator('#frame');
  await expect(f.locator('[data-wc-id="hero"]')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(900);
  return f;
}

test('clicar num ícone abre «Editar rede social» sem navegar; validação, ocultar e cancelar', async ({ page }) => {
  const f = await open(page);
  const ig = f.locator('.header-social a[data-wc-social="instagram"]');
  await ig.hover();
  await expect(f.locator('#wc-hint')).toHaveText('Editar rede social');
  await ig.click();
  const dlg = page.getByRole('dialog', { name: 'Editar rede social' });
  await expect(dlg).toBeVisible();
  await expect(page.frameLocator('#frame').locator('.header-social')).toBeVisible(); // continua no editor, sem abrir separador
  // endereço inseguro é recusado
  await dlg.locator('[name=url]').fill('javascript:alert(1)');
  await dlg.getByRole('button', { name: 'Guardar alterações' }).click();
  await expect(dlg.locator('.err')).toContainText('endereço inválido');
  // ocultar: cabeçalho e rodapé passam a mostrar 3
  await dlg.locator('[name=url]').fill('https://www.instagram.com/wealth_sports/');
  await dlg.locator('[name=visible]').uncheck();
  await expect(f.locator('.header-social a')).toHaveCount(3);
  await expect(f.locator('#footer .footer-social a')).toHaveCount(3);
  // cancelar repõe
  await dlg.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dlg).toBeHidden();
  await expect(f.locator('.header-social a')).toHaveCount(4);
  expect(existsSync(DRAFT)).toBe(false);
});

test('editar nome/link/tamanho/cor, adicionar e remover; guarda rascunho e o público não muda', async ({ page, request }) => {
  const f = await open(page);
  await f.locator('#footer .footer-social a[data-wc-social="youtube"]').click();
  const dlg = page.getByRole('dialog', { name: 'Editar rede social' });
  await dlg.locator('[name=name]').fill('YouTube Wealth');
  await dlg.locator('[name=size]').fill('28'); await dlg.locator('[name=size]').dispatchEvent('input');
  await dlg.locator('[name=color]').fill('#a07e54');
  await expect(f.locator('.header-social a[data-wc-social="youtube"] svg')).toHaveAttribute('width', '28');
  await expect(f.locator('.header-social a[data-wc-social="youtube"]')).toHaveAttribute('aria-label', 'YouTube Wealth');
  await dlg.getByRole('button', { name: '+ Adicionar rede social' }).click();
  await dlg.locator('[name=name]').fill('X');
  await dlg.locator('[name=url]').fill('https://x.com/wealth');
  await dlg.getByTitle('X', { exact: true }).click();
  await expect(f.locator('.header-social a')).toHaveCount(5);
  // remover a rede LinkedIn (separador 4) pede confirmação
  await dlg.getByRole('tab', { name: 'LinkedIn' }).click();
  const rm = dlg.locator('#soc-rm'); await rm.click(); await expect(rm).toHaveText('Confirmar remoção'); await rm.click();
  await expect(f.locator('.header-social a')).toHaveCount(4);
  await dlg.getByRole('button', { name: 'Guardar alterações' }).click();
  await expect(dlg).toBeHidden();
  const d = JSON.parse(readFileSync(DRAFT, 'utf8'));
  expect(d.items.map((i: any) => i.name)).toEqual(['Instagram', 'YouTube Wealth', 'Facebook', 'X']);
  expect(d.items[1]).toMatchObject({ size: 28, color: '#a07e54' });
  expect(readFileSync(PUB, 'utf8')).toBe(original); // público intacto
  const html = await (await request.get('/')).text();
  expect(html).not.toContain('YouTube Wealth');
});

test('publicar grava a configuração central e o site usa-a (cabeçalho, rodapé e «Segue-nos»)', async ({ page, request }) => {
  const f = await open(page);
  await f.locator('.header-social a[data-wc-social="facebook"]').click();
  const dlg = page.getByRole('dialog', { name: 'Editar rede social' });
  await dlg.locator('[name=name]').fill('Facebook Wealth');
  await dlg.getByRole('button', { name: 'Guardar alterações' }).click();
  await page.locator('#publish').click();
  await expect(page.locator('#status')).toContainText('Publicado no conteúdo local', { timeout: 20_000 });
  expect(JSON.parse(readFileSync(PUB, 'utf8')).items[2].name).toBe('Facebook Wealth');
  await expect.poll(async () => (await (await request.get('/')).text()).split('Facebook Wealth').length - 1, { timeout: 20_000 }).toBeGreaterThanOrEqual(3);
});
