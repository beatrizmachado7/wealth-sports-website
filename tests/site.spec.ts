import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const PAGES_PT = ['/', '/atletas/', '/atletas/miguel-patricio/', '/atletas/tiago-luis/', '/atletas/artiom-sankin/', '/sobre/', '/servicos/', '/equipa/', '/noticias/', '/noticias/miguel-patricio-primeiro-golo-primeira-liga/', '/contactos/', '/privacidade/', '/cookies/'];
const PAGES_EN = ['/en/', '/en/athletes/', '/en/athletes/miguel-patricio/', '/en/athletes/tiago-luis/', '/en/about/', '/en/services/', '/en/team/', '/en/news/', '/en/news/miguel-patricio-primeiro-golo-primeira-liga/', '/en/contact/', '/en/privacy/', '/en/cookies/'];
const PAGES = [...PAGES_PT, ...PAGES_EN];
const WIDTHS = [320, 375, 390, 430, 768, 1024, 1440, 1920];

async function noOverflow(page: Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const offenders = [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > doc.clientWidth + 1 && getComputedStyle(el).position !== 'fixed'; })
      // ignora elementos dentro de contentores com scroll/recorte próprio (ex.: filtros deslizantes)
      .filter((el) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o !== 'visible') return false; } return true; })
      .filter((el) => !el.closest('.marquee, .hero-mark, .page-hero, .profile-hero, .feature-about, .hero, .athlete-card, .video-visual, .team-card, .fig-panel, [aria-hidden="true"]'))
      .slice(0, 5).map((el) => `${el.tagName}.${el.className}`);
    return { scroll: doc.scrollWidth, client: doc.clientWidth, offenders };
  });
}

test.describe('Responsividade sem overflow horizontal', () => {
  for (const w of WIDTHS) {
    test(`${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      for (const p of PAGES) {
        const res = await page.goto(p);
        expect(res?.status(), p).toBe(200);
        const r = await noOverflow(page);
        expect(r.scroll, `${p} @${w}px scrollWidth (${r.offenders.join(', ')})`).toBeLessThanOrEqual(r.client);
        expect(r.offenders, `${p} @${w}px`).toEqual([]);
      }
    });
  }
});

test('Páginas têm título, canonical, descrição e um único H1', async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p);
    await expect(page).toHaveTitle(/Wealth Sports/);
    expect(await page.locator('link[rel=canonical]').getAttribute('href')).toContain(p === '/' ? '/' : p);
    expect((await page.locator('meta[name=description]').getAttribute('content'))?.length).toBeGreaterThan(40);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('img:not([alt])')).toHaveCount(0);
  }
});

test('Plantel: filtros, pesquisa, ordenação e mostrar mais', async ({ page }) => {
  await page.goto('/atletas/');
  const visible = page.locator('[data-roster-grid] .athlete-card:visible');
  await expect(visible).toHaveCount(12);
  await page.getByRole('button', { name: 'Guarda-redes' }).click();
  await expect(page.getByRole('button', { name: 'Guarda-redes' })).toHaveAttribute('aria-pressed', 'true');
  const n = await visible.count();
  expect(n).toBeGreaterThan(0);
  for (const g of await visible.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.group))) expect(g).toBe('Guarda-redes');
  await page.getByRole('button', { name: 'Todos' }).click();
  await page.fill('#athlete-search', 'patricio');
  await expect(visible).toHaveCount(1);
  await expect(visible.first()).toContainText('Miguel Patrício');
  await page.fill('#athlete-search', 'zzzz');
  await expect(page.locator('#no-results')).toBeVisible();
  await page.click('#reset-search');
  await page.selectOption('#athlete-sort', 'az');
  const names = await visible.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.name!));
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt')));
  await page.click('#load-more');
  expect(await visible.count()).toBeGreaterThan(12);
});

test('Perfil: modal de highlights acessível (abrir, Escape, foco)', async ({ page }) => {
  await page.goto('/atletas/tiago-luis/');
  const card = page.locator('.video-grid [data-video]').first();
  await card.click();
  const dialog = page.locator('#video-dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#dialog-media iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\//);
  await expect(page.locator('#dialog-external')).toHaveAttribute('href', /youtube\.com\/watch/);
  await expect(page.locator('#dialog-close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('#dialog-media iframe')).toHaveCount(0);
  await expect(card).toBeFocused();
});

test('Perfil sem vídeos omite a secção de vídeos e o botão de highlight', async ({ page }) => {
  await page.goto('/atletas/artiom-sankin/');
  await expect(page.locator('#highlights')).toHaveCount(0);
  await expect(page.locator('.video-empty')).toHaveCount(0);
  await expect(page.locator('.profile-cta:not(.profile-ext)')).toHaveCount(0);
});

test('VSPORTS usa embed oficial', async ({ page }) => {
  await page.goto('/atletas/miguel-patricio/');
  await page.locator('main [data-video]').first().click();
  await expect(page.locator('#dialog-media iframe')).toHaveAttribute('src', /^https:\/\/vsports\.pt\/vsports\/embd\//);
});

test('Menu móvel abre e fecha com Escape', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  await page.click('#menu-toggle');
  await expect(page.locator('#mobile-menu')).toBeVisible();
  await expect(page.locator('#menu-toggle')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#mobile-menu')).toBeHidden();
});

test('Formulário de contacto: validação e estado de sucesso/erro', async ({ page }) => {
  await page.goto('/contactos/');
  const form = page.locator('#contact-form');
  await expect(form).toHaveAttribute('data-netlify', 'true');
  await expect(form.locator('input[name=bot-field]')).toHaveCount(1);
  await form.getByRole('button', { name: /Enviar/ }).click();
  await expect(page.locator('#contact-name')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#err-nome')).not.toBeEmpty();
  await page.fill('#contact-name', 'Teste Playwright');
  await page.fill('#contact-email', 'teste@exemplo.com');
  await page.fill('#contact-message', 'Mensagem de teste automatizado.');
  await page.check('input[name=consentimento]');
  // Sem Netlify (servidor local) o POST falha → deve mostrar erro amigável; com mock → sucesso.
  await page.route('**/', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 200, body: 'ok' }) : route.continue()));
  await form.getByRole('button', { name: /Enviar/ }).click();
  await expect(page.locator('#form-status')).toHaveClass(/is-success/);
  await page.unroute('**/');
  await page.route('**/', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 500 }) : route.continue()));
  await page.fill('#contact-name', 'Teste 2'); await page.fill('#contact-email', 'a@b.pt'); await page.fill('#contact-message', 'Outra mensagem de teste.'); await page.check('input[name=consentimento]');
  await form.getByRole('button', { name: /Enviar/ }).click();
  await expect(page.locator('#form-status')).toHaveClass(/is-error/);
});

test('Redirecionamentos 301 do WordPress gerados', async () => {
  const r = readFileSync('dist/_redirects', 'utf8');
  expect(r).toContain('/atleta/miguel-almeida-patricio/');
  expect(r).toMatch(/\/agentes\/\s+\/equipa\/\s+301/);
  expect(r).toMatch(/\/atleta\/1677\/\s+\/atletas\/guilherme-alves\/\s+301/);
});

test('Ligações internas não estão partidas', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const p of ['/', '/atletas/', '/atletas/miguel-patricio/', '/sobre/', '/equipa/', '/contactos/']) {
    await page.goto(p);
    for (const href of await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!.split('#')[0]))) if (href) seen.add(href);
  }
  for (const href of seen) {
    const res = await request.get(href);
    expect(res.status(), href).toBe(200);
  }
});

test('SEO técnico: robots, sitemap, JSON-LD', async ({ page, request }) => {
  expect((await request.get('/robots.txt')).status()).toBe(200);
  const sm = await (await request.get('/sitemap-0.xml')).text();
  expect(sm).toContain('/atletas/miguel-patricio/');
  expect(sm).not.toContain('/admin');
  await page.goto('/atletas/tiago-luis/');
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent() as string);
  const types = ld.map((x: any) => x['@type']);
  expect(types).toEqual(expect.arrayContaining(['SportsOrganization', 'Person', 'BreadcrumbList', 'VideoObject']));
});

test('Bilingue: lang, hreflang e seletor de idioma', async ({ page }) => {
  await page.goto('/atletas/tiago-luis/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-PT');
  await expect(page.locator('link[hreflang="en"]')).toHaveAttribute('href', /\/en\/athletes\/tiago-luis\/$/);
  await page.locator('.header-actions .lang-switch').click();
  await expect(page).toHaveURL(/\/en\/athletes\/tiago-luis\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB');
  await expect(page.locator('.pv-facts')).toContainText('Position');
  await page.goto('/en/contact/');
  await expect(page.locator('#contact-form')).toHaveAttribute('action', '/en/contact/thank-you/');
  await page.locator('#contact-form button[type=submit]').click();
  await expect(page.locator('#err-nome')).toHaveText('Please enter your name.');
});

test('Traduções completas: PT sem títulos em inglês, EN sem termos portugueses', async ({ page }) => {
  const EN_IN_PT = /\b(THE NEXT|GENERATION|BEYOND|TALENT|NEEDS|MORE THAN|THE LATEST|LET'S|OUR|PLAYER|ROSTER|PEOPLE|FIRST|GET IN|NOT FOUND|MESSAGE|PRIVACY|EXPLORE|OTHER ATHLETES|IN THE)\b/;
  for (const p of PAGES_PT) {
    await page.goto(p);
    const heads = await page.locator('h1, h2, .roster-meta, .card-badge, .profile-tags, .video-cat, .action, .text-link').allInnerTexts();
    for (const h of heads) expect(h, `${p}: ${h}`).not.toMatch(EN_IN_PT);
  }
  const PT_IN_EN = /\b(Sub ?\d\d|S\d\d|Lisboa ·|Ver perfil|Voltar|Pesquisar|Notícias|Equipa|Contactos|Serviços|Início|atletas encontrados|Guarda-redes|Defesas|Médios|Avançados)\b/;
  for (const p of PAGES_EN) {
    await page.goto(p);
    const text = await page.locator('body').innerText();
    const clean = text.replace(/Sport Lisboa e Benfica/g, '');
    expect(clean.match(PT_IN_EN)?.[0] ?? null, p).toBeNull();
  }
});

test('Alterações pedidas: removidos, faixa, títulos, ícones sociais, sem subtítulos', async ({ page, request }) => {
  for (const slug of ['duarte-henriques', 'hugo-alves', 'lucas-landsmann']) {
    expect((await request.get(`/atletas/${slug}/`)).status()).toBe(404);
    expect((await request.get(`/en/athletes/${slug}/`)).status()).toBe(404);
  }
  for (const p of ['/', '/atletas/', '/equipa/', '/en/', '/en/team/']) {
    await page.goto(p);
    const html = await page.content();
    expect(html).not.toMatch(/Duarte Henriques|Hugo Alves|Lucas Landsmann|Bruno Almeida/);
    await expect(page.locator('.eyebrow, .hero-overline')).toHaveCount(0);
    await expect(page.locator('.header-social a')).toHaveCount(4);
  }
  await page.goto('/');
  await expect(page.locator('.marquee-word').first()).toHaveText('WEALTH SPORTS MANAGEMENT');
  await expect(page.locator('.marquee-motto').first()).toHaveText('A WAY OF LIFE');
  await expect(page.locator('main h2').filter({ hasText: 'NOTÍCIAS WEALTH' })).toHaveCount(1);
  await page.goto('/en/news/');
  await expect(page.locator('h1')).toContainText('WEALTH');
  await expect(page.locator('h1')).toContainText('NEWS');
  await page.goto('/noticias/');
  await expect(page.locator('h1')).toContainText('NOTÍCIAS');
});

test('Vídeos do YouTube entram automaticamente e botões sem setas', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('.video-strip [data-video]');
  expect(await cards.count()).toBeGreaterThan(0);
  await expect(cards.first()).toHaveAttribute('data-url', /youtube\.com\/watch\?v=/);
  const actions = await page.locator('.action, .text-link, .header-contact').allInnerTexts();
  for (const a of actions) expect(a).not.toMatch(/[↗↓←→]/);
  await page.goto('/atletas/vicente-branco/');
  expect(await page.locator('main [data-video]').count()).toBeGreaterThan(0);
});

test('Ícones sociais: hover só muda a cor', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const a = page.locator('.header-social a').first();
  await a.hover();
  const st = await a.evaluate((el) => { const s = getComputedStyle(el); return { b: s.borderTopWidth, bg: s.backgroundColor }; });
  expect(st.b).toBe('0px');
  expect(['rgba(0, 0, 0, 0)', 'transparent']).toContain(st.bg);
});

test('Sem setas nem caracteres que viram emoji no telemóvel', async ({ page }) => {
  for (const url of ['/', '/atletas/', '/atletas/arnas-voitinovicius/', '/en/athletes/']) {
    await page.goto(url);
    const html = await page.content();
    expect(html).not.toMatch(/[↗▶►➜]/);
  }
});

test('Vídeos: no telemóvel abrem no YouTube; no computador abrem na janela centrada', async ({ browser }) => {
  const { devices } = await import('@playwright/test');
  const tel = await browser.newContext({ ...devices['iPhone 13'] });
  const p = await tel.newPage();
  await p.route(/youtube\.com/, (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.goto('/atletas/rui-batalha/');
  const [nova] = await Promise.all([tel.waitForEvent('page'), p.locator('[data-video]').first().tap()]);
  expect(nova.url()).toContain('youtube.com/watch');
  expect(await p.evaluate(() => (document.getElementById('video-dialog') as HTMLDialogElement).open)).toBe(false);
  await tel.close();

  const pc = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await pc.goto('/atletas/rui-batalha/');
  await pc.locator('[data-video]').first().click();
  const box = await pc.locator('#video-dialog').boundingBox();
  expect(box && Math.abs(box.x + box.width / 2 - 640)).toBeLessThan(4);
  await expect(pc.locator('#dialog-media iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\//);
  await pc.close();
});
