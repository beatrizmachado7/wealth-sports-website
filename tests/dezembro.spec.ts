import { test, expect } from '@playwright/test';

test('Homepage: Miguel Patrício é sempre a primeira fotografia; as outras 6 mantêm-se', async ({ page }) => {
  for (const url of ['/', '/en/']) {
    await page.goto(url); await page.reload();
    const pics = page.locator('.hero-slides picture');
    await expect(pics).toHaveCount(7);
    await expect(pics.first()).toHaveClass(/is-active/);
    await expect(pics.first()).toHaveAttribute('data-wc-id', 'hero.image.7');
    expect(await pics.first().locator('img').getAttribute('src')).toContain('hero-miguel-patricio');
    expect(await pics.evaluateAll((e) => e.slice(1).map((x) => (x as HTMLElement).dataset.wcId))).toEqual([1, 2, 3, 4, 5, 6].map((n) => `hero.image.${n}`));
  }
});

for (const w of [320, 375, 390, 430, 768]) for (const url of ['/', '/en/'])
  test(`Cidades numa só linha, centradas e sem cortes: ${w}px ${url}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 }); await page.goto(url); await page.evaluate(() => document.fonts.ready);
    const m = await page.locator('.hero-foot small').evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); const tops = new Set([...e.querySelectorAll('.nowrap')].map((x) => Math.round(x.getBoundingClientRect().top))); return { l: b.left, r: b.right, lines: tops.size, fs: parseFloat(getComputedStyle(e).fontSize), sw: document.documentElement.scrollWidth, t: e.textContent }; });
    expect(m.lines).toBe(1); expect(m.l).toBeGreaterThanOrEqual(10); expect(m.r).toBeLessThanOrEqual(w - 10);
    expect(Math.abs(m.l - (w - m.r))).toBeLessThan(4); expect(m.sw).toBeLessThanOrEqual(w); expect(m.fs).toBeGreaterThanOrEqual(9);
    expect(m.t).toContain(url === '/' ? 'Lisboa · Porto · Vilnius · São Paulo · Toronto' : 'Lisbon · Porto · Vilnius · São Paulo · Toronto');
    console.log(w, url, m.fs.toFixed(1));
  });

test('Atletas: Miguel Patrício em primeiro lugar, sem filtros', async ({ page }) => {
  for (const url of ['/atletas/', '/en/athletes/']) {
    await page.goto(url);
    const n = await page.locator('.athlete-card .tm-name').allTextContents();
    expect(n.slice(0, 4)).toEqual(['Miguel Patrício', 'Arnas Voitinovičius', 'Tiago Luís', 'Marlon Júnior']);
  }
});

/* Folha «JOGADORES WEALTH» (28 dez 2026): atleta → [bolinhas da posição 1, bolinhas das posições 2 e 3] */
const FOLHA: Record<string, [string, string?]> = {
  'filipe-chaby': ['MO', 'EE ED'], 'miguel-patricio': ['MO', 'EE ED'], 'guilherme-alves': ['GR'], 'jota-garces': ['MC', 'B2B'], 'rodrigo-gouveia-freitas': ['MO', 'EE ED AV'], 'wesley-santana': ['DCD'],
  'diogo-castro': ['MC', 'MO'], 'fabio-amaral': ['RWB', 'ED LD'], 'camila-bastos': ['DCE DCD', 'MDC LD'], 'rodrigo-ferreira-freitas': ['MDC', 'DCE DCD'], 'rafael-moreira': ['LWB RWB', 'EE ED LE LD'], 'rodrigo-coutinho': ['DCE DCD'],
  'anton-fisun': ['MDC'], 'rui-batalha': ['EE ED', 'MO'], 'vitor-sao-bento': ['GR'], 'fabio-cruz': ['MO', 'EE ED'], 'marlon-junior': ['DCE DCD', 'LE'], 'bianca-barros': ['LD'], 'vicente-branco': ['PL', 'AV'],
  'matias-silva': ['LWB', 'LE'], 'tiago-luis': ['MC', 'MDC'], 'matteo-cimicata': ['MC', 'MDC'], 'tiago-madeira': ['EE ED', 'MO'], 'vitor-pisco': ['MDC'], 'santiago-barros': ['MC'], 'nojus-stankevicius': ['DCE DCD'],
  'artiom-sankin': ['GR'], 'kristupas-liutvinas': ['MC', 'B2B'], 'benny-silva': ['MDC', 'MC DCE DCD'], 'arnas-voitinovicius': ['GR'], 'domantas-valantinas': ['RWB', 'LD'], 'antonio-germano': ['LE', 'LWB'], 'guilherme-desembargador': ['EE'],
};
/* lugares pedidos a 29 dez */
const FIXOS: Record<string, Record<string, number>> = { GR: { 'guilherme-alves': 2 }, LE: { 'rafael-moreira': 2 }, LD: { 'rafael-moreira': 2 }, LWB: { 'rafael-moreira': 2 }, RWB: { 'rafael-moreira': 2 }, MC: { 'kristupas-liutvinas': 1 }, B2B: { 'kristupas-liutvinas': 1 }, MO: { 'miguel-patricio': 1 }, EE: { 'miguel-patricio': 1, 'rafael-moreira': 2 }, ED: { 'miguel-patricio': 1, 'rafael-moreira': 2 } };
const BOLAS = ['GR', 'LE', 'DCE', 'DCD', 'LD', 'LWB', 'RWB', 'MDC', 'MC', 'B2B', 'MO', 'EE', 'ED', 'AV', 'PL'];

test('Mapa de talentos: cada atleta nas posições da folha, primeiro quem tem ali a posição 1', async ({ page }) => {
  for (const [home, dir] of [['/', '/atletas/'], ['/en/', '/en/athletes/']]) {
    await page.goto(home);
    for (const b of BOLAS) {
      const got = await page.locator(`.talent-list[data-zone="${b}"] a.tm-card`).evaluateAll((e) => e.map((x) => [x.getAttribute('href')!.split('/').at(-2)!, !!x.querySelector('.tm-pos.is-sec')] as const));
      const of = (n: 0 | 1) => Object.entries(FOLHA).filter(([, v]) => (v[n] ?? '').split(' ').includes(b)).map(([id]) => id).sort();
      expect(got.filter((g) => !g[1]).map((g) => g[0]).sort(), `${home} ${b} posição 1`).toEqual(of(0)); expect(got.filter((g) => g[1]).map((g) => g[0]).sort(), `${home} ${b} posições 2 e 3`).toEqual(of(1));
      const fixo = FIXOS[b] ?? {}; for (const [id, lugar] of Object.entries(fixo)) expect(got[lugar - 1][0], `${home} ${b}`).toBe(id); const resto = got.filter((g) => !(g[0] in fixo)); const first = resto.findIndex((g) => g[1]); if (first >= 0) expect(resto.slice(first).every((g) => g[1])).toBe(true);
    }
    await page.goto(dir); await expect(page.locator('.athlete-card').filter({ hasText: 'Santiago Barros' })).toHaveCount(1);
  }
});

for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 740], [430, 932], [320, 640]] as const)
  test(`Mapa de talentos: bolinhas no desenho aprovado, legíveis e sem sobreposição; o rato só as passa a dourado (${w}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const [u, siglas] of [['/', 'GR LE DCE DCD LD ALA ALA MD MC B2B MO EE ED AV PL'], ['/en/', 'GK LB LCB RCB RB WB WB DM CM B2B AM LW RW FW ST']] as const) {
      await page.goto(u); await page.evaluate(() => document.fonts.ready); await expect(page.locator('.pitch-zone')).toHaveText(siglas.split(' '));
      const r = await page.evaluate(() => { const S = document.querySelector('.pitch-lines rect')!.getBoundingClientRect(); return [...document.querySelectorAll('.pitch-zone')].map((e) => { const l = e.querySelector('.pitch-zone-label')!, b = l.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(l); const x = t.getBoundingClientRect(); return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, d: b.width, hit: e.getBoundingClientRect().width, tw: x.width, dentro: b.left >= S.left && b.top >= S.top && b.right <= S.right && b.bottom <= S.bottom }; }); });
      for (const o of r) { expect(o.dentro).toBe(true); expect(o.tw).toBeLessThan(o.d - 3); expect(o.hit).toBeGreaterThanOrEqual(39); }
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) expect(Math.hypot(r[i].cx - r[j].cx, r[i].cy - r[j].cy), `${u} ${i}/${j}`).toBeGreaterThan(r[i].d + 2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
    await page.goto('/'); const map = page.locator('[data-talent-map]'), list = page.locator('.talent-list:not([hidden])'); const z = (k: string) => page.locator(`.pitch-zone[data-zone="${k}"]`);
    await expect(map).not.toHaveAttribute('data-active'); await expect(page.locator('.talent-list:visible')).toHaveCount(0); await expect(page.locator('.talent-map .tm-card:visible')).toHaveCount(0); await expect(page.locator('.talent-phrase')).toBeVisible();
    const snap = () => map.evaluate((m) => JSON.stringify([m.getAttribute('data-active'), m.getBoundingClientRect().height, [...m.querySelectorAll('.pitch-zone,.talent-list:not([hidden]) .tm-card')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(Math.round); })]));
    const cor = (k: string) => z(k).locator('.pitch-zone-label').evaluate((e) => getComputedStyle(e).backgroundColor); await z('GR').scrollIntoViewIfNeeded(); await page.mouse.move(1, 1); await expect(page.locator('.pitch-zone[aria-pressed="true"]')).toHaveCount(0); expect(new Set(await page.locator('.pitch-zone-label').evaluateAll((e) => e.map((x) => getComputedStyle(x).backgroundColor))).size, 'ao abrir, todas iguais').toBe(1); await z('MO').click(); await expect(z('MO')).toHaveAttribute('aria-pressed', 'true'); await expect(list.locator('.tm-name').first()).toHaveText('Miguel Patrício'); await page.waitForTimeout(600); const dourado = await cor('MO'), s0 = await snap(); expect(await cor('LE')).not.toBe(dourado);
    for (const k of ['GR', 'LE', 'LWB', 'PL']) { await z(k).hover(); await expect.poll(() => cor(k)).toBe(dourado); expect(await snap()).toBe(s0); }
    for (const [k, t] of [['LWB', 'Ala Esquerdo'], ['RWB', 'Ala Direito'], ['DCE', 'Defesa Central Esquerdo'], ['B2B', 'Box-to-Box'], ['AV', 'Avançado']]) {
      await z(k).click(); await expect(map).toHaveAttribute('data-active', k); await expect(page.locator('.pitch-zone[aria-pressed="true"]')).toHaveCount(1); await expect(list).toHaveCount(1); await expect(list.locator('.talent-list-title')).toHaveText(t); await expect(list.locator('.talent-list-count')).toHaveText(String(await list.locator('.tm-card').count()).padStart(2, '0'));
    }
    await z('MO').click(); await list.locator('.tm-card').first().click(); await expect(page).toHaveURL(/miguel-patricio/);
  });

test('Perfil: posição 1 a dourado e em destaque; posições 2 e 3 a cinzento, em segundo plano (PT e EN)', async ({ page }) => {
  for (const [id, pt, spt, en, sen, n, m] of [['miguel-patricio', 'Médio Ofensivo', 'Extremo', 'Attacking midfielder', 'Winger', 1, 2], ['rafael-moreira', 'Ala', 'Extremo · Lateral', 'Wing-back', 'Winger · Full-back', 2, 4], ['benny-silva', 'Médio Defensivo', 'Médio Centro · Defesa Central', 'Defensive midfielder', 'Central midfielder · Centre-back', 1, 3], ['anton-fisun', 'Médio Defensivo', '', 'Defensive midfielder', '', 1, 0]] as const)
    for (const [base, a, b] of [['/atletas/', pt, spt], ['/en/athletes/', en, sen]]) {
      await page.goto(`${base}${id}/`); await expect(page.locator('.pv .pv-pos')).toHaveCount(0); await expect(page.locator('.pv-fact--pos dd')).toHaveText(a + b);
      await expect(page.locator('.pitch-mini .pm-dot')).toHaveCount(n); await expect(page.locator('.pitch-mini .pm-sec')).toHaveCount(m); await expect(page.locator('.pv-pos-sec')).toHaveCount(b ? 1 : 0);
    }
});

test('Perfis: todos os nomes com o mesmo tamanho, sem sair do ecrã nem cobrir a fotografia', async ({ page }) => {
  test.setTimeout(120_000);
  const ids = Object.keys(FOLHA);
  for (const w of [1920, 1440, 1024, 768, 430, 390, 360, 320]) {
    await page.setViewportSize({ width: w, height: 900 }); const sizes = new Set<number>();
    for (const id of ids) {
      await page.goto(`/atletas/${id}/`); await page.evaluate(() => document.fonts.ready);
      const r = await page.evaluate(() => { const n = document.querySelector('.pv-name')!; const right = Math.max(...[...n.children].map((e) => { const x = document.createRange(); x.selectNodeContents(e); return x.getBoundingClientRect().right; })); return { f: Math.round(parseFloat(getComputedStyle(n).fontSize) * 10) / 10, right, media: document.querySelector('.pv-media')?.getBoundingClientRect().left ?? innerWidth }; });
      sizes.add(r.f); expect(r.right, `${id} ${w}`).toBeLessThanOrEqual(w > 720 ? r.media + 1 : w - 8);
    }
    expect([...sizes], `${w}px`).toHaveLength(1);
  }
});

test('Área Técnica: sem botão «Ver mais atletas»; continua a funcionar no plantel', async ({ page }) => {
  await page.goto('/'); const all = page.locator('.talent-all'); await expect(all).toBeVisible(); await page.locator('.tech-area').click(); await expect(page.locator('.talent-list:not([hidden])')).toHaveAttribute('data-zone', 'Treinadores'); await expect(all).toBeHidden(); await page.locator('.pitch-zone').first().click(); await expect(all).toBeVisible();
  await page.goto('/atletas/'); const more = page.locator('#load-more'); await expect(more).toBeVisible(); await page.locator('.filter-btn', { hasText: 'Treinadores' }).click(); await expect(more).toBeHidden(); await page.locator('.filter-btn', { hasText: 'Todos' }).click(); await expect(more).toBeVisible(); for (let i = 0; i < 5 && await more.isVisible(); i++) await more.click(); await expect(more).toBeHidden(); await expect(page.locator('.athlete-card:visible')).toHaveCount(34);
});

test('Mapa de talentos: sem a frase de ajuda, título maior e «Managers» em inglês', async ({ page }) => {
  for (const [u, tec, dir] of [['/', 'TREINADORES', '/atletas/'], ['/en/', 'MANAGERS', '/en/athletes/']]) for (const w of [1440, 320]) {
    await page.setViewportSize({ width: w, height: 800 }); await page.goto(u); await expect(page.locator('.talent-hint')).toHaveCount(0); await page.locator('.tech-area').click();
    const h = page.locator('.talent-list:not([hidden]) .talent-list-title'); await expect(h).toHaveText(tec); await expect(h).toHaveCSS('letter-spacing', /^(0px|normal)$/); expect(await h.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(w === 320 ? 15 : 18); await expect(page.locator('.talent-list:not([hidden]) .tm-pos')).toHaveText(u === '/' ? 'Treinador' : 'Manager');
    for (const z of ['DCE', 'MO', 'B2B']) { await page.locator(`.pitch-zone[data-zone="${z}"]`).click(); expect((await h.boundingBox())!.height, `${u} ${w} ${z}`).toBeLessThan(30); }
    await page.goto(dir); await expect(page.locator('.filter-btn').last()).toHaveText(new RegExp(tec, 'i')); if (u === '/en/') expect(await page.locator('body').innerText()).not.toMatch(/coach/i);
  }
});

test('Mapa ao abrir: campo ao centro, sem atletas; ao escolher, desliza para a esquerda e mostra a lista (PT e EN)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [u, f] of [['/', 'Explore o campo'], ['/en/', 'Explore the pitch']]) {
    await page.goto(u); const st = page.locator('.talent-stage'); await st.scrollIntoViewIfNeeded(); await page.waitForTimeout(800); const c = (await st.boundingBox())!; expect(Math.abs(c.x + c.width / 2 - await page.evaluate(() => document.documentElement.clientWidth) / 2)).toBeLessThan(2); await expect(page.locator('.talent-phrase')).toContainText(f);
    await page.locator('.pitch-zone[data-zone="LD"]').click(); await page.waitForTimeout(800); const d = (await st.boundingBox())!; expect(d.x).toBeLessThan(c.x - 200); expect(Math.round(d.width)).toBe(Math.round(c.width)); expect((await page.locator('.talent-list:not([hidden])').boundingBox())!.x).toBeGreaterThan(d.x + d.width);
  }
});

test('Página Atletas: fotografias a cor, sem pesquisa, filtro Extremos e lugares pedidos', async ({ page }) => {
  for (const [u, ex, wanted] of [['/atletas/', 'Extremos', 'Extremo'], ['/en/athletes/', 'Wingers', 'Winger']]) {
    await page.goto(u); await expect(page.locator('#athlete-search, .filter-search')).toHaveCount(0); await expect(page.locator('#athlete-sort')).toBeVisible();
    expect(await page.locator('.athlete-card .athlete-photo').evaluateAll((e) => e.filter((x) => /grayscale/.test(getComputedStyle(x).filter)).length)).toBe(0);
    const names = () => page.locator('.athlete-card:visible').evaluateAll((e) => e.map((x) => (x as HTMLElement).dataset.name)); const f = (t: string | RegExp) => page.locator('.filter-btn', { hasText: t });
    await f(ex).click(); expect((await names()).slice(0, 2)).toEqual(['Miguel Patrício', 'Rafael Moreira']); expect(await names()).toHaveLength(9); await expect(page.locator('.athlete-card:visible .tm-pos').nth(1)).toHaveText(wanted);
    for (const g of [/^(Defesas|Defenders)$/, /^(Alas|Wing-backs)$/]) { await f(g).click(); expect((await names())[1]).toBe('Rafael Moreira'); } await f(/^(Guarda-redes|Goalkeepers)$/).click(); expect((await names())[1]).toBe('Guilherme Alves');
    await page.locator('#athlete-sort').selectOption('az'); expect((await names())[0]).toBe('Arnas Voitinovičius');
  }
  await page.goto('/atletas/'); await page.locator('.filter-btn', { hasText: 'Extremos' }).click(); await page.locator('.athlete-card:visible').first().click(); await page.goBack(); await expect(page.locator('.filter-btn.active')).toHaveText('Extremos'); // ao voltar atrás, o filtro mantém-se
});
