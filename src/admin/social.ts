/** Janela «Editar rede social» do editor visual. Uma única configuração (src/data/social.json) serve cabeçalho, rodapé e «Segue-nos». */
import { SOCIAL_ICONS, SOCIAL_LIMITS, SOCIAL_SIZE_DEF, iconSvg, validateSocial, type SocialConfig, type SocialItem } from '../../wc/core/social.ts';

const API = '/__wc/api';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const src = (i: string) => (i.startsWith('draft:') ? `${API}/people/photo-draft/${i.slice(6)}` : i);
const b64 = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] ?? ''); r.onerror = rej; r.readAsDataURL(f); });

export async function openSocialEditor(root: HTMLElement, opt: { focusId?: string; preview: (c: SocialConfig) => void; status: (m: string, err?: boolean) => void }) {
  const last = document.activeElement as HTMLElement | null;
  const d = await (await fetch(`${API}/data/social`)).json();
  const original: SocialConfig = JSON.parse(JSON.stringify(d.draft ?? d.published));
  const cfg: any = JSON.parse(JSON.stringify(original));
  let cur = Math.max(0, cfg.items.findIndex((i: SocialItem) => i.id === opt.focusId));
  const ov = document.createElement('div'); ov.className = 'wc-modal';
  root.append(ov);
  const live = () => { try { opt.preview(validateSocial(cfg)); } catch { /* campo ainda incompleto */ } };
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey, true); last?.focus?.(); };
  const cancel = () => { opt.preview(original); close(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); cancel(); } };
  document.addEventListener('keydown', onKey, true);
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) cancel(); });

  function draw() {
    const it: SocialItem | undefined = cfg.items[cur];
    ov.innerHTML = `<form class="wc-dialog soc" role="dialog" aria-modal="true" aria-labelledby="st" novalidate>
      <h2 id="st">${it ? 'Editar rede social' : 'Redes sociais'}</h2>
      <p class="muted small">Alteração global: aplica-se ao cabeçalho, ao rodapé e à secção «Segue-nos» em todas as páginas.</p>
      <div class="soc-tabs" role="tablist" aria-label="Redes sociais">${cfg.items.map((x: SocialItem, i: number) => `<button type="button" role="tab" class="btn sm${i === cur ? ' on' : ''}" aria-selected="${i === cur}" data-tab="${i}">${esc(x.name || 'Nova rede')}${x.visible ? '' : ' (oculta)'}</button>`).join('')}${cfg.items.length < SOCIAL_LIMITS.items ? '<button type="button" class="btn sm" id="soc-add">+ Adicionar rede social</button>' : ''}</div>
      ${it ? `<label class="fld"><span>NOME</span><input name="name" maxlength="40" value="${esc(it.name)}" autocomplete="off"></label>
      <label class="fld"><span>LINK</span><input name="url" maxlength="300" value="${esc(it.url)}" inputmode="url" placeholder="https://…  ou  mailto:…  ou  tel:+351…" autocomplete="off"></label>
      <fieldset class="soc-icons"><legend>ÍCONE</legend>${SOCIAL_ICONS.map((ic) => `<label class="soc-ic${it.icon === ic.id ? ' on' : ''}" title="${esc(ic.label)}"><input type="radio" name="icon" value="${ic.id}" ${it.icon === ic.id ? 'checked' : ''}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="${ic.d}"/></svg><span>${esc(ic.label)}</span></label>`).join('')}
        ${!SOCIAL_ICONS.some((ic) => ic.id === it.icon) ? `<label class="soc-ic on"><input type="radio" name="icon" value="${esc(it.icon)}" checked><img alt="" src="${esc(src(it.icon))}" width="22" height="22" style="object-fit:contain"><span>Imagem carregada</span></label>` : ''}</fieldset>
      <div><label class="btn sm" for="soc-up">Carregar imagem (PNG, JPEG ou WebP)</label><input id="soc-up" type="file" accept="image/png,image/jpeg,image/webp" hidden> <span class="muted small">Não se aceita SVG: não é possível garantir que não traz código.</span></div>
      <div class="pe-two"><label class="fld"><span>TAMANHO (${it.size}px)</span><input type="range" name="size" min="${SOCIAL_LIMITS.size[0]}" max="${SOCIAL_LIMITS.size[1]}" value="${it.size}"></label>
      <label class="fld"><span>COR</span><span class="row"><input type="color" name="color" value="${it.color || '#cfcfcf'}" aria-label="Cor do ícone"><label class="chk"><input type="checkbox" name="defcolor" ${it.color ? '' : 'checked'}> Cor predefinida do site</label></span></label></div>
      <label class="chk"><input type="checkbox" name="visible" ${it.visible ? 'checked' : ''}> Visível no website</label>
      <div class="row"><button type="button" class="btn sm" data-mv="-1" ${cur === 0 ? 'disabled' : ''}>Mover para trás</button><button type="button" class="btn sm" data-mv="1" ${cur === cfg.items.length - 1 ? 'disabled' : ''}>Mover para a frente</button><button type="button" class="btn sm danger" id="soc-rm">Remover rede social</button></div>` : '<p class="muted">Sem redes sociais. Adiciona a primeira.</p>'}
      <label class="fld"><span>ESPAÇO ENTRE ÍCONES (${cfg.spacing}px)</span><input type="range" name="spacing" min="${SOCIAL_LIMITS.spacing[0]}" max="${SOCIAL_LIMITS.spacing[1]}" value="${cfg.spacing}"></label>
      <p class="err" role="alert" hidden></p>
      <div class="row"><button class="btn premium" type="submit">Guardar alterações</button><button class="btn ghost" type="button" id="soc-cancel">Cancelar</button></div></form>`;
    const form = ov.querySelector('form') as HTMLFormElement; const err = ov.querySelector<HTMLElement>('.err')!;
    const fail = (m: string) => { err.hidden = false; err.textContent = m; };
    ov.querySelector('#soc-cancel')!.addEventListener('click', cancel);
    ov.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => { cur = +b.dataset.tab!; draw(); }));
    ov.querySelector('#soc-add')?.addEventListener('click', () => { cfg.items.push({ id: `rede-${Date.now().toString(36)}`, name: 'Nova rede', url: '', icon: 'link', size: SOCIAL_SIZE_DEF, color: '', visible: true }); cur = cfg.items.length - 1; draw(); (ov.querySelector('[name=name]') as HTMLInputElement)?.select(); });
    ov.querySelector('#soc-rm')?.addEventListener('click', (e) => {
      const b = e.currentTarget as HTMLButtonElement;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Confirmar remoção'; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = 'Remover rede social'; } }, 5000); return; }
      cfg.items.splice(cur, 1); cur = Math.max(0, cur - 1); draw(); live();
    });
    ov.querySelectorAll<HTMLElement>('[data-mv]').forEach((b) => b.addEventListener('click', () => { const j = cur + +b.dataset.mv!; [cfg.items[cur], cfg.items[j]] = [cfg.items[j], cfg.items[cur]]; cur = j; draw(); live(); }));
    form.querySelector('[name=spacing]')!.addEventListener('input', (e) => { cfg.spacing = +(e.target as HTMLInputElement).value; (e.target as HTMLElement).closest('label')!.querySelector('span')!.textContent = `ESPAÇO ENTRE ÍCONES (${cfg.spacing}px)`; live(); });
    if (!it) return;
    const bind = (n: string, fn: (el: HTMLInputElement) => void) => form.querySelectorAll<HTMLInputElement>(`[name=${n}]`).forEach((el) => el.addEventListener('input', () => { fn(el); err.hidden = true; live(); }));
    bind('name', (el) => { it.name = el.value; }); bind('url', (el) => { it.url = el.value; });
    bind('size', (el) => { it.size = +el.value; el.closest('label')!.querySelector('span')!.textContent = `TAMANHO (${it.size}px)`; });
    bind('color', (el) => { it.color = el.value; (form.elements.namedItem('defcolor') as HTMLInputElement).checked = false; });
    bind('defcolor', (el) => { it.color = el.checked ? '' : (form.elements.namedItem('color') as HTMLInputElement).value; });
    bind('visible', (el) => { it.visible = el.checked; });
    form.querySelectorAll<HTMLInputElement>('[name=icon]').forEach((el) => el.addEventListener('change', () => { it.icon = el.value; form.querySelectorAll('.soc-ic').forEach((l) => l.classList.toggle('on', l.contains(el))); live(); }));
    form.querySelector<HTMLInputElement>('#soc-up')!.addEventListener('change', async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
      try {
        if (f.size > 8_000_000) throw new Error('Máximo 8 MB.');
        const r = await fetch(`${API}/people/photo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: await b64(f) }) }); const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? 'Erro ao carregar');
        it.icon = j.photo; draw(); live();
      } catch (x) { fail((x as Error).message); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let v: SocialConfig; try { v = validateSocial(cfg); } catch (x) { return fail((x as Error).message); }
      const r = await fetch(`${API}/data/social/draft`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
      if (!r.ok) return fail(((await r.json().catch(() => ({}))).error as string) ?? 'Não foi possível guardar.');
      opt.preview(v); opt.status('Redes sociais guardadas no rascunho (ainda não publicadas).'); close();
    });
  }
  draw();
  (ov.querySelector('[name=name]') as HTMLInputElement | null)?.focus();
}
export { iconSvg };
