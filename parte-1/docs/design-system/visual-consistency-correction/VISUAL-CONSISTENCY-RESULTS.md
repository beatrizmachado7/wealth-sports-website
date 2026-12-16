# Resultados da correção de consistência visual

## 1. Verificação do estado anterior
- Ramo local: `feature/home-atletas-1211`. A versão publicada em `wealth-sports-preview` era o commit `705efa2` (implantada a partir desse commit).
- A tarefa anterior tinha sido de facto implementada, mas só ajustou valores já existentes: a folha `system.css` convivia com regras antigas de `prototype.css`, `site.css`, `brand.css` e `refine.css` que continuavam a definir tamanhos próprios (ex.: o diretório de atletas usava um topo diferente, com 590 px e título de 73 px).

## 2. O que foi feito
- Novo `src/styles/global.css` como fonte única de tokens e do topo institucional. Os tokens já têm os valores pedidos (1440 px / 390 px, com interpolação).
- Removidas as regras `.page-hero`, `.hero-fade`, `.hero--dir`, `.dir-hero`, `.compact-hero` e `.long-hero` das folhas antigas (script de limpeza seletor a seletor).
- `PageHero.astro` consolidado; o diretório de atletas passou a usá-lo, com a fotografia do estádio.
- Cartões, títulos de secção, serviços, notícias, vídeos, equipa e perfis passam a consumir os tokens; removidos os `!important` do tamanho do nome nos perfis.
- Notícias: o título passou de "A WEALTH em movimento." para "NOTÍCIAS WEALTH" (EN: "WEALTH NEWS"; o EN é uma tradução minha, para confirmar).
- Perfis: nome com o token H1 (64 / 40 px) em negrito e itálico, sem tamanhos por atleta; no telemóvel o nome fica abaixo da fotografia e o espaço até à barra de informação foi reduzido; barra de informação mais compacta.
- Pedro Maia, Ricardo Unas e Diogo Coelho com as novas fotografias (a de Pedro Maia também aparece na página A agência).

## 3. Resultados medidos (Playwright, 1440 / 1920 / 1024 / 768 / 390 / 320 px)
| Elemento | Antes (1440 px) | Depois |
|---|---|---|
| H1 das páginas institucionais | 56,2 px (diretório 73,4 px) | 64 px em todas (40 px a 390 px) |
| Altura do topo | 590 px (diretório 590) | 460 px (360 px a 390 px) |
| Título do diretório vs agência | posições diferentes | mesma margem e mesma distância ao fundo |
| H2 de secção | 43,2 / 26 / 44 px | 44 px (30 px a 390 px) |
| Serviços (H3) | 19,4 px | 22 px (18 px) |
| Título de notícia | 18 e 22 px | 22 px (18 px) |
| Nome em cartão de atleta | 15,1 px | 18 px (16 px) |
| Nome na equipa (mobile) | 14 px | 16 px |
| Nome do atleta no perfil | 70 px (41 px mobile) | 64 px (40 px), igual em todos os atletas publicados |
| Texto corrido | 16–18 px | 16 px (15 px) |
| Margem lateral | 50 / 18 px | 50 / 20 px |

Os ficheiros `TYPOGRAPHY-COMPARISON.csv` e `LAYOUT-COMPARISON.csv` têm as 320 verificações (0 falhas).

## 4. Testes
- Novo `tests/design-consistency.spec.ts`: topos institucionais (6 larguras), topos legais, papéis tipográficos (4 larguras), nomes de todos os atletas publicados e do treinador, botões, cabeçalho e espaço de secção.
- Suite completa: 81 testes a passar; compilação de produção sem erros.

## 5. Limitações e desvios
- Topos legais usam uma variante compacta (290 / 240 px).
- Quando o título quebra em mais linhas (ex.: Serviços no telemóvel) o topo cresce, como previsto.
- Títulos editoriais grandes da homepage e a declaração final mantêm tamanho próprio (documentado).
- Ainda sem Lighthouse neste ambiente, por isso sem medições de desempenho; as alterações são só CSS e HTML. Sem teste real em Safari.
- Não foram acrescentadas páginas.
- Movimento: mantive o sistema atual em CSS/JS e os novos tempos (200/300/600/800 ms, intervalo 80 ms) como tokens; todos os topos usam a mesma animação de entrada. Não acrescentei efeitos novos para não arriscar o desempenho.

## 6. Capturas
Antes e depois a 1440 × 900 e 390 × 844 para: home, atletas, agência, serviços, equipa, notícias, contactos e os perfis de Tiago Luís, Vítor São Bento, Nojus Stankevicius e António Oliveira, em `screenshots/before` e `screenshots/after`. Folhas de contacto dos seis topos: `CONTACT-SHEET-DESKTOP-HEROES-*.png` e `CONTACT-SHEET-MOBILE-HEROES-*.png`.

## 7. Segunda passagem (unificação estrita)
- Verificação do itálico: o teste passou a exigir que a parte em itálico (Albertus MT Std) tenha exatamente o mesmo tamanho calculado do negrito em todos os topos institucionais (PT e EN, 6 larguras).
- Menos `!important`: removidos os de recortes de animação (títulos, capas de notícia, fotos Instagram), das máscaras do perfil e do painel "W"; as regras antigas que os provocavam foram apagadas na origem (`motion.css`, `site.css`, `brand.css`, `system.css`). Restam `!important` herdados em `refine.css`, `brand.css` e nos botões de filtro, não relacionados com tipografia ou topos.
- Perfil: tamanho do emblema do clube 26 px, à esquerda do nome (sem ícone de futebol). **Bloqueio:** a pasta de emblemas (`src/assets/clubs`) está vazia, por isso ainda não aparece nenhum logótipo; basta acrescentar os PNG e referenciá-los em `src/data/clubs`.
- Painel de administração: a configuração do CMS (`public/admin/config.yml`) só tem campos de conteúdo (textos, fotografias, atletas, notícias, vídeos); não existe nenhum campo de tipografia, margens, alturas, cores ou animações, pelo que não consegue alterar o sistema visual. Qualquer página nova herda `PageHero` e `global.css`.
- Notícias: a página dedicada e a homepage usam o mesmo componente `NewsCard` (variante `full` na página de notícias).
- Resultados: 81 testes a passar, compilação sem erros, 320 verificações de tipografia e layout sem falhas.
