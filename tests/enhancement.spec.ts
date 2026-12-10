import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';

/* Atletas publicados e respetivo grupo, lidos diretamente do conteúdo (fonte única) */
const athletes = readdirSync('src/content/atletas').filter((f) => f.endsWith('.md')).map((f) => {
  const src = readFileSync(`src/content/atletas/${f}`, 'utf8');
  const get = (k: string) => (src.match(new RegExp(`^${k}:\\s*"?([^"\\n]*)"?`, 'm')) || [])[1]?.trim() ?? '';
  return { slug: f.replace(/\.md$/, ''), name: get('name'), group: get('group'), position: get('position'), published: get('published') !== 'false' };
}).filter((a) => a.published);
const GROUPS = ['Guarda-redes', 'Defesas', 'Médios', 'Avançados'];

test('Hero: título, sem contagem de atletas e localizações novas', async ({ page }) => {
  await page.goto('/');
  const h1 = page.locator('h1.hero-title');
  await expect(h1.locator('.ht-top')).toHaveText('CARREIRAS QUE');
  await expect(h1.locator('.ht-main')).toContainText('FAZEM');
  await expect(h1.locator('.outline')).toHaveText('história.');
  await expect(page.locator('.hero .kicker-num')).toHaveCount(0);
  expect(await page.locator('.hero').innerText()).not.toMatch(/\d+\s+atletas/i);
  await expect(page.locator('.hero-foot')).toHaveText('Lisboa · Porto · Vilnius · São Paulo · Toronto');
  // tamanhos: CARREIRAS QUE mais pequeno e centrado sobre FAZEM história.
  const [top, main] = await Promise.all([h1.locator('.ht-top').boundingBox(), h1.locator('.ht-main').boundingBox()]);
  expect(top!.height).toBeLessThan(main!.height);
  expect(Math.abs(top!.x + top!.width / 2 - (main!.x + main!.width / 2))).toBeLessThan(3);
});

test('Tipografia oficial carregada (Albertus Nova, Albertus MT Std, Gotham) sem síntese', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const fam = (sel: string) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).fontFamily);
  expect(await fam('h1.hero-title')).toMatch(/^"?Albertus Nova/);
  expect(await fam('h1.hero-title .outline')).toMatch(/^"?Albertus MT Std/);
  expect(await fam('.hero-desc p')).toMatch(/^"?Gotham/);
  expect(await fam('.marquee-word')).toMatch(/^"?Gotham/);
  expect(await fam('.marquee-motto')).toMatch(/^"?Albertus MT Std/);
  expect(await fam('.about-second')).toMatch(/^"?Gotham/);
  expect(await page.locator('.about-second').evaluate((el) => getComputedStyle(el).fontStyle)).toBe('normal');
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/"/g, '')} ${f.weight} ${f.style}`));
  for (const f of ['Albertus Nova 700 normal', 'Albertus MT Std 400 italic', 'Gotham 400 normal', 'Gotham 700 normal']) expect(loaded).toContain(f);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSynthesis)).toBe('none');
});

test('Títulos e textos aprovados na homepage (PT e EN)', async ({ page }) => {
  await page.goto('/');
  const h2 = (t: string) => page.locator('main h2').filter({ hasText: t });
  for (const t of ['MAPA DE TALENTOS', 'VÍDEOS HIGHLIGHTS', 'NOTÍCIAS WEALTH', 'PARCEIROS', 'A TUA PRÓXIMA JOGADA']) await expect(h2(t)).toHaveCount(1);
  const body = await page.locator('main').innerText();
  for (const gone of ['TALENTO QUE', 'Os nomes que vestem a Wealth', 'DIRETO DO', 'Golos, defesas e grandes momentos', 'MAIS FORTES', 'Marcas e parceiros que partilham', 'A SUA PRÓXIMA JOGADA', 'Falar com a agência', 'em movimento']) expect(body).not.toContain(gone);
  await expect(page.locator('.feature-about h2')).toContainText('CADA CARREIRA,');
  await expect(page.locator('.feature-about h2 .outline')).toHaveText('um projeto.');
  await expect(page.locator('.feature-about .right p').nth(0)).toHaveText('Pomos o atleta no centro de tudo e acompanhamo-lo em cada etapa da carreira, do primeiro contrato aos grandes palcos.');
  await expect(page.locator('.feature-about .right p').nth(1)).toHaveText('O sucesso constrói-se com planeamento, dedicação e apoio constante. Cada decisão é tomada com visão e propósito.');
  await expect(page.locator('.presence-strip b')).toHaveText(['Portugal', 'Lituânia', 'Brasil', 'Canadá']);
  await expect(page.locator('.closing-cta .action')).toHaveCount(0);
  await page.goto('/en/');
  await expect(page.locator('.presence-strip b')).toHaveText(['Portugal', 'Lithuania', 'Brazil', 'Canada']);
  for (const t of ['TALENT MAP', 'VIDEO HIGHLIGHTS', 'WEALTH NEWS', 'PARTNERS']) await expect(page.locator('main h2').filter({ hasText: t })).toHaveCount(1);
});

test('Faixa animada: texto, velocidade lenta, ciclo contínuo e pausa', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const track = page.locator('.marquee-content');
  const dur = await track.evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
  expect(dur).toBeGreaterThanOrEqual(40);
  // ciclo sem saltos: metade do conteúdo = 3 itens completos
  const ok = await track.evaluate((el) => { const items = el.querySelectorAll('.marquee-item'); const w = (items[0] as HTMLElement).offsetWidth; return Math.abs(el.scrollWidth / 2 - w * 3) < 2; });
  expect(ok).toBe(true);
  await page.locator('[data-marquee-toggle]').click();
  await expect(page.locator('.marquee')).toHaveClass(/is-paused/);
  expect(await track.evaluate((el) => getComputedStyle(el).animationPlayState)).toBe('paused');
  await ctx.close();
});

test('Mapa de talentos: campo horizontal com os atletas da base de dados', async ({ page }) => {
  for (const w of [1440, 768, 390, 360]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/');
    const box = await page.locator('.pitch-wrap').boundingBox();
    expect(box!.width).toBeGreaterThan(box!.height * 1.4); // sempre na horizontal
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.talent-section .athlete-card, .talent-section img')).toHaveCount(0);
  const labels = await page.locator('.pitch-zone').allInnerTexts();
  expect(labels).toEqual(['GUARDA-REDES', 'DEFESAS', 'MÉDIOS', 'AVANÇADOS']);
  const xs = await Promise.all(GROUPS.map((g) => page.locator(`.pitch-zone[data-zone="${g}"]`).boundingBox().then((b) => b!.x)));
  expect([...xs].sort((a, b) => a - b)).toEqual(xs); // esquerda → direita
  let total = 0;
  for (const g of GROUPS) {
    await page.locator(`.pitch-zone[data-zone="${g}"]`).hover();
    const list = page.locator(`.talent-list[data-zone="${g}"]`);
    await expect(list).toBeVisible();
    await expect(page.locator('.talent-list:visible')).toHaveCount(1);
    const expected = athletes.filter((a) => a.group === g);
    await expect(list.locator('li')).toHaveCount(expected.length);
    const hrefs = await list.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(hrefs.sort()).toEqual(expected.map((a) => `/atletas/${a.slug}/`).sort());
    total += expected.length;
    // os outros setores escurecem
    await expect.poll(() => page.locator(`.zone-shade:not([data-zone="${g}"])`).first().evaluate((el) => +getComputedStyle(el).opacity)).toBeGreaterThan(0.3);
    expect(await page.locator(`.zone-shade[data-zone="${g}"]`).evaluate((el) => +getComputedStyle(el).opacity)).toBe(0);
  }
  expect(total).toBe(athletes.length);
  // a seleção mantém-se ao ir do campo para a lista e o link abre o perfil
  await page.locator('.pitch-zone[data-zone="Médios"]').hover();
  const first = page.locator('.talent-list[data-zone="Médios"] a').first();
  await first.hover();
  await expect(page.locator('.talent-map')).toHaveAttribute('data-active', 'Médios');
  const href = await first.getAttribute('href');
  await first.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test('Mapa de talentos: teclado e toque', async ({ page, browser }) => {
  await page.goto('/');
  await page.locator('.pitch-zone[data-zone="Guarda-redes"]').focus();
  await expect(page.locator('.talent-list[data-zone="Guarda-redes"]')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.pitch-zone[data-zone="Defesas"]')).toBeFocused();
  await expect(page.locator('.pitch-zone[data-zone="Defesas"]')).toHaveAttribute('aria-pressed', 'true');
  const { devices } = await import('@playwright/test');
  const tel = await browser.newContext({ ...devices['iPhone 13'] });
  const p = await tel.newPage();
  await p.goto('/');
  await p.locator('.talent-control[data-zone="Avançados"]').tap();
  await expect(p.locator('.talent-list[data-zone="Avançados"]')).toBeVisible();
  await expect(p.locator('.talent-control[data-zone="Avançados"]')).toHaveAttribute('aria-pressed', 'true');
  await tel.close();
});

test('Grupos coerentes com as posições (sem posições inventadas)', async () => {
  const map: Record<string, string[]> = {
    'Guarda-redes': ['Guarda-Redes'],
    Defesas: ['Defesa Central', 'Lateral Esquerdo', 'Lateral Direito'],
    'Médios': ['Médio Defensivo', 'Médio Centro', 'Médio Ofensivo'],
    'Avançados': ['Extremo Esquerdo', 'Extremo Direito', 'Ponta de Lança', 'Avançado'],
  };
  for (const a of athletes) expect(map[a.group] ?? [], `${a.slug}: ${a.position} em ${a.group}`).toContain(a.position);
});

test('Contactos: telefone novo e WhatsApp em todo o site', async ({ page }) => {
  for (const url of ['/', '/contactos/', '/en/contact/']) {
    await page.goto(url);
    const html = await page.content();
    expect(html).not.toContain('962 802 138');
    expect(html).not.toContain('351962802138');
    await expect(page.locator('footer a[href="tel:+14164195984"]')).toHaveText('+1 (416) 419-5984');
    const wa = page.locator('footer a[href="https://wa.me/14164195984"]');
    await expect(wa).toHaveCount(1);
    await expect(wa).toHaveAttribute('aria-label', /WhatsApp/);
  }
  await page.goto('/contactos/');
  await expect(page.locator('.contact-data a[href="tel:+14164195984"]')).toHaveCount(1);
  await expect(page.locator('.contact-data a[href="https://wa.me/14164195984"]')).toHaveCount(1);
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(ld).toContain('+1 (416) 419-5984');
});

test('Movimento reduzido: tudo visível e composto, sem animações', async ({ page }) => {
  await page.goto('/'); // a configuração base usa reducedMotion: 'reduce'
  expect(await page.evaluate(() => document.documentElement.classList.contains('motion-ok'))).toBe(false);
  expect(await page.locator('.marquee-content').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  for (const sel of ['.hero-title .ln', '.section-bar h2', '.news-card img.news-cover', '.pitch-wrap']) {
    const st = await page.locator(sel).first().evaluate((el) => { const s = getComputedStyle(el); return { o: s.opacity, c: s.clipPath, t: s.transform }; });
    expect(st.o).toBe('1');
    expect(['none', 'inset(0px)']).toContain(st.c);
  }
});

test('Com movimento: nada fica escondido depois do scroll e não há erros', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
  await page.waitForTimeout(1600);
  const pending = await page.evaluate(() => [...document.querySelectorAll('[data-reveal],[data-stagger]')].filter((e) => !e.classList.contains('is-visible')).length);
  expect(pending).toBe(0);
  expect(await page.locator('.hero-title .ln').first().evaluate((el) => getComputedStyle(el).transform)).toMatch(/none|matrix\(1, 0, 0, 1, 0, 0\)/);
  // voltar atrás no histórico mantém a página funcional
  await page.locator('.talent-control, .pitch-zone').first().click();
  await page.locator('.talent-list:visible a').first().click();
  await page.goBack();
  await expect(page.locator('h1.hero-title')).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});
