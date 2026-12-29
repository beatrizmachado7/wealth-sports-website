import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { ambiente, id, nome, cor } from './ambiente.ts';

let A: Awaited<ReturnType<typeof ambiente>>;
test.beforeAll(async () => { A = await ambiente(); }); test.afterAll(() => A.fim()); test.beforeEach(() => A.limpar());
const novo = () => `${Date.now().toString(36)}-${randomUUID()}`;
const rever = async (a: any = A.app) => (await A.call(a, 'GET', '/lote/atletas', undefined, A.admin)).j.items as any[];
const corpo = (items: any[], extra: Record<string, unknown> = {}) => ({ requestId: novo(), items: items.map((i) => ({ id: i.id, rev: i.rev })), ...extra });
const publicar = (b: unknown, a: any = A.app) => A.call(a, 'POST', '/lote/atletas/publicar', b, A.admin);
const commits = () => A.gh.pushed.length;

test('20 fichas com fotografias e PNG: um só commit, uma só publicação, tudo no sítio e transparência intacta', async () => {
  for (let n = 1; n <= 20; n++) await A.rascunho(n, { club: 'Clube Novo' }, { foto: cor(n, 60), png: n % 2 ? cor(n, 70) : undefined });
  await A.rascunho(23, { club: 'Fica em rascunho' }, { foto: cor(23, 60), png: cor(23, 60) });
  const pagina = await A.call(A.app, 'PUT', '/visual/about/draft', { texts: {}, images: {}, sections: {} }, A.admin); const outros = (await A.store.list('draft:drafts/')).length;
  const items = await rever(); expect(items).toHaveLength(21); const um = items.find((i) => i.id === id(1));
  expect(um.photo).toEqual({ changed: true, before: true, after: true, kind: 'Substituída' }); expect(um.perfil.kind).toBe('Nova'); expect(um.fields).toEqual([{ label: 'Clube', before: 'Clube Fictício 2', after: 'Clube Novo' }]); expect(um.changedAfter).toBe(false);
  expect(commits()).toBe(0); // rever não publica nada
  const antes = { head: A.gh.head, deploys: A.gh.deploys.length };
  const r = await publicar(corpo(items.filter((i) => i.id !== id(23)))); expect(r.status, JSON.stringify(r.j)).toBe(200); expect(r.j.count).toBe(20);
  expect(commits()).toBe(1); expect(A.gh.deploys.length - antes.deploys).toBe(1); const c = A.gh.commits.get(A.gh.head)!; expect(c.parent).toBe(antes.head); expect(c.message).toContain('20 atleta(s) em lote'); expect(r.j.committed.sha).toBe(A.gh.head);
  console.log(`   → 20 fichas, ${c.files.length} ficheiros: ${commits()} commit, ${A.gh.deploys.length - antes.deploys} publicação no Netlify simulado, ${A.gh.blobUploads} imagens enviadas`);
  for (let n = 1; n <= 20; n++) {
    const t = A.gh.read(`src/content/atletas/${id(n)}.md`)!.toString(); expect(t).toContain('club: Clube Novo'); expect(t).toContain(`photo: ../../assets/uploads/atletas/${id(n)}.webp`); expect((await sharp(A.gh.read(`src/assets/uploads/atletas/${id(n)}.webp`)!).metadata()).format).toBe('webp');
    const png = t.match(/perfilPng: \.\.\/\.\.\/(.+\.png)/)?.[1]; if (n % 2) { const b = A.gh.read(`src/${png}`)!; const m = await sharp(b).metadata(); expect(m.format).toBe('png'); expect(m.hasAlpha).toBe(true); expect((await sharp(b).ensureAlpha().extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer())[3]).toBe(0); } else expect(!!png).toBe(n % 3 === 0);
    if (png) expect(A.gh.files().has(`src/${png}`)).toBe(true);
  }
  // PNG antigos dos selecionados saíram; os dos outros ficaram
  expect([...A.gh.files().keys()].filter((f) => f.includes(`${id(3)}-`))).toHaveLength(1); expect(A.gh.files().has(`src/assets/uploads/perfil/${id(24)}-000000000024.png`)).toBe(true);
  // não selecionados: rascunho, fotografias e site intactos; o rascunho do Editor também
  expect(await A.pendentes()).toEqual([id(23)]); expect(A.gh.read(`src/content/atletas/${id(23)}.md`)!.toString()).not.toContain('Fica em rascunho'); expect((await A.store.list('draft:people/perfil/'))).toHaveLength(1);
  if (pagina.status === 200) expect((await A.store.list('draft:drafts/')).length).toBe(outros);
  const outra = A.mk(); expect((await A.call(outra, 'GET', `/people/atletas/${id(23)}`, undefined, A.admin)).j.draft.front.club).toBe('Fica em rascunho');
});

test('subconjunto; cancelar não altera nada; zero rascunhos', async () => {
  const c0 = commits(); expect((await A.call(A.app, 'GET', '/lote/atletas/contagem', undefined, A.admin)).j.count).toBe(0); expect(await rever()).toEqual([]); expect((await publicar(corpo([]))).status).toBe(400); expect(commits()).toBe(c0);
  for (const n of [5, 6, 7, 8]) await A.rascunho(n, { competition: 'Taça Fictícia' }); expect((await A.call(A.app, 'GET', '/lote/atletas/contagem', undefined, A.admin)).j.count).toBe(4);
  const items = await rever(); expect(commits()).toBe(c0); expect(await A.pendentes()).toHaveLength(4); // abrir a revisão e sair
  const r = await publicar(corpo(items.slice(0, 2))); expect(r.status).toBe(200); expect(commits()).toBe(c0 + 1); expect(A.gh.commits.get(A.gh.head)!.files.sort()).toEqual([`src/content/atletas/${id(5)}.md`, `src/content/atletas/${id(6)}.md`]); expect(await A.pendentes()).toEqual([id(7), id(8)]);
});

test('se uma ficha falhar, nada é publicado, o problema é identificado e os rascunhos ficam', async () => {
  for (const n of [5, 6, 7]) await A.rascunho(n, { competition: 'Outra' }, { foto: cor(n, 30) });
  const items = await rever(); const d = JSON.parse(Buffer.from((await A.store.get(`draft:people/atletas/${id(6)}.json`))!, 'base64').toString()); await A.store.del(`draft:people/photos/${d.front.photo.slice(6)}`);
  const c0 = commits(), up = A.gh.blobUploads; const semFoto = await rever(); expect(semFoto.find((i) => i.id === id(6)).error).toMatch(/Fotografia em falta/);
  const r = await publicar(corpo(semFoto)); expect(r.status).toBe(409); expect(r.j.problems).toHaveLength(1); expect(r.j.problems[0]).toMatchObject({ id: id(6), name: nome(6) }); expect(r.j.error).toContain('Nada foi publicado'); expect(commits()).toBe(c0); expect(A.gh.blobUploads).toBe(up); expect(await A.pendentes()).toHaveLength(3); void items;
});

test('avaria do GitHub: nada publicado, rascunhos intactos; a nova tentativa publica uma só vez', async () => {
  for (const n of [9, 10, 11]) await A.rascunho(n, { competition: 'Prova' }, { foto: cor(n, 33) }); const c0 = commits(); const b = corpo(await rever());
  A.gh.fail.blobAt = A.gh.blobUploads + 2; let r = await publicar(b); expect(r.status).toBe(502); expect(r.j.error).toContain('rascunhos continuam guardados'); expect(commits()).toBe(c0); expect(await A.pendentes()).toHaveLength(3);
  A.gh.fail = { tree: true }; r = await publicar(b); expect(r.status).toBe(502); expect(commits()).toBe(c0); expect(await A.pendentes()).toHaveLength(3);
  A.gh.fail = { patch: 'antes' }; r = await publicar(b); expect(r.status).toBe(502); expect(commits()).toBe(c0); expect(await A.pendentes()).toHaveLength(3);
  A.gh.fail = {}; r = await publicar(b); expect(r.status).toBe(200); expect(commits()).toBe(c0 + 1); expect(await A.pendentes()).toEqual([]);
});

test('resposta perdida depois de gravar: o reenvio reconhece o commit e não duplica', async () => {
  for (const n of [12, 13]) await A.rascunho(n, { competition: 'Resposta perdida' }); const c0 = commits(); const b = corpo(await rever());
  A.gh.fail = { patch: 'depois' }; const r = await publicar(b); expect(r.status).toBe(200); expect(commits()).toBe(c0 + 1); expect(await A.pendentes()).toEqual([]);
  A.gh.fail = {}; const r2 = await publicar(b); expect(r2.j).toMatchObject({ repeated: true, count: 2, committed: { sha: r.j.committed.sha } }); expect(commits()).toBe(c0 + 1);
  // a função morreu entre o commit e a limpeza: outra instância acaba o trabalho
  await A.rascunho(12, { competition: 'Interrompido' }); const b3 = corpo(await rever()); const del = A.store.del; let on = true; A.store.del = async (k: string) => { if (on && k.startsWith('draft:people/atletas/')) throw new Error('interrompido'); return del(k); };
  const r3 = await publicar(b3); expect(r3.j.pendingCleanup).toBe(true); expect(await A.pendentes()).toEqual([id(12)]); on = false; A.store.del = del;
  const r4 = await publicar(b3, A.mk()); expect(r4.j).toMatchObject({ repeated: true, committed: { sha: r3.j.committed.sha } }); expect(commits()).toBe(c0 + 2); expect(await A.pendentes()).toEqual([]);
});

test('duplo clique e duas instâncias ao mesmo tempo: um só commit', async () => {
  for (const n of [14, 15]) await A.rascunho(n, { competition: 'Duplo clique' }, { foto: cor(n, 25) }); const c0 = commits(); const items = await rever(); const b = corpo(items); A.gh.fail.delay = 15;
  const rs = await Promise.all([publicar(b), publicar(b), publicar(b, A.mk()), publicar(corpo(items), A.mk())]); A.gh.fail = {};
  expect(rs.filter((r) => r.status === 200 && !r.j.repeated)).toHaveLength(1); for (const r of rs) expect(r.status === 200 || (r.status === 409 && ['em-curso', 'problemas'].includes(r.j.code)), JSON.stringify(r.j)).toBe(true); expect(commits()).toBe(c0 + 1); expect(await A.pendentes()).toEqual([]);
  const ja = await publicar(corpo(items)); expect(ja.status).toBe(409); expect(ja.j.problems[0].error).toContain('Já não há rascunho'); expect(commits()).toBe(c0 + 1);
});

test('conflitos: rascunho editado ou ficha do site alterada depois da revisão impedem a publicação', async () => {
  for (const n of [16, 17]) await A.rascunho(n, { competition: 'Conflito' }); const c0 = commits(); let items = await rever();
  await A.rascunho(16, { competition: 'Editado por outra pessoa' }, {}, A.mk()); let r = await publicar(corpo(items)); expect(r.status).toBe(409); expect(r.j.problems.map((p: any) => p.id)).toEqual([id(16)]); expect(r.j.problems[0].code).toBe('desatualizada'); expect(commits()).toBe(c0); expect(await A.pendentes()).toHaveLength(2);
  items = await rever(); const p = `src/content/atletas/${id(17)}.md`; A.gh.external(p, A.gh.read(p)!.toString().replace('height: 187', 'height: 199')); r = await publicar(corpo(items)); expect(r.status).toBe(409); expect(r.j.problems.map((x: any) => x.id)).toEqual([id(17)]);
  // na nova revisão, a ficha aparece como alterada depois do rascunho e mostra o que se perderia (mesmo com o painel ainda por atualizar)
  items = await rever(); const i17 = items.find((i) => i.id === id(17)); expect(i17.changedAfter).toBe(true); expect(i17.fields).toContainEqual({ label: 'Altura (cm)', before: '199', after: '187' });
  // o ramo avança por outra razão mesmo antes de gravar: repete sobre o novo estado, sem apagar o que entrou
  A.gh.fail.beforePatch = () => A.gh.external('README.md', 'outra coisa'); r = await publicar(corpo(items)); expect(r.status, JSON.stringify(r.j)).toBe(200); expect(commits()).toBe(c0 + 1); expect(A.gh.read('README.md')!.toString()).toBe('outra coisa'); expect(A.gh.read(p)!.toString()).toContain('Conflito');
  // … mas se for uma ficha do lote a mudar nesse instante, para tudo
  await A.rascunho(16, { competition: 'Último instante' }); items = await rever(); const q = `src/content/atletas/${id(16)}.md`; A.gh.fail.beforePatch = () => A.gh.external(q, A.gh.read(q)!.toString().replace('height: 186', 'height: 150')); r = await publicar(corpo(items)); expect(r.status).toBe(409); expect(r.j.problems[0].id).toBe(id(16)); expect(commits()).toBe(c0 + 1); expect(await A.pendentes()).toEqual([id(16)]);
});

test('edição guardada durante a publicação não se perde', async () => {
  await A.rascunho(18, { competition: 'Versão revista' }); await A.rascunho(19, { competition: 'Versão revista' }); const c0 = commits(); const b = corpo(await rever()); const nova = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from((await A.store.get(`draft:people/atletas/${id(18)}.json`))!, 'base64').toString()), body: 'Edição mais recente' })).toString('base64');
  A.gh.fail.beforePatch = () => A.store.set(`draft:people/atletas/${id(18)}.json`, nova); const r = await publicar(b); expect(r.status).toBe(200); expect(r.j.kept).toEqual([id(18)]); expect(commits()).toBe(c0 + 1); expect(await A.pendentes()).toEqual([id(18)]); expect(await A.store.get(`draft:people/atletas/${id(18)}.json`)).toBe(nova); expect(A.gh.read(`src/content/atletas/${id(18)}.md`)!.toString()).toContain('Versão revista');
});

test('menores: sem confirmação não publica; data de nascimento tem de estar oculta; confirmação por atleta', async () => {
  await A.rascunho(21, { club: 'Clube do Menor' }); await A.rascunho(20, { club: 'Clube do Adulto' }); const c0 = commits(); let items = await rever(); expect(items.find((i) => i.id === id(21)).minor).toBe(true);
  let r = await publicar(corpo(items)); expect(r.status).toBe(409); expect(r.j.problems).toHaveLength(1); expect(r.j.problems[0]).toMatchObject({ id: id(21), code: 'minor-confirm' }); expect(commits()).toBe(c0);
  r = await publicar(corpo(items, { confirmMinors: [id(20)] })); expect(r.status).toBe(409); // a confirmação de outro atleta não serve
  await A.rascunho(21, { hideFields: [] }); items = await rever(); expect(items.find((i) => i.id === id(21)).error).toContain('oculte a data de nascimento'); r = await publicar(corpo(items, { confirmMinors: [id(21)] })); expect(r.j.problems[0].code).toBe('minor-hide'); expect(commits()).toBe(c0); expect(await A.pendentes()).toHaveLength(2);
  await A.rascunho(21, { hideFields: ['birthDate'] }); r = await publicar(corpo(await rever(), { confirmMinors: [id(21)] })); expect(r.status).toBe(200); expect(commits()).toBe(c0 + 1);
});

test('visibilidade: um atleta oculto continua oculto; passar a visível exige confirmação', async () => {
  await A.rascunho(22, { club: 'Oculto', published: false }); const c0 = commits(); let i = (await rever())[0]; expect(i.visibility).toEqual({ before: false, after: false, change: '' }); expect((await publicar(corpo([i]))).status).toBe(200); expect(A.gh.read(`src/content/atletas/${id(22)}.md`)!.toString()).toContain('published: false');
  await A.rascunho(22, { published: true }); i = (await rever())[0]; expect(i.visibility.change).toBe('mostrar'); const r = await publicar(corpo([i])); expect(r.status).toBe(409); expect(r.j.problems[0].code).toBe('visivel-confirmar'); expect(commits()).toBe(c0 + 1);
  expect((await publicar(corpo([i], { confirmVisible: [i.id] }))).status).toBe(200); expect(A.gh.read(`src/content/atletas/${id(22)}.md`)!.toString()).toContain('published: true');
});

test('PNG: remoção aparece na revisão e apaga só o do atleta; miniaturas pequenas, uma por pedido', async () => {
  await A.rascunho(24, {}, { png: null }); const [i] = await rever(); expect(i.perfil).toEqual({ changed: true, before: true, after: false, kind: 'Removida' }); expect(i.photo.changed).toBe(false);
  const t = await A.call(A.app, 'GET', `/lote/atletas/miniatura?id=${id(24)}&foto=perfil&lado=atual`, undefined, A.admin); expect(t.r.headers.get('content-type')).toBe('image/webp'); const b = Buffer.from(await t.r.arrayBuffer()); expect(b.length).toBeLessThan(40_000); expect((await sharp(b).metadata()).hasAlpha).toBe(true); expect((await A.call(A.app, 'GET', `/lote/atletas/miniatura?id=${id(24)}&foto=perfil&lado=proposta`, undefined, A.admin)).status).toBe(404);
  const n = [...A.gh.files().keys()].filter((f) => f.endsWith('.png')).length; expect((await publicar(corpo([i]))).status).toBe(200); expect([...A.gh.files().keys()].filter((f) => f.endsWith('.png')).length).toBe(n - 1); expect(A.gh.read(`src/content/atletas/${id(24)}.md`)!.toString()).not.toContain('perfilPng');
});

test('rascunhos antigos: formato anterior aceite; regra nova violada é explicada sem travar os outros', async () => {
  const grava = (n: number, front: any) => A.store.set(`draft:people/atletas/${id(n)}.json`, Buffer.from(JSON.stringify({ front, body: `Biografia fictícia ${n}.`, isNew: false, savedAt: '2026-12-20T10:00:00.000Z' }, null, 2)).toString('base64'));
  const f = async (n: number) => (await A.call(A.app, 'GET', `/people/atletas/${id(n)}`, undefined, A.admin)).j.published.front;
  await grava(2, { ...(await f(2)), club: 'Rascunho antigo' }); await grava(4, { ...(await f(4)), otherPositions: ['Ala Direito', 'Extremo', 'Médio Ofensivo', 'Avançado'] }); await A.store.set('drafts:version', 'antigo');
  const items = await rever(); const a = items.find((i) => i.id === id(2)), b = items.find((i) => i.id === id(4)); expect(a.error).toBeNull(); expect(b.error).toContain('no máximo 2'); const c0 = commits(); expect((await publicar(corpo([a]))).status).toBe(200); expect(commits()).toBe(c0 + 1); expect(await A.pendentes()).toEqual([id(4)]);
});

test('muitas imagens: se o tempo não chega, continua o mesmo pedido e acaba num só commit', async () => {
  for (const n of [1, 2, 3, 4, 5, 6]) await A.rascunho(n, {}, { foto: cor(n, 48), png: cor(n, 52) }); const c0 = commits(); const b = corpo(await rever()); const lento = A.mk(1); A.gh.fail.delay = 5; let voltas = 0, r; const antes = A.gh.blobUploads;
  r = await publicar(b, lento); expect(r.status).toBe(202); expect(r.j.total).toBe(12); expect(commits()).toBe(c0); expect(await A.pendentes()).toHaveLength(6); const medio = A.mk(60); while ((r = await publicar(b, medio)).status === 202 && voltas++ < 30); expect(r.status, JSON.stringify(r.j)).toBe(200); expect(commits()).toBe(c0 + 1); expect(A.gh.blobUploads - antes).toBeLessThanOrEqual(12); expect(await A.pendentes()).toEqual([]);
});

test('painel ainda por atualizar: um rascunho feito sobre a ficha antiga não apaga nem parte a ficha nova', async () => {
  const antiga = A.mk(); await A.call(antiga, 'GET', '/people/atletas', undefined, A.admin); // instância que ainda tem as fichas de antes
  await A.rascunho(15, {}, { png: cor(15, 80) }); expect((await publicar(corpo(await rever()))).status).toBe(200); const c0 = commits();
  await A.rascunho(15, { club: 'Sobre a ficha antiga' }, {}, antiga); const [i] = await rever(); expect(i.error).toContain('já não existe no site'); expect((await publicar(corpo([i]))).status).toBe(409); expect(commits()).toBe(c0);
});

test('estado do site: «enviado» só passa a «atualizado» quando o Netlify publica; sessão e origem obrigatórias', async () => {
  await A.rascunho(2, { competition: 'Estado' }); const b = corpo(await rever()); expect((await publicar(b)).status).toBe(200); const ler = async () => (await A.call(A.app, 'GET', `/lote/atletas/estado?pedido=${b.requestId}`, undefined, A.admin)).j; expect(await ler()).toMatchObject({ state: 'feito', live: false }); A.gh.deployTo(A.bundle); expect((await ler()).live).toBe(true);
  for (const p of ['/lote/atletas', '/lote/atletas/contagem', `/lote/atletas/miniatura?id=${id(1)}`]) expect((await A.call(A.app, 'GET', p)).status).toBe(401); expect((await A.call(A.app, 'POST', '/lote/atletas/publicar', b)).status).toBe(401); expect((await A.call(A.app, 'POST', '/lote/atletas/publicar', b, A.admin, 'https://mau.test')).status).toBe(403);
  const h = (await A.call(A.app, 'GET', '/history', undefined, A.admin)).j.items; expect(h.some((x: any) => x.what === 'Publicado (lote de atletas)' && x.commit)).toBe(true);
});

test('publicação individual e Editor continuam independentes do lote', async () => {
  await A.rascunho(7, { club: 'Individual' }, { png: cor(7, 66) }); await A.rascunho(8, { club: 'Lote' }); const c0 = commits();
  const r = await A.call(A.app, 'POST', `/people/atletas/${id(7)}/publish`, {}, A.admin); expect(r.status).toBe(200); expect(commits()).toBe(c0 + 1); expect(A.gh.read(`src/content/atletas/${id(7)}.md`)!.toString()).toContain('Individual'); expect(await A.pendentes()).toEqual([id(8)]);
  const v = await A.call(A.app, 'GET', '/visual/about', undefined, A.admin); const cur = v.j.draft ?? v.j.published; const s = await A.call(A.app, 'PUT', '/visual/about/draft', { ...cur, styles: { ...cur.styles, hero: { desktop: { height: 300 } } } }, A.admin); expect(s.status, JSON.stringify(s.j)).toBe(200);
  expect((await publicar(corpo(await rever()))).status).toBe(200); expect(commits()).toBe(c0 + 2); expect(A.gh.commits.get(A.gh.head)!.files).toEqual([`src/content/atletas/${id(8)}.md`]); expect((await A.call(A.app, 'GET', '/visual/about', undefined, A.admin)).j.draft).toBeTruthy(); // o rascunho da página não foi no lote
  await A.rascunho(9, { club: 'Não vai com o Editor' }); const pa = await A.call(A.app, 'POST', '/publish-all', {}, A.admin); expect(pa.status, JSON.stringify(pa.j)).toBe(200); expect(commits()).toBe(c0 + 3); expect(A.gh.commits.get(A.gh.head)!.files.every((f) => f.startsWith('src/content/visual/'))).toBe(true); expect(await A.pendentes()).toEqual([id(9)]);
});
