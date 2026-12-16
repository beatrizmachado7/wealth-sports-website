/** Painel «Estilos globais» (Fase 03.1): tipografia, cores, layout, botões e animação do website inteiro. Só valores controlados; nada de CSS/JS livres. */
import { BG_DEF, BG_LIMITS, PHOTO_LIMITS, IDENTITY_LIMITS, HEROTITLE_LIMITS, ROLES, ROLE_LABEL, BUILTIN_FONTS, DEFAULT_FONT, LH_DEF, LS_DEF, SIZE_DEF, SIZE_LIMITS, COLORS, MOTION, LAYOUT_DEF, LAYOUT_LIMITS, BUTTON_DEF, BUTTON_LIMITS, WEIGHTS, LH_LIMITS, LS_LIMITS, validateDesign, type DesignState, type Dev, type Role, type ColorKey, type MotionKey } from '../../wc/core/design.ts';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export type GlobalCtx = {
  host: HTMLElement; getDesign: () => DesignState; device: () => Dev; allowed: boolean;
  /** altera o rascunho global (mutação sobre uma cópia validada); live=true durante o arrastar de sliders */
  change: (fn: (d: any) => void, live?: boolean) => void; commit: () => void;
  resetAll: () => void; resetGlobal: () => void; status: (m: string, err?: boolean) => void;
};
import { FADE_LABEL } from '../../wc/core/visual.ts';
const DEVLABEL: Record<Dev, string> = { desktop: 'Computador', tablet: 'Tablet', mobile: 'Telemóvel' };
const openRoles = new Set<string>(); let openSec = 'typo'; let pending: null | { def: any; url: string } = null;

export function renderGlobal(c: GlobalCtx) {
  const d = c.getDesign(); const dev = c.device(); const h = c.host;
  if (!c.allowed) { h.innerHTML = `<h2>Estilos globais</h2><p class="muted">Não tens permissão para alterar estilos globais. Só administradores podem fazê-lo.</p>`; return; }
  const fonts = [...BUILTIN_FONTS, ...d.fonts];
  const sample = (fid: string, extra = '') => { const f = fonts.find((x) => x.id === fid)!; return `style="font-family:${f.family}${f.italic ? ';font-style:italic' : ''}${extra}"`; };
  const rng = (path: string, label: string, v: number, def: number, min: number, max: number, step = 1, unit = 'px') => {
    const on = v !== def;
    return `<label class="fld${on ? ' ovr' : ''}"><span>${label}${on ? ` <i class="chip">alterado</i> <button type="button" class="rp" data-reset="${path}" title="Repor propriedade (${def}${unit})" aria-label="Repor ${esc(label)}">↺</button>` : ''}</span><span class="two"><input type="range" data-g="${path}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${esc(label)}"><input type="number" data-g="${path}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${esc(label)} (valor)"><span class="unit">${unit}</span></span></label>`;
  };
  const sec = (id: string, title: string, body: string) => `<details data-sec="${id}" ${openSec === id ? 'open' : ''}><summary>${title}</summary><div class="gbody">${body}</div></details>`;

  // ---- tipografia ----
  const typo = ROLES.map((r) => {
    const t = d.typography[r] ?? {}; const font = t.font ?? DEFAULT_FONT[r];
    const sizeKey = r in SIZE_DEF ? (r as keyof typeof SIZE_DEF) : null;
    const size = sizeKey ? (t.size?.[dev] ?? SIZE_DEF[sizeKey][dev]) : 0;
    return `<details class="role" data-role="${r}" ${openRoles.has(r) ? 'open' : ''}><summary>${ROLE_LABEL[r]}${(t.font || t.size || t.weight || t.lineHeight || t.letterSpacing !== undefined) ? ' <i class="chip">alterado</i>' : ''}</summary><div class="gbody">
      <label class="fld"><span>Tipo de letra</span><select data-gfont="${r}">${fonts.map((f) => `<option value="${f.id}" ${f.id === font ? 'selected' : ''}>${esc(f.label)}${f.builtin ? '' : ' (carregado)'}</option>`).join('')}</select></label>
      <div class="sample" ${sample(font, `;font-weight:${t.weight ?? (r === 'body' ? 400 : 700)}`)}>${r === 'body' ? 'Representamos atletas com ambição e rigor.' : 'Wealth Sports Management'}</div>
      ${sizeKey ? rng(`typography.${r}.size.${dev}`, `Tamanho · ${DEVLABEL[dev]}`, size, SIZE_DEF[sizeKey][dev], SIZE_LIMITS[sizeKey][dev][0], SIZE_LIMITS[sizeKey][dev][1]) : ''}
      <label class="fld"><span>Peso${t.weight ? ` <button type="button" class="rp" data-reset="typography.${r}.weight" aria-label="Repor peso">↺</button>` : ''}</span><select data-gw="${r}"><option value="">Predefinido</option>${WEIGHTS.map((w) => `<option value="${w}" ${t.weight === w ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
      ${rng(`typography.${r}.lineHeight`, 'Altura de linha', t.lineHeight ?? LH_DEF[r], LH_DEF[r], LH_LIMITS[0], LH_LIMITS[1], 0.05, '×')}
      ${rng(`typography.${r}.letterSpacing`, 'Espaçamento entre letras', t.letterSpacing ?? LS_DEF[r], LS_DEF[r], LS_LIMITS[0], LS_LIMITS[1], 0.005, 'em')}
      <p class="muted small">Valores «predefinidos» de altura de linha e espaçamento são aproximados; alterar cria uma regra global para este papel.</p></div></details>`;
  }).join('');
  const fontLib = `<div class="upl"><h3>Carregar tipo de letra</h3>
    <p class="muted small">WOFF2, WOFF, OTF ou TTF (até 3,5 MB). O ficheiro é validado pelo conteúdo, não pelo nome.</p>
    <label class="fld"><span>Ficheiro</span><input type="file" id="ffile" accept=".woff2,.woff,.otf,.ttf"></label>
    <label class="fld"><span>Nome</span><input type="text" id="fname" maxlength="40" placeholder="Ex.: Minha Fonte Bold"></label>
    <label class="fld"><span>Peso do ficheiro</span><select id="fweight">${[300, 400, 500, 600, 700, 800].map((w) => `<option ${w === 400 ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
    <label class="chk"><input type="checkbox" id="fital"> Este ficheiro é itálico</label>
    <label class="chk"><input type="checkbox" id="frights"> Confirmo que tenho licença para usar este tipo de letra no website da Wealth Sports Management.</label>
    <button class="btn block" id="fup" type="button">Carregar e pré-visualizar</button>
    <div id="fprev" class="sample" hidden></div><div id="fact" hidden><button class="btn block primary" id="fadd" type="button">Adicionar à lista de tipos de letra</button><button class="btn block" id="fdis" type="button">Descartar</button></div>
    ${d.fonts.length ? `<h3>Carregados</h3><ul class="flist">${d.fonts.map((f) => `<li><span ${sample(f.id)}>${esc(f.label)}</span> <button class="rp" data-rmfont="${f.id}" aria-label="Remover ${esc(f.label)}">✕</button></li>`).join('')}</ul>` : ''}</div>`;

  // ---- cores ----
  const groups = [...new Set(Object.values(COLORS).map((x) => x.group))];
  const colors = groups.map((g) => `<h3>${g}</h3>${(Object.keys(COLORS) as ColorKey[]).filter((k) => COLORS[k].group === g).map((k) => { const v = d.colors[k] ?? COLORS[k].def; const on = !!d.colors[k]; return `<label class="fld clr${on ? ' ovr' : ''}"><span>${COLORS[k].label}${on ? ` <i class="chip">alterado</i> <button type="button" class="rp" data-reset="colors.${k}" aria-label="Repor cor">↺</button>` : ''}</span><span class="two"><input type="color" data-gc="${k}" value="${v}" aria-label="${COLORS[k].label}"><code>${v}</code></span></label>`; }).join('')}`).join('') + `<p class="muted small">Cores definidas diretamente em alguns componentes (ex.: películas sobre fotografias) mantêm-se.</p>`;

  // ---- layout / botões / animação ----
  const L = d.layout;
  const layout = `<p class="muted small">Valores para: <b>${DEVLABEL[dev]}</b> (muda de dispositivo na barra superior).</p>
    ${rng(`layout.gutter.${dev}`, 'Margem horizontal da página', L.gutter?.[dev] ?? LAYOUT_DEF.gutter[dev], LAYOUT_DEF.gutter[dev], LAYOUT_LIMITS.gutter[0], LAYOUT_LIMITS.gutter[1])}
    ${dev === 'desktop' ? rng('layout.maxWidth', 'Largura máxima do conteúdo (≥1440px)', L.maxWidth ?? LAYOUT_DEF.maxWidth, LAYOUT_DEF.maxWidth, LAYOUT_LIMITS.maxWidth[0], LAYOUT_LIMITS.maxWidth[1], 10) : ''}
    ${rng(`layout.heroHeight.${dev}`, 'Altura do topo institucional', L.heroHeight?.[dev] ?? LAYOUT_DEF.heroHeight[dev], LAYOUT_DEF.heroHeight[dev], LAYOUT_LIMITS.heroHeight[0], LAYOUT_LIMITS.heroHeight[1], 5)}
    <h3>Posição do título do topo</h3>
    <label class="fld"><span>Alinhamento${L.heroTitle?.align ? ` <button type="button" class="rp" data-reset="layout.heroTitle.align" aria-label="Repor alinhamento">↺</button>` : ''}</span><select data-galign><option value="">Predefinido (esquerda)</option>${(['left', 'center', 'right'] as const).map((a) => `<option value="${a}" ${L.heroTitle?.align === a ? 'selected' : ''}>${{ left: 'Esquerda', center: 'Centro', right: 'Direita' }[a]}</option>`).join('')}</select></label>
    ${rng(`layout.heroTitle.offsetX.${dev}`, `Deslocação horizontal · ${DEVLABEL[dev]}`, L.heroTitle?.offsetX?.[dev] ?? 0, 0, HEROTITLE_LIMITS.offset[0], HEROTITLE_LIMITS.offset[1])}
    ${rng(`layout.heroTitle.offsetY.${dev}`, `Deslocação vertical · ${DEVLABEL[dev]}`, L.heroTitle?.offsetY?.[dev] ?? 0, 0, HEROTITLE_LIMITS.offset[0], HEROTITLE_LIMITS.offset[1])}
    <p class="muted small">Vale para todos os títulos de topo equivalentes. Cada título pode ter posição própria (clica no título → «Posição do título»).</p>
    ${rng(`layout.sectionSpace.${dev}`, 'Espaço vertical entre secções', L.sectionSpace?.[dev] ?? LAYOUT_DEF.sectionSpace[dev], LAYOUT_DEF.sectionSpace[dev], LAYOUT_LIMITS.sectionSpace[0], LAYOUT_LIMITS.sectionSpace[1], 2)}`;
  const B = d.buttons;
  const buttons = rng('buttons.height', 'Altura do botão', B.height ?? BUTTON_DEF.height, BUTTON_DEF.height, BUTTON_LIMITS.height[0], BUTTON_LIMITS.height[1]) + rng('buttons.padX', 'Margem interior horizontal', B.padX ?? BUTTON_DEF.padX, BUTTON_DEF.padX, BUTTON_LIMITS.padX[0], BUTTON_LIMITS.padX[1]) + rng('buttons.radius', 'Arredondamento dos cantos', B.radius ?? BUTTON_DEF.radius, BUTTON_DEF.radius, BUTTON_LIMITS.radius[0], BUTTON_LIMITS.radius[1]);
  const motion = (Object.keys(MOTION) as MotionKey[]).map((k) => rng(`motion.${k}`, MOTION[k].label, d.motion[k] ?? MOTION[k].def, MOTION[k].def, 0, 2500, 20, 'ms')).join('') + `<p class="muted small">Quem tem «reduzir movimento» ativo no sistema continua a ver o site sem animações.</p>`;

  // ---- fundo do website ----
  const bg = d.background; const bgv = bg ?? { ...BG_DEF };
  const rgbaCss = (hex: string, o: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${(o / 100).toFixed(2)})`; };
  const bgHtml = `<label class="fld"><span>Tipo de fundo claro</span><select data-bgmode><option value="solid" ${!bg ? 'selected' : ''}>Cor sólida (a cor «Fundo claro» em Cores)</option><option value="gradient" ${bg ? 'selected' : ''}>Gradiente</option></select></label>
    ${bg ? `<div class="bgprev" style="height:64px;border:1px solid #444;margin:8px 0;background:linear-gradient(${bgv.angle}deg,${rgbaCss(bgv.from, bgv.opacity)} 0%,${rgbaCss(bgv.mid, bgv.opacity)} ${bgv.midPos}%,${rgbaCss(bgv.to, bgv.opacity)} 100%),#f4f4f4" aria-label="Pré-visualização do gradiente"></div>
    ${(['from', 'mid', 'to'] as const).map((k) => `<label class="fld clr"><span>${{ from: 'Cor inicial', mid: 'Cor intermédia', to: 'Cor final' }[k]}</span><span class="two"><input type="color" data-gbg="${k}" value="${bgv[k]}" aria-label="${k}"><code>${bgv[k]}</code></span></label>`).join('')}
    ${rng('background.angle', 'Direção do gradiente', bgv.angle, BG_DEF.angle, BG_LIMITS.angle[0], BG_LIMITS.angle[1], 5, '°')}
    ${rng('background.midPos', 'Ponto da cor intermédia', bgv.midPos, BG_DEF.midPos, BG_LIMITS.midPos[0], BG_LIMITS.midPos[1], 1, '%')}
    ${rng('background.opacity', 'Opacidade das cores', bgv.opacity, 100, BG_LIMITS.opacity[0], BG_LIMITS.opacity[1], 1, '%')}
    <button class="btn block" data-bgreset type="button">Repor fundo original</button>` : ''}
    <p class="muted small">Aplica-se às áreas claras (secções «claras», resumo do perfil). As secções escuras intencionais não mudam. O aspeto atual do site é um fundo claro plano.</p>`;
  const P = d.photos ?? {};
  const photos = `<label class="fld"><span>Fade predefinido${P.fade ? ` <button type="button" class="rp" data-reset="photos.fade" aria-label="Repor fade">↺</button>` : ''}</span><select data-gfade><option value="">Predefinido do site</option>${(['none', 'lr', 'rl', 'tb', 'bt'] as const).map((f) => `<option value="${f}" ${P.fade === f ? 'selected' : ''}>${FADE_LABEL[f]}</option>`).join('')}</select></label>
    ${rng('photos.opacity', 'Opacidade predefinida', P.opacity ?? 100, 100, PHOTO_LIMITS.opacity[0], PHOTO_LIMITS.opacity[1], 1, '%')}
    ${rng('photos.fadeExtent', 'Extensão do fade', P.fadeExtent ?? 40, 40, PHOTO_LIMITS.fadeExtent[0], PHOTO_LIMITS.fadeExtent[1], 1, '%')}
    ${rng('photos.fadeSoftness', 'Suavidade do fade', P.fadeSoftness ?? 50, 50, PHOTO_LIMITS.fadeSoftness[0], PHOTO_LIMITS.fadeSoftness[1], 1, '%')}
    ${rng('photos.focusX', 'Foco horizontal', P.focusX ?? 50, 50, PHOTO_LIMITS.focusX[0], PHOTO_LIMITS.focusX[1], 1, '%')}
    ${rng('photos.focusY', 'Foco vertical', P.focusY ?? 50, 50, PHOTO_LIMITS.focusY[0], PHOTO_LIMITS.focusY[1], 1, '%')}
    <p class="muted small">Valem para as fotografias de topo (páginas, hero e perfis). Cada fotografia pode ter valores locais que se sobrepõem. As fotografias originais não são alteradas. As dimensões do topo estão em «Margens e layout».</p>`;
  const I = d.identity ?? {};
  const identity = `<label class="chk"><input type="checkbox" data-gmark ${I.markHidden ? '' : 'checked'}> Mostrar a marca de água W (página «A agência»)</label>
    ${rng('identity.markOpacity', 'Opacidade da marca de água', I.markOpacity ?? 100, 100, IDENTITY_LIMITS.markOpacity[0], IDENTITY_LIMITS.markOpacity[1], 1, '%')}
    ${rng('identity.markSize', 'Tamanho da marca de água', I.markSize ?? 100, 100, IDENTITY_LIMITS.markSize[0], IDENTITY_LIMITS.markSize[1], 1, '%')}
    ${rng('identity.markX', 'Posição horizontal', I.markX ?? 0, 0, IDENTITY_LIMITS.markX[0], IDENTITY_LIMITS.markX[1], 5)}
    ${rng('identity.markY', 'Posição vertical', I.markY ?? 0, 0, IDENTITY_LIMITS.markY[0], IDENTITY_LIMITS.markY[1], 5)}
    <p class="muted small">É sempre o monograma W autêntico da Wealth, sem alterações ao desenho. A marca de água não bloqueia o clique nos textos.</p>`;

  h.innerHTML = `<h2>Estilos globais</h2>
    <div class="scope global"><b>ÂMBITO: GLOBAL</b> — afeta todas as páginas equivalentes. Atualiza já a cópia de trabalho; só chega ao público ao publicar.</div>
    ${sec('typo', 'Tipografia', `<p class="muted small">Tamanhos para: <b>${DEVLABEL[dev]}</b>. O painel de administração tem tipografia própria e não muda.</p>${typo}${fontLib}`)}
    ${sec('colors', 'Cores e fundos', colors)}${sec('bg', 'Fundo do website', bgHtml)}${sec('layout', 'Margens e layout', layout)}${sec('photos', 'Fotografias', photos)}${sec('identity', 'Identidade visual', identity)}${sec('buttons', 'Botões', buttons)}${sec('motion', 'Animação', motion)}
    <div class="gactions"><button class="btn block" id="gres-g">Repor estilo global</button><button class="btn block" id="gres-all">Repor estilos originais (global + esta página)</button><p class="muted small">Ambos se podem anular com «Desfazer».</p></div>`;

  // ---- ligações ----
  const setPath = (o: any, path: string, v: number | string | undefined) => { const ks = path.split('.'); let p = o; for (let i = 0; i < ks.length - 1; i++) p = (p[ks[i]] ??= {}); if (v === undefined || v === '') delete p[ks.at(-1)!]; else p[ks.at(-1)!] = v; };
  h.querySelectorAll('details[data-sec]').forEach((x) => x.addEventListener('toggle', () => { if ((x as HTMLDetailsElement).open) openSec = (x as HTMLElement).dataset.sec!; }));
  h.querySelectorAll<HTMLDetailsElement>('details[data-role]').forEach((x) => x.addEventListener('toggle', () => { x.open ? openRoles.add(x.dataset.role!) : openRoles.delete(x.dataset.role!); }));
  h.querySelectorAll<HTMLInputElement>('input[data-g]').forEach((i) => {
    i.addEventListener('input', () => { const v = Number(i.value); if (!Number.isFinite(v)) return; h.querySelectorAll<HTMLInputElement>(`input[data-g="${i.dataset.g}"]`).forEach((o) => { if (o !== i) o.value = i.value; }); c.change((dd) => setPath(dd, i.dataset.g!, v), true); });
    i.addEventListener('change', () => { c.commit(); rerender(); });
  });
  h.querySelectorAll<HTMLElement>('[data-reset]').forEach((b) => b.addEventListener('click', () => { c.change((dd) => setPath(dd, b.dataset.reset!, undefined)); c.commit(); rerender(); }));
  h.querySelectorAll<HTMLSelectElement>('select[data-gfont]').forEach((s) => s.addEventListener('change', () => { c.change((dd) => setPath(dd, `typography.${s.dataset.gfont}.font`, s.value)); c.commit(); rerender(s.dataset.gfont); }));
  h.querySelectorAll<HTMLSelectElement>('select[data-gw]').forEach((s) => s.addEventListener('change', () => { c.change((dd) => setPath(dd, `typography.${s.dataset.gw}.weight`, s.value ? Number(s.value) : undefined)); c.commit(); rerender(s.dataset.gw); }));
  h.querySelectorAll<HTMLInputElement>('input[data-gc]').forEach((i) => { i.addEventListener('input', () => c.change((dd) => setPath(dd, `colors.${i.dataset.gc}`, i.value), true)); i.addEventListener('change', () => { c.commit(); rerender(); }); });
  h.querySelector<HTMLSelectElement>('select[data-bgmode]')?.addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; c.change((dd) => { if (v === 'solid') delete dd.background; else dd.background = { mode: 'gradient', from: '#f7f6f3', mid: '#f4f4f4', to: '#ebe7df', angle: 180, midPos: 50, opacity: 100 }; }); c.commit(); rerender(); });
  h.querySelectorAll<HTMLInputElement>('input[data-gbg]').forEach((i) => { i.addEventListener('input', () => c.change((dd) => { (dd.background ??= { ...BG_DEF })[i.dataset.gbg!] = i.value; }, true)); i.addEventListener('change', () => { c.commit(); rerender(); }); });
  h.querySelector('[data-bgreset]')?.addEventListener('click', () => { c.change((dd) => { delete dd.background; }); c.commit(); rerender(); });
  h.querySelector<HTMLSelectElement>('select[data-gfade]')?.addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; c.change((dd) => setPath(dd, 'photos.fade', v || undefined)); c.commit(); rerender(); });
  h.querySelector<HTMLSelectElement>('select[data-galign]')?.addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; c.change((dd) => setPath(dd, 'layout.heroTitle.align', v || undefined)); c.commit(); rerender(); });
  h.querySelector<HTMLInputElement>('input[data-gmark]')?.addEventListener('change', (e) => { const on = (e.target as HTMLInputElement).checked; c.change((dd) => { if (on) { if (dd.identity) delete dd.identity.markHidden; } else (dd.identity ??= {}).markHidden = 1; }); c.commit(); rerender(); });
  h.querySelector('#gres-g')?.addEventListener('click', () => { c.resetGlobal(); });
  h.querySelector('#gres-all')?.addEventListener('click', () => { c.resetAll(); });
  h.querySelectorAll<HTMLElement>('[data-rmfont]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.rmfont!; c.change((dd) => { dd.fonts = dd.fonts.filter((f: any) => f.id !== id); for (const r of ROLES) if (dd.typography?.[r]?.font === id) delete dd.typography[r].font; }); c.commit(); rerender(); }));
  function rerender(openRole?: string) { if (openRole) openRoles.add(openRole); renderGlobal(c); }

  // envio de tipo de letra: carrega para o rascunho, mostra pré-visualização, só depois se adiciona
  const prev = h.querySelector<HTMLElement>('#fprev')!; const act = h.querySelector<HTMLElement>('#fact')!;
  h.querySelector('#fup')?.addEventListener('click', async () => {
    const file = (h.querySelector('#ffile') as HTMLInputElement).files?.[0]; const label = (h.querySelector('#fname') as HTMLInputElement).value || file?.name.replace(/\.[^.]+$/, '') || '';
    if (!file) return c.status('Escolhe um ficheiro de tipo de letra.', true);
    if (!(h.querySelector('#frights') as HTMLInputElement).checked) return c.status('Confirma que tens direitos de utilização antes de carregar.', true);
    if (file.size > 3_500_000) return c.status('O ficheiro é demasiado grande (máximo 3,5 MB).', true);
    const bytes = new Uint8Array(await file.arrayBuffer()); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const r = await fetch('/__wc/api/fonts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ label, data: btoa(bin), rights: true, weight: Number((h.querySelector('#fweight') as HTMLSelectElement).value), italic: (h.querySelector('#fital') as HTMLInputElement).checked }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return c.status(j.error ?? 'Não foi possível carregar o tipo de letra.', true);
    const ff = new FontFace(`WC ${j.id}`, `url(${(window as any).__WC_FONTS?.[j.file] ?? '/__wc/api/fonts/' + j.file})`, { weight: String(j.weight), style: j.italic ? 'italic' : 'normal' });
    try { await ff.load(); document.fonts.add(ff); } catch { return c.status('O ficheiro foi recusado pelo navegador (tipo de letra corrompido).', true); }
    pending = { def: j, url: j.file };
    prev.hidden = act.hidden = false; prev.style.fontFamily = `'WC ${j.id}'`; prev.style.fontWeight = String(j.weight); prev.style.fontStyle = j.italic ? 'italic' : 'normal';
    prev.textContent = `${j.label}: Wealth Sports Management — 0123456789`; c.status('Pré-visualização pronta. Ainda não está aplicada ao website.');
  });
  h.querySelector('#fadd')?.addEventListener('click', () => { if (!pending) return; const def = pending.def; pending = null; c.change((dd) => { dd.fonts.push(def); }); c.commit(); rerender(); c.status('Tipo de letra adicionado à lista. Escolhe-o em cada papel tipográfico.'); });
  h.querySelector('#fdis')?.addEventListener('click', () => { pending = null; prev.hidden = act.hidden = true; });
  void validateDesign;
}
