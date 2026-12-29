/** «Publicar todas as alterações»: revisão e publicação em lote dos rascunhos de atletas (uma só publicação do site). */
import { api, esc } from './people.ts';
const API = '/__wc/api';
type Photo = { changed: boolean; before: boolean; after: boolean; kind: '' | 'Nova' | 'Substituída' | 'Removida' };
type Item = { id: string; name: string; club: string; isNew: boolean; savedAt: string | null; rev: string; photo: Photo; perfil: Photo; fields: { label: string; before: string; after: string }[]; visibility: { before: boolean; after: boolean; change: '' | 'mostrar' | 'esconder' }; minor: boolean; changedAfter: boolean | null; noChanges: boolean; error: string | null };
const atletas = (n: number) => `${n} ${n === 1 ? 'atleta' : 'atletas'}`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Barra com o contador real de rascunhos de atletas. Em desenvolvimento local (sem o servidor de produção) não aparece. */
export async function mountLote(slot: HTMLElement, onDone: () => void, onCount?: (n: number) => void) {
  let count: number; try { count = (await api('/lote/atletas/contagem')).count; } catch { slot.remove(); return; }
  onCount?.(count); slot.className = 'lote-bar'; slot.setAttribute('role', 'region'); slot.setAttribute('aria-label', 'Publicação em lote de atletas');
  slot.innerHTML = `<div><b>Atletas <span class="lote-n">${count}</span></b><small>${count ? `${count === 1 ? 'Ficha com rascunho' : 'Fichas com rascunho'} por publicar. Revês tudo antes e o site atualiza uma só vez.` : 'Não há rascunhos de atletas por publicar.'}</small></div><button class="btn premium" type="button" id="lote-open"${count ? '' : ' disabled'}>Publicar todas as alterações <span class="lote-badge" aria-hidden="true">${count}</span></button>`;
  slot.querySelector('#lote-open')!.addEventListener('click', () => open(onDone));
}

function open(onDone: () => void) {
  const dlg = document.createElement('dialog'); dlg.className = 'lote'; dlg.setAttribute('aria-labelledby', 'lote-t'); document.body.appendChild(dlg);
  let items: Item[] = [], max = 60, busy = false, published = false, closed = false; let request: { key: string; id: string } | null = null;
  const picked = new Set<string>(), okMinor = new Set<string>(), okShow = new Set<string>(), okOld = new Set<string>();
  const close = () => { if (busy) return; closed = true; dlg.close(); };
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('close', () => { dlg.remove(); if (published) onDone(); });
  dlg.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-close]')) close(); });
  const frame = (body: string, foot: string) => { dlg.innerHTML = `<header><div><span class="lote-scope">ATLETAS</span><h2 id="lote-t">Publicar todas as alterações</h2></div><button class="iconbtn" type="button" data-close aria-label="Fechar">✕</button></header><div class="lote-body" tabindex="-1">${body}</div><footer>${foot}</footer>`; };
  const q = <T extends HTMLElement>(s: string) => dlg.querySelector<T>(s);

  const missing = (i: Item) => [i.minor && !okMinor.has(i.id) ? 'a autorização do menor' : '', i.visibility.change === 'mostrar' && !okShow.has(i.id) ? 'que passa a aparecer no site' : '', i.changedAfter && !okOld.has(i.id) ? 'que queres os valores deste rascunho' : ''].filter(Boolean);

  async function load(keep?: Set<string>) {
    frame('<p class="muted" role="status">A preparar a revisão…</p>', '<button class="btn" type="button" data-close>Cancelar</button>');
    let r: { items: Item[]; max?: number }; try { r = await api('/lote/atletas'); } catch (e) { if (closed) return; frame(`<div class="notice err" role="alert">${esc((e as Error).message)}</div>`, '<button class="btn" type="button" data-close>Cancelar</button><button class="btn primary" type="button" id="lote-again">Tentar de novo</button>'); q('#lote-again')!.addEventListener('click', () => load(keep)); return; }
    if (closed) return;
    items = r.items; max = r.max ?? max; picked.clear(); okMinor.clear(); okShow.clear(); okOld.clear(); request = null;
    // o que pede uma decisão (menor, ficar visível, ficha alterada depois) começa por selecionar
    for (const i of items) if (!i.error && (keep ? keep.has(i.id) : !i.noChanges && !missing(i).length)) picked.add(i.id);
    draw();
  }

  const pic = (i: Item, p: Photo, foto: 'foto' | 'perfil', title: string) => {
    if (!p.changed) return '';
    const v = encodeURIComponent(i.rev); const img = (side: 'atual' | 'proposta', on: boolean) => `<figure><div class="lote-img${foto === 'perfil' ? ' png' : ''}">${on ? `<img loading="lazy" alt="${esc(title)} ${side} de ${esc(i.name)}" src="${API}/lote/atletas/miniatura?id=${i.id}&foto=${foto}&lado=${side}&v=${v}">` : `<span>${side === 'atual' ? 'Sem foto' : 'Removida'}</span>`}</div><figcaption>${side === 'atual' ? 'Atual' : 'Proposta'}</figcaption></figure>`;
    return `<div class="lote-pic"><p><b>${title}</b> <span class="tag${p.kind === 'Removida' ? ' warn' : ''}">${p.kind}</span></p><div>${img('atual', p.before)}<i aria-hidden="true">→</i>${img('proposta', p.after)}</div></div>`;
  };
  const card = (i: Item) => {
    const vis = i.visibility; const tags = [i.isNew ? '<span class="tag">Ficha nova</span>' : '', i.minor ? '<span class="tag warn">Menor</span>' : '', vis.change === 'mostrar' ? '<span class="tag warn">Passa a aparecer no site</span>' : vis.change === 'esconder' ? '<span class="tag warn">Deixa de aparecer no site</span>' : !vis.after ? '<span class="tag">Oculto no site (continua oculto)</span>' : '', i.noChanges ? '<span class="tag">Sem diferenças</span>' : ''].join(' ');
    const ask = (set: string, on: boolean, text: string) => `<label class="lote-ask"><input type="checkbox" data-ok="${set}" data-id="${i.id}"${on ? ' checked' : ''}><span>${text}</span></label>`;
    return `<li class="lote-card${i.error ? ' bad' : ''}" data-id="${i.id}"><label class="lote-pick"><input type="checkbox" data-pick="${i.id}"${picked.has(i.id) ? ' checked' : ''}${i.error ? ' disabled' : ''}><span><b>${esc(i.name)}</b><small>${esc(i.club || 'Sem clube')}${i.savedAt ? ` · rascunho de ${esc(new Date(i.savedAt).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}` : ''}</small></span></label><p class="lote-tags">${tags}</p>
      ${i.error ? `<p class="lote-err" role="alert">Não pode ser publicada: ${esc(i.error)} <a href="#/atletas/${i.id}" data-close>Abrir a ficha</a></p>` : ''}
      ${i.changedAfter ? `<p class="lote-warn">A ficha do site foi alterada depois de este rascunho ser guardado. Se publicares, ficam os valores do rascunho indicados em baixo.</p>` : i.changedAfter === null ? '<p class="lote-warn">Não foi possível confirmar se a ficha do site mudou depois deste rascunho. Vê bem as diferenças.</p>' : ''}
      ${i.photo.changed || i.perfil.changed ? `<div class="lote-pics">${pic(i, i.photo, 'foto', 'Fotografia')}${pic(i, i.perfil, 'perfil', 'Foto de perfil (PNG)')}</div>` : ''}
      ${i.fields.length ? `<details${i.fields.length <= 4 || i.changedAfter ? ' open' : ''}><summary>${i.fields.length === 1 ? '1 campo alterado' : `${i.fields.length} campos alterados`}</summary><dl>${i.fields.map((f) => `<div><dt>${esc(f.label)}</dt><dd><del>${esc(f.before || 'vazio')}</del><span aria-hidden="true"> → </span><ins>${esc(f.after || 'vazio')}</ins></dd></div>`).join('')}</dl></details>` : ''}
      ${i.error ? '' : (i.minor ? ask('menor', okMinor.has(i.id), 'Atleta menor de idade: confirmo que a revisão legal e a autorização do responsável estão tratadas e que os dados sensíveis estão ocultos.') : '') + (vis.change === 'mostrar' ? ask('mostrar', okShow.has(i.id), `Confirmo que ${i.isNew ? 'esta ficha nova' : 'este atleta, hoje oculto,'} deve passar a aparecer no site.`) : '') + (i.changedAfter ? ask('antigo', okOld.has(i.id), 'Vi as diferenças e quero publicar os valores deste rascunho.') : '')}</li>`;
  };
  function draw(notice = '') {
    if (!items.length) { frame('<p class="empty" role="status">Não há rascunhos de atletas por publicar.</p>', '<button class="btn" type="button" data-close>Fechar</button>'); return; }
    const bad = items.filter((i) => i.error).length;
    frame(`${notice}<p class="muted small">Só entram aqui os rascunhos das fichas de atletas. Páginas, estilos e redes sociais continuam no Editor do website. Nada é publicado antes de confirmares em baixo.</p>
      <div class="lote-tools"><button class="btn sm" type="button" id="lote-all">Selecionar todos</button><button class="btn sm" type="button" id="lote-none">Desmarcar todos</button><span id="lote-count" class="small" role="status"></span></div>${bad ? `<div class="notice warn">${bad === 1 ? '1 ficha tem um problema e não pode ser publicada' : `${bad} fichas têm problemas e não podem ser publicadas`} agora. As outras podem.</div>` : ''}<ul class="lote-list">${items.map(card).join('')}</ul>`,
      '<p id="lote-need" class="small" aria-live="polite"></p><button class="btn" type="button" data-close>Cancelar</button><button class="btn premium" type="button" id="lote-go"></button>');
    q('#lote-all')!.addEventListener('click', () => { for (const i of items) if (!i.error) picked.add(i.id); sync(); });
    q('#lote-none')!.addEventListener('click', () => { picked.clear(); sync(); });
    q('.lote-list')!.addEventListener('change', (e) => { const t = e.target as HTMLInputElement; if (t.dataset.pick) t.checked ? picked.add(t.dataset.pick) : picked.delete(t.dataset.pick); const set = ({ menor: okMinor, mostrar: okShow, antigo: okOld } as Record<string, Set<string>>)[t.dataset.ok ?? '']; if (set) { if (t.checked) { set.add(t.dataset.id!); picked.add(t.dataset.id!); } else set.delete(t.dataset.id!); } sync(); });
    dlg.querySelectorAll<HTMLImageElement>('.lote-img img').forEach((im) => im.addEventListener('error', () => { im.replaceWith(Object.assign(document.createElement('span'), { textContent: 'Sem pré-visualização' })); }));
    q('#lote-go')!.addEventListener('click', go); sync();
  }
  function sync() {
    dlg.querySelectorAll<HTMLInputElement>('[data-pick]').forEach((c) => { c.checked = picked.has(c.dataset.pick!); c.closest('li')!.classList.toggle('on', c.checked); });
    const n = picked.size; const miss = items.filter((i) => picked.has(i.id) && missing(i).length);
    q('#lote-count')!.textContent = `${n} de ${items.length} selecionados`;
    q('#lote-need')!.textContent = n > max ? `No máximo ${max} atletas de cada vez.` : miss.length ? `Falta confirmar: ${miss.slice(0, 3).map((i) => `${i.name} (${missing(i).join('; ')})`).join(', ')}${miss.length > 3 ? ` e mais ${miss.length - 3}` : ''}.` : '';
    const b = q<HTMLButtonElement>('#lote-go')!; b.textContent = `Publicar ${atletas(n)}`; b.disabled = busy || !n || n > max || miss.length > 0;
  }

  async function go() {
    if (busy) return; busy = true;
    const sel = items.filter((i) => picked.has(i.id)); const payload = { items: sel.map((i) => ({ id: i.id, rev: i.rev })), confirmMinors: sel.filter((i) => okMinor.has(i.id)).map((i) => i.id), confirmVisible: sel.filter((i) => okShow.has(i.id)).map((i) => i.id) };
    // o mesmo número de pedido em todas as tentativas desta seleção: o servidor reconhece-o e nunca publica duas vezes
    const key = JSON.stringify(payload.items); if (request?.key !== key) request = { key, id: `${Date.now().toString(36)}-${crypto.randomUUID()}` };
    const reqId = request.id;
    frame(`<div class="lote-wait" role="status"><b>A publicar ${atletas(sel.length)}…</b><p id="lote-step" class="muted">A validar as fichas e a enviar as fotografias. Não feches esta janela.</p><progress id="lote-prog"></progress></div>`, '');
    q('header [data-close]')!.hidden = true;
    const fail = (html: string, again: 'mesmo' | 'rever') => { busy = false; frame(html, `<button class="btn" type="button" data-close>Fechar</button><button class="btn primary" type="button" id="lote-again">${again === 'mesmo' ? 'Tentar de novo' : 'Rever de novo'}</button>`); q('#lote-again')!.addEventListener('click', () => (again === 'mesmo' ? go() : load(new Set(picked)))); q('.lote-body')!.focus(); };
    try {
      for (let tries = 0; ;) {
        const r = await fetch(`${API}/lote/atletas/publicar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requestId: reqId, ...payload }) });
        const j: any = await r.json().catch(() => ({}));
        if (r.status === 202) { const p = q<HTMLProgressElement>('#lote-prog'); if (p) { p.max = j.total; p.value = j.done; } q('#lote-step')!.textContent = `Fotografias enviadas: ${j.done} de ${j.total}. Não feches esta janela.`; continue; }
        if (j.code === 'em-curso' && tries++ < 25) { q('#lote-step')!.textContent = 'Há uma publicação de atletas em curso. A aguardar que termine…'; await wait(3000); continue; }
        if (j.code === 'problemas') return fail(`<div class="notice err" role="alert"><b>${esc(j.error)}</b><ul>${j.problems.map((p: any) => `<li><b>${esc(p.name)}</b>: ${esc(p.error)}</li>`).join('')}</ul></div>`, 'rever');
        if (!r.ok) return fail(`<div class="notice err" role="alert">${esc(j.error ?? `Erro ${r.status}. Os rascunhos continuam guardados.`)}</div>`, r.status >= 500 || j.code === 'em-curso' ? 'mesmo' : 'rever');
        busy = false; published = true; return done(j, reqId);
      }
    } catch { fail('<div class="notice err" role="alert">A ligação falhou antes de chegar a resposta. Pode ter ficado publicado ou não: carrega em «Tentar de novo» e o painel confirma, sem publicar duas vezes.</div>', 'mesmo'); }
  }

  async function done(r: any, reqId: string) {
    const kept = (r.kept ?? []).map((id: string) => items.find((i) => i.id === id)?.name ?? id);
    frame(`<div class="lote-ok" role="status">${r.noChanges ? `<b>Nada mudou no site</b><p>${atletas(r.count)}: já estava tudo publicado assim. Os rascunhos foram arrumados e não foi feita nenhuma publicação.</p>` : `<b>${atletas(r.count)} ${r.count === 1 ? 'enviado' : 'enviados'} para publicação</b><p>Uma única publicação no GitHub (commit <a href="${esc(r.committed.url)}" target="_blank" rel="noopener noreferrer">${esc(String(r.committed.sha).slice(0, 7))}</a>).</p><p id="lote-live" class="lote-live">O site ainda não está atualizado: está a ser reconstruído (1 a 2 minutos).</p>`}
      ${kept.length ? `<p class="lote-warn">Ficou em rascunho uma edição mais recente de: ${kept.map(esc).join(', ')}.</p>` : ''}${r.pendingCleanup ? '<p class="lote-warn">A publicação foi feita, mas os rascunhos ainda aparecem no contador. Ao publicá-los de novo, o painel vê que já estão no site e só os arruma.</p>' : ''}<details><summary>Ver atletas</summary><p class="small">${(r.names ?? []).map(esc).join(', ')}</p></details></div>`, '<button class="btn primary" type="button" data-close>Concluir</button>');
    q('.lote-body')!.focus(); if (r.noChanges) return;
    for (let i = 0; i < 40 && !closed; i++) {
      await wait(i < 3 ? 5000 : 10000); if (closed) return;
      try { const s = await api(`/lote/atletas/estado?pedido=${reqId}`); const el = q('#lote-live'); if (s.live && el) { el.textContent = 'O site já está atualizado com estas fichas.'; el.classList.add('ok'); return; } } catch { /* volta a perguntar */ }
    }
    const el = q('#lote-live'); if (el) el.textContent = 'Ainda não há confirmação de que o site atualizou. Os dados estão no GitHub; se não aparecerem dentro de alguns minutos, vê o estado da publicação no Netlify.';
  }
  dlg.showModal(); void load();
}
