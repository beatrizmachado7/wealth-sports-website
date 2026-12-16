/** Janela «Editar ligação» (botões e ligações). Só aceita página do site, https, email, telefone ou WhatsApp. */
import { linkHref } from '../../wc/core/visual.ts';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function openLinkEditor(root: HTMLElement, o: { label: string; current?: { href: string; newTab?: boolean }; pages: { label: string; route: string }[]; onSave: (v: { href: string; newTab?: boolean } | null) => void }) {
  const last = document.activeElement as HTMLElement | null;
  const cur = o.current?.href ?? '';
  const kind = !cur ? 'page' : cur.startsWith('/') ? 'page' : cur.startsWith('mailto:') ? 'email' : cur.startsWith('tel:') ? 'tel' : /^https:\/\/wa\.me\//.test(cur) ? 'whatsapp' : 'url';
  const ov = document.createElement('div'); ov.className = 'wc-modal';
  ov.innerHTML = `<form class="wc-dialog" role="dialog" aria-modal="true" aria-labelledby="lt" novalidate>
    <h2 id="lt">Editar ligação</h2><p class="muted small">${esc(o.label)}</p>
    <label class="fld"><span>TIPO DE DESTINO</span><select name="kind"><option value="page">Página do website</option><option value="url">Endereço externo (https)</option><option value="email">Email</option><option value="tel">Telefone</option><option value="whatsapp">WhatsApp</option></select></label>
    <label class="fld" data-k="page"><span>PÁGINA</span><select name="page">${o.pages.map((p) => `<option value="${esc(p.route)}" ${p.route === cur ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select></label>
    <label class="fld" data-k="url"><span>ENDEREÇO</span><input name="url" inputmode="url" placeholder="https://…" value="${kind === 'url' ? esc(cur) : ''}"></label>
    <label class="fld" data-k="email"><span>EMAIL</span><input name="email" type="email" placeholder="nome@exemplo.pt" value="${kind === 'email' ? esc(cur.slice(7)) : ''}"></label>
    <label class="fld" data-k="tel"><span>TELEFONE</span><input name="tel" inputmode="tel" placeholder="+351 900 000 000" value="${kind === 'tel' ? esc(cur.slice(4)) : ''}"></label>
    <label class="fld" data-k="whatsapp"><span>NÚMERO DE WHATSAPP (com indicativo)</span><input name="wa" inputmode="tel" placeholder="+351900000000" value="${kind === 'whatsapp' ? esc('+' + cur.replace(/\D/g, '')) : ''}"></label>
    <label class="chk"><input type="checkbox" name="newTab" ${o.current?.newTab ? 'checked' : ''}> Abrir num novo separador</label>
    <p class="err" role="alert" hidden></p>
    <div class="row"><button class="btn premium" type="submit">Guardar alterações</button><button class="btn ghost" type="button" data-cancel>Cancelar</button><button class="btn sm" type="button" data-reset ${o.current ? '' : 'disabled'}>Repor destino original</button></div></form>`;
  root.append(ov);
  const form = ov.querySelector('form') as HTMLFormElement; const err = ov.querySelector<HTMLElement>('.err')!;
  const sel = form.elements.namedItem('kind') as HTMLSelectElement; sel.value = kind;
  const show = () => ov.querySelectorAll<HTMLElement>('[data-k]').forEach((l) => { l.hidden = l.dataset.k !== sel.value; });
  show(); sel.addEventListener('change', show);
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey, true); last?.focus?.(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  ov.querySelector('[data-cancel]')!.addEventListener('click', close);
  ov.querySelector('[data-reset]')!.addEventListener('click', () => { o.onSave(null); close(); });
  sel.focus();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (n: string) => (form.elements.namedItem(n) as HTMLInputElement).value.trim();
    let href = '';
    if (sel.value === 'page') href = v('page');
    else if (sel.value === 'url') href = v('url');
    else if (sel.value === 'email') href = 'mailto:' + v('email');
    else if (sel.value === 'tel') href = 'tel:' + v('tel');
    else { const d = v('wa').replace(/\D/g, ''); href = d.length >= 8 && d.length <= 15 ? `https://wa.me/${d}` : ''; }
    const ok = linkHref(href);
    if (!ok) { err.hidden = false; err.textContent = ({ page: 'Escolhe uma página.', url: 'Endereço inválido: tem de começar por https://', email: 'Email inválido.', tel: 'Telefone inválido.', whatsapp: 'Número de WhatsApp inválido (8 a 15 dígitos, com indicativo).' } as any)[sel.value]; return; }
    o.onSave({ href: ok, ...((form.elements.namedItem('newTab') as HTMLInputElement).checked ? { newTab: true } : {}) }); close();
  });
}
