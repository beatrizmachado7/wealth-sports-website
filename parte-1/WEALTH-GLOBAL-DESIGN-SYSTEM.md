# WEALTH SPORTS MANAGEMENT — Sistema de design global

Ramo `refine/global-design-system` (parte de `refine/section-typography`). A homepage aprovada foi tratada como referência única; **não foi alterada** (ver «Regressão da homepage»). Nada foi publicado: esta ronda só existe localmente até aprovação.

## 1. Valores medidos na homepage (browser, 1440 px)

| Elemento | Família | Tamanho / altura de linha | Peso | Tracking |
|---|---|---|---|---|
| Título do hero | Albertus Nova | 73,4 / 73,4 px (`clamp(42px,5.1vw,90px)`) | 700 | −0,01 em |
| Título de secção (`.section-bar h2`) | Albertus Nova | 43,2 / 45,8 px (`clamp(26px,3vw,44px)`) | 700 | −0,01 em |
| Título da agência | Albertus Nova | 95 / 93 px | 700 | −0,01 em |
| Declaração final (`.closing-cta h2`) | Albertus Nova | 74,9 / 73,4 px (`clamp(40px,5.2vw,88px)`) | 700 | −0,01 em |
| Contraste editorial («plantel.», «começa aqui.») | Albertus MT Std Italic | herdado do título | 400 | 0 |
| Nome em cartão (`.tm-name`) | Gotham | 15,1 / 18,1 px | 700 | normal |
| Posição (`.tm-pos`) | Gotham | 8,5 px, maiúsculas | 700 | 0,18 em |
| Clube (`.tm-club`) | Gotham | 11,5 px | 400 | 0,04 em |
| Título de serviço | Gotham | 19,4 / 23,3 px | 700 | 0,02 em |
| Título de notícia | Gotham | 18 / 23,4 px | 700 | normal |
| Texto de abertura (agência) | Gotham | 19,4 / 33 px | 400 | normal |
| Texto de cartão | Gotham | 13 / 23,4 px | 400 | normal |

Contentor `.shell`: `min(100% − clamp(32px,7vw,130px), 1470px)` (1339 px a 1440 px; 36 px de margem lateral em ≤700 px). Padding vertical de secção: 144 px a 1440 px. Fundos: preto `#050706`, papel `#f4f4f4`, ouro `#a07e54` (texto sobre claro `#88643d`), linhas `rgba(15,20,20,.16)` / `rgba(255,255,255,.1)`.

## 2. Tokens (ficheiro `src/styles/system.css`, `:root`)

- **Tipografia:** `--t-display`, `--t-closing`, `--t-page` (`clamp(32px,3.9vw,58px)`), `--t-section`, `--t-subhead`, `--t-card`, `--t-row`, `--t-news`, `--t-lead`, `--t-body` (15 px), `--t-small` (13 px), `--t-meta` (11 px), `--lh-title` 1,05, `--lh-body` 1,8, `--ls-label` .22em.
- **Famílias** (em `typography.css`): `--font-display` Albertus Nova, `--font-accent` Albertus MT Std Italic, `--font-light` Albertus MT Std Light, `--font-body` Gotham.
- **Cor:** `--c-ink`, `--c-paper`, `--c-gold`, `--c-gold-text`, `--c-text-2`, `--c-line-dark`, `--c-line-light`.
- **Layout:** `--pad-section`, `--gap-grid`, `--gap-news`, `--read` (68 ch); `--shell` herdado.
- **Movimento:** `--dur-fast` .3 s, `--dur` .6 s, `--dur-reveal` .95 s, `--stagger` 55 ms; easing `--ease: cubic-bezier(.22,.8,.2,1)` (já existente).
- **Breakpoints (os da homepage):** 1240 px, 970 px (menu e disposição lado a lado), 700 px (mobile), 520 px (2 colunas de cartões), 360 px.

## 3. Regras de tipografia aplicadas

- **Albertus Nova Bold:** só títulos principais de página, títulos de secção e declarações grandes.
- **Albertus MT Std Italic:** contraste editorial dentro dos títulos grandes.
- **Gotham Bold:** nomes de atletas, títulos de notícias, serviços, equipa, valores da agência, vídeos, rótulos e botões. A lista está em `typography.css`.
- **Gotham Regular:** texto corrido, metadados, contactos. O ficheiro `Gotham-Book.otf` é usado como «Regular» (peso 400); `font-synthesis: none`, por isso nenhum peso é sintetizado.
- Texto justificado só em ≥1024 px e em parágrafos longos (agência, citação, artigo, biografia); alinhado à esquerda em mobile e em textos curtos.

## 4. Componentes partilhados

| Componente | O que mudou |
|---|---|
| `PageHero` | cabeçalho editorial compacto: título à esquerda, sem parágrafo nem etiqueta numérica; foto com máscara suave; revelação mascarada do título |
| `AthleteCard` | passou a usar o cartão do Mapa de Talentos (`tm-card`): fotografia 5:6 a cores, posição, nome (Gotham Bold) e clube; sem gradiente nem caixa |
| `NewsCard` | a versão «lista» é o mesmo cartão da homepage (h2 em vez de h3) |
| Linhas de serviço | `service-row` é usada na homepage, na página de serviços e na agência |
| `ClosingCta` | por omissão mostra email, telefone e WhatsApp (sem botão «Falar com a agência»), como na homepage |
| Cartões da equipa | fotografia dominante 5:6, nome em Gotham Bold, sem caixa |
| Filtros dos atletas | texto com fio dourado, sem caixas |
| Cabeçalho e rodapé | componentes já partilhados; não foram tocados |

## 5. Páginas atualizadas

Atletas, perfil de atleta, agência, serviços, equipa, notícias, artigo, contactos (PT e EN). Páginas legais herdam o novo cabeçalho. Não foi criada nenhuma página nova (não existe página própria de vídeos; os vídeos vivem na homepage e nos perfis).

Texto de apoio removido por ser redundante: parágrafos dos cabeçalhos de página, do título de Serviços/Notícias/Equipa/Agência, das secções «Lances que contam» e «Mais talento Wealth» do perfil, introdução da página de contactos, e etiqueta «Wealth Sports / Plantel».

## 6. Ficheiros alterados

`src/styles/system.css` (novo), `typography.css`, `src/layouts/Base.astro`, `src/components/{PageHero,AthleteCard,NewsCard,ClosingCta}.astro`, `src/views/{Athletes,Athlete,About,Services,Team,Contact}.astro`, `tests/system.spec.ts` (novo), `tests/enhancement.spec.ts`, `qa/{axe,map,sec,fs,measure}.mjs`.

## 7. Validação (realmente executada)

- **Build de produção:** 80 páginas, sem erros.
- **Testes Playwright:** 52/52 (35 anteriores + 17 novos em `tests/system.spec.ts`: 13 páginas PT/EN com título ≤70 px, Albertus no título e sem overflow; Gotham nos títulos secundários; fecho com telefone e WhatsApp e sem botão; cartão de atleta; movimento normal e reduzido).
- **axe-core (WCAG 2 A/AA):** 0 violações em 10 combinações (/, /en/, contactos, atletas, perfil; 1440 e 390 px).
- **Capturas e overflow:** 17 páginas PT/EN em 360, 390, 768, 1024, 1440 e 1920 px, sem overflow horizontal e sem erros de consola. Revi visualmente atletas, perfil, agência, serviços, equipa, notícias, artigo e contactos em desktop e mobile.
- **Problemas encontrados e corrigidos durante a validação:** (1) formulário de contactos com texto escuro sobre fundo escuro; (2) título do artigo demasiado grande por regra `!important` antiga; (3) botão «Ver mais atletas» deixou de limitar a lista a 12 (cartões escondidos ficavam visíveis); (4) metadados das notícias da homepage mudaram de cor.

## 8. Regressão da homepage

Capturas de página inteira (1440 e 390 px, movimento reduzido) antes e depois: **0 linhas com diferença visível** (mesma altura, 8325 px e 9818 px). Comparação em `qa/screens/gds-antes` e `qa/screens/gds-depois`. Hero, marquee, Mapa de Talentos, serviços, vídeos, notícias, Instagram, parceiros, contactos, cabeçalho e rodapé mantêm-se.

## 9. Limitações

- Gotham Regular é o `Gotham-Book.otf` fornecido; Albertus MT Std Light existe nos ficheiros mas não é usado nas páginas internas.
- O Albertus MT Std não tem Č č ė ų (nomes lituanos aparecem em Gotham Bold nos cartões; nos títulos grandes depende do Albertus Nova).
- Movimento nas páginas internas: revelação mascarada do título, revelações em cascata e hovers de imagem, tudo em CSS. **Não foi acrescentado** parallax às fotografias dos cabeçalhos internos nem transições entre páginas; não foi usado GSAP.
- Dados em aberto (não são de design): dois atletas «Rodrigo Freitas», três atletas sem clube, logótipos de parceiros provisórios, biografias em falta.
- Nada foi publicado; `wealthsports.pt` continua no site antigo.
