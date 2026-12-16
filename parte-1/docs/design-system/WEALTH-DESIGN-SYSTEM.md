# Wealth Sports Management — Sistema de design global (v2)

Fonte única: `src/styles/global.css` (carregada em último). Os componentes consomem estes tokens; as regras antigas de `.page-hero` foram removidas das restantes folhas.

| Token | 1440 px | 390 px | Uso |
|---|---|---|---|
| `--text-h1` | 64 | 40 | Título de página (Albertus Nova Bold) e nome nos perfis |
| `--text-h2` | 44 | 30 | Título de secção (Albertus Nova Bold) |
| `--text-h3` | 22 | 18 | Serviços, vídeos, títulos secundários (Gotham Bold) |
| `--text-card` | 18 | 16 | Nome de atleta/equipa em cartão (Gotham Bold) |
| `--text-news` | 22 | 18 | Título de notícia (Gotham Bold) |
| `--text-body` | 16 | 15 | Texto corrido (Gotham) |
| `--text-small` | 14 | 13 | Texto de apoio (Gotham) |
| `--page-gutter` | 50 | 20 | Margem lateral (contentor máx. 1340 px) |
| `--section-space` | 96 | 56 | Espaço vertical de secção |
| `--hero-height` | 460 | 360 | Altura mínima do topo institucional |
| `--hero-height-compact` | 290 | 240 | Topo compacto (legais) |
| `--header-height` | 86 | 70 | Cabeçalho |

Interpolação linear entre 390 e 1440 px (limitada aos extremos). Movimento: hover 200 ms, interação 300 ms, títulos 600 ms, imagens 800 ms, intervalo 80 ms, easing `cubic-bezier(.22,.8,.2,1)`.

## Topo institucional (`PageHero.astro`)
Um único componente para Atletas, A agência, Serviços, Equipa, Notícias e Contactos (PT e EN): título ancorado ao fundo com a mesma distância, mesma margem esquerda, mesma sobreposição e mesma animação de entrada. Variante compacta (`page-hero--compact`) para páginas legais e de confirmação; variante longa (`page-hero--long`) para títulos de artigos.

## Desvios documentados
1. Título do hero da homepage (`--t-display`, 73 px a 1440 px) e declaração final (`--t-closing`).
2. Título editorial grande da homepage ("Wealth, um projeto"), mantido por fazer parte da composição aprovada.
3. Parágrafo de abertura (`--t-lead`) dos textos legais e artigos.
4. Altura do topo pode crescer quando o título quebra em mais linhas.
