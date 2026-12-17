/** Sessão do painel: em produção exige início de sessão; em desenvolvimento (sem /auth) entra direto. */
const API = '/__wc/api';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export type Me = { email: string; name: string; role: 'admin' | 'editor' } | null; // null = desenvolvimento
export let me: Me = null; export let live = false;

const post = (path: string, body: unknown) => fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

function gate(needsSetup: boolean, invite = ''): Promise<void> {
  return new Promise((done) => {
const inv = !!invite;
    const o = document.createElement('div'); o.id = 'wc-login'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', needsSetup ? 'Configuração inicial' : inv ? 'Criar conta de administrador' : 'Iniciar sessão');
    o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#0b0b0b;display:grid;place-items:center;padding:16px';
    o.innerHTML = `<form class="panel" style="width:min(420px,100%);display:grid;gap:12px" id="lg"><h1 style="margin:0;font-size:22px">${needsSetup ? 'Criar o primeiro administrador' : 'Wealth Control'}</h1>
      <p class="muted small" style="margin:0">${needsSetup ? 'Só é possível uma vez. Precisas do código de configuração definido no Netlify (WC_SETUP_CODE).' : inv ? 'Foste convidado(a) como administrador. Cria a tua conta; o convite só funciona uma vez.' : 'Inicia sessão para gerir o website.'}</p>
      ${needsSetup || inv ? '<label class="fld"><span>Nome</span><input name="name" autocomplete="name" maxlength="80"></label>' : ''}
      <label class="fld"><span>E-mail</span><input name="email" type="email" autocomplete="username" required></label>
      <label class="fld"><span>Palavra-passe${needsSetup || inv ? ' (mínimo 12 caracteres, letras e números)' : ''}</span><input name="password" type="password" autocomplete="${needsSetup || inv ? 'new-password' : 'current-password'}" required></label>
      ${needsSetup ? '<label class="fld"><span>Código de configuração</span><input name="code" type="password" autocomplete="off" required></label>' : ''}
      <button class="btn primary" type="submit">${needsSetup || inv ? 'Criar administrador' : 'Entrar'}</button><div id="lg-err" class="pe-msg err" role="alert"></div></form>`;
    document.body.appendChild(o);
    const f = o.querySelector<HTMLFormElement>('#lg')!; (f.elements.namedItem('email') as HTMLInputElement).focus();
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(f).entries());
      const r = await post(needsSetup ? '/auth/setup' : inv ? '/auth/invite' : '/auth/login', inv ? { ...v, token: invite } : v); const j = await r.json().catch(() => ({}));
      if (!r.ok) { o.querySelector('#lg-err')!.textContent = j.error ?? `Erro ${r.status}`; return; }
      if (inv) history.replaceState(null, '', location.pathname); o.remove(); done();
    });
  });
}

export async function ensureSession(): Promise<void> {
  let r: Response;
  try { r = await fetch(`${API}/auth/me`, { cache: 'no-store' }); } catch { return; }
  if (r.status === 404) return; // sem função do painel
  if (r.ok && (await r.clone().json().catch(() => ({}))).dev) return; // desenvolvimento: sem início de sessão
  live = true;
  if (r.status === 503) { document.body.innerHTML = `<div class="notice err" role="alert" style="margin:24px">${esc((await r.json().catch(() => ({}))).error ?? 'Painel não configurado.')}</div>`; throw new Error('config'); }
  if (r.status === 401) { const st = await (await fetch(`${API}/auth/status`)).json().catch(() => ({})); const tk = new URLSearchParams(location.search).get('invite') ?? ''; let okInv = false; if (tk && !st.needsSetup) okInv = (await fetch(`${API}/auth/invite?t=${encodeURIComponent(tk)}`)).ok; if (tk && !st.needsSetup && !okInv) history.replaceState(null, '', location.pathname); await gate(!!st.needsSetup, okInv ? tk : ''); r = await fetch(`${API}/auth/me`, { cache: 'no-store' }); }
  if (!r.ok) throw new Error('sessão');
  me = (await r.json()).user;
  // sessão expirada a meio do trabalho: volta ao ecrã de entrada
  const of = window.fetch.bind(window);
  window.fetch = async (...a: Parameters<typeof fetch>) => { const res = await of(...a); if (res.status === 401 && String(a[0]).startsWith(API) && !String(a[0]).includes('/auth/')) location.reload(); return res; };
}

export function mountUserMenu() {
  const pill = document.querySelector('.pill'); if (!pill || !me) return;
  pill.textContent = me.role === 'admin' ? 'ADMINISTRADOR' : 'EDITOR';
  const box = document.createElement('div'); box.style.cssText = 'display:flex;gap:8px;align-items:center;margin-left:8px';
  box.innerHTML = `<span class="muted small" title="${esc(me.email)}">${esc(me.name)}</span><button class="btn sm" id="wc-pw" type="button">Palavra-passe</button><button class="btn sm" id="wc-out" type="button">Terminar sessão</button>`;
  pill.after(box);
  box.querySelector('#wc-out')!.addEventListener('click', async () => { await post('/auth/logout', {}); location.reload(); });
  box.querySelector('#wc-pw')!.addEventListener('click', async () => {
    const cur = prompt('Palavra-passe atual:'); if (!cur) return; const next = prompt('Nova palavra-passe (mínimo 12 caracteres, letras e números):'); if (!next) return;
    const r = await post('/auth/password', { current: cur, next }); alert(r.ok ? 'Palavra-passe alterada.' : ((await r.json().catch(() => ({}))).error ?? 'Não foi possível alterar.'));
  });
}
