/** Estado visual publicado de uma página (Wealth Control): textos, estilos e fotografias substituídas. Usado pelos componentes reais do site. */
import { visualCss, textOf, emptyState, listKeys, type VisualState } from '../../wc/core/visual';
import { pageDef, localizeHref } from '../../wc/core/registry';

const files = import.meta.glob('../content/visual/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function wcPage(page: string, lang: 'pt' | 'en') {
  const V = ((files[`../content/visual/${page}.json`] as VisualState | undefined) ?? emptyState(page)) as VisualState;
  const def = pageDef(page);
  const css = def ? visualCss(V, def.registry) : '';
  return {
    css,
    /** texto simples (escapado pelo Astro) */
    tx: (id: string, original: string) => textOf(V, id, lang, original),
    /** título com HTML (set:html): o texto editado é escapado e as linhas novas passam a <br> */
    txh: (id: string, original: string) => (V.texts[id]?.[lang] !== undefined ? esc(V.texts[id]![lang]!).replace(/\n/g, '<br>') : original),
    /** fotografia substituída (ficheiro publicado em /media/) ou undefined */
    /** itens de uma lista (serviços, equipa…): os removidos só aparecem em desenvolvimento (escondidos) para o editor os poder repor */
    list: (id: string, baseCount: number) => listKeys(V, id, baseCount, !!(import.meta.env.DEV || import.meta.env.PUBLIC_WC_ADMIN === '1')),
    /** destino editado de um botão/ligação (ou o original) */
    link: (id: string, original: string): { href: string; target?: string; rel?: string } => { const l = V.links?.[id]; return l ? { href: localizeHref(l.href, lang), ...(l.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {}) } : { href: original }; },
    image: (id: string): string | undefined => (V.images?.[id]?.file ? `/media/${V.images[id].file}` : undefined),
  };
}
