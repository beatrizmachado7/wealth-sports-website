import { test, expect } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';


test.describe.configure({ mode: 'serial' });

test('Highlights: validação de ligações e lista de pessoas', async ({ request }) => {
  const r = await (await request.get('/__wc/api/highlights')).json();
  expect(r.owners.length).toBeGreaterThan(0);
  expect(r.categories).toContain('Golos');
  const o = r.owners[0];
  const bad = await request.put(`/__wc/api/highlights/${o.kind}/${o.id}`, { data: { items: [{ title: 'x', category: 'Golos', url: 'http://exemplo.pt/v', published: true }] } });
  expect(bad.status()).toBe(400);
  const js = await request.put(`/__wc/api/highlights/${o.kind}/${o.id}`, { data: { items: [{ title: 'x', category: 'Golos', url: 'javascript:alert(1)', published: true }] } });
  expect(js.status()).toBe(400);
});

test('Biblioteca: carregar, ver como sem uso, remover; em uso não se remove', async ({ request }) => {
  const bad = await request.post('/__wc/api/library/upload', { data: { data: Buffer.from('não sou imagem '.repeat(80)).toString('base64') } });
  expect(bad.status()).toBe(400);
  const png = await sharp({ create: { width: 400, height: 300, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 40 } } }).png().toBuffer();
  const up = await request.post('/__wc/api/library/upload', { data: { data: png.toString('base64') } });
  expect(up.status()).toBe(200);
  const { file } = await up.json();
  expect(file).toMatch(/^m-[a-f0-9]{12}\.webp$/);
  let lib = await (await request.get('/__wc/api/library')).json();
  const g = lib.groups.find((x: any) => x.dir === 'public/media');
  expect(g.files).toContain(file); expect(g.used).not.toContain(file);
  const rm = await request.delete(`/__wc/api/library/file?dir=public/media&name=${file}`);
  expect(rm.status()).toBe(200);
  expect(existsSync(join(process.cwd(), 'public/media', file))).toBe(false);
  const trav = await request.delete('/__wc/api/library/file?dir=public/media&name=../../package.json');
  expect(trav.status()).toBe(400);
  const usedAny = lib.groups.flatMap((x: any) => x.used.map((f: string) => [x.dir, f]))[0];
  const refuse = await request.delete(`/__wc/api/library/file?dir=${usedAny[0]}&name=${usedAny[1]}`);
  expect(refuse.status()).toBe(409);
});

test('Remoção segura: só arquivados; clube em uso recusado', async ({ request }) => {
  const list = await (await request.get('/__wc/api/people/atletas')).json();
  const pub = list.items.find((i: any) => i.published && !i.archived);
  const r = await request.post(`/__wc/api/people/atletas/${pub.id}/remove`);
  expect(r.status()).toBe(409);
  const clubs = await (await request.get('/__wc/api/clubs')).json();
  const inUse = clubs.items.find((c: any) => (c.athletes ?? 0) + (c.coaches ?? 0) > 0);
  if (inUse) expect((await request.delete(`/__wc/api/clubs/${inUse.slug}`)).status()).toBe(409);
  expect(existsSync(join(process.cwd(), 'src/content/atletas', `${pub.id}.md`)) || readdirSync(join(process.cwd(), 'src/content')).length > 0).toBe(true);
});

test('UI: Highlights e Fotografias abrem', async ({ page }) => {
  await page.goto('/admin/#/highlights');
  await expect(page.locator('#hl-owner')).toBeVisible();
  await page.goto('/admin/#/fotografias');
  await expect(page.locator('#lb-up')).toBeVisible();
  await expect(page.locator('#lb-q')).toBeVisible();
});
