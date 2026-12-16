import { test, expect } from '@playwright/test';
import { existsSync, rmSync, readFileSync, writeFileSync } from 'node:fs';

const N = '2026-12-14-noticia-de-teste', E = 'membro-de-teste';
const FILES = [`src/content/noticias/${N}.md`, `.wc-data/people/noticias/${N}.json`, `src/assets/uploads/noticias/${N}.webp`, `src/content/equipa/${E}.json`, `.wc-data/people/equipa/${E}.json`, `src/assets/uploads/equipa/${E}.webp`, 'public/parceiros/parceiro-de-teste.webp'];
let partners = '', site = '';
const wait = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const clean = () => { for (const f of FILES.filter((x) => /\.(md|json)$/.test(x))) if (existsSync(f)) rmSync(f); wait(2500); for (const f of FILES.filter((x) => !/\.(md|json)$/.test(x))) if (existsSync(f)) rmSync(f); for (const f of ['.wc-data/data/partners.json', '.wc-data/data/site.json']) if (existsSync(f)) rmSync(f); if (partners) writeFileSync('src/data/partners.json', partners); if (site) writeFileSync('src/data/site.json', site); };
test.beforeAll(() => { partners = readFileSync('src/data/partners.json', 'utf8'); site = readFileSync('src/data/site.json', 'utf8'); clean(); });
test.afterAll(clean);
test.describe.configure({ mode: 'serial' });

test('notícias: criar com capa e atleta, publicar local, arquivar', async ({ page, request }) => {
  await page.goto('/admin/#/noticias');
  await expect(page.locator('#pe-rows tr')).not.toHaveCount(0);
  await page.locator('#pe-add').click();
  await page.locator('[name=title]').fill('Notícia de teste');
  await page.locator('[name=date]').fill('2026-12-14');
  await page.locator('[name=excerpt]').fill('Resumo da notícia de teste.');
  await page.locator('[name=body]').fill('Texto de teste.');
  await page.locator('[name=titleEn]').fill('Test news');
  await page.locator('[data-a="tiago-luis"]').check();
  await page.locator('#pe-file').setInputFiles('tests/fixtures/foto-teste.jpg');
  await expect(page.locator('#pe-msg')).toContainText('Imagem carregada');
  await page.locator('[name=published]').check();
  await page.locator('#pe-form button[type=submit]').click();
  await expect(page.locator('#pe-msg')).toContainText('Rascunho guardado');
  const dr = JSON.parse(readFileSync(`.wc-data/people/noticias/${N}.json`, 'utf8'));
  expect(dr.front.cover).toMatch(/^draft:p-[a-f0-9]+\.webp$/);
  expect(existsSync(`src/content/noticias/${N}.md`)).toBe(false);
  // Publicação sem capa (para não deixar imagens órfãs no servidor de desenvolvimento durante os testes)
  const { cover, ...rest } = dr.front;
  const body = { ...rest, title: 'Notícia de teste', body: 'Texto de teste.', published: true };
  expect((await request.put(`/__wc/api/people/noticias/${N}/draft`, { data: body })).status()).toBe(200);
  expect((await request.post(`/__wc/api/people/noticias/${N}/publish`, { data: {} })).status()).toBe(200);
  const md = readFileSync(`src/content/noticias/${N}.md`, 'utf8');
  expect(md).toContain('title: Notícia de teste'); expect(md).toContain('- tiago-luis'); expect(md).not.toContain('cover:');
  await page.goto(`/admin/#/noticias/${N}`);
  page.once('dialog', (d) => d.accept());
  await page.locator('#pe-arch').click();
  await expect.poll(() => readFileSync(`src/content/noticias/${N}.md`, 'utf8')).toContain('archived: true');
});

test('notícias: servidor recusa atleta inexistente, tipo e ligação inválidos', async ({ request }) => {
  const base = { title: 'T', date: '2026-01-01', type: 'Notícia', excerpt: 'r', published: false };
  const put = (o: object) => request.put(`/__wc/api/people/noticias/${N}/draft`, { data: { ...base, ...o } });
  expect((await put({ athletes: ['nao-existe'] })).status()).toBe(400);
  expect((await put({ type: 'Outro' })).status()).toBe(400);
  expect((await put({ sourceUrl: 'http://x.pt' })).status()).toBe(400);
  expect((await put({ date: '2026-13-45' })).status()).toBe(400);
});

test('equipa: criar membro com função e publicar em JSON', async ({ page }) => {
  await page.goto('/admin/#/equipa/novo');
  await page.locator('[name=name]').fill('Membro de Teste');
  await page.locator('[name=role]').fill('Analista');
  await page.locator('[name=published]').check();
  await page.locator('#pe-pub').click();
  await expect.poll(() => existsSync(`src/content/equipa/${E}.json`)).toBe(true);
  const j = JSON.parse(readFileSync(`src/content/equipa/${E}.json`, 'utf8'));
  expect(j.role).toBe('Analista'); expect(j.published).toBe(true);
});

test('parceiros: logótipo em rascunho, publicar copia para public/parceiros e fica visível', async ({ page }) => {
  await page.goto('/admin/#/parceiros');
  await page.locator('#pt-add').click();
  await page.locator('.pt-row').last().locator('[data-f=name]').fill('Parceiro de Teste');
  await page.locator('.pt-row').last().locator('[data-up]').setInputFiles('tests/fixtures/logo-teste.png');
  await expect(page.locator('#pe-msg')).toContainText('Logótipo carregado');
  await page.locator('.pt-row').last().locator('[data-f=name]').fill('Parceiro de Teste');
  await page.locator('#pt-pub').click();
  // a página recarrega-se sozinha depois de publicar: confirmamos pelo ficheiro, não pela mensagem
  await expect.poll(() => existsSync('public/parceiros/parceiro-de-teste.webp'), { timeout: 15_000 }).toBe(true);
  const j = JSON.parse(readFileSync('src/data/partners.json', 'utf8'));
  const p = j.items.find((x: any) => x.name === 'Parceiro de Teste');
  expect(p.logo).toBe('/parceiros/parceiro-de-teste.webp'); expect(p.replace).toBe(false);
  expect(existsSync('public/parceiros/parceiro-de-teste.webp')).toBe(true);
});

test('definições: validar email, guardar e publicar sem perder os outros campos', async ({ page, request }) => {
  const bad = await request.put('/__wc/api/data/site/draft', { data: { email: 'invalido', tagline: 'x', description: 'y' } });
  expect(bad.status()).toBe(400);
  await page.goto('/admin/#/definicoes');
  await page.locator('[name=phone]').fill('+351 900 000 000');
  await page.locator('#st-pub').click();
  await expect(page.locator('#pe-msg')).toContainText('Publicado localmente');
  const j = JSON.parse(readFileSync('src/data/site.json', 'utf8'));
  expect(j.phone).toBe('+351 900 000 000');
  expect(j.ceoQuote.author).toBe('Pedro Maia, CEO'); expect(j.presence.length).toBe(4); expect(j.youtubeChannelId).toBeTruthy();
});

test('traduções, fotografias e contactos abrem com conteúdo real', async ({ page }) => {
  await page.goto('/admin/#/traducoes');
  await expect(page.locator('#view')).toContainText('sem tradução');
  await page.goto('/admin/#/fotografias');
  await expect(page.locator('.lib img').first()).toBeVisible();
  await page.goto('/admin/#/contactos');
  await expect(page.locator('#view')).toContainText('Netlify Forms');
  await page.goto('/admin/#/highlights');
  await expect(page.locator('#hl-owner')).toBeVisible();
});
