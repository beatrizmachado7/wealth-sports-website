/** Highlights: ligações de vídeo (YouTube/Vimeo) associadas a atletas e treinadores. Grava na ficha da pessoa. */
import { api, post, esc, toast } from './people.ts';

type Item = { i?: number; title: string; titleEn?: string; category: string; url: string; published: boolean };
export async function viewHighlights(root: HTMLElement) {
  const { owners, categories } = await api('/highlights');
  let cur = owners.find((o: any) => `${o.kind}/${o.id}` === sessionStorage.getItem('wc-hl-owner')) ?? owners[0];
  const render = () => {
    const items: Item[] = cur.items;
    root.innerHTML = `<div class="panel"><div class="pe-bar"><label for="hl-owner" class="muted small">Atleta ou treinador</label>
      <select id="hl-owner">${owners.map((o: any) => `<option value="${o.kind}/${o.id}" ${o === cur ? 'selected' : ''}>${esc(o.name)} (${o.kind === 'atletas' ? 'atleta' : 'treinador'}) — ${o.items.length}</option>`).join('')}</select>
      <span class="spacer"></span><button class="btn primary sm" id="hl-add" type="button">Adicionar highlight</button></div>
      <p class="muted small">Cola uma ligação do YouTube ou do Vimeo. O vídeo mantém-se no serviço de origem; o website só mostra a ligação.</p>
      <div id="hl-rows">${items.length ? items.map((it, n) => row(it, n, categories)).join('') : '<p class="empty">Ainda não há highlights para esta pessoa.</p>'}</div>
      <div class="pe-actions"><button class="btn primary" id="hl-save" type="button">Guardar highlights</button><span id="pe-msg" class="pe-msg" role="status"></span></div>
      <p class="muted small">Ao guardar, os highlights são gravados na ficha (ficheiros do projeto) e chegam ao website quando o projeto for publicado.</p></div>`;
    root.querySelector('#hl-owner')!.addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; sessionStorage.setItem('wc-hl-owner', v); cur = owners.find((o: any) => `${o.kind}/${o.id}` === v); render(); });
    root.querySelector('#hl-add')!.addEventListener('click', () => { sync(); cur.items.push({ title: '', category: categories[0], url: '', published: true }); render(); });
    root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => b.addEventListener('click', () => {
      sync(); const n = Number(b.dataset.n); const a = cur.items;
      if (b.dataset.act === 'rm') a.splice(n, 1);
      else { const m = n + (b.dataset.act === 'up' ? -1 : 1); if (m < 0 || m >= a.length) return; [a[n], a[m]] = [a[m], a[n]]; }
      render();
    }));
    root.querySelector('#hl-save')!.addEventListener('click', async () => {
      sync();
      try { const r = await post(`/highlights/${cur.kind}/${cur.id}`, { items: cur.items }, 'PUT'); toast(root, `Guardado (${r.count}).`); const fresh = await api('/highlights'); const o = fresh.owners.find((x: any) => x.kind === cur.kind && x.id === cur.id); if (o) { owners[owners.indexOf(cur)] = o; cur = o; } render(); toast(root, 'Highlights guardados.'); }
      catch (er) { toast(root, (er as Error).message, true); }
    });
  };
  const sync = () => {
    cur.items = [...root.querySelectorAll<HTMLElement>('.hl-row')].map((r, n) => ({ ...cur.items[n], title: (r.querySelector('[name=title]') as HTMLInputElement).value, category: (r.querySelector('[name=category]') as HTMLSelectElement).value, url: (r.querySelector('[name=url]') as HTMLInputElement).value, published: (r.querySelector('[name=published]') as HTMLInputElement).checked }));
  };
  render();
}
function row(it: Item, n: number, cats: string[]) {
  return `<div class="hl-row panel" style="display:grid;gap:8px;grid-template-columns:2fr 1fr 3fr auto;align-items:end;margin:8px 0">
    <label>Título<input name="title" type="text" maxlength="120" value="${esc(it.title)}"></label>
    <label>Categoria<select name="category">${cats.map((c) => `<option ${c === it.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <label>Ligação (YouTube ou Vimeo)<input name="url" type="url" inputmode="url" placeholder="https://www.youtube.com/watch?v=…" value="${esc(it.url)}"></label>
    <div><label class="chk"><input name="published" type="checkbox" ${it.published !== false ? 'checked' : ''}> Visível</label>
    <button class="btn sm" type="button" data-act="up" data-n="${n}" aria-label="Subir">↑</button><button class="btn sm" type="button" data-act="down" data-n="${n}" aria-label="Descer">↓</button><button class="btn sm danger" type="button" data-act="rm" data-n="${n}">Remover</button></div></div>`;
}
