# Wealth Sports — Atualização do plantel, Mapa de Talentos e perfis

Ramo `feature/roster-profiles`. **Nada foi publicado** (nem wealth-sports-preview nem wealthsports.pt). Verificado = confirmado na folha "JOGADORES WEALTH" ou indicado por ti no pedido. Não confirmado = ainda por validar.

## 0. Atualização (zerozero lido pelo browser)
Depois de indicares que as posições estavam nos links, abri os 4 links do zerozero no browser do teu computador. Dados verificados: **Vítor Pisco** (Médio, Portugal, ÍBV, 08/06/1996, 180 cm) já está publicado; **Tiago Madeira** (Portugal, 23/05/2001, 175 cm, Juventude SC); **Guilherme Desembargador** (Portugal, 28/05/2004, 183 cm, clube Serpa); **António Oliveira** (Portugal, Machico). O zerozero indica posições genéricas (Avançado/Médio): mantive as tuas correções (Madeira Médio Ofensivo, Desembargador Extremo Esquerdo). Pé preferido não preenchido (a página não o deixa claro). Transfermarkt (Domantas) continua bloqueado. Foto de estádio: a que enviaste.

## 1. Fontes que não consegui abrir
- zerozero.pt (Vítor Pisco, Tiago Madeira, Desembargador, António Oliveira) e transfermarkt.pt (Domantas Valantinas): todos bloqueados à leitura. Não usei nenhum outro método para os contornar.
- Consequência: **datas de nascimento, países, alturas, pés, carreiras e grafias oficiais destes 5 não estão confirmados** e não foram preenchidos. Só os links de referência ficaram nos perfis.

## 2. Plantel (fonte: folha + as tuas instruções)
- **Removido:** Vicente Gomes. Registo guardado em `src/content/_arquivo/vicente-gomes.md` (recuperável); redirect 301 dos URLs PT, EN e antigo para o diretório (`src/data/retirados.json` → `_redirects`). Vicente Branco não foi tocado. Os redirects só atuam no Netlify (confirmado no `dist/_redirects`; o preview local devolve 404).
- **Adicionados:** Tiago Madeira (Juventude SC, Campeonato de Portugal), Guilherme Desembargador (clube por confirmar), Domantas Valantinas (Vilnius Academy, conforme a folha), Vítor Pisco (**ainda não publicado**, ver §8).
- **Treinador:** António Oliveira (coleção própria `treinadores`, clube AD Machico conforme a folha).
- **Correções de posição aplicadas** (PT, EN, grupo do mapa, filtros, cartões, pitch tático): Anton Fisun, Tiago Madeira, Fábio Cruz, Jota Garcês, Kristupas Liutvinas, Rafael Moreira, Domantas, Desembargador, e Rodrigo Freitas. Teste automático por atleta.
- **Rodrigo Freitas (ex-Marítimo):** identificado como `rodrigo-ferreira-freitas` (a biografia diz formado no Marítimo, sem clube, e a folha lista um "S/Clube"). O outro (`rodrigo-gouveia-freitas`, AD Machico) manteve Médio Ofensivo.
- **Divergências folha ↔ site (nada apagado):**
  - João Varudo: folha "s/ clube", site "Sintrense" (continua não publicado).
  - Rui Batalha: folha "Lusitano Évora", site "Lusitano GC" (parece ser o mesmo clube, não alterei).
  - Hugo Alves, Lucas Landsmann e Duarte Henriques/Wesley/Matias/Bianca: não publicados (os dois primeiros nem constam da folha).
  - "Welsey" Santana na folha vs "Wesley" no site.

## 3. Dados centralizados (sem duplicados)
`src/data/positions.ts` (PT, EN, grupo, coordenadas), `countries.ts` (ISO, nomes PT/EN, bandeira SVG), `clubs.ts` (nome + escalão + emblema), `retirados.json`. O grupo do mapa deriva sempre da posição. Campo antigo "nacionalidade" substituído por `countries` (códigos ISO; vários permitidos). Países por extenso: Portugal, Lituânia, Brasil, Canadá, Ucrânia (EN: Lithuania, Brazil, Canada, Ukraine). Bandeiras SVG locais para PT, LT, BR, UA, CA; não inferi país a partir do clube (Domantas, Pisco e Desembargador ficam sem país).

## 4. Diretório
Título à escala dos títulos de secção; imagem de bancada no topo com esbatimento; sem "26"; sem parágrafo; separador **TREINADORES** com o mesmo desenho; cartões sem etiquetas de canto (posição e país/clube por baixo da foto).

## 5. Mapa de Talentos
Área técnica (banco de suplentes) fora do campo; ao passar/tocar/focar ou usar as setas, realça a dourado, escurece os 4 setores e mostra António Oliveira (foto, nome, função, clube, ligação) à direita. Foco por atleta (`focus` / object-position) e cortes ancorados ao topo para não cortar cabeças.

## 6. Template de perfil (atletas e treinadores)
Nome com tamanho único; sem linha de metadados; só "VER HIGHLIGHT" (omitido sem vídeos); barra de info com mini-campo SVG da posição, clube em 2 linhas, país com bandeira SVG; "PERCURSO e números." com o mesmo tamanho; "VÍDEOS HIGHLIGHTS" sem parágrafo (secção omitida se vazia); "NOTÍCIAS" (omitida se vazia). Removidos "MAIS TALENTO WEALTH", "CONHEÇA TODO O PLANTEL" e o CTA final (só nos perfis). Treinador: função em vez de posição, sem pé/altura/vídeos.

## 7. Fotografias
Pasta do Drive só em leitura. Guardadas em WebP em `src/assets/uploads`: Vítor Pisco (1 foto), Tiago Madeira, Guilherme Desembargador, António Oliveira (1 foto cada, escolhidas pela pasta com o nome do atleta). Para os restantes atletas mantive as fotos atuais; **não refiz a correspondência das ~200 imagens do Drive** (nomes genéricos de WhatsApp). Domantas não tem pasta no Drive: fica com o marcador "W". A foto do Tiago Madeira é um recorte de jogo (camisola "T. Madeira 19"); a do Desembargador identifica-se só pela pasta.
- **Emblemas de clubes:** não há emblemas oficiais no repositório nem autorização para os obter, por isso mostra-se só o nome (nada inventado). Basta pôr `src/assets/clubs/<nome-do-clube>.svg|png` para aparecerem.
- **Foto de estádio:** não existe uma foto de estádio dedicada no repositório; usei a bancada da foto de Fábio Cruz em jogo, recortada e esbatida.

## 8. Por confirmar / decisões tuas
1. ~~Vítor Pisco~~ resolvido via zerozero (ver §0).
2. Países, datas, alturas e carreiras dos 5 novos (fontes bloqueadas).
3. Foto de Domantas; fotos mais frontais para Madeira e Desembargador.
4. Nomes públicos distintos para os dois "Rodrigo Freitas".
5. Emblemas oficiais dos clubes.

## 9. Validação
- `astro build`: 86 páginas, sem erros.
- Playwright: **60/60 testes passaram** na execução completa final (inclui os novos `tests/roster.spec.ts`).
- axe: 0 violações em 7 páginas × 1440 e 390 px.
- Browser real (Chromium): diretório, perfis (Anton Fisun, Tiago Madeira, António Oliveira PT/EN), mapa com área técnica por rato, toque e teclado, sem overflow nem erros de consola. Tablet: diretório e perfil a 768 px sem overflow (captura, não revi todos os ecrãs um a um).
- Não testei: 360/1024/1920 px em todas as páginas.

## 10. Ficheiros principais
`src/data/*`, `src/content.config.ts`, `src/content/{atletas,treinadores,_arquivo}`, `src/views/{Athlete,Athletes,Home}.astro`, `src/components/{TalentMap,AthleteCard,CoachCard,PitchMini,Flag,ClubTag,PageHero}.astro`, `src/styles/{system,refine}.css`, `src/i18n/index.ts`, `astro.config.mjs`, `public/admin/config.yml`, `src/pages/{treinadores,en/coaches}`, `tests/*`.
