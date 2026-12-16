/** Módulos «Utilizadores» e «Histórico» (só existem com o painel publicado e o início de sessão ativo). */
import { api, post, esc, toast } from './people.ts';
import { live, me } from './session.ts';

const off = '<div class="panel"><p class="muted">Disponível no painel publicado, com início de sessão. No ambiente de desenvolvimento não há utilizadores nem histórico.</p></div>';

export async function viewUsers(root: HTMLElement) {
  if (!live) { root.innerHTML = off; return; }
  if (me?.role !== 'admin') { root.innerHTML = '<div class="notice err" role="alert">Só administradores gerem utilizadores.</div>'; return; }
  const { items } = await api('/users');
  root.innerHTML = `<div class="panel"><h2>Adicionar utilizador</h2><form id="us-form" class="pe-bar" style="flex-wrap:wrap"><input name="name" placeholder="Nome" aria-label="Nome" maxlength="80"><input name="email" type="email" placeholder="E-mail" aria-label="E-mail" required><select name="role" aria-label="Perfil"><option value="editor">Editor</option><option value="admin">Administrador</option></select><input name="password" type="password" placeholder="Palavra-passe inicial (12+)" aria-label="Palavra-passe inicial" autocomplete="new-password" required><button class="btn primary" type="submit">Adicionar</button><span id="pe-msg" class="pe-msg" role="status"></span></form>
  <p class="muted small">Editor: edita e publica conteúdos. Administrador: também gere utilizadores, estilos globais e definições. Comunica a palavra-passe inicial por um canal seguro; o utilizador pode alterá-la em «Palavra-passe».</p></div>
  <div class="panel"><div class="tblwrap"><table class="tbl"><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Estado</th><th></th></tr></thead><tbody>${items.map((u: any) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.role === 'admin' ? 'Administrador' : 'Editor'}</td><td>${u.active ? '<span class="tag ok">Ativo</span>' : '<span class="tag">Desativado</span>'}</td><td>${u.email === me!.email ? '<span class="muted small">(tu)</span>' : `<button class="btn sm" data-tg="${esc(u.email)}" data-on="${u.active ? 0 : 1}">${u.active ? 'Desativar' : 'Reativar'}</button> <button class="btn sm" data-rl="${esc(u.email)}" data-r="${u.role === 'admin' ? 'editor' : 'admin'}">Tornar ${u.role === 'admin' ? 'editor' : 'administrador'}</button> <button class="btn sm" data-pw="${esc(u.email)}">Repor palavra-passe</button>`}</td></tr>`).join('')}</tbody></table></div></div>`;
  const patch = async (e: string, b: unknown, ok: string) => { try { await post(`/users/${encodeURIComponent(e)}`, b, 'PATCH'); await viewUsers(root); toast(root, ok); } catch (er) { toast(root, (er as Error).message, true); } };
  root.querySelector('#us-form')!.addEventListener('submit', async (e) => { e.preventDefault(); const f = e.target as HTMLFormElement; try { await post('/users', Object.fromEntries(new FormData(f).entries())); await viewUsers(root); toast(root, 'Utilizador adicionado.'); } catch (er) { toast(root, (er as Error).message, true); } });
  root.querySelectorAll<HTMLButtonElement>('[data-tg]').forEach((b) => b.addEventListener('click', () => patch(b.dataset.tg!, { active: b.dataset.on === '1' }, 'Estado atualizado.')));
  root.querySelectorAll<HTMLButtonElement>('[data-rl]').forEach((b) => b.addEventListener('click', () => patch(b.dataset.rl!, { role: b.dataset.r }, 'Perfil atualizado.')));
  root.querySelectorAll<HTMLButtonElement>('[data-pw]').forEach((b) => b.addEventListener('click', () => { const p = prompt(`Nova palavra-passe para ${b.dataset.pw} (12+ caracteres, letras e números):`); if (p) patch(b.dataset.pw!, { password: p }, 'Palavra-passe reposta.'); }));
}

export async function viewHistory(root: HTMLElement) {
  if (!live) { root.innerHTML = off; return; }
  const { items } = await api('/history'); const st = await api('/status');
  const fmt = (s: string) => new Date(s).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
  root.innerHTML = `<div class="panel"><p class="muted small">Publicação real: ${st.github ? `ligada ao repositório <b>${esc(st.repo)}</b> (ramo ${esc(st.branch)})` : '<b>não configurada</b> (faltam GITHUB_TOKEN e GITHUB_REPO no Netlify)'}.</p>
  <div class="tblwrap"><table class="tbl"><thead><tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Detalhe</th></tr></thead><tbody>${items.map((i: any) => `<tr><td>${fmt(i.at)}</td><td>${esc(i.who)}</td><td>${esc(i.what)}</td><td>${esc(i.detail)}${i.commit && st.repo ? ` <a href="https://github.com/${esc(st.repo)}/commit/${esc(i.commit)}" target="_blank" rel="noopener noreferrer">commit ${esc(String(i.commit).slice(0, 7))}</a>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Ainda não há registos.</td></tr>'}</tbody></table></div>
  <p class="muted small">Para repor uma versão anterior, usa o histórico do GitHub (reverter o commit): o Netlify reconstrói o site automaticamente.</p></div>`;
}
