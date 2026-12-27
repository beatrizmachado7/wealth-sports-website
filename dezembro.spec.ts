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

for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 640]] as const)
  test(`Mapa de talentos: faixas ALAS nos limites pedidos e nada muda ao passar o rato (${w}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await page.goto('/');
    const map = page.locator('[data-talent-map]'); await page.locator('.pitch-wrap').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 200)); await page.waitForTimeout(400);
    await expect(page.locator('.pitch-zone')).toHaveCount(6);
    const wide = page.locator('.pitch-zone--lane'); await expect(wide).toHaveCount(2); await expect(wide).toHaveText(['Ala Esquerdo', 'Ala Direito'], { ignoreCase: true });
    const [L, R, P] = [(await wide.nth(0).boundingBox())!, (await wide.nth(1).boundingBox())!, (await page.locator('.pitch-zones').boundingBox())!];
    expect(Math.abs(L.y - P.y)).toBeLessThan(1); expect(Math.abs(R.y + R.height - P.y - P.height)).toBeLessThan(1);
    for (const b of [L, R]) { expect(Math.abs((b.x - P.x) / P.width - 350 / 1050)).toBeLessThan(.003); expect(Math.abs((b.x + b.width - P.x) / P.width - 885 / 1050)).toBeLessThan(.003); } for (const n of [0, 1]) { const t = (await wide.nth(n).locator('.pitch-zone-label').boundingBox())!; expect(Math.abs(t.x + t.width / 2 - P.x - P.width / 2)).toBeLessThan(2); } expect(L.height).toBeGreaterThanOrEqual(24);
    // etiquetas sem sobreposição e dentro do campo
    const labs = await page.locator('.pitch-zone-label').evaluateAll((e) => e.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
    for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) { const [a, b] = [labs[i], labs[j]]; expect(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]).toBe(true); }
    const snap = () => map.evaluate((m) => JSON.stringify([m.getAttribute('data-active'), m.getBoundingClientRect().height, [...m.querySelectorAll('.pitch-zone,.talent-list:not([hidden]) .tm-card')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(Math.round); })]));
    // abre com o Miguel Patrício como primeiro jogador
    await expect(page.locator('.talent-list:not([hidden]) .tm-card .tm-name').first()).toHaveText('Miguel Patrício');
    const s0 = await snap();
    for (const k of ['Defesas', 'Ala Esquerdo', 'Ala Direito', 'Médios', 'Avançados']) { const b = page.locator(`.pitch-zone[data-zone="${k}"]`).last(); await b.hover({ position: { x: 14, y: k.startsWith('Ala') ? 8 : k === 'Avançados' ? P.height / 2 : P.height * .3 } }); await page.waitForTimeout(120); expect(await snap()).toBe(s0); }
    await page.locator('.pitch-zone[data-zone="Avançados"]').focus(); expect(await snap()).toBe(s0);
    await page.locator('.pitch-zone[data-zone="Avançados"]').click(); await expect(map).toHaveAttribute('data-active', 'Avançados');
    await page.locator('.pitch-zone[data-zone="Médios"]').click({ position: { x: 20, y: P.height * .3 } });
    await expect(map).toHaveAttribute('data-active', 'Médios');
    const c = page.locator('.talent-list:not([hidden]) .tm-card'); await expect(c.first().locator('.tm-name')).toHaveText('Miguel Patrício');
    const list = page.locator('.talent-list:not([hidden])');
    for (const n of [0, 1]) {
      await page.locator('.pitch-zone[data-zone="Avançados"]').click(); await expect(list.locator('.tm-name')).toHaveText(['Guilherme Desembargador', 'Rui Batalha', 'Vicente Branco']);
      const [side, who] = ([['Ala Esquerdo', ['Matias Silva', 'Antônio Germano']], ['Ala Direito', ['Rafael Moreira', 'Fábio Amaral', 'Domantas Valantinas']]] as const)[n];
      await wide.nth(n).click(); await expect(map).toHaveAttribute('data-active', side);
      // só a faixa clicada fica selecionada e dourada
      await expect(page.locator('.pitch-zone[aria-pressed="true"]')).toHaveCount(1); await expect(wide.nth(n)).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('.zone-tint.is-active')).toHaveCount(1); await expect(page.locator('.zone-edge.is-active')).toHaveAttribute('data-zone', side);
      await expect(list).toHaveCount(1); await expect(list.locator('.talent-list-title')).toHaveText(side); await expect(list.locator('.talent-list-count')).toHaveText(n ? '03' : '02'); await expect(list.locator('.tm-name')).toHaveText([...who]); await expect(list.locator('.tm-pos')).toHaveText(who.map(() => side));
    }
    // os cantos junto às balizas não ativam ALAS; logo a seguir ao limite, a faixa responde
    await page.locator('.pitch-wrap').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 200)); const Q = (await page.locator('.pitch-zones').boundingBox())!;
    const hit = (fx: number, fy: number) => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-zone]')?.getAttribute('data-zone') ?? '', [Q.x + Q.width * fx, Q.y + Q.height * fy]);
    for (const y of [.03, .1, .16, .84, .9, .97]) { for (const x of [.02, .08, .145]) expect(await hit(x, y), `${x},${y}`).toBe('Guarda-redes'); for (const x of [.855, .9, .98]) expect(await hit(x, y), `${x},${y}`).toBe('Avançados'); for (const x of [.17, .25, .32]) expect(await hit(x, y), `${x},${y}`).toBe('Defesas'); for (const x of [.35, .5, .83]) expect(await hit(x, y), `${x},${y}`).toBe(y < .5 ? 'Ala Esquerdo' : 'Ala Direito'); }
    for (const [x, z] of [[.08, 'Guarda-redes'], [.25, 'Defesas'], [.55, 'Médios'], [.7, 'Avançados'], [.95, 'Avançados']] as const) expect(await hit(x, .5)).toBe(z);
    await page.locator('.pitch-zone[data-zone="Médios"]').click({ position: { x: 20, y: P.height * .3 } });
    await c.first().click(); await expect(page).toHaveURL(/miguel-patricio/);
  });

for (const w of [320, 360, 390, 768, 1024, 1440])
  test(`Mapa de talentos em EN a ${w}px: legendas sem se tocarem`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 }); await page.goto('/en/'); await page.evaluate(() => document.fonts.ready);
    const l = await page.locator('.pitch-zone-label').evaluateAll((e) => e.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })); expect(l).toHaveLength(6);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) expect(l[i][2] <= l[j][0] || l[j][2] <= l[i][0] || l[i][3] <= l[j][1] || l[j][3] <= l[i][1], `${i}/${j}`).toBe(true);
  });

test('ALAS: cada atleta aparece uma só vez no mapa; lado coerente no perfil e no plantel, em PT e EN', async ({ page }) => {
  const D = { 'rafael-moreira': ['Ala Direito', 'Right wing-back'], 'fabio-amaral': ['Ala Direito', 'Right wing-back'], 'domantas-valantinas': ['Ala Direito', 'Right wing-back'], 'matias-silva': ['Ala Esquerdo', 'Left wing-back'], 'antonio-germano': ['Ala Esquerdo', 'Left wing-back'], 'guilherme-desembargador': ['Extremo Esquerdo', 'Left winger'], 'rui-batalha': ['Extremo Direito', 'Right winger'] } as Record<string, string[]>;
  for (const [home, dir, base, k] of [['/', '/atletas/', '/atletas/', 0], ['/en/', '/en/athletes/', '/en/athletes/', 1]] as const) {
    await page.goto(home); const all = await page.locator('.talent-list:not([data-zone="Treinadores"]) a.tm-card').evaluateAll((e) => e.map((x) => x.getAttribute('href'))); expect(new Set(all).size).toBe(all.length); expect(all).toHaveLength(33);
    await page.goto(dir); for (const [id, p] of Object.entries(D)) await expect(page.locator(`.athlete-card a[href="${base}${id}/"], a.athlete-card[href="${base}${id}/"]`).first(), id).toContainText(new RegExp(p[k], 'i'));
    for (const [id, p] of Object.entries(D)) { await page.goto(`${base}${id}/`); await expect(page.locator('.pv-fact--pos dd'), id).toHaveText(p[k]); await expect(page.locator('.pv-pos')).toHaveText(p[k]); }
  }
});

test('Mapa de talentos: desenho aprovado (posições em coluna com o nome na vertical, sectores nos limites da imagem)', async ({ page }) => {
  for (const [w, u] of [[1440, '/'], [1024, '/'], [390, '/'], [320, '/'], [1440, '/en/'], [1024, '/en/'], [390, '/en/'], [320, '/en/']] as const) {
    await page.setViewportSize({ width: w, height: 900 }); await page.goto(u); await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => { const P = document.querySelector('.pitch-zones')!.getBoundingClientRect(); return [...document.querySelectorAll<HTMLElement>('.pitch-zone')].map((e) => { const b = e.getBoundingClientRect(), l = e.querySelector('.pitch-zone-label')!, t = l.getBoundingClientRect(), c = getComputedStyle(l); return { z: e.dataset.zone!, x: [b.left, b.right].map((v) => Math.round(((v - P.left) / P.width) * 1050)), y: [b.top, b.bottom].map((v) => Math.round(((v - P.top) / P.height) * 680)), dir: c.writingMode + c.transform, cabe: t.left >= b.left - 1 && t.right <= b.right + 1, wide: t.width > t.height }; }); });
    const L: Record<string, number[]> = { 'Guarda-redes': [0, 165, 0, 680], Defesas: [165, 350, 0, 680], Médios: [350, 703, 138.5, 541.5], 'Ala Esquerdo': [350, 885, 0, 138.5], 'Ala Direito': [350, 885, 541.5, 680], Avançados: [703, 1050, 0, 680] }; expect(r).toHaveLength(6);
    for (const o of r) [...o.x, ...o.y].forEach((v, k) => expect(Math.abs(v - L[o.z][k]), `${w}${u} ${o.z}`).toBeLessThanOrEqual(3));
    for (const o of r) { expect(o.dir).toBe(o.z.startsWith('Ala') ? 'horizontal-tbnone' : 'vertical-rlnone'); expect(o.cabe, `${w}${u} ${o.z}`).toBe(true); }
  }
});
