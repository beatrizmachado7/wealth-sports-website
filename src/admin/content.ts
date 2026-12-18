/** Fase 05: notícias, equipa, parceiros, definições, traduções, biblioteca e contactos. Rascunho → «Publicar». */
import { api, post, b64, toast, esc, slugify, pubText } from './people.ts';
const API = '/__wc/api';
const v = (x: unknown) => esc(x ?? '');

/* ---------- notícias e equipa (ficha) ---------- */
export async function viewItemForm(root: HTMLElement, kind: 'noticias' | 'equipa', idIn: string) {
  const isNew = idIn === 'novo'; let id = isNew ? '' : idIn;
  const news = kind === 'noticias';
  const data: any = isNew ? { published: null, draft: null } : await api(`/people/${kind}/${id}`);
  const athletes = news ? (await api('/people/atletas')).items : [];
  const cur = data.draft ?? (data.published ? { front: data.published.front, body: data.published.body } : { front: { published: false, date: new Date().toISOString().slice(0, 10), type: 'Notícia', order: 10, athletes: [] }, body: '' });
  const f = cur.front as any; let photo: string | undefined = news ? f.cover : f.photo; let ver = Date.now();
  const hasPub = !!data.published; const sel = new Set<string>(f.athletes ?? []);
  root.innerHTML = `<div class="pe-head"><a class="btn sm" href="#/${kind}">← Voltar à lista</a><span class="spacer"></span><span id="pe-state" class="tag">${!hasPub ? 'Novo' : data.draft ? 'Rascunho por publicar' : 'Publicado'}</span></div>
  <form class="panel pe-form" id="pe-form" novalidate><div class="pe-grid">
   <div class="pe-photo"><div class="pe-ph" id="pe-ph">${photo ? `<img alt="" src="${API}/people/${kind}/${id}/photo-file?v=${ver}">` : '<span class="muted small">Sem imagem</span>'}</div>
     <label class="btn sm" for="pe-file">${news ? 'Carregar imagem de capa' : 'Carregar fotografia'}</label><input id="pe-file" type="file" accept="image/jpeg,image/png,image/webp" hidden>
     <p class="muted small">Use apenas imagens que o cliente tem autorização para publicar.</p></div>
   <div class="pe-fields">${news ? `
     <label class="fld"><span>Título *</span><input type="text" name="title" value="${v(f.title)}" maxlength="160"></label>
     <div class="pe-two"><label class="fld"><span>Data *</span><input type="date" name="date" value="${v(String(f.date ?? '').slice(0, 10))}"></label>
       <label class="fld"><span>Tipo</span><select name="type">${['Notícia', 'Convocatória', 'Transferência', 'Renovação', 'Marco de carreira'].map((t) => `<option${t === f.type ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
     <label class="fld"><span>Resumo *</span><textarea name="excerpt" rows="2" maxlength="400">${v(f.excerpt)}</textarea></label>
     <label class="fld"><span>Texto (português)</span><textarea name="body" rows="8" maxlength="12000">${v(cur.body)}</textarea></label>
     <label class="fld"><span>Título (inglês)</span><input type="text" name="titleEn" value="${v(f.titleEn)}" maxlength="160"></label>
     <label class="fld"><span>Resumo (inglês)</span><textarea name="excerptEn" rows="2" maxlength="400">${v(f.excerptEn)}</textarea></label>
     <label class="fld"><span>Texto (inglês)</span><textarea name="bodyEn" rows="6" maxlength="8000">${v(f.bodyEn)}</textarea></label>
     <fieldset class="fades"><legend>Atletas mencionados</legend><div class="pe-ctry">${athletes.map((a: any) => `<label class="chk"><input type="checkbox" data-a="${a.id}" ${sel.has(a.id) ? 'checked' : ''}> ${esc(a.name)}</label>`).join('')}</div></fieldset>
     <div class="pe-two"><label class="fld"><span>Fonte (nome)</span><input type="text" name="sourceName" value="${v(f.sourceName)}" maxlength="80"></label><label class="fld"><span>Fonte (ligação https)</span><input type="url" name="sourceUrl" value="${v(f.sourceUrl)}" maxlength="300"></label></div>`
   : `<label class="fld"><span>Nome *</span><input type="text" name="name" value="${v(f.name)}" maxlength="80"></label>
     <div class="pe-two"><label class="fld"><span>Função *</span><input type="text" name="role" value="${v(f.role)}" maxlength="80"></label><label class="fld"><span>Função (EN)</span><input type="text" name="roleEn" value="${v(f.roleEn)}" maxlength="80"></label></div>
     <div class="pe-two"><label class="fld"><span>Email</span><input type="text" name="email" value="${v(f.email)}" maxlength="120"></label><label class="fld"><span>Ordem</span><input type="number" name="order" min="0" max="9999" value="${v(f.order ?? 10)}"></label></div>`}
     <label class="chk"><input type="checkbox" name="published" ${f.published !== false && !f.archived ? 'checked' : ''}> Visível no website depois de publicar</label></div></div>
   <p id="pe-msg" class="pe-msg" aria-live="polite"></p>
   <div class="pe-actions"><button class="btn" type="submit">Guardar rascunho</button><button class="btn primary" type="button" id="pe-pub">Publicar</button>${data.draft ? '<button class="btn" type="button" id="pe-disc">Descartar rascunho</button>' : ''}${hasPub ? (f.archived ? '<button class="btn" type="button" id="pe-rest">Restaurar</button>' : '<button class="btn" type="button" id="pe-arch">Arquivar</button>') : ''}</div>
   <p class="muted small">«Publicar» grava nos ficheiros do projeto; só chega ao website quando o projeto for publicado. Arquivar não apaga.</p></form>`;
  const form = root.querySelector<HTMLFormElement>('#pe-form')!; const g = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const collect = () => news ? { title: g('title').value, date: g('date').value, type: g('type').value, excerpt: g('excerpt').value, body: g('body').value, titleEn: g('titleEn').value, excerptEn: g('excerptEn').value, bodyEn: g('bodyEn').value, athletes: [...form.querySelectorAll<HTMLInputElement>('[data-a]:checked')].map((x) => x.dataset.a), sourceName: g('sourceName').value, sourceUrl: g('sourceUrl').value, published: g('published').checked, photo }
    : { name: g('name').value, role: g('role').value, roleEn: g('roleEn').value, email: g('email').value, order: g('order').value, published: g('published').checked, photo };
  const save = async () => { if (!id) { const base = slugify(news ? `${g('date').value}-${g('title').value}` : g('name').value).slice(0, 60); if (base.length < 2) throw new Error(news ? 'Indica o título e a data.' : 'Indica o nome.'); const list = await api(`/people/${kind}`); let n = base, k = 2; while (list.items.some((i: any) => i.id === n)) n = `${base.slice(0, 56)}-${k++}`; id = n; } await post(`/people/${kind}/${id}/draft`, collect(), 'PUT'); root.querySelector('#pe-state')!.textContent = 'Rascunho por publicar'; };
  form.addEventListener('submit', async (e) => { e.preventDefault(); try { await save(); toast(root, 'Rascunho guardado.'); } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelector('#pe-file')!.addEventListener('change', async (e) => { const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return; try { if (file.size > 25_000_000) throw new Error('Máximo 25 MB.'); photo = (await post('/people/photo', { data: await b64(file) })).photo; root.querySelector('#pe-ph')!.innerHTML = `<img alt="" src="${URL.createObjectURL(file)}">`; toast(root, 'Imagem carregada. Guarda o rascunho para a manter.'); } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelector('#pe-pub')!.addEventListener('click', async () => { try { await save(); const pr = await post(`/people/${kind}/${id}/publish`, {}); toast(root, pubText(pr) + (g('published').checked ? '' : ' Atenção: a caixa «Visível no website depois de publicar» está desmarcada, por isso esta ficha não aparece no site.')); setTimeout(() => { location.hash = `#/${kind}/${id}`; location.reload(); }, 3500); } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelector('#pe-disc')?.addEventListener('click', async () => { if (!confirm('Descartar o rascunho?')) return; await api(`/people/${kind}/${id}/draft`, { method: 'DELETE' }); if (!hasPub) location.hash = `#/${kind}`; else location.reload(); });
  root.querySelector('#pe-arch')?.addEventListener('click', async () => { if (!confirm('Arquivar? Deixa de aparecer no website, mas não é apagado.')) return; try { await api(`/people/${kind}/${id}/archive`, { method: 'POST' }); location.hash = `#/${kind}`; } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelector('#pe-rest')?.addEventListener('click', async () => { try { await api(`/people/${kind}/${id}/restore`, { method: 'POST' }); location.reload(); } catch (er) { toast(root, (er as Error).message, true); } });
}

/* ---------- parceiros ---------- */
export async function viewPartners(root: HTMLElement) {
  const d = await api('/data/partners'); const src = d.draft ?? d.published; const items: any[] = src.items.map((x: any) => ({ ...x }));
  const draw = () => {
    root.innerHTML = `<div class="panel"><p class="muted small">Só aparecem no website os parceiros com logótipo e autorização do cliente. Os 5 logótipos de demonstração atuais estão marcados «por substituir» e nunca são mostrados.</p>
    <div id="pt-list">${items.map((p, i) => `<div class="pt-row" data-i="${i}"><div class="pt-logo">${p.logo ? `<img alt="" src="${p.logo.startsWith('draft:') ? `${API}/people/photo-draft/${p.logo.slice(6)}` : p.logo}" data-l="${i}">` : '<span class="muted small">Sem logótipo</span>'}</div>
      <label class="fld"><span>Nome</span><input type="text" data-f="name" value="${v(p.name)}" maxlength="60"></label><label class="fld"><span>Ligação (https)</span><input type="url" data-f="url" value="${v(p.url)}" maxlength="300"></label>
      <div><label class="btn sm" for="pl-${i}">Logótipo</label><input id="pl-${i}" type="file" accept="image/png,image/jpeg,image/webp" hidden data-up="${i}"> <button class="btn sm" type="button" data-rm="${i}">Remover</button> ${p.replace ? '<span class="tag">Não visível</span>' : '<span class="tag ok">Visível</span>'}</div></div>`).join('') || '<p class="empty">Sem parceiros.</p>'}</div>
    <p id="pe-msg" class="pe-msg" aria-live="polite"></p><div class="pe-actions"><button class="btn" type="button" id="pt-add">Adicionar parceiro</button><button class="btn" type="button" id="pt-save">Guardar rascunho</button><button class="btn primary" type="button" id="pt-pub">Publicar</button>${d.draft ? '<button class="btn" type="button" id="pt-disc">Descartar rascunho</button>' : ''}</div></div>`;
    root.querySelectorAll<HTMLElement>('.pt-row').forEach((row) => { const i = +row.dataset.i!; row.querySelectorAll<HTMLInputElement>('[data-f]').forEach((inp) => inp.addEventListener('input', () => { items[i][inp.dataset.f!] = inp.value; })); });
    root.querySelectorAll<HTMLInputElement>('[data-up]').forEach((inp) => inp.addEventListener('change', async () => { const f = inp.files?.[0]; if (!f) return; try { const r = await post('/people/photo', { data: await b64(f) }); items[+inp.dataset.up!].logo = r.photo; items[+inp.dataset.up!].replace = false; const keep = items.map((x) => ({ ...x })); draw(); toast(root, 'Logótipo carregado. Guarda o rascunho.'); void keep; } catch (er) { toast(root, (er as Error).message, true); } }));
    root.querySelectorAll<HTMLElement>('[data-rm]').forEach((b) => b.addEventListener('click', () => { items.splice(+b.dataset.rm!, 1); draw(); }));
    root.querySelector('#pt-add')!.addEventListener('click', () => { items.push({ name: '', logo: '', url: '', replace: true }); draw(); });
    root.querySelector('#pt-save')!.addEventListener('click', async () => { try { await post('/data/partners/draft', { items }, 'PUT'); toast(root, 'Rascunho guardado.'); } catch (er) { toast(root, (er as Error).message, true); } });
    root.querySelector('#pt-pub')!.addEventListener('click', async () => { try { await post('/data/partners/draft', { items }, 'PUT'); const pr = await post('/data/partners/publish', {}); toast(root, pubText(pr)); setTimeout(() => location.reload(), 800); } catch (er) { toast(root, (er as Error).message, true); } });
    root.querySelector('#pt-disc')?.addEventListener('click', async () => { if (!confirm('Descartar o rascunho?')) return; await api('/data/partners/draft', { method: 'DELETE' }); location.reload(); });
  };
  draw();
}

/* ---------- definições ---------- */
export async function viewSite(root: HTMLElement) {
  const d = await api('/data/site'); const s = d.draft ?? d.published;
  const F = (name: string, label: string, val: string, type = 'text') => `<label class="fld"><span>${label}</span><input type="${type}" name="${name}" value="${v(val)}" maxlength="300"></label>`;
  root.innerHTML = `<form class="panel pe-form" id="st-form" novalidate><p class="muted small">Estes dados aparecem no cabeçalho, rodapé e página de contactos. Só se alteram os campos abaixo; os restantes ficam como estão.</p>
   <div class="pe-two">${F('email', 'Email *', s.email)}${F('phone', 'Telefone (como aparece)', s.phone)}</div><div class="pe-two">${F('phoneHref', 'Telefone (para ligar, só dígitos)', s.phoneHref)}${F('whatsapp', 'WhatsApp (https)', s.whatsapp, 'url')}</div>
   ${F('address.street', 'Morada', s.address.street)}<div class="pe-three">${F('address.postalCode', 'Código postal', s.address.postalCode)}${F('address.city', 'Cidade', s.address.city)}${F('address.country', 'País', s.address.country)}</div>
   <p class="muted small">As redes sociais (ícones, ligações e visibilidade) editam-se no editor visual: clica num ícone no cabeçalho ou no rodapé.</p>
   <div class="pe-two"><label class="fld"><span>Slogan (PT) *</span><input type="text" name="tagline" value="${v(s.tagline)}" maxlength="120"></label><label class="fld"><span>Slogan (EN)</span><input type="text" name="en.tagline" value="${v(s.en.tagline)}" maxlength="120"></label></div>
   <div class="pe-two"><label class="fld"><span>Descrição (PT) *</span><textarea name="description" rows="3" maxlength="300">${v(s.description)}</textarea></label><label class="fld"><span>Descrição (EN)</span><textarea name="en.description" rows="3" maxlength="300">${v(s.en.description)}</textarea></label></div>
   <p id="pe-msg" class="pe-msg" aria-live="polite"></p><div class="pe-actions"><button class="btn" type="submit">Guardar rascunho</button><button class="btn primary" type="button" id="st-pub">Publicar</button>${d.draft ? '<button class="btn" type="button" id="st-disc">Descartar rascunho</button>' : ''}</div></form>`;
  const form = root.querySelector<HTMLFormElement>('#st-form')!;
  const collect = () => { const o: any = { address: {}, en: {} }; for (const el of form.querySelectorAll<HTMLInputElement>('[name]')) { const [a, b] = el.name.split('.'); if (b) o[a][b] = el.value; else o[a] = el.value; } return o; };
  form.addEventListener('submit', async (e) => { e.preventDefault(); try { await post('/data/site/draft', collect(), 'PUT'); toast(root, 'Rascunho guardado.'); } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelector('#st-pub')!.addEventListener('click', async () => { try { await post('/data/site/draft', collect(), 'PUT'); const pr = await post('/data/site/publish', {}); toast(root, pubText(pr)); setTimeout(() => location.reload(), 800); } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelector('#st-disc')?.addEventListener('click', async () => { if (!confirm('Descartar o rascunho?')) return; await api('/data/site/draft', { method: 'DELETE' }); location.reload(); });
}

/* ---------- traduções, biblioteca, contactos ---------- */
export async function viewTranslations(root: HTMLElement) {
  const { gaps } = await api('/translations');
  root.innerHTML = `<div class="panel"><h2>Conteúdo publicado sem tradução para inglês</h2>${gaps.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Tipo</th><th>Conteúdo</th><th>Falta</th><th></th></tr></thead><tbody>${gaps.map((g: any) => `<tr><td>${{ noticias: 'Notícia', atletas: 'Atleta', treinadores: 'Treinador' }[g.kind as string]}</td><td>${esc(g.name)}</td><td>${g.missing.join(', ')}</td><td><a class="btn sm" href="#/${g.kind}/${g.id}">Abrir</a></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Tudo traduzido.</p>'}
  <p class="muted small">Os textos fixos das páginas (títulos, secções) traduzem-se no Editor do website, trocando entre PT e EN.</p></div>`;
}
export async function viewLibrary(root: HTMLElement) {
  const { groups } = await api('/library');
  const q = (sessionStorage.getItem('wc-lib-q') ?? '').toLowerCase();
  root.innerHTML = `<div class="panel"><h2>Carregar fotografia</h2><div class="pe-bar"><input id="lb-file" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Fotografia"><button class="btn primary sm" id="lb-up" type="button">Carregar para a biblioteca</button><span id="pe-msg" class="pe-msg" role="status"></span></div>
  <p class="muted small">JPEG, PNG ou WebP até 25 MB. É convertida para WebP e fica disponível em «Editor do website → fotografia → Escolher da biblioteca». Uma fotografia só pode ser removida quando já não está a ser usada.</p>
  <input id="lb-q" type="search" placeholder="Pesquisar por nome de ficheiro" aria-label="Pesquisar" value="${esc(q)}"></div>` + groups.map((g: any) => { const fs = g.files.filter((f: string) => !q || f.toLowerCase().includes(q)); return `<section class="panel"><h2>${esc(g.group)} <span class="muted small">${fs.length}</span></h2><div class="lib">${fs.map((f: string) => { const used = g.used.includes(f); return `<figure><img loading="lazy" alt="" src="${API}/library/file?dir=${encodeURIComponent(g.dir)}&name=${encodeURIComponent(f)}"><figcaption>${esc(f)} ${used ? '<span class="tag ok">Em uso</span>' : `<span class="tag">Sem uso</span> <button class="btn sm danger" data-rm="${esc(f)}" data-dir="${esc(g.dir)}" type="button">Remover</button>`}</figcaption></figure>`; }).join('') || '<p class="empty">Vazio.</p>'}</div></section>`; }).join('');
  root.querySelector('#lb-q')!.addEventListener('input', (e) => { sessionStorage.setItem('wc-lib-q', (e.target as HTMLInputElement).value); const pos = (e.target as HTMLInputElement).selectionStart; viewLibrary(root).then(() => { const i = root.querySelector<HTMLInputElement>('#lb-q')!; i.focus(); i.setSelectionRange(pos, pos); }); });
  root.querySelector('#lb-up')!.addEventListener('click', async () => {
    const f = (root.querySelector('#lb-file') as HTMLInputElement).files?.[0];
    try { if (!f) throw new Error('Escolhe primeiro uma fotografia.'); await post('/library/upload', { data: await b64(f) }); await viewLibrary(root); toast(root, 'Fotografia carregada.'); } catch (er) { toast(root, (er as Error).message, true); }
  });
  root.querySelectorAll<HTMLButtonElement>('[data-rm]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(`Remover «${b.dataset.rm}»? Fica uma cópia de segurança no projeto.`)) return;
    try { await api(`/library/file?dir=${encodeURIComponent(b.dataset.dir!)}&name=${encodeURIComponent(b.dataset.rm!)}`, { method: 'DELETE' }); await viewLibrary(root); toast(root, 'Fotografia removida.'); } catch (er) { toast(root, (er as Error).message, true); }
  }));
}
export function viewContacts(root: HTMLElement) {
  root.innerHTML = `<div class="panel"><h2>Pedidos do formulário</h2><p>Os pedidos enviados pelo formulário do website são recebidos pelo Netlify Forms (formulário «contacto») e não ficam neste painel.</p><p class="muted small">Para os ver aqui seria preciso uma ligação segura ao Netlify, o que depende do início de sessão (Fase 06). Até lá, consultam-se no Netlify, em Forms. O formulário usa um campo anti-spam e não guarda dados em mais lado nenhum.</p></div>`;
}
