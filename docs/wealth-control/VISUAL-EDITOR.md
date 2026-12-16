# Editor visual — Fase 03 (fatia: página inicial)

## Como funciona
- `/admin/#/editor` abre a **página real** num iframe (`?wc-edit=1`). Um agente (`src/admin/agent.ts`) só existe em desenvolvimento (`import()` dinâmico em `site.ts`, eliminado no build público).
- O agente comunica com o editor por `postMessage` validado (origem, fonte, tipo, versão `wc:1`).
- O estado é um **esquema fechado** (`wc/core/visual.ts`): textos por campo/idioma e propriedades visuais por elemento e dispositivo (computador, tablet, telemóvel). Nunca se guarda HTML, CSS ou JS livre; valores fora dos limites são cortados e ids desconhecidos descartados.
- O CSS é gerado por uma única função (`visualCss`) usada no build, na API e no editor. Selector `body [data-wc-id="x"][data-wc-id]` (sem `!important`).
- Estado publicado: `src/content/visual/<página>.json` (fonte única). Rascunhos: `.wc-data/` (ignorado pelo git).

## O que já se edita (só a página inicial, PT e EN)
Texto direto na página (texto simples); fotografia do hero: opacidade, desvanecimento (esq./dir./cima/baixo, extensão, suavidade), foco X/Y, ajuste; secções: altura, espaço superior/inferior, largura do conteúdo, por dispositivo; arrastar pegas; desfazer/refazer; rascunho; publicar **local**.

## Limites desta fase
Só a página inicial; substituir fotografia/biblioteca (Fase 05); sem negrito/itálico/ligações; sem margens laterais; sem estilos globais nem visibilidade de secções; «Publicar» só escreve ficheiros locais (GitHub/Netlify na Fase 06); o admin não pode ir para produção sem login.

---
# Fase 03.1 — Estilos globais e cópia de trabalho do website real

## Cópia de trabalho (já existia desde a F03, agora com estilos globais)
O iframe do editor é o próprio website Astro (mesmos componentes, fotografias, tipos de letra, navegação, PT/EN). A diferença está só na fonte do conteúdo: o editor injeta o **rascunho** (textos, estilos locais e estilos globais) por cima do publicado; o site público carrega sempre o último estado publicado (`src/content/visual/*.json`). Em «Pré-visualizar» clica-se nas ligações e navega-se por todas as páginas com os estilos globais em rascunho.

## Estilos globais (`wc/core/design.ts`, `src/admin/globals.ts`)
Uma configuração única (`design.json`) → variáveis CSS do sistema de design existente (`--text-h1…`, `--page-gutter`, `--hero-height`, `--section-space`, `--gold…`, `--t-fast…`) através de `html:root{…}` e regras por papel. **Só se guardam diferenças**: sem alterações não se gera CSS. Nenhum CSS/JS livre.
- Tipografia por papel (H1, H2, H3, H4, itálico editorial, corpo, navegação, botões): tipo de letra, tamanho por dispositivo (computador/tablet/telemóvel, com limites), peso, altura de linha, espaçamento.
- Tipos de letra disponíveis = os ficheiros realmente instalados (Albertus Nova Bold, Albertus MT Std Light/Italic, Gotham Book/Bold) + os carregados (WOFF2/WOFF/OTF/TTF, validados pelos primeiros bytes, máx. 3,5 MB, com confirmação de direitos; pré-visualização antes de adicionar).
- Cores (dourados, fundos, textos), margem horizontal, largura máxima (≥1440 px), altura do topo institucional, espaço entre secções, botões (altura, margem interior, arredondamento) e 4 durações de animação.
- O painel de administração tem tokens próprios e nunca é afetado.

## Âmbito global / local
Painel direito mostra **ÂMBITO: GLOBAL** (estilos globais) ou **ÂMBITO: LOCAL** (elemento selecionado; «substituição local ativa» quando há valores próprios). Reposição: ↺ por propriedade (local e global), «Repor secção/elemento» (um dispositivo ou todos), «Repor estilo global» e «Repor estilos originais (global + esta página)». Tudo entra no histórico (Desfazer/Refazer). Permissões: `GET /me` devolve a permissão `estilos-globais`; até haver login (Fase 06) a sessão local é de administrador.

## Persistência
Original (predefinido, sem ficheiro) → publicado (`src/content/visual/design.json`) → rascunho (`.wc-data/drafts/design.json`, ignorado pelo git). Fontes carregadas ficam em `.wc-data/fonts/` até publicar, quando passam para `public/fonts/custom/`. «Publicar (local)» só grava ficheiros locais; GitHub/Netlify = Fase 06 (sem simulações apresentadas como reais).

## Limitações
- O H1 global controla topos institucionais e perfis; o título gigante da página inicial mantém escala própria (editável localmente).
- Alturas de linha/espaçamentos «predefinidos» são aproximados.
- Cores fixas em alguns componentes (películas sobre fotografias) não seguem as variáveis.
- Substituir fotografia, negrito/itálico/ligações, inventário das restantes páginas e «aplicar a secções equivalentes» ficam para as fases seguintes.
- Safari não testado.

---
# Fase 03.2 — Todas as páginas principais e substituição de fotografia

**Páginas registadas (PT e EN):** Página inicial, Sobre, Serviços, Equipa, Notícias, Contactos e Atletas (diretório). Cada uma tem topo editável (título em 2 linhas, fotografia, altura, margens) e as secções/textos principais indicados em `wc/core/registry.ts`. O topo usa o componente único `PageHero` (que lê o estado via `src/lib/wc.ts`); os restantes campos usam os mesmos ajudantes `tx`/`txh`. Não foram criadas páginas nem rotas.

**Substituir fotografia:** o ficheiro (JPEG/PNG/WebP verdadeiros, ≤ 8 MB, validados pelos primeiros bytes) é convertido pelo servidor para WebP (máx. 2200 px, qualidade 82) com nome pelo conteúdo (`m-<hash>.webp`), fica em `.wc-data/media/` (rascunho) e só passa para `public/media/` ao publicar. O estado guarda apenas o nome do ficheiro (`images` no esquema). A página publicada usa uma `<img>` simples nesse ficheiro; «Repor fotografia original» volta à imagem otimizada do site. Opacidade, fades e foco continuam a funcionar sobre a nova imagem.

**Limitações:** sem biblioteca/gestão de fotografias (Fase 05: escolher entre carregadas, apagar, texto alternativo); a imagem substituída não gera tamanhos responsivos (apenas 1 ficheiro); listas dinâmicas (atletas, notícias, equipa, serviços) editam-se nos módulos próprios (F04/F05), aqui só o topo e secções; a fotografia substituída não tem prova de direitos/autorização registada (a registar na F05, sobretudo menores); «aplicar a secções equivalentes» só existe via Estilos globais.

## Fase 03.3 + 04 (listas e perfis)

- Ordem das páginas: Início, Atletas, A agência, Serviços, Equipa, Contactos, Notícias; perfis de atletas e treinadores num grupo próprio do seletor.
- Listas editáveis (serviços, equipa, cartões e linhas de «A agência»): adicionar por formulário (TÍTULO/DESCRIÇÃO), remover e repor. Os ficheiros de dados base nunca são alterados; o estado fica em `lists` do JSON visual. Em produção os itens removidos não são gerados.
- Foto do topo em qualquer página com cabeçalho (incluindo Equipa): substituir, arrastar para posicionar e zoom 50–300%.
- Corrigido o texto invertido do «Mapa de talentos» (a classe `no-motion-fallback` anulava a rotação).
- Pendente (F04/F05): adicionar/remover atletas e clubes, textos globais (cabeçalho, rodapé, contactos).

## Sincronização com o website (Fase 03.4)

- **Uma só arquitetura:** o editor abre a página real do website num iframe (`?wc-edit=1`), por isso usa os mesmos componentes Astro e o mesmo sistema de design que o site público. Não existe uma segunda cópia do layout. Qualquer melhoria a um componente partilhado passa a aparecer no editor sem trabalho adicional.
- **Correção de paridade:** o editor forçava a classe `no-motion-fallback`, que anulava transformações do site (ex.: zoom de 1,04 nas fotografias da Equipa). Agora o editor só garante visibilidade (opacidade) e deixa as transformações do site.
- **Novos controlos:** posição do título do topo (local e global), fundo do website (gradiente), marca de água W (local e global), predefinições globais de fotografias (opacidade, fade, foco). Estilos globais organizados em Tipografia, Cores e fundos, Fundo do website, Margens e layout, Fotografias, Identidade visual, Botões e Animação.
- **Rascunhos existentes:** as novas propriedades são opcionais; um rascunho antigo continua válido e não é alterado. Os valores novos só existem quando o administrador os define.
- **Teste de paridade:** `tests/admin/parity.spec.ts` compara 9 páginas × 3 dispositivos entre a página pública e o editor, sem rascunhos (resultados em `docs/wealth-control/parity/*.txt`; as capturas `.png` ficam fora do Git).
- **Por fazer:** pegas de redimensionamento da fotografia com o cursor (hoje: arrastar para posicionar + controlos de tamanho/zoom), alternativas de marca de água, resolução de conflitos entre rascunhos antigos e novos predefinidos (hoje não há conflitos porque os predefinidos são os do site atual), gravação definitiva em ficheiros (Fase 06).

## Fase 04: atletas, treinadores e clubes

- **Atletas / Treinadores** (`#/atletas`, `#/treinadores`): lista com pesquisa e filtros (publicados, por confirmar, rascunhos, arquivados) e formulário de ficha (nome, posição ou função, clube, nacionalidades, biografia PT/EN, ligações https, fotografia e foco, estado editorial, ordem, campos ocultos).
- **Rascunho → publicar (local)**: tudo fica em `.wc-data/people/` até «Publicar (local)», que escreve `src/content/<atletas|treinadores>/<id>.md` e a fotografia em `src/assets/uploads/`. Campos que o formulário não conhece (vídeos, conquistas, ligações antigas) são preservados.
- **Arquivar / restaurar**: escreve `published: false` + `archived: true` no ficheiro; nunca apaga. Não há eliminação definitiva no painel.
- **Menores**: com data de nascimento < 18 anos o painel avisa; só publica com a data de nascimento oculta e com confirmação explícita da revisão legal.
- **Validação do servidor** (`wc/core/people.ts`): posição e países só da lista oficial, ligações só `https://`, limites de tamanho, identificador só `a-z0-9-`, fotografia só a carregada pelo painel (JPEG/PNG/WebP verdadeiros, ≤ 8 MB, convertida para WebP).
- **Clubes** (`#/clubes`): lista derivada dos atletas/treinadores + emblemas existentes. O emblema carrega-se em rascunho (PNG/JPEG/WebP; SVG é recusado), é recortado e limitado a 320 px, e só entra em `src/assets/clubs/` com «Publicar emblema». Continua a aparecer apenas nas páginas individuais.
- Testes: `tests/admin/people.spec.ts`.
- Pendente: pré-visualização da ficha em rascunho dentro do editor visual (hoje a ficha só aparece no editor depois de publicada localmente); gestão de vídeos/highlights e conquistas (Fase 05); login (Fase 06).

## Fase 05: conteúdos e definições

- **Notícias** e **Equipa**: mesmo fluxo das fichas (rascunho → «Publicar (local)» → arquivar/restaurar, nunca apagar). Notícias: título, data, tipo, resumo, texto PT/EN, capa, atletas mencionados (só atletas existentes), fonte (https). Equipa: nome, função PT/EN, email, ordem, fotografia (ficheiro JSON).
- **Parceiros** (`src/data/partners.json`): nome, ligação, logótipo (convertido para WebP em `public/parceiros/`). Só aparecem no site os parceiros com logótipo; os 5 de demonstração continuam marcados «por substituir».
- **Definições** (`src/data/site.json`): email, telefones, WhatsApp, morada, redes sociais, slogan e descrição PT/EN. Os restantes campos do ficheiro são preservados.
- **Traduções**: relatório só de leitura do que falta em inglês (notícias, atletas, treinadores). Os textos fixos das páginas traduzem-se no Editor do website.
- **Fotografias**: biblioteca só de leitura (atletas, treinadores, equipa, notícias, emblemas, parceiros, editor visual).
- **Contactos**: os pedidos do formulário ficam no Netlify Forms; ver aqui exige ligação segura ao Netlify, que depende do início de sessão (Fase 06).
- **Highlights** (vídeos YouTube por atleta) continuam por construir.
- Testes: `tests/admin/content.spec.ts`. Nota de teste: os testes não publicam imagens em conteúdo, porque apagar depois uma imagem referenciada deixa o servidor de desenvolvimento com uma referência antiga (apagar `.astro/` resolve).

## Simplificação do editor (Fase 05.1)

- **Sem barra «Secções»**: o website é a interface. Barra superior única (logótipo, Painel, página, idioma, dispositivo, Estilos globais, Desfazer/Refazer, Guardar, Pré-visualizar, Publicar). Ordem das páginas: Início, Atletas, A agência, Serviços, Equipa, Contactos, Notícias.
- **Painel contextual**: só aparece ao clicar num elemento, junto a ele; fecha com ×, Esc ou clicando fora. «Selecionar secção» sobe do elemento à secção.
- **Etiquetas ao passar o cursor**: Editar título/texto/fotografia/logótipo/secção/botão/ligação/rede social.
- **Cabeçalho e rodapé** (`shell`): registados em `wc/core/registry.ts` (ids `shell.*`), guardados em `src/content/visual/shell.json` e aplicados em todas as páginas. O editor junta o registo `shell` ao de cada página e separa-o ao guardar/publicar. Editáveis: textos do menu e visibilidade de cada item, botão de contacto (texto, ligação, visibilidade), logótipo (posição/escala), textos e altura/padding do rodapé.
- **Rodapé compacto**: menos altura, colunas mais próximas, ícones sociais em vez de ligações de texto.
- **Redes sociais**: fonte única `src/data/social.json` (nome, link, ícone, tamanho, cor, visibilidade, espaçamento). Mesmo código (`wc/core/social.ts`) desenha cabeçalho, rodapé e «Segue-nos» no build e no editor. Ícones: biblioteca aprovada ou imagem PNG/JPEG/WebP (SVG recusado). Links: https, mailto ou tel. Guardar → rascunho (`.wc-data/data/social.json`); Publicar copia para `src/data` (e imagens para `public/social`). O campo «redes sociais» saiu das Definições.
- **Botões e ligações** registados (`links` no estado visual): janela «Editar ligação» (página do site, https, email, telefone, WhatsApp, novo separador). Páginas internas guardam-se com o endereço PT e passam ao endereço EN no idioma inglês. Registados: botão de contacto, «ver todos os atletas», «a nossa filosofia», «todas as notícias».
- **Texto em maiúsculas por CSS**: o agente guarda o texto real (não o transformado).
- **Limitações**: alterações às redes sociais não entram no histórico Desfazer (têm Cancelar e rascunho); logótipo do cabeçalho só tem posição/escala (substituir ficheiro fica para a Fase 06); lista de ligações registadas ainda não cobre todos os botões do site; Safari não testado.
