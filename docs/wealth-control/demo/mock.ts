/** API simulada da DEMONSTRAÇÃO: tudo em memória no navegador (nada é guardado em ficheiros nem publicado). */
import { validate, emptyState, type VisualState } from '/home/claude/wealth-clean/wc/core/visual.ts';
import { validateDesign, emptyDesign, type DesignState } from '/home/claude/wealth-clean/wc/core/design.ts';
import { PAGES } from '/home/claude/wealth-clean/wc/core/registry.ts';
import overview from './overview.json';

const w = window as any;
w.__WC_DEMO = true; w.__WC_MEDIA = {}; w.__WC_FONTS = {};
const J = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const home = PAGES.home;
const route = { pt: 'site/pt.html', en: 'site/en.html' };
let pub: VisualState = emptyState('home'); let draft: VisualState | null = null;
let dpub: DesignState = emptyDesign(); let ddraft: DesignState | null = null;
const hash = async (b: ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', b))].slice(0, 6).map((x) => x.toString(16).padStart(2, '0')).join('');
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const realFetch = window.fetch.bind(window);
window.fetch = async (input: any, init?: any) => {
  const url = typeof input === 'string' ? input : input.url;
  const m = url.match(/\/__wc\/api(\/[^?]*)/);
  if (!m) return realFetch(input, init);
  const path = m[1]; const method = (init?.method ?? 'GET').toUpperCase();
  const body = init?.body ? JSON.parse(init.body) : null;
  if (path === '/overview') return J(overview);
  if (path === '/pages') return J([{ id: 'home', label: home.label + ' (demonstração)', route, registry: home.registry }]);
  if (path === '/me') return J({ role: 'administrador', permissions: ['editar-conteudo', 'estilos-globais', 'publicar'], auth: 'demonstração' });
  if (path === '/visual/home' && method === 'GET') return J({ published: pub, draft, registry: home.registry });
  if (path === '/visual/home/draft' && method === 'PUT') { try { draft = validate(body, home.registry); return J({ ok: true }); } catch (e) { return J({ error: (e as Error).message }, 400); } }
  if (path === '/visual/home/draft' && method === 'DELETE') { draft = null; return J({ ok: true }); }
  if (path === '/visual/home/publish') { if (!draft) return J({ error: 'Não há rascunho para publicar' }, 409); pub = draft; draft = null; return J({ ok: true }); }
  if (path === '/design' && method === 'GET') return J({ published: dpub, draft: ddraft });
  if (path === '/design/draft' && method === 'PUT') { try { ddraft = validateDesign(body); return J({ ok: true }); } catch (e) { return J({ error: (e as Error).message }, 400); } }
  if (path === '/design/draft' && method === 'DELETE') { ddraft = null; return J({ ok: true }); }
  if (path === '/design/publish') { if (!ddraft) return J({ error: 'Não há rascunho de estilos globais' }, 409); dpub = ddraft; ddraft = null; return J({ ok: true }); }
  if (path === '/media' && method === 'POST') {
    const buf = b64(body.data); const t = buf[0] === 0xff ? 'image/jpeg' : buf[0] === 0x89 ? 'image/png' : buf[0] === 0x52 ? 'image/webp' : '';
    if (!t || buf.length > 8_000_000) return J({ error: 'Formato não aceite: use JPEG, PNG ou WebP verdadeiros (até 8 MB).' }, 400);
    const file = `m-${await hash(buf.buffer)}.webp`; w.__WC_MEDIA[file] = URL.createObjectURL(new Blob([buf], { type: t }));
    return J({ file, bytes: buf.length });
  }
  if (path === '/fonts' && method === 'POST') {
    if (body?.rights !== true) return J({ error: 'É preciso confirmar que tens direitos para usar este tipo de letra no website.' }, 400);
    const buf = b64(body.data); const m4 = String.fromCharCode(...buf.slice(0, 4));
    const ext = m4 === 'wOF2' ? 'woff2' : m4 === 'wOFF' ? 'woff' : m4 === 'OTTO' ? 'otf' : (m4 === '\u0000\u0001\u0000\u0000' || m4 === 'true') ? 'ttf' : null;
    if (!ext) return J({ error: 'Ficheiro inválido: só são aceites WOFF2, WOFF, OTF e TTF verdadeiros.' }, 400);
    const label = String(body.label ?? '').replace(/[^\w .-]/g, '').trim().slice(0, 40) || 'fonte';
    const id = `c-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)}-${(await hash(buf.buffer)).slice(0, 4)}`; const file = `${id}.${ext}`;
    w.__WC_FONTS[file] = URL.createObjectURL(new Blob([buf], { type: 'font/' + ext }));
    return J({ id, label, file, weight: Number(body.weight) || 400, italic: !!body.italic, rights: true });
  }
  return J({ error: 'Não disponível na demonstração' }, 404);
};

// aviso de demonstração
addEventListener('DOMContentLoaded', () => {
  const pill = document.querySelector('.pill'); if (pill) pill.textContent = 'DEMONSTRAÇÃO';
  const view = document.querySelector('#title')?.closest('.pagehead');
  if (view) { const n = document.createElement('div'); n.className = 'scope global'; n.style.marginBottom = '16px'; n.innerHTML = '<b>DEMONSTRAÇÃO</b> — os números vêm do site real; tudo o que mexeres fica só neste separador e perde-se ao recarregar. Nada é publicado.'; view.before(n); }
});
