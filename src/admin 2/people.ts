/** Gestão de atletas, treinadores e clubes (Fase 04). Tudo o que se edita aqui fica em rascunho até «Publicar». */
const API = '/__wc/api';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
type Kind = 'atletas' | 'treinadores' | 'noticias' | 'equipa';
const LABEL = { atletas: { one: 'atleta', sing: 'Atleta', add: 'Adicionar atleta' }, treinadores: { one: 'treinador', sing: 'Treinador', add: 'Adicionar treinador' }, noticias: { one: 'notícia', sing: 'Notícia', add: 'Criar notícia' }, equipa: { one: 'membro', sing: 'Membro', add: 'Adicionar membro' } } as const;

async function api(path: string, init?: RequestInit) {
  const r = await fetch(API + path, { cache: 'no-store', ...init });
  let body: any = null; try { body = await r.json(); } catch {}
  if (!r.ok) throw Object.assign(new Error(body?.error ?? `Erro ${r.status}`), { code: body?.code, status: r.status });
  return body;
}
const post = (path: string, data: unknown, method = 'POST') => api(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 60);
const rawB64 = (f: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] ?? ''); r.onerror = () => rej(new Error('Não foi possível ler o ficheiro.')); r.readAsDataURL(f); });
/** As funções do Netlify aceitam pedidos até cerca de 6 MB: fotografias grandes são reduzidas no browser (máx. 2600 px) antes de seguirem. O servidor volta a validar e a recodificar tudo. */
export const b64 = async (f: File): Promise<string> => {
  if (f.size <= 3_500_000 || !/^image\/(jpeg|png|webp)$/.test(f.type)) return rawB64(f);
  try {
    const bmp = await createImageBitmap(f); const k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k)); c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const type = f.type === 'image/png' ? 'image/png' : 'image/jpeg';
    for (const q of [0.9, 0.78]) { const blob = await new Promise<Blob | null>((r) => c.toBlob(r, type, q)); if (blob && blob.size <= 4_300_000) return rawB64(blob); }
  } catch { /* se não for possível reduzir, segue o original e o servidor decide */ }
  return rawB64(f);
};
/** PNG transparente para o topo do perfil: segue tal como está; só é reduzido (mantendo a transparência) se for grande demais para o envio. */
const pngB64 = async (f: File): Promise<string> => {
  if (f.size <= 4_300_000) return rawB64(f);
  let bmp: ImageBitmap; try { bmp = await createImageBitmap(f); } catch { throw new Error('Não foi possível ler o PNG: o ficheiro está danificado ou não é uma imagem.'); }
  for (const max of [2600, 2000, 1600, 1200]) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png')); if (blob && blob.size <= 4_300_000) return rawB64(blob);
  }
  throw new Error('O PNG é demasiado grande. Exporta-o com 2000 px de altura, no máximo.');
};
const toast = (root: HTMLElement, msg: string, err = false) => { const t = root.querySelector<HTMLElement>('#pe-msg'); if (t) { t.textContent = msg; t.className = 'pe-msg ' + (err ? 'err' : 'ok'); t.setAttribute('role', err ? 'alert' : 'status'); } };

/* ---------------- lista ---------------- */
/** Texto de resultado de uma publicação: real (GitHub) ou local (desenvolvimento). */
const pubText = (r: any) => (r?.noChanges ? 'Nada mudou: esta ficha já estava publicada assim, por isso não houve nada para publicar.' : r?.committed ? `Publicado no GitHub (commit ${String(r.committed.sha).slice(0, 7)}). O site atualiza dentro de 1 a 2 minutos.` : 'Publicado localmente (desenvolvimento).');
export { api, post, toast, esc, slugify, pubText };
export async function viewList(root: HTMLElement, kind: Kind) {
  const L = LABEL[kind];
  const { items } = await api(`/people/${kind}`);
  let q = '', flt = 'todos';
  const draw = () => {
    const rows = items.filter((i: any) => (flt === 'todos' || (flt === 'publicados' && i.published) || (flt === 'rascunhos' && (!i.published && !i.archived || i.hasDraft)) || (flt === 'arquivados' && i.archived) || (flt === 'validar' && i.status === 'validar' && i.published)) && (!q || (i.name + ' ' + i.club).toLowerCase().includes(q)));
    root.querySelector('#pe-rows')!.innerHTML = rows.length ? rows.map((i: any) => `<tr><td><a href="#/${kind}/${i.id}"><b>${esc(i.name)}</b></a>${i.minor ? ' <span class="tag warn" title="Menor: revisão legal necessária">Menor</span>' : ''}</td><td>${esc(i.position)}</td><td>${esc(i.club || '—')}</td><td>${i.archived ? '<span class="tag">Arquivado</span>' : i.published ? '<span class="tag ok">Publicado</span>' : '<span class="tag">Não publicado</span>'}${i.hasDraft ? ' <span class="tag warn">Rascunho</span>' : ''}${i.status === 'validar' && i.published ? ' <span class="tag">Por confirmar</span>' : ''}</td><td><a class="btn sm" href="#/${kind}/${i.id}">Editar</a>${i.isNew ? '' : ` <button class="btn sm danger" type="button" data-rm="${esc(i.id)}" data-rmn="${esc(i.name)}">Remover</button>`}</td></tr>`).join('') : `<tr><td colspan="5" class="empty">Nenhum resultado.</td></tr>`;
    root.querySelector('#pe-count')!.textContent = `${rows.length} de ${items.length}`;
  };
  root.innerHTML = `<div class="panel"><div class="pe-bar"><input id="pe-q" type="search" placeholder="Pesquisar por nome ou clube" aria-label="Pesquisar"><select id="pe-f" aria-label="Filtrar"><option value="todos">Todos</option><option value="publicados">Publicados</option><option value="validar">Por confirmar</option><option value="rascunhos">Rascunhos</option><option value="arquivados">Arquivados</option></select><span class="muted small" id="pe-count"></span><span class="spacer"></span>${kind === 'atletas' ? '<button class="btn sm" type="button" id="pe-ord" aria-expanded="false">Ordenar atletas</button>' : ''}<a class="btn primary sm" id="pe-add" href="#/${kind}/novo">${L.add}</a></div>
  <p id="pe-msg" class="pe-msg" aria-live="polite"></p><div id="pe-ordbox" hidden></div>
  <div class="tblwrap"><table class="tbl"><thead><tr><th>Nome</th><th>${kind === 'atletas' ? 'Posição' : kind === 'noticias' ? 'Tipo · data' : 'Função'}</th><th>${kind === 'atletas' || kind === 'treinadores' ? 'Clube' : ''}</th><th>Estado</th><th></th></tr></thead><tbody id="pe-rows"></tbody></table></div>
  <p class="muted small">Arquivar esconde a ficha do website sem a apagar. Alterações e fichas novas ficam em rascunho até serem publicadas.</p></div>`;
  root.querySelector<HTMLInputElement>('#pe-q')!.addEventListener('input', (e) => { q = (e.target as HTMLInputElement).value.trim().toLowerCase(); draw(); });
  root.querySelector<HTMLSelectElement>('#pe-f')!.addEventListener('change', (e) => { flt = (e.target as HTMLSelectElement).value; draw(); });
  root.querySelector('#pe-rows')!.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-rm]'); if (!b) return;
    if (!confirm(`Remover «${b.dataset.rmn}» definitivamente? A ficha e a fotografia deixam de existir no projeto (fica uma cópia de segurança na pasta «_arquivo/removidos»). Para só esconder do website, abre a ficha e usa «Arquivar».`)) return;
    try { await post(`/people/${kind}/${b.dataset.rm}/remove`, { confirm: true }); toast(root, 'Removido. O site é reconstruído dentro de 1 a 2 minutos.'); setTimeout(() => location.reload(), 900); } catch (er) { toast(root, (er as Error).message, true); }
  });
  draw();
  root.querySelector('#pe-ord')?.addEventListener('click', async (e) => { const b = e.currentTarget as HTMLElement, box = root.querySelector<HTMLElement>('#pe-ordbox')!; const open = box.hidden; box.hidden = !open; b.setAttribute('aria-expanded', String(open)); if (open) try { await viewOrder(root, box); } catch (er) { toast(root, (er as Error).message, true); } });
}

/** Ordem dos atletas no site: arrastar, setas ou «1.º». Só muda o site ao clicar em «Publicar ordem». */
async function viewOrder(root: HTMLElement, box: HTMLElement) {
  let list: any[] = (await api('/people/ordem')).items; const before = list.map((x) => x.id).join();
  box.innerHTML = `<div class="ord-head"><p class="muted small">É esta a ordem na página Atletas (sem filtros) e no Mapa de Talentos. Arrasta ou usa as setas; só muda no site depois de «Publicar ordem».</p><button class="btn primary sm" type="button" id="ord-pub" disabled>Publicar ordem</button></div><ol class="ord-list" id="ord-list"></ol>`;
  const ol = box.querySelector<HTMLElement>('#ord-list')!, pub = box.querySelector<HTMLButtonElement>('#ord-pub')!;
  const draw = (focus?: [string, string]) => {
    ol.innerHTML = list.map((x, i) => `<li draggable="true" data-id="${esc(x.id)}"><span class="ord-n">${i + 1}</span><b>${esc(x.name)}</b><span class="muted small">${esc([x.position, x.club].filter(Boolean).join(' · '))}</span><span class="spacer"></span><button class="btn sm" type="button" data-mv="first" ${i ? '' : 'disabled'} aria-label="Colocar ${esc(x.name)} em primeiro lugar">1.º</button><button class="btn sm" type="button" data-mv="up" ${i ? '' : 'disabled'} aria-label="Subir ${esc(x.name)}">↑</button><button class="btn sm" type="button" data-mv="down" ${i < list.length - 1 ? '' : 'disabled'} aria-label="Descer ${esc(x.name)}">↓</button></li>`).join('');
    pub.disabled = list.map((x) => x.id).join() === before;
    if (focus) ol.querySelector<HTMLButtonElement>(`[data-id="${focus[0]}"] [data-mv="${focus[1]}"]:not(:disabled)`)?.focus();
  };
  const move = (from: number, to: number) => { const [x] = list.splice(from, 1); list.splice(to, 0, x); };
  ol.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-mv]'); if (!b) return; const id = b.closest('li')!.dataset.id!, i = list.findIndex((x) => x.id === id); move(i, b.dataset.mv === 'first' ? 0 : b.dataset.mv === 'up' ? i - 1 : i + 1); draw([id, b.dataset.mv!]); });
  let drag = '';
  ol.addEventListener('dragstart', (e) => { drag = (e.target as HTMLElement).closest('li')?.dataset.id ?? ''; if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag); } });
  ol.addEventListener('dragover', (e) => { if (!drag) return; e.preventDefault(); const li = (e.target as HTMLElement).closest('li'); ol.querySelectorAll('.over').forEach((x) => x !== li && x.classList.remove('over')); li?.classList.add('over'); });
  ol.addEventListener('drop', (e) => { e.preventDefault(); const to = (e.target as HTMLElement).closest('li')?.dataset.id; if (drag && to && drag !== to) move(list.findIndex((x) => x.id === drag), list.findIndex((x) => x.id === to)); drag = ''; draw(); });
  ol.addEventListener('dragend', () => { drag = ''; ol.querySelectorAll('.over').forEach((x) => x.classList.remove('over')); });
  pub.addEventListener('click', async () => { pub.disabled = true; try { const r = await post('/people/ordem/publish', { ordem: list.map((x) => x.id) }); toast(root, r.noChanges ? 'A ordem já estava publicada assim.' : 'Ordem: ' + pubText(r)); await viewOrder(root, box); } catch (er) { toast(root, (er as Error).message, true); pub.disabled = false; } });
  draw();
}

/* ---------------- ficha ---------------- */
export async function viewForm(root: HTMLElement, kind: 'atletas' | 'treinadores', idIn: string) {
  const L = LABEL[kind];
  const isNew = idIn === 'novo';
  let id = isNew ? '' : idIn;
  const options = await api('/people/options');
  const data: any = isNew ? { published: null, draft: null, options } : { ...(await api(`/people/${kind}/${id}`)), options };
  const opts = data.options;
  const cur = data.draft ?? (data.published ? { front: data.published.front, body: data.published.body, isNew: false } : { front: { published: false, status: 'validar', order: 100, countries: ['PT'], links: {}, hideFields: [] }, body: '', isNew: true });
  const f = { ...cur.front } as any; let body: string = cur.body ?? '';
  let photo: string | undefined = f.photo; let photoVer = Date.now();
  let perfilPng: string = f.perfilPng ?? '';
  const hasPub = !!data.published; const archived = !!(data.published?.front?.archived);
  const v = (x: unknown) => esc(x ?? '');
  const sel = new Set<string>(f.countries ?? []);
  const checkedHide = (k: string) => (f.hideFields ?? []).includes(k) ? 'checked' : '';
  root.innerHTML = `<div class="pe-head"><a class="btn sm" href="#/${kind}">← Voltar à lista</a><span class="spacer"></span><span id="pe-state" class="tag">${cur.isNew ? 'Ficha nova' : data.draft ? 'Rascunho por publicar' : 'Publicado'}</span></div>
  <div id="pe-minor" class="notice warn" hidden role="note"></div>
  <form class="panel pe-form" id="pe-form" novalidate>
   <div class="pe-grid">
    <div class="pe-photo"><div class="pe-ph" id="pe-ph">${photo ? '' : '<span class="muted small">Sem fotografia</span>'}</div>
      <label class="btn sm" for="pe-file">Carregar fotografia</label><input id="pe-file" type="file" accept="image/jpeg,image/png,image/webp" hidden>
      ${kind === 'atletas' ? `<fieldset class="fades pf" id="pf"><legend>Foto de perfil (PNG) <small>opcional</small></legend>
       <p class="muted small">Recorte com fundo transparente, já preparado. Aparece só no topo da página individual (PT e EN). A foto de cima continua na listagem e no Mapa de Talentos.</p>
       <div class="pf-prev" id="pf-prev"><figure><div class="pf-box pf-d"></div><figcaption>Computador</figcaption></figure><figure><div class="pf-box pf-m"></div><figcaption>Telemóvel</figcaption></figure></div>
       <p class="small" id="pf-empty">Sem PNG: o perfil usa a imagem habitual.</p>
       <div class="pf-act"><label class="btn sm" for="pf-file" id="pf-pick">Carregar PNG</label><input id="pf-file" type="file" accept="image/png,.png" class="pf-in"><button class="btn sm danger" type="button" id="pf-rm" hidden>Remover</button></div>
       <p id="pf-msg" class="pe-msg" aria-live="polite"></p>
       <p class="muted small">Para ajustar a posição e o tamanho, abre o <a href="#/editor">Editor visual</a> na página deste atleta e clica na fotografia.</p></fieldset>` : ''}
      <label class="fld"><span>Texto alternativo</span><input type="text" name="photoAlt" value="${v(f.photoAlt)}" maxlength="160"></label>
      <div class="pe-two"><label class="fld"><span>Foco (computador)</span><input type="text" name="focus" value="${v(f.focus)}" placeholder="50% 20%"></label><label class="fld"><span>Foco (telemóvel)</span><input type="text" name="focusMobile" value="${v(f.focusMobile)}" placeholder="50% 15%"></label></div>
      <p class="muted small">Use apenas fotografias que o cliente tem autorização para publicar.</p></div>
    <div class="pe-fields">
     <label class="fld"><span>Nome *</span><input type="text" name="name" value="${v(f.name)}" maxlength="80" required></label>
     ${kind === 'atletas' ? `<div class="pe-two"><label class="fld"><span>Posição *</span><select name="position"><option value="">Escolher…</option>${opts.positions.map((p: string) => `<option${p === f.position ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
       <label class="fld"><span>Competição</span><input type="text" name="competition" value="${v(f.competition)}" maxlength="80"></label></div>
     <fieldset class="fades" id="pe-others"><legend>Outras posições <small>opcional, até 4</small></legend><p class="muted small">Se o atleta joga em mais do que uma posição, assinala as outras. No Mapa de Talentos aparece em todas; no resto do site conta a posição principal.</p><div class="pe-ctry">${opts.positions.map((p: string) => `<label class="chk"><input type="checkbox" data-op="${esc(p)}" ${(f.otherPositions ?? []).includes(p) ? 'checked' : ''}> ${esc(p)}</label>`).join('')}</div></fieldset>
     <div class="pe-three"><label class="fld"><span>Data de nascimento</span><input type="date" name="birthDate" value="${v(f.birthDate ? String(f.birthDate).slice(0, 10) : '')}"></label>
       <label class="fld"><span>Altura (cm)</span><input type="number" name="height" min="100" max="230" value="${v(f.height)}"></label>
       <label class="fld"><span>Pé</span><select name="foot"><option value=""></option>${['Direito', 'Esquerdo', 'Ambidestro'].map((p) => `<option${p === f.foot ? ' selected' : ''}>${p}</option>`).join('')}</select></label></div>`
       : `<div class="pe-two"><label class="fld"><span>Função *</span><input type="text" name="role" value="${v(f.role ?? 'Treinador')}" maxlength="60"></label><label class="fld"><span>Função (EN)</span><input type="text" name="roleEn" value="${v(f.roleEn ?? 'Coach')}" maxlength="60"></label></div>`}
     <div class="pe-two"><label class="fld"><span>Clube</span><input type="text" name="club" list="pe-clubs" value="${v(f.club)}" maxlength="80"><datalist id="pe-clubs">${opts.clubs.map((c: string) => `<option value="${esc(c)}">`).join('')}</datalist></label>
       <label class="chk"><input type="checkbox" name="clubUnknown" ${f.clubUnknown ? 'checked' : ''}> Clube por confirmar (não mostrar clube)</label></div>
     <fieldset class="fades"><legend>Nacionalidades (até 3)</legend><div class="pe-ctry">${opts.countries.map((c: any) => `<label class="chk"><input type="checkbox" data-c="${c.code}" ${sel.has(c.code) ? 'checked' : ''}> ${esc(c.pt)}</label>`).join('')}</div></fieldset>
     <label class="fld"><span>Biografia (português)</span><textarea name="body" rows="7" maxlength="6000">${v(body)}</textarea></label>
     <label class="fld"><span>Biografia (inglês)</span><textarea name="bioEn" rows="5" maxlength="4000">${v(f.bioEn)}</textarea></label>
     <fieldset class="fades"><legend>Ligações (https)</legend>${['transfermarkt', 'zerozero', 'instagram'].map((k) => `<label class="fld"><span>${k}</span><input type="url" name="l-${k}" value="${v(f.links?.[k])}" maxlength="300"></label>`).join('')}</fieldset>
     <div class="pe-three"><label class="fld"><span>Estado editorial</span><select name="status"><option value="validar"${f.status !== 'confirmado' ? ' selected' : ''}>Por confirmar</option><option value="confirmado"${f.status === 'confirmado' ? ' selected' : ''}>Confirmado pelo cliente</option></select></label>
       <label class="fld"><span>${kind === 'atletas' ? 'Ordem (só para quem ainda não foi ordenado em «Ordenar atletas»)' : 'Ordem'}</span><input type="number" name="order" min="0" max="9999" value="${v(f.order ?? 100)}"></label>
       ${kind === 'atletas' ? `<label class="chk"><input type="checkbox" name="featured" ${f.featured ? 'checked' : ''}> Destacado</label>` : ''}</div>
     ${kind === 'atletas' ? `<fieldset class="fades"><legend>Ocultar no perfil público</legend><label class="chk"><input type="checkbox" data-h="birthDate" ${checkedHide('birthDate')}> Data de nascimento</label><label class="chk"><input type="checkbox" data-h="height" ${checkedHide('height')}> Altura</label><label class="chk"><input type="checkbox" data-h="foot" ${checkedHide('foot')}> Pé</label></fieldset>` : ''}
     <label class="chk"><input type="checkbox" name="published" ${f.published !== false && !archived ? 'checked' : ''}> Visível no website depois de publicar</label>
    </div>
   </div>
   <p id="pe-msg" class="pe-msg" aria-live="polite"></p>
   <div class="pe-actions"><button class="btn" type="submit" id="pe-save">Guardar rascunho</button><button class="btn primary" type="button" id="pe-pub">Publicar</button>
     ${data.draft ? '<button class="btn" type="button" id="pe-disc">Descartar rascunho</button>' : ''}
     ${hasPub ? (archived ? '<button class="btn" type="button" id="pe-rest">Restaurar</button> <button class="btn danger" type="button" id="pe-rm">Remover definitivamente…</button>' : '<button class="btn" type="button" id="pe-arch">Arquivar</button> <button class="btn danger" type="button" id="pe-rm">Remover definitivamente…</button>') : ''}</div>
   <p class="muted small">«Publicar» envia a ficha para o GitHub e o site é reconstruído pelo Netlify (1 a 2 minutos). Em desenvolvimento, só grava ficheiros locais.</p>
  </form>`;
  const form = root.querySelector<HTMLFormElement>('#pe-form')!;
  const showPhoto = () => { const ph = root.querySelector<HTMLElement>('#pe-ph')!; if (photo) { ph.innerHTML = `<img alt="" src="${API}/people/${kind}/${id || 'novo'}/photo-file?v=${photoVer}">`; if (photo.startsWith('draft:')) ph.innerHTML = `<img alt="" src="${API}/people/${kind}/${id || 'novo'}/photo-file?v=${photoVer}">`; } };
  const minorNote = () => {
    const bd = (form.elements.namedItem('birthDate') as HTMLInputElement | null)?.value; const box = root.querySelector<HTMLElement>('#pe-minor')!;
    if (!bd) { box.hidden = true; return; }
    const d = new Date(bd), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
    box.hidden = !(a < 18);
    box.textContent = `Atleta menor de idade (${a} anos): a ficha só pode ser publicada com a data de nascimento oculta e com revisão legal / autorização do responsável confirmada.`;
  };
  form.addEventListener('input', minorNote); minorNote();
  /* a posição principal não se pode repetir em «Outras posições» */
  const mainPos = form.elements.namedItem('position') as HTMLSelectElement | null;
  const syncOthers = () => form.querySelectorAll<HTMLInputElement>('[data-op]').forEach((c) => { const m = c.dataset.op === mainPos!.value; if (m) c.checked = false; c.disabled = m; });
  if (mainPos) { mainPos.addEventListener('change', syncOthers); syncOthers(); }
  const collect = () => {
    const g = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null);
    const o: any = { name: g('name')!.value, club: g('club')!.value, clubUnknown: g('clubUnknown')!.checked, countries: [...form.querySelectorAll<HTMLInputElement>('[data-c]:checked')].map((x) => x.dataset.c), focus: g('focus')!.value, focusMobile: g('focusMobile')!.value, photoAlt: g('photoAlt')!.value, order: g('order')!.value, status: g('status')!.value, published: g('published')!.checked, bioEn: g('bioEn')!.value, body: g('body')!.value, photo, ...(kind === 'atletas' ? { perfilPng } : {}),
      links: Object.fromEntries(['transfermarkt', 'zerozero', 'instagram'].map((k) => [k, g('l-' + k)!.value])) };
    if (kind === 'atletas') Object.assign(o, { position: g('position')!.value, otherPositions: [...form.querySelectorAll<HTMLInputElement>('[data-op]:checked')].map((x) => x.dataset.op), competition: g('competition')!.value, birthDate: g('birthDate')!.value, height: g('height')!.value, foot: g('foot')!.value, featured: g('featured')!.checked, hideFields: [...form.querySelectorAll<HTMLInputElement>('[data-h]:checked')].map((x) => x.dataset.h) });
    else Object.assign(o, { role: g('role')!.value, roleEn: g('roleEn')!.value });
    return o;
  };
  const ensureId = () => { if (!id) { id = slugify((form.elements.namedItem('name') as HTMLInputElement).value); if (id.length < 2) throw new Error('Indica o nome antes de guardar.'); } return id; };
  const save = async () => {
    const o = collect();
    if (o.countries.length > 3) throw new Error('Escolhe no máximo 3 nacionalidades.');
    if (o.otherPositions?.length > 4) throw new Error('Escolhe no máximo 4 posições em «Outras posições».');
    const was = id; ensureId();
    if (!was) { const list = await api(`/people/${kind}`); const other = await api(`/people/${kind === 'atletas' ? 'treinadores' : 'atletas'}`); if (list.items.some((i: any) => i.id === id) ) { const n = id; let k = 2; while (list.items.some((i: any) => i.id === `${n}-${k}`)) k++; id = `${n}-${k}`; } void other; }
    await post(`/people/${kind}/${id}/draft`, o, 'PUT');
    root.querySelector('#pe-state')!.textContent = 'Rascunho por publicar';
  };
  form.addEventListener('submit', async (e) => { e.preventDefault(); try { await save(); toast(root, 'Rascunho guardado.'); } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelector('#pe-file')!.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
    try { if (file.size > 25_000_000) throw new Error('A fotografia deve ter no máximo 25 MB.'); const r = await post('/people/photo', { data: await b64(file) }); photo = r.photo; photoVer = Date.now(); toast(root, 'Fotografia carregada. Guarda o rascunho para a manter.');
      const ph = root.querySelector<HTMLElement>('#pe-ph')!; ph.innerHTML = `<img alt="" src="${URL.createObjectURL(file)}">`; } catch (er) { toast(root, (er as Error).message, true); }
  });
  if (photo && id) showPhoto();
  /* Foto de perfil (PNG): a pré-visualização só muda depois de o ficheiro ser aceite; um ficheiro inválido deixa tudo como estava. */
  const pf = root.querySelector<HTMLElement>('#pf');
  if (pf) {
    const inp = pf.querySelector<HTMLInputElement>('#pf-file')!, rm = pf.querySelector<HTMLButtonElement>('#pf-rm')!, note = pf.querySelector<HTMLElement>('#pf-msg')!;
    const say = (t: string, err = false) => { note.textContent = t; note.className = 'pe-msg ' + (err ? 'err' : 'ok'); note.setAttribute('role', err ? 'alert' : 'status'); };
    const show = (src: string) => {
      pf.querySelectorAll('.pf-box').forEach((b) => { b.innerHTML = src ? `<img alt="" src="${esc(src)}">` : ''; });
      pf.querySelector<HTMLElement>('#pf-prev')!.hidden = !src; pf.querySelector<HTMLElement>('#pf-empty')!.hidden = !!src; rm.hidden = !src;
      pf.querySelector('#pf-pick')!.textContent = src ? 'Substituir' : 'Carregar PNG';
    };
    show(perfilPng ? `${API}/people/atletas/${id}/perfil-file?v=${Date.now()}` : '');
    const busy = (on: boolean) => { inp.disabled = rm.disabled = on; for (const b of root.querySelectorAll<HTMLButtonElement>('#pe-save,#pe-pub')) b.disabled = on; };
    let url = '';
    inp.addEventListener('change', async () => {
      const file = inp.files?.[0]; if (!file) return;
      busy(true); say('A carregar o PNG…');
      try {
        if (file.size > 40_000_000) throw new Error('O PNG deve ter no máximo 40 MB.');
        const r = await post('/people/perfil-png', { data: await pngB64(file) });
        perfilPng = r.perfilPng; const old = url; url = URL.createObjectURL(file); show(url); if (old) URL.revokeObjectURL(old);
        say(`PNG carregado (${r.width} × ${r.height} px). Guarda o rascunho para o manter ou publica.`);
      } catch (er) { say((er as Error).message + (perfilPng ? ' A imagem anterior mantém-se.' : ''), true); }
      finally { busy(false); inp.value = ''; } // permite escolher outra vez um ficheiro com o mesmo nome
    });
    rm.addEventListener('click', () => { perfilPng = ''; show(''); say('PNG removido. Ao guardar ou publicar, o perfil volta à imagem habitual.'); pf.querySelector<HTMLInputElement>('#pf-file')!.focus(); });
  }
  root.querySelector('#pe-pub')!.addEventListener('click', async () => {
    try {
      await save();
      let confirmMinor = false;
      const minorVisible = !root.querySelector<HTMLElement>('#pe-minor')!.hidden;
      if (minorVisible && (form.elements.namedItem('published') as HTMLInputElement).checked) { if (!form.querySelector<HTMLInputElement>('[data-h="birthDate"]')?.checked) { toast(root, 'Atleta menor: oculte a data de nascimento antes de publicar.', true); return; } confirmMinor = confirm('Atleta menor de idade. Confirmas que a revisão legal e a autorização do responsável estão tratadas e que os dados sensíveis estão ocultos?'); if (!confirmMinor) { toast(root, 'Publicação cancelada.', true); return; } }
      const pr = await post(`/people/${kind}/${id}/publish`, { confirmMinor });
      toast(root, pubText(pr) + ((form.elements.namedItem('published') as HTMLInputElement).checked ? '' : ' Atenção: a caixa «Visível no website depois de publicar» está desmarcada, por isso esta ficha não aparece no site.'));
      setTimeout(() => { location.hash = `#/${kind}/${id}`; location.reload(); }, 3500);
    } catch (er) { toast(root, (er as Error).message, true); }
  });
  root.querySelector('#pe-disc')?.addEventListener('click', async () => { if (!confirm('Descartar o rascunho? As alterações por publicar perdem-se.')) return; await api(`/people/${kind}/${id}/draft`, { method: 'DELETE' }); if (!hasPub) location.hash = `#/${kind}`; else location.reload(); });
  root.querySelector('#pe-arch')?.addEventListener('click', async () => { if (!confirm(`Arquivar ${L.one}? A ficha deixa de aparecer no website, mas não é apagada e pode ser restaurada.`)) return; try { await api(`/people/${kind}/${id}/archive`, { method: 'POST' }); location.hash = `#/${kind}`; } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelector('#pe-rm')?.addEventListener('click', async () => { if (!confirm(`Remover ${L.one} definitivamente? A ficha, o rascunho e a fotografia deixam de existir no projeto (fica uma cópia de segurança na pasta «_arquivo/removidos»). Esta ação não se desfaz no painel.`)) return; try { await post(`/people/${kind}/${id}/remove`, { confirm: true }); location.hash = `#/${kind}`; } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelector('#pe-rest')?.addEventListener('click', async () => { try { await api(`/people/${kind}/${id}/restore`, { method: 'POST' }); location.reload(); } catch (er) { toast(root, (er as Error).message, true); } });
}

/* ---------------- clubes ---------------- */
export async function viewClubs(root: HTMLElement) {
  const { items } = await api('/clubs');
  root.innerHTML = `<div class="panel"><h2>Adicionar ou substituir emblema</h2><form id="cl-form" class="pe-bar"><input id="cl-name" type="text" list="cl-names" placeholder="Nome do clube" aria-label="Nome do clube" maxlength="80" required><datalist id="cl-names">${items.map((c: any) => `<option value="${esc(c.name)}">`).join('')}</datalist><label class="btn sm" for="cl-file">Escolher emblema (PNG, JPEG ou WebP)</label><input id="cl-file" type="file" accept="image/png,image/jpeg,image/webp" hidden><button class="btn primary sm" type="submit">Guardar rascunho do emblema</button></form><p id="pe-msg" class="pe-msg" aria-live="polite"></p>
  <p class="muted small">O emblema é recortado e reduzido automaticamente. SVG não é aceite. Os emblemas só aparecem nas páginas individuais.</p></div>
  <div class="panel"><div class="tblwrap"><table class="tbl"><thead><tr><th>Emblema</th><th>Clube</th><th>Atletas</th><th>Treinadores</th><th>Estado</th><th></th></tr></thead><tbody>${items.map((c: any) => `<tr><td>${c.hasLogo || c.hasDraftLogo ? `<img class="cl-logo" alt="" src="${API}/clubs/${c.slug}/logo-file?v=${Date.now()}">` : '<span class="muted">—</span>'}</td><td><b>${esc(c.name)}</b></td><td>${c.athletes}</td><td>${c.coaches}</td><td>${c.hasDraftLogo ? '<span class="tag warn">Emblema em rascunho</span>' : c.hasLogo ? '<span class="tag ok">Com emblema</span>' : '<span class="tag">Sem emblema</span>'}</td><td>${c.hasDraftLogo ? `<button class="btn sm" data-pub="${c.slug}">Publicar emblema</button>` : ''} <button class="btn sm danger" data-rmclub="${c.slug}">Remover</button></td></tr>`).join('')}</tbody></table></div></div>`;
  let file: File | undefined;
  root.querySelector('#cl-file')!.addEventListener('change', (e) => { file = (e.target as HTMLInputElement).files?.[0]; });
  root.querySelector('#cl-form')!.addEventListener('submit', async (e) => { e.preventDefault(); try { if (!file) throw new Error('Escolhe primeiro a imagem do emblema.'); await post('/clubs/logo', { name: (root.querySelector('#cl-name') as HTMLInputElement).value, data: await b64(file) }); await viewClubs(root); toast(root, 'Rascunho do emblema guardado.'); } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelectorAll<HTMLButtonElement>('[data-pub]').forEach((b) => b.addEventListener('click', async () => { try { const pr = await post(`/clubs/${b.dataset.pub}/publish`, {}); await viewClubs(root); toast(root, 'Emblema: ' + pubText(pr)); } catch (er) { toast(root, (er as Error).message, true); } }));
  root.querySelectorAll<HTMLButtonElement>('[data-rmclub]').forEach((b) => b.addEventListener('click', async () => { if (!confirm(`Remover o clube «${b.dataset.rmclub}»? Só é possível se nenhum atleta ou treinador o usar. Fica uma cópia de segurança.`)) return; try { await api(`/clubs/${b.dataset.rmclub}`, { method: 'DELETE' }); await viewClubs(root); toast(root, 'Clube removido.'); } catch (er) { toast(root, (er as Error).message, true); } }));
}
