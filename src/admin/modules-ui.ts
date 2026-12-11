/* Vistas genéricas dos módulos (Notícias, Equipa, Treinadores, Clubes, Páginas, Parceiros, Definições, Contactos, Traduções, Fotografias, Highlights). */
import type { Field } from '../../portal/shared/modules.ts';

export interface Ctx {
  api: <T = any>(method: string, path: string, body?: unknown, raw?: Blob) => Promise<T>;
  esc: (v: unknown) => string;
  $: <T extends HTMLElement = HTMLElement>(sel: string, el?: ParentNode) => T | null;
  $$: <T extends HTMLElement = HTMLElement>(sel: string, el?: ParentNode) => T[];
  shell: (active: string, title: string, inner: string) => void;
  toast: (msg: string, bad?: boolean) => void;
  confirmDialog: (title: string, text: string, ok?: string, danger?: boolean) => Promise<boolean>;
  badge: (s: string) => string;
  fmt: (iso?: string | null) => string;
  canEdit: () => boolean;
  isAdmin: () => boolean;
  setDirty: (v: boolean) => void;
}

interface ModInfo { id: string; label: string; singular: string; fields: Field[]; body: { label: string } | null; titleKey: string; columns: string[]; hasState: boolean; canCreate: boolean }
interface DocInfo { id: string; label: string; fields: Field[] }
interface Meta { collections: ModInfo[]; documents: DocInfo[]; docModules: Record<string, { label: string; section: string; docs: string[] }> }
interface Form {
  mod: string; id: string | null; isNew: boolean; isDoc: boolean; label: string; fields: Field[]; hasBody: string | null; hasState: boolean; title: string;
  data: any; body: string; version: number; workflow: string | null; published: any | null; hasDraft: boolean; state: string; errors: Record<string, string>; backHref: string; active: string; athletes: { id: string; name: string }[];
}

const COL_LABEL: Record<string, string> = { date: 'Data', type: 'Tipo', role: 'Função', order: 'Ordem', club: 'Clube', nationality: 'Nacionalidade', country: 'País' };

export function createModules(C: Ctx) {
  const { api, esc, $, $$, shell, toast, confirmDialog, badge, fmt, canEdit, isAdmin } = C;
  let D = false;
  const setDirty = (v: boolean) => { D = v; C.setDirty(v); };
  let meta: Meta | null = null;
  const getMeta = async () => (meta ??= await api<Meta>('GET', '/modules'));
  let F: Form;
  let rerender: () => void = () => {};

  const getP = (o: any, p: string) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setP = (o: any, p: string, v: unknown) => { const ks = p.split('.'); const last = ks.pop()!; const t = ks.reduce((a, k) => (a[k] ??= /^\d+$/.test(k) ? [] : {}), o); t[last] = v; };
  const idOf = (p: string) => 'f-' + p.replace(/\W/g, '_');

  /* ---------------------------------------------------------------- Campos */
  function imageUrl(mod: string, id: string, value: string) {
    const fn = value.split('/').pop() || '';
    return `/api/m/${encodeURIComponent(mod)}/${encodeURIComponent(id)}/media?f=${encodeURIComponent(fn)}&w=240`;
  }
  function fieldHtml(f: Field, path: string, root: any, errs: Record<string, string>): string {
    const v = getP(root, path);
    const err = errs[path]; const id = idOf(path); const dis = canEdit() ? '' : 'disabled';
    const lbl = `<span class="lt">${esc(f.label)}${f.req ? ' <span class="req" aria-hidden="true">*</span>' : ''}</span>`;
    const msgs = `${f.hint ? `<span class="hint" id="${id}-h">${esc(f.hint)}</span>` : ''}${err ? `<span class="err" role="alert" id="${id}-e">${esc(err)}</span>` : ''}`;
    const aria = `id="${id}" aria-invalid="${err ? 'true' : 'false'}" ${f.hint || err ? `aria-describedby="${f.hint ? id + '-h ' : ''}${err ? id + '-e' : ''}"` : ''}`;
    const wrap = (inner: string, cls = '') => `<div class="fw ${err ? 'field-error' : ''} ${cls}">${inner}${msgs}</div>`;
    switch (f.type) {
      case 'bool': return wrap(`<label class="f">${lbl}<input type="checkbox" ${aria} data-p="${path}" ${v ? 'checked' : ''} ${dis} style="width:auto"></label>`);
      case 'textarea': return wrap(`<label class="f">${lbl}<textarea ${aria} data-p="${path}" rows="3" ${dis}>${esc(v ?? '')}</textarea></label>`, 'wide');
      case 'markdown': return wrap(`<label class="f">${lbl}<textarea ${aria} data-p="${path}" rows="10" ${dis} style="font-family:ui-monospace,monospace">${esc(v ?? '')}</textarea></label>`, 'wide');
      case 'select': return wrap(`<label class="f">${lbl}<select ${aria} data-p="${path}" ${dis}><option value="">—</option>${(f.options || []).map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`);
      case 'athletes': {
        const sel: string[] = Array.isArray(v) ? v : [];
        return wrap(`<label class="f">${lbl}<select ${aria} data-p="${path}" data-multi="1" multiple size="6" ${dis}>${F.athletes.map((a) => `<option value="${esc(a.id)}" ${sel.includes(a.id) ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>`, 'wide');
      }
      case 'image': {
        const can = F.id ? '' : 'disabled';
        const preview = v ? `<img class="imgprev ${f.image?.kind === 'logo' ? 'logo' : ''}" alt="" src="${imageUrl(F.mod, F.id || '_', String(v))}">` : '<span class="imgprev empty-img">Sem imagem</span>';
        return wrap(`<div class="f">${lbl}<div class="imgf">${preview}${canEdit() ? `<label class="btn ${can}" ${F.id ? '' : 'title="Guarde primeiro o rascunho para carregar imagens"'}><input type="file" accept="image/jpeg,image/png,image/webp" data-up="${esc(f.key)}" data-path="${path}" ${can} hidden>${v ? 'Substituir' : 'Carregar'}</label>${v ? `<button class="btn" type="button" data-clear="${path}">Remover</button>` : ''}` : ''}</div>${F.id ? '' : '<span class="hint">Guarde o rascunho para poder carregar imagens.</span>'}</div>`, 'wide');
      }
      case 'list': {
        const arr: any[] = Array.isArray(v) ? v : [];
        return `<div class="fw wide"><div class="f">${lbl}</div>${arr.map((_, i) => `<fieldset class="listitem"><legend>${esc(f.label)} ${i + 1}</legend><div class="fgrid">${(f.fields || []).map((sf) => fieldHtml(sf, `${path}.${i}.${sf.key}`, root, errs)).join('')}</div>${canEdit() ? `<div class="actions"><button class="btn" type="button" data-move="${path}:${i}:-1" ${i === 0 ? 'disabled' : ''}>Subir</button><button class="btn" type="button" data-move="${path}:${i}:1" ${i === arr.length - 1 ? 'disabled' : ''}>Descer</button><button class="btn danger" type="button" data-rm="${path}:${i}">Remover</button></div>` : ''}</fieldset>`).join('') || '<p class="hint">Sem elementos.</p>'}${canEdit() ? `<button class="btn" type="button" data-add="${path}">Adicionar</button>` : ''}${msgs}</div>`;
      }
      default: return wrap(`<label class="f">${lbl}<input type="${f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : f.type === 'url' ? 'url' : 'text'}" ${aria} data-p="${path}" value="${esc(v ?? '')}" placeholder="${esc(f.ph || '')}" ${dis}></label>`);
    }
  }

  function formHtml(fields: Field[]) {
    return `<div class="fgrid">${fields.map((f) => fieldHtml(f, f.key, F.data, F.errors)).join('')}${F.hasBody ? `<div class="fw wide ${F.errors.__body ? 'field-error' : ''}"><label class="f"><span class="lt">${esc(F.hasBody)}</span><textarea data-p="__body" rows="14" ${canEdit() ? '' : 'disabled'} style="font-family:ui-monospace,monospace">${esc(F.body)}</textarea></label><span class="hint">Pode usar Markdown: **negrito**, *itálico*, listas com «- » e [ligações](https://…).</span></div>` : ''}</div>`;
  }

  /* ---------------------------------------------------------------- Ações comuns */
  function bindForm(rr: () => void, fieldsFor: Field[]) {
    rerender = rr;
    $$<HTMLInputElement>('[data-p]').forEach((el) => {
      const upd = () => {
        const p = el.dataset.p!;
        let v: any;
        if (el.type === 'checkbox') v = el.checked;
        else if (el.dataset.multi) v = [...(el as unknown as HTMLSelectElement).selectedOptions].map((o) => o.value);
        else if (el.type === 'number') v = el.value === '' ? '' : Number(el.value);
        else v = el.value;
        if (p === '__body') F.body = String(v); else setP(F.data, p, v);
        setDirty(true); delete F.errors[p];
      };
      el.addEventListener('input', upd); el.addEventListener('change', upd);
    });
    const findList = (path: string): Field | undefined => {
      const walk = (fs: Field[], prefix: string): Field | undefined => {
        for (const f of fs) { if (f.type === 'list') { if (prefix + f.key === path) return f; } }
        return undefined;
      };
      return walk(fieldsFor, '');
    };
    $$('[data-add]').forEach((b) => (b.onclick = () => { const p = b.dataset.add!; const arr = getP(F.data, p) ?? []; const lf = findList(p); const blank: any = {}; (lf?.fields || []).forEach((f) => { if (f.type === 'bool') blank[f.key] = false; }); arr.push(blank); setP(F.data, p, arr); setDirty(true); rerender(); }));
    $$('[data-rm]').forEach((b) => (b.onclick = () => { const [p, i] = b.dataset.rm!.split(':'); getP(F.data, p).splice(Number(i), 1); setDirty(true); rerender(); }));
    $$('[data-move]').forEach((b) => (b.onclick = () => { const [p, i, d] = b.dataset.move!.split(':'); const arr = getP(F.data, p); const a = Number(i), c = a + Number(d); [arr[a], arr[c]] = [arr[c], arr[a]]; setDirty(true); rerender(); }));
    $$('[data-clear]').forEach((b) => (b.onclick = () => { setP(F.data, b.dataset.clear!, ''); setDirty(true); rerender(); }));
    $$<HTMLInputElement>('[data-up]').forEach((inp) => (inp.onchange = async () => {
      const file = inp.files?.[0]; if (!file || !F.id) return;
      try {
        const r = await api('POST', `/m/${encodeURIComponent(F.mod)}/${encodeURIComponent(F.id)}/image?field=${encodeURIComponent(inp.dataset.up!)}`, undefined, file);
        setP(F.data, inp.dataset.path!, r.value); setDirty(true); toast('Imagem carregada. Guarde o rascunho.'); rerender();
      } catch (e) { toast((e as Error).message, true); }
    }));
  }

  const base = () => `/m/${encodeURIComponent(F.mod)}/${encodeURIComponent(F.id || '')}`;
  async function save(quiet = false): Promise<boolean> {
    try {
      const payload = { expectedVersion: F.version, data: F.data, body: F.body };
      const r = F.id ? await api('PUT', `${base()}/draft`, payload) : await api('POST', `/m/${encodeURIComponent(F.mod)}`, payload);
      F.errors = {}; F.version = r.draft.version; F.hasDraft = true; F.workflow = 'rascunho'; setDirty(false);
      if (!F.id) { F.id = r.draft.id; location.hash = `#/m/${F.mod}/${encodeURIComponent(F.id!)}`; return true; }
      if (!quiet) toast('Rascunho guardado. O site público não foi alterado.');
      return true;
    } catch (e: any) {
      if (e.status === 422) { F.errors = e.data?.errors || {}; toast('Corrija os campos assinalados.', true); rerender(); }
      else toast(e.message, true);
      return false;
    }
  }
  async function history(reload: () => void) {
    const r = await api('GET', `${base()}/revisions`);
    const d = document.createElement('dialog'); d.setAttribute('aria-labelledby', 'h-t');
    d.innerHTML = `<h2 id="h-t">Histórico</h2><div class="table-wrap"><table><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Estado</th><th></th></tr></thead><tbody>${r.revisions.map((x: any) => `<tr><td>${fmt(x.at)}</td><td>${esc(x.author)}</td><td>${esc(x.op.replace(/_/g, ' '))}</td><td>${esc(x.state)}</td><td>${isAdmin() ? `<button class="btn" data-rv="${x.n}">Restaurar</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="5">Sem histórico.</td></tr>'}</tbody></table></div><div class="actions"><button class="btn" value="x">Fechar</button></div>`;
    document.body.append(d);
    d.addEventListener('click', async (e) => {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return;
      if (b.dataset.rv) { try { await api('POST', `${base()}/revisions/${b.dataset.rv}/restore`); d.close(); toast('Revisão restaurada como novo rascunho.'); setDirty(false); reload(); } catch (err) { toast((err as Error).message, true); } }
      else d.close();
    });
    d.addEventListener('close', () => d.remove()); d.showModal();
  }
  function actionsHtml() {
    const ed = canEdit();
    return `${ed ? '<button class="btn primary" id="save">Guardar rascunho</button>' : ''}
      ${ed && !isAdmin() ? '<button class="btn" id="submit">Enviar para aprovação</button>' : ''}
      ${isAdmin() ? '<button class="btn primary" id="publish">Publicar</button>' : ''}
      ${isAdmin() && F.hasState && F.published && F.state !== 'arquivado' ? '<button class="btn danger" id="archive">Arquivar</button>' : ''}
      ${isAdmin() && F.hasState && F.state === 'arquivado' ? '<button class="btn" id="restore">Restaurar</button>' : ''}
      ${F.id ? '<button class="btn" id="history">Histórico</button>' : ''}
      ${ed && F.hasDraft && F.published ? '<button class="btn danger" id="discard">Descartar rascunho</button>' : ''}`;
  }
  function bannerHtml() {
    return F.workflow === 'em_revisao' ? '<div class="banner">A aguardar aprovação de um administrador.</div>'
      : F.hasDraft && F.published ? '<div class="banner warn">Existe um rascunho com alterações ainda <b>não publicadas</b>. O site continua a mostrar a versão publicada.</div>'
      : F.isNew ? '<div class="banner">Novo registo. Só aparece no site depois de ser publicado por um administrador.</div>' : '';
  }
  function bindActions(reload: () => void) {
    const run = (fn: () => Promise<void>) => async () => { try { await fn(); } catch (e) { toast((e as Error).message, true); } };
    $('#save')?.addEventListener('click', () => { save().then((ok) => { if (ok && F.id) reload(); }); });
    $('#submit')?.addEventListener('click', run(async () => { if (!(await save(true))) return; await api('POST', `${base()}/submit`); toast('A aguardar aprovação.'); setDirty(false); reload(); }));
    $('#publish')?.addEventListener('click', run(async () => {
      if (!(await confirmDialog('Publicar', 'As alterações passam a fazer parte do site público (o site é reconstruído).', 'Publicar'))) return;
      if ((!F.hasDraft || D) && !(await save(true))) return;
      const r = await api('POST', `${base()}/publish`);
      toast(r.job.state === 'publicado' ? 'Publicado com sucesso.' : 'Publicação em processamento. O site é atualizado quando o Netlify terminar o build.'); setDirty(false); reload();
    }));
    $('#archive')?.addEventListener('click', run(async () => { if (!(await confirmDialog('Arquivar', 'Deixa de aparecer no site. Pode ser restaurado mais tarde.', 'Arquivar', true))) return; await api('POST', `${base()}/archive`); toast('Arquivado.'); setDirty(false); reload(); }));
    $('#restore')?.addEventListener('click', run(async () => { await api('POST', `${base()}/restore`); toast('Restaurado como rascunho.'); setDirty(false); reload(); }));
    $('#discard')?.addEventListener('click', run(async () => { if (!(await confirmDialog('Descartar rascunho', 'As alterações não publicadas são eliminadas.', 'Descartar', true))) return; await api('DELETE', `${base()}/draft`); setDirty(false); reload(); }));
    $('#history')?.addEventListener('click', () => history(reload));
  }

  async function loadForm(mod: string, id: string | null, isDoc: boolean, label: string, fields: Field[], bodyLabel: string | null, hasState: boolean, titleKey: string, back: string, active: string) {
    const athletes = fields.some((f) => f.type === 'athletes') ? (await api('GET', '/athletes?all=1&sort=name')).rows.map((a: any) => ({ id: a.id, name: a.name })) : [];
    F = { mod, id, isNew: !id, isDoc, label, fields, hasBody: bodyLabel, hasState, title: titleKey, data: {}, body: '', version: 0, workflow: null, published: null, hasDraft: false, state: 'rascunho', errors: {}, backHref: back, active, athletes };
    if (id) {
      const v = await api('GET', `/m/${encodeURIComponent(mod)}/${encodeURIComponent(id)}`);
      const src = v.draft ?? v.published;
      F.data = JSON.parse(JSON.stringify(src?.data ?? {})); F.body = src?.body ?? ''; F.published = v.published; F.hasDraft = !!v.draft; F.version = v.draft?.version ?? 0; F.workflow = v.draft?.workflow ?? null; F.state = v.state; F.isNew = !v.published;
    }
    setDirty(false);
  }

  /* ---------------------------------------------------------------- Lista */
  async function viewList(mod: string) {
    const m = await getMeta(); const def = m.collections.find((c) => c.id === mod);
    if (!def) { shell('visao', 'Módulo', '<p class="empty">Módulo desconhecido.</p>'); return; }
    shell(mod, def.label, '<p class="empty">A carregar…</p>');
    const r = await api('GET', `/m/${mod}`);
    const render = (q: string, st: string) => {
      const rows = r.items.filter((i: any) => (!q || i.title.toLowerCase().includes(q.toLowerCase())) && (!st || i.state === st || (st === 'em_revisao' && i.workflow === 'em_revisao')));
      return rows.length ? `<table><thead><tr><th></th><th>${esc(def.label === 'Páginas legais' ? 'Página' : 'Nome')}</th>${def.columns.map((c) => `<th>${esc(COL_LABEL[c] || c)}</th>`).join('')}${def.hasState ? '<th>Estado</th>' : ''}<th>Rascunho</th><th></th></tr></thead><tbody>${rows.map((i: any) => `<tr>
        <td>${i.photo ? `<img class="thumb ${mod === 'clubes' ? 'logo' : ''}" loading="lazy" alt="" src="/api/m/${mod}/${encodeURIComponent(i.id)}/media?f=${encodeURIComponent(String(i.photo).split('/').pop() || '')}&w=96">` : '<span class="thumb"></span>'}</td>
        <td><a class="row-link" href="#/m/${mod}/${encodeURIComponent(i.id)}">${esc(i.title)}</a></td>${def.columns.map((c) => `<td>${esc(i.cols[c] === '' || i.cols[c] == null ? '—' : i.cols[c])}</td>`).join('')}
        ${def.hasState ? `<td>${badge(i.state)}</td>` : ''}<td>${i.workflow === 'em_revisao' ? badge('em_revisao') : i.hasDraft ? '<span class="hint">por publicar</span>' : '—'}</td>
        <td><a class="btn" href="#/m/${mod}/${encodeURIComponent(i.id)}">${canEdit() ? 'Editar' : 'Ver'}</a></td></tr>`).join('')}</tbody></table>` : `<p class="empty">Ainda não há ${esc(def.label.toLowerCase())}${q || st ? ' que correspondam aos filtros' : ''}.${canEdit() && def.canCreate && !q && !st ? ` Use «Adicionar» para criar ${esc(def.singular)}.` : ''}</p>`;
    };
    $('#main')!.innerHTML = `<div class="head"><div><h1>${esc(def.label)}</h1><p>${r.items.length} ${r.items.length === 1 ? 'registo' : 'registos'}</p></div>${canEdit() && def.canCreate ? `<a class="btn primary" href="#/m/${mod}/novo">Adicionar ${esc(def.singular)}</a>` : ''}</div>
      <form class="filters" id="flt" onsubmit="return false"><input type="text" id="q" placeholder="Pesquisar" aria-label="Pesquisar">${def.hasState ? '<select id="st" aria-label="Estado"><option value="">Estado</option><option value="publicado">Publicado</option><option value="rascunho">Rascunho</option><option value="em_revisao">Em revisão</option><option value="arquivado">Arquivado</option></select>' : ''}</form>
      <div class="card table-wrap" id="tbl">${render('', '')}</div>`;
    const upd = () => { $('#tbl')!.innerHTML = render(($<HTMLInputElement>('#q')!).value, ($<HTMLSelectElement>('#st')?.value) || ''); };
    $('#q')!.addEventListener('input', upd); $('#st')?.addEventListener('change', upd);
  }

  /* ---------------------------------------------------------------- Editor de registo */
  async function viewRecord(mod: string, idParam: string) {
    const m = await getMeta(); const def = m.collections.find((c) => c.id === mod);
    if (!def) { shell('visao', 'Módulo', '<p class="empty">Módulo desconhecido.</p>'); return; }
    shell(mod, def.label, '<p class="empty">A carregar…</p>');
    await loadForm(mod, idParam === 'novo' ? null : idParam, false, def.label, def.fields, def.body?.label ?? null, def.hasState, def.titleKey, `#/m/${mod}`, mod);
    renderRecord();
  }
  function renderRecord() {
    const name = String(F.data[F.title] || `Novo registo`);
    const eff = F.workflow === 'em_revisao' ? 'em_revisao' : F.state;
    const errCount = Object.keys(F.errors).length;
    shell(F.active, F.label, `<div class="crumbs"><a href="${F.backHref}">${esc(F.label)}</a> / ${esc(name)}</div>
      <div class="head"><div><h1>${esc(name)}</h1><p>${F.hasState ? badge(eff) : ''} ${F.hasDraft ? `<span class="hint">· versão ${F.version} do rascunho</span>` : ''}</p></div><div class="actions" id="act">${actionsHtml()}</div></div>
      ${bannerHtml()}${errCount ? `<div class="banner bad" role="alert">Há ${errCount} ${errCount === 1 ? 'campo' : 'campos'} a corrigir.</div>` : ''}
      <div class="card" id="form">${formHtml(F.fields)}</div>`);
    bindForm(renderRecord, F.fields);
    bindActions(() => { const id = F.id; viewRecordReload(id); });
  }
  function viewRecordReload(id: string | null) { viewRecord(F.mod, id || 'novo'); }

  /* ---------------------------------------------------------------- Módulos de documentos (Definições, Contactos, Páginas, Parceiros, Traduções) */
  async function viewDocModule(key: string, tabParam: string | null) {
    const m = await getMeta(); const dm = m.docModules[key];
    if (!dm) { shell('visao', 'Módulo', '<p class="empty">Módulo desconhecido.</p>'); return; }
    const tabs: [string, string][] = [...(key === 'paginas' ? [['legais', 'Páginas legais']] as [string, string][] : []), ...dm.docs.map((d) => [d, key === 'paginas' ? (d === 'site' ? 'Início e Sobre' : m.documents.find((x) => x.id === d)!.label) : m.documents.find((x) => x.id === d)!.label] as [string, string])];
    const tab = tabParam && tabs.some(([k]) => k === tabParam) ? tabParam : key === 'traducoes' ? 'site' : tabs[0][0];
    shell(key, dm.label, '<p class="empty">A carregar…</p>');
    if (tab === 'legais') { await viewListInto(key, 'paginas', tabs, tab); return; }
    const doc = m.documents.find((d) => d.id === tab)!;
    const fields = doc.fields.filter((f) => f.section === dm.section);
    await loadForm(doc.id, 'main', true, dm.label, fields, null, false, '', `#/modulo/${key}`, key);
    const report = key === 'traducoes' ? await api('GET', '/translations') : null;
    renderDoc(key, tabs, tab, report);
  }
  function tabsHtml(key: string, tabs: [string, string][], tab: string) {
    return tabs.length > 1 ? `<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<a role="tab" class="tabl" href="#/modulo/${key}?tab=${k}" aria-selected="${k === tab}">${esc(l)}</a>`).join('')}</div>` : '';
  }
  function reportHtml(report: any) {
    if (!report) return '';
    if (!report.groups.length) return '<div class="banner ok">Não há traduções em falta.</div>';
    return `<div class="card" style="margin-bottom:18px"><h2 style="margin-top:0">Traduções em falta (${report.total})</h2>${report.groups.map((g: any) => `<h3>${esc(g.group)}</h3><ul class="miss">${g.items.slice(0, 40).map((i: any) => `<li><a href="${esc(i.link)}">${esc(i.label)}</a> — <span class="hint">${esc(i.missing.join(', '))}</span></li>`).join('')}${g.items.length > 40 ? `<li class="hint">… e mais ${g.items.length - 40}</li>` : ''}</ul>`).join('')}</div>`;
  }
  function renderDoc(key: string, tabs: [string, string][], tab: string, report: any) {
    const errCount = Object.keys(F.errors).length;
    shell(key, F.label, `<div class="head"><div><h1>${esc(F.label)}</h1><p>${F.hasDraft ? `<span class="hint">Rascunho por publicar · versão ${F.version}</span>` : '<span class="hint">Sem alterações por publicar</span>'}</p></div><div class="actions" id="act">${actionsHtml()}</div></div>
      ${tabsHtml(key, tabs, tab)}${reportHtml(report)}${bannerHtml()}${errCount ? `<div class="banner bad" role="alert">Há ${errCount} ${errCount === 1 ? 'campo' : 'campos'} a corrigir.</div>` : ''}
      <div class="card" id="form">${formHtml(F.fields)}</div>`);
    bindForm(() => renderDoc(key, tabs, tab, report), F.fields);
    bindActions(() => { viewDocModule(key, tab); });
  }
  async function viewListInto(key: string, mod: string, tabs: [string, string][], tab: string) {
    await viewList(mod);
    const head = $('#main')!;
    head.insertAdjacentHTML('afterbegin', tabsHtml(key, tabs, tab));
    $$('#main .head a.btn.primary').forEach((a) => a.remove());
  }

  /* ---------------------------------------------------------------- Fotografias (biblioteca) */
  async function viewMedia(params: URLSearchParams) {
    shell('fotografias', 'Fotografias', '<p class="empty">A carregar…</p>');
    const r = await api('GET', '/media?' + params.toString());
    $('#main')!.innerHTML = `<div class="head"><div><h1>Fotografias</h1><p>${r.items.length} ${r.items.length === 1 ? 'imagem' : 'imagens'}</p></div>${isAdmin() ? '<label class="btn primary">Carregar imagem<input type="file" id="mu" accept="image/jpeg,image/png,image/webp" hidden></label>' : ''}</div>
      <form class="filters" id="flt"><input type="text" name="q" value="${esc(params.get('q'))}" placeholder="Pesquisar pelo nome do ficheiro" aria-label="Pesquisar"><select name="folder" aria-label="Pasta"><option value="">Todas as pastas</option>${r.folders.map((f: string) => `<option ${params.get('folder') === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select><button class="btn" type="submit">Filtrar</button></form>
      ${r.items.length ? `<div class="gallery">${r.items.map((i: any) => `<figure class="gitem"><img loading="lazy" alt="" src="/api/media/file?path=${encodeURIComponent(i.path)}&w=240"><figcaption><b>${esc(i.name)}</b><span class="hint">${esc(i.folder)} · ${i.used ? 'em uso' : 'não usada'}</span>${isAdmin() && !i.used ? `<button class="btn danger" data-del="${esc(i.path)}">Apagar</button>` : ''}</figcaption></figure>`).join('')}</div>` : '<p class="empty">Nenhuma imagem encontrada.</p>'}`;
    $<HTMLFormElement>('#flt')!.onsubmit = (e) => { e.preventDefault(); const p = new URLSearchParams(new FormData(e.target as HTMLFormElement) as any); for (const [k, v] of [...p]) if (!v) p.delete(k); location.hash = '#/fotografias' + (p.toString() ? '?' + p : ''); };
    $<HTMLSelectElement>('#flt select')!.onchange = () => $<HTMLFormElement>('#flt')!.requestSubmit();
    $$('[data-del]').forEach((b) => (b.onclick = async () => {
      if (!(await confirmDialog('Apagar imagem', 'A imagem é removida do repositório. Esta ação cria um commit e não é desfeita aqui.', 'Apagar', true))) return;
      try { await api('DELETE', '/media?path=' + encodeURIComponent(b.dataset.del!)); toast('Imagem apagada.'); viewMedia(params); } catch (e) { toast((e as Error).message, true); }
    }));
    $<HTMLInputElement>('#mu')?.addEventListener('change', async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
      const folder = (await pickFolder(r.folders.filter((x: string) => x !== 'parceiros'))); if (!folder) return;
      try { await api('POST', `/media?folder=${encodeURIComponent(folder)}&name=${encodeURIComponent(f.name)}`, undefined, f); toast('Imagem carregada.'); viewMedia(params); } catch (err) { toast((err as Error).message, true); }
    });
  }
  function pickFolder(folders: string[]): Promise<string | null> {
    return new Promise((resolve) => {
      const d = document.createElement('dialog'); d.setAttribute('aria-labelledby', 'pf-t');
      d.innerHTML = `<h2 id="pf-t">Em que pasta?</h2><label class="f">Pasta<select id="pf">${folders.map((f) => `<option>${esc(f)}</option>`).join('')}</select></label><div class="actions"><button class="btn" value="no">Cancelar</button><button class="btn primary" value="yes">Carregar</button></div>`;
      document.body.append(d);
      d.addEventListener('click', (e) => { const v = (e.target as HTMLElement).closest('button')?.value; if (v) { const f = ($('#pf') as HTMLSelectElement).value; d.close(); resolve(v === 'yes' ? f : null); } });
      d.addEventListener('cancel', () => resolve(null)); d.addEventListener('close', () => d.remove()); d.showModal();
    });
  }

  /* ---------------------------------------------------------------- Highlights (vista global) */
  async function viewHighlights(params: URLSearchParams) {
    shell('highlights', 'Highlights', '<p class="empty">A carregar…</p>');
    const [r, ath] = await Promise.all([api('GET', '/highlights?' + params.toString()), api('GET', '/athletes?all=1&sort=name')]);
    const cats = ['Highlights', 'Golos', 'Assistências', 'Entrevistas', 'Seleção'];
    $('#main')!.innerHTML = `<div class="head"><div><h1>Highlights</h1><p>${r.items.length} de ${r.total} vídeos</p></div></div>
      <div class="banner">Os vídeos pertencem aos atletas. Para adicionar, editar ou ocultar um vídeo, abra o atleta no separador «Vídeos».</div>
      <form class="filters" id="flt"><input type="text" name="q" value="${esc(params.get('q'))}" placeholder="Pesquisar por título ou atleta" aria-label="Pesquisar">
        <select name="athlete" aria-label="Atleta"><option value="">Todos os atletas</option>${ath.rows.map((a: any) => `<option value="${esc(a.id)}" ${params.get('athlete') === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
        <select name="category" aria-label="Categoria"><option value="">Todas as categorias</option>${cats.map((c) => `<option ${params.get('category') === c ? 'selected' : ''}>${c}</option>`).join('')}</select><button class="btn" type="submit">Filtrar</button></form>
      <div class="card table-wrap">${r.items.length ? `<table><thead><tr><th>Título</th><th>Atleta</th><th>Categoria</th><th>Origem</th><th>Data</th><th>Estado</th><th></th></tr></thead><tbody>${r.items.map((i: any) => `<tr><td>${esc(i.title)}</td><td>${esc(i.athlete)}</td><td>${esc(i.category)}</td><td>${esc(i.provider)}</td><td>${esc(i.date) || '—'}</td><td>${i.published ? badge('publicado') : '<span class="badge">Oculto</span>'}</td><td><a class="btn" href="#/atletas/${encodeURIComponent(i.athleteId)}?tab=videos">${canEdit() ? 'Editar' : 'Ver'}</a></td></tr>`).join('')}</tbody></table>` : '<p class="empty">Nenhum vídeo encontrado.</p>'}</div>`;
    $<HTMLFormElement>('#flt')!.onsubmit = (e) => { e.preventDefault(); const p = new URLSearchParams(new FormData(e.target as HTMLFormElement) as any); for (const [k, v] of [...p]) if (!v) p.delete(k); location.hash = '#/highlights' + (p.toString() ? '?' + p : ''); };
    $$<HTMLSelectElement>('#flt select').forEach((s) => (s.onchange = () => $<HTMLFormElement>('#flt')!.requestSubmit()));
  }

  return { viewList, viewRecord, viewDocModule, viewMedia, viewHighlights };
}
