# Wealth Sports Management — relatório da evolução "clean restart"

*10 de dezembro de 2026 · ramo `enhancement/wealth-clean-restart` · nada foi publicado*

## Resumo

O site original foi recuperado e verificado. Depois, as alterações aprovadas foram aplicadas por fases, testando cada fase no browser:

1. tipografia oficial;
2. alterações de texto e contactos;
3. mapa de talentos horizontal;
4. motion design.

A estrutura, a ordem das secções, as fotografias, as cores e as páginas internas ficaram iguais ao original.

**Resultados:**

- 35 de 35 testes automáticos aprovados.
- 0 violações de acessibilidade (axe, WCAG 2 A/AA) em 10 combinações de página e largura.
- 0 erros na consola.
- 0 overflow horizontal entre 320 e 1920 px.

---

## 1. Versão estável original identificada

**A versão de 5 de novembro de 2026** (projeto Astro + Decap CMS) é a versão estável anterior ao redesign. É a que estava publicada em `wealth-sports-preview.netlify.app` até 10/12, às 14:56 UTC.

**Como foi confirmado:**

- O HTML da homepage descarregado às 12:54 UTC de 10/12, antes do redesign, coincide texto a texto com o build desta versão.
- A única diferença são os vídeos do YouTube mais recentes, que entram automaticamente em cada build.
- No Netlify existem dois deploys feitos a 10/12 pela linha de comandos:
  - `6b1abdb7…` (pré-visualização do redesign, 14:56 UTC);
  - `6b1abe53…` (publicado em produção às 14:59 UTC).
  - Nenhum dos dois tem funções nem cabeçalhos, ao contrário do site original.

**O repositório do redesign não serve como base:**

- O repositório git em `Documents/WEALTHSPORTS/site` tem um único commit, `50d0b7a`, com o título "Redesign cinematográfico V3: site Astro reconstruído".
- É uma reconstrução nova: não tem o CMS, as coleções de conteúdo, as funções Netlify nem a automação do YouTube.
- O código original não está no histórico git desse projeto, por isso não pode ser recuperado a partir dele.

## 2. Cópia de segurança do redesign

- **O redesign ficou intacto:** a pasta `Documents/WEALTHSPORTS/site` não foi tocada. Mantém o ramo `redesign/wealth-cinematic-v3`, o ramo `fix/wealth-visual-recovery` e as alterações por gravar (`package.json`, `motion.ts`, `sections.css`, `qa/`).
- Não foi usado nenhum comando git destrutivo.
- Nenhum ficheiro foi apagado.
- **Fontes e vídeos de referência:** ficam onde a Beatriz os pôs, em `WEALTHSPORTS/FONTES` e `WEALTHSPORTS/REFERÊNCIAS VIDEOS`.

**Atenção:** o deploy publicado neste momento em `wealth-sports-preview.netlify.app` é o do redesign (14:59). Não alterei o Netlify. Para voltar a pôr o original no ar é preciso autorização explícita (ver §19).

## 3. Novo ramo de desenvolvimento

**Projeto novo:** `Documents/WEALTHSPORTS/site-clean`, com repositório git próprio.

**Ramos:**

| Ramo | Conteúdo |
|---|---|
| `main` / `baseline/original-2026-11-05` | site original, sem alterações |
| `enhancement/wealth-clean-restart` | o trabalho deste relatório |

**Commits por fase:**

| Commit | Fase |
|---|---|
| `3d00ffc` | Base: site original estável |
| `89fe8e8` | Capturas de base (antes) |
| `30ca0fc` | Fase 2: tipografia |
| `9f2e43c` | Fases 3 e 4: textos, contactos e mapa de talentos |
| `706443e` | Fase 5: motion design |
| último commit | QA, testes e relatório |

## 4. Recuperação e verificação da base

Antes de qualquer alteração, a versão original:

- passou no build de produção (80 páginas);
- passou nos 25 testes Playwright existentes: overflow em 8 larguras, SEO, bilingue, formulário, modal de vídeos, menu móvel, ligações internas e redirecionamentos 301;
- foi fotografada em 6 larguras: `qa/screens/antes/`.

## 5. Tipografia

As fontes são servidas localmente em `public/fonts/` (OTF) e registadas com `@font-face` em `src/styles/typography.css`. Os tokens são `--font-display`, `--font-accent`, `--font-light` e `--font-body`. Os tokens antigos (`--head`, `--serif`, `--body`) passaram a apontar para estes, por isso todo o site muda sem reestruturar componentes.

| Fonte | Família CSS / peso | Uso |
|---|---|---|
| Albertus Nova Bold | `Albertus Nova` 700 | Todos os títulos e afirmações |
| Albertus MT Std Italic | `Albertus MT Std` 400 italic | Palavras em itálico dos títulos, "A WAY OF LIFE" |
| Albertus MT Std Light | `Albertus MT Std` 300 | Disponível (token `--font-light`), sem uso generalizado |
| Gotham Book | `Gotham` 400 | Texto, navegação, metadados |
| Gotham Bold | `Gotham` 700 | Botões, etiquetas, navegação ativa |

- **Síntese desligada:** usa-se `font-synthesis: none`, sem negrito nem itálico artificiais. O Albertus Nova e o Albertus MT Std são famílias distintas.
- **Acentos:** as cinco fontes cobrem todos os caracteres portugueses.
- **Limitação:** o Albertus MT Std (itálico e light) não tem os caracteres lituanos Č, č, ė, ų. O browser usa a fonte seguinte só para esses caracteres. Não afeta nenhum título atual.
- **Pré-carregamento:** Albertus Nova Bold e Gotham Book; `font-display: swap`.
- **Verificação:** a renderização foi confirmada no Chromium com `document.fonts`. Há um teste automático que o garante.
- **Fontes removidas:** as fontes antigas (Inter, Playfair Display via @fontsource) deixaram de ser carregadas.

## 6. Alterações na homepage

| Requisito | Estado |
|---|---|
| Hero: "CARREIRAS QUE" mais pequeno e centrado sobre "FAZEM *história.*"; Albertus Bold + Italic | ✅ verificado |
| Hero: removido "26 atletas" | ✅ verificado |
| Hero: LISBOA · PORTO · VILNIUS · SÃO PAULO · TORONTO (Gotham), sem partir nomes no telemóvel | ✅ verificado |
| Faixa: WEALTH SPORTS MANAGEMENT (Gotham) — *A WAY OF LIFE* (Albertus Italic) | ✅ verificado |
| Faixa: mais lenta, sem saltos, com pausa | ✅ verificado. A velocidade é calculada pela largura real, cerca de 38 px/s; antes era cerca de 65 px/s, e o ciclo fica entre 40 e 90 s. Pausa com botão e ao passar o rato; fica estática com "reduzir movimento". |
| "MAPA DE TALENTOS" + mapa (ver §7); removidos o texto introdutório e as fotos desta secção | ✅ verificado |
| Agência: "CADA CARREIRA," (Albertus Bold) + "*um projeto.*" (Albertus Italic) | ✅ verificado |
| Agência: os dois parágrafos aprovados, iguais, em Gotham Regular; o segundo deixou de estar em itálico | ✅ verificado |
| Serviços: sem alterações de estrutura; tipografia nova, entrada em cascata e hover | ✅ verificado |
| "VÍDEOS HIGHLIGHTS"; texto introdutório removido; galeria e vídeos iguais | ✅ verificado |
| Faixa dourada: PORTUGAL · LITUÂNIA · BRASIL · CANADÁ (EN: Lithuania, Brazil, Canada) | ✅ verificado |
| "NOTÍCIAS WEALTH"; layout, cartões, datas e links iguais | ✅ verificado |
| Instagram: igual; só uma revelação discreta das imagens | ✅ verificado |
| "PARCEIROS"; texto introdutório removido; logótipos, ordem e grelha iguais | ✅ verificado |
| "A TUA PRÓXIMA JOGADA *começa aqui.*"; removido "Falar com a agência" | ✅ verificado |
| Telefone +1 (416) 419-5984, `tel:+14164195984`: rodapé, Contactos, JSON-LD (`telephone` + `contactPoint`), descrição SEO | ✅ verificado |
| WhatsApp `https://wa.me/14164195984`: ícone SVG próprio, `aria-label` acessível, rodapé e página Contactos, sem widget flutuante | ✅ verificado. **A conta WhatsApp não foi verificada:** não confirmei que o número tem WhatsApp ativo. |

### Decisões a confirmar

1. **"história." em minúsculas itálicas.** Mantive o formato do site original e dos outros títulos ("um projeto.", "começa aqui."). Para passar a "HISTÓRIA." em maiúsculas basta mudar `heroTitle` em `src/i18n/index.ts`.
2. **"Vilnius | Lituânia"** foi acrescentado aos dados de presença (`site.json`). Por isso aparece também no rodapé e na página Contactos, para ficar coerente com o hero e a faixa dourada.
3. **Ligação abaixo do mapa.** Mudou de "Ver os 26 atletas" para "Ver todos os atletas", para não voltar a mostrar a contagem.
4. **Título da secção final.** "A TUA PRÓXIMA JOGADA" muda em todas as páginas que usam este componente, porque é o mesmo bloco. O botão "Falar com a agência" só foi removido na homepage; as páginas internas mantêm a estrutura original.
5. **Notícias.** O pedido não referia o parágrafo da secção ("Convocatórias, transferências e conquistas…"), por isso mantive-o.

## 7. Mapa de talentos

**Componente:** `src/components/TalentMap.astro` (estilos em `src/styles/enhancement.css`).

**O campo:**

- SVG com proporções reais de 105 × 68 m, em escala de 10 unidades por metro.
- Marcações: linhas laterais e de baliza, meio-campo, círculo e ponto central, grandes e pequenas áreas, marcas de penálti, meias-luas, arcos de canto e balizas.
- Superfície escura com faixas de corte discretas, sem textura de relva.
- **Setores da esquerda para a direita:** Guarda-redes (0–17,5 m), Defesas (17,5–42 m), Médios (42–73,5 m) e Avançados (73,5–105 m).
- O campo fica sempre na horizontal. Ocupa no máximo 74% da altura do ecrã e 1180 px de largura, para caber inteiro no ecrã.

**Os dados:**

- Vêm da coleção `atletas`, através do campo "Grupo" do CMS. Nada está escrito à mão.
- Entram os 26 atletas publicados: 4 guarda-redes, 7 defesas, 9 médios e 6 avançados.
- Um teste confirma que cada lista corresponde aos ficheiros de conteúdo.
- Outro teste confirma que cada grupo é coerente com a posição de cada atleta.
- Os rascunhos (`published: false`) não aparecem.

**A interação:**

- **Rato:** passar o cursor sobre um setor ilumina-o a dourado e escurece os outros três. A lista desse setor aparece por baixo, com os nomes a entrar em cascata.
- **A seleção mantém-se** até se escolher outro setor, por isso a lista não desaparece a caminho de um atleta.
- **Teclado:** cada setor é um `<button>` com `aria-pressed` e `aria-controls`. O foco ativa o setor e as setas ← → mudam de setor.
- **Toque:** no telemóvel aparecem quatro botões grandes por baixo do campo (2 × 2, ou 4 × 1 a partir de 420 px), porque as etiquetas no campo seriam demasiado pequenas.
- **Sem JavaScript:** as quatro listas ficam todas visíveis.

**A lista de cada setor:** nome em Albertus, posição e clube em Gotham, e ligação para o perfil existente.

**Dados a rever:**

- Há dois atletas com o nome "Rodrigo Freitas" (Rodrigo Ferreira Freitas e Rodrigo Gouveia Freitas). Distinguem-se pelo clube; convém decidir se o nome público deve ser diferente.
- Três atletas não têm clube e aparecem como "Sem clube": Filipe Chaby, Matteo Cimicata e Rodrigo Ferreira Freitas.

## 8. Motion design

**Referências analisadas:** extraí 16 fotogramas de cada um dos cinco vídeos e guardei as folhas de contacto em `qa/referencias/`.

- Aumifdeveloper: tipografia gigante por trás do objeto e entradas em máscara.
- Chinedigital: transições laterais e cartões em cascata.
- Enno Mark: títulos em linhas que sobem e objeto que se desloca entre secções.
- Klickpin: revelações com desfoque e escala.
- Truetwist: entradas por cortina e destaque de produto.

Aproveitei só os princípios que encaixam no site atual:

1. **Hero.** A foto revela-se em cortina, da direita no computador e de cima no telemóvel. As duas linhas do título sobem dentro de uma máscara, com 120 ms entre elas. O texto, os botões e as localizações entram em cascata. Durante o scroll, a foto tem um parallax ligeiro (no máximo cerca de 5% do ecrã).
   - É feito só com CSS e termina sempre no estado visível.
   - Não há ecrã de carregamento e a navegação está disponível desde o início.
2. **Títulos de secção.** Revelação vertical em máscara (clip-path) ao entrarem no ecrã.
3. **Imagens.**
   - Capas das notícias: máscara a subir e escala de 1,10 para 1.
   - Imagens do Instagram: cortina.
   - Miniaturas de vídeo: cortina lateral.
   - Os contentores e as proporções mantêm-se.
4. **Parallax.** Capas das notícias com ±7 px dentro de uma moldura com escala de 1,08, por isso nunca aparecem zonas vazias.
5. **Entradas coordenadas.**
   - Serviços em cascata de 60 ms.
   - Faixa dourada com os países em sequência.
   - Logótipos dos parceiros em cascata.
   - Mapa de talentos: o campo "abre" da baliza para o ataque, depois aparecem as etiquetas e os pontos.
6. **Hover.**
   - Sublinhados que se desenham e recolhem.
   - Botões com elevação de 2 px.
   - Play dos vídeos a dourado com escala de 1,1.
   - Miniaturas e capas com escala discreta.
   - Títulos dos serviços deslocam-se 10 px.
   - Logótipos dos parceiros elevam-se.
   - Setores do mapa.
7. **Faixa animada** lenta e contínua (ver §6).

**Tecnologia:** CSS (transições, keyframes, clip-path) e um IntersectionObserver que já existia. O parallax usa `requestAnimationFrame` e só mexe nos elementos visíveis.

- Não foram adicionados GSAP, Lenis, WebGL nem Three.js.
- O scroll é nativo, sem secções fixas nem scroll horizontal forçado.

**Tempos:**

| Elemento | Duração |
|---|---|
| Hover | 260 ms |
| Revelações | 700–1100 ms |
| Intervalo das cascatas | 45–70 ms |
| Curva de animação | `cubic-bezier(.22,.8,.2,1)` |

**Segurança:**

- As animações só correm com `html.motion-ok`, ou seja, JavaScript ativo e sem a preferência "reduzir movimento".
- Se o script não arrancar em 3,5 s, `html.no-motion-fallback` mostra tudo.
- Há um teste que percorre a página com movimento e confirma que nada fica escondido.

## 9. Ficheiros alterados

- **Novos:**
  - `src/styles/typography.css`, `src/styles/enhancement.css`, `src/styles/motion.css`
  - `src/components/TalentMap.astro`, `src/components/WhatsAppIcon.astro`
  - `public/fonts/*.otf` (5 ficheiros)
  - `tests/enhancement.spec.ts`
  - `qa/` (scripts de capturas, mapa, motion e axe; capturas antes e depois; referências)
  - este relatório
- **Alterados:**
  - `src/layouts/Base.astro`: fontes, CSS, classe `motion-ok` e JSON-LD.
  - `src/views/Home.astro`
  - `src/components/Marquee.astro`, `ClosingCta.astro` (prop `cta`) e `Footer.astro`
  - `src/views/Contact.astro`
  - `src/i18n/index.ts`
  - `src/data/site.json`: telefone, WhatsApp e presença.
  - `src/scripts/site.ts`: faixa, parallax e revelações.
  - `public/admin/config.yml`: novo campo WhatsApp no CMS.
  - `tests/site.spec.ts`: as expectativas da faixa e das notícias foram atualizadas.

## 10. Dependências novas

Nenhuma. Saíram `@fontsource/inter` e `@fontsource/playfair-display` dos imports; os pacotes continuam no `package.json` e podem ser removidos.

## 11. Testes no browser (Chromium/Playwright, executados)

**35 de 35 aprovados:** os 25 originais e 10 novos.

Os 10 testes novos cobrem:

- hero;
- carregamento das fontes e ausência de síntese;
- títulos e textos aprovados em PT e EN;
- faixa: duração de pelo menos 40 s, ciclo exato de 3 itens e pausa;
- mapa: horizontal a 1440/768/390/360 px, ordem dos setores, listas iguais aos dados, escurecimento, persistência, link para o perfil;
- mapa por teclado e por toque (iPhone 13);
- coerência entre grupo e posição;
- telefone e WhatsApp em todo o site;
- "reduzir movimento": tudo visível, faixa estática;
- com movimento: nada fica escondido após scroll, sem erros na consola, voltar atrás no histórico funciona.

**Acessibilidade:** axe WCAG 2 A/AA, com 0 violações em `/`, `/en/`, `/contactos/`, `/atletas/` e um perfil, a 1440 e 390 px, com um setor do mapa ativo.

**Verificado visualmente nas capturas:**

- hero (fotogramas da animação aos 150, 450, 800 e 1600 ms);
- todas as secções da homepage a 1440 e 390 px;
- mapa antes e depois da interação, a 1440 e 390 px;
- páginas internas: Sobre, Serviços, Equipa, Notícias, artigo, perfil, Contactos e Privacidade.

**Não testado:**

- Safari ou Firefox reais;
- um iPhone físico (só a emulação do Chromium);
- leitores de ecrã reais.

## 12. Validação em computador e telemóvel

**Larguras:** 360, 390, 768, 1024, 1440 e 1920 px em `/`, `/en/`, `/atletas/` e `/contactos/`; 1440 e 390 px nas páginas internas. Sem overflow horizontal em nenhuma.

**Comparação com a base:** a mesma ordem e o mesmo número de secções:

1. hero
2. faixa
3. talentos
4. agência
5. vídeos
6. serviços
7. faixa dourada
8. notícias
9. Instagram
10. parceiros
11. redes sociais
12. fecho
13. rodapé

## 13. Build de produção

`npm run build`: 80 páginas, sem erros nem avisos de compilação.

## 14. Limitações

- **Publicação:** o deploy ativo em `wealth-sports-preview.netlify.app` é o redesign de 10/12 (ver §2).
- **Vídeos:** o canal YouTube é lido no build, por isso a lista de vídeos muda sozinha.
- **WhatsApp:** o número não foi confirmado como conta ativa.
- **Caracteres lituanos:** Č, č, ė, ų usam a fonte seguinte quando aparecem em Albertus MT Std.

## 15. Gotham Regular

**Disponível.** No Gotham da Hoefler & Co., o peso Regular chama-se **Gotham Book** (peso 400, subfamília "Regular"). Estava na pasta `FONTES` e está em uso. Não foi preciso fonte alternativa.

## 16. Licenças das fontes (importante antes de publicar)

| Fonte | Metadados |
|---|---|
| Gotham Book/Bold | A licença incluída diz que a fonte não pode ser alojada ("host it from any location") sem o acordo da Hoefler & Co. |
| Albertus MT Std (Adobe/Monotype) | `fsType 4`: incorporação restrita a pré-visualização e impressão |
| Albertus Nova (Monotype) | Sem informação de licença web nos metadados |

- **Não converti para WOFF2.**
- **Não publiquei nada.**
- **Antes de pôr o site online com estas fontes** é preciso confirmar com a Wealth que tem licenças **web** para:
  - Gotham: Hoefler & Co. / Monotype, Webfonts;
  - Albertus Nova e Albertus MT Std: Monotype, Web.
- Se houver licença, convém converter para WOFF2, porque são ficheiros mais leves.

## 17. Capturas antes e depois

| Pasta | Conteúdo |
|---|---|
| `qa/screens/antes/` | Base original: `home`, `en`, `atletas`, `contactos` × 360–1920 px |
| `qa/screens/depois/` | As mesmas páginas, mais as internas a 1440 e 390 px |
| `qa/referencias/` | Folhas de contacto dos 5 vídeos de referência |

Estas pastas não entram no build: não estão em `public/` nem em `src/`.

## 18. Pré-visualização local

```bash
cd ~/Documents/WEALTHSPORTS/site-clean
git checkout enhancement/wealth-clean-restart
npm install
npm run dev          # http://localhost:4321
# ou, igual a produção:
npm run build && npm run preview
npm test             # 35 testes (Playwright)
```

## 19. Nova pré-visualização no Netlify (só depois de aprovação)

1. Confirmar as licenças web das fontes (§16).
2. Num deploy de rascunho, com URL própria e sem tocar no site publicado:

   ```bash
   npx netlify deploy --site 7a0a0ed9-c65a-4a92-8344-7104d52960bd --dir dist
   ```

3. Validar a pré-visualização.
4. Para publicar em `wealth-sports-preview.netlify.app`:

   ```bash
   npx netlify deploy --prod --site 7a0a0ed9-c65a-4a92-8344-7104d52960bd --dir dist --functions netlify/functions
   ```

   Esta publicação substitui o redesign de 10/12. As funções têm de ir no deploy, porque a sincronização do YouTube depende delas.


---

# Adenda — Refinamento "Clean Football Editorial" (10 dez 2026, ramo `refine/clean-football-editorial`)

Aplicado sobre a versão acima, com a mesma arquitetura e a mesma ordem de secções.

## Hero
- **Título em duas linhas, alinhado à esquerda:** "CARREIRAS QUE" em Albertus Nova Bold e "FAZEM HISTÓRIA" em Albertus MT Std Italic. Ficou mais pequeno do que na versão anterior.
- **Frase de apoio:** mais pequena, alinhada com o título e numa só linha a partir de 1200 px. Abaixo disso quebra naturalmente. O texto foi encurtado para "Gerimos talentos, impulsionamos carreiras. Estratégia, proximidade e visão de longo prazo."
- **Botões removidos:** "Conhecer os atletas" e "Descobrir a Wealth".
- **Fotografia sem corte visível:**
  - máscara dupla em gradiente: horizontal, com 4 paragens até transparente, e vertical, com esbatimento em cima e em baixo;
  - fotografia mais larga (57vw, até 1120 px);
  - camada escura mais suave.
- **Acentos:** as maiúsculas acentuadas ("Ó") deixaram de ser cortadas pela máscara da animação.

## Mapa de talentos
- **Fotografias reais dos atletas** em cartões editoriais 4:5, com posição, nome e clube, e ligação ao perfil.
  - Grelha de 5 / 4 / 3 / 2 colunas, conforme a largura do ecrã.
  - Os cartões entram em cascata com máscara.
  - A fotografia reage ao cursor alguns píxeis e o fio dourado desenha-se no hover.
- **Título da lista:** posição em Albertus Italic e número de atletas.
- **Etiquetas do campo** sem caixa: texto com fio dourado que cresce no setor ativo.
- **As linhas do campo desenham-se** quando a secção entra no ecrã.
- **Primeiro setor automático:** quando a secção aparece, mostra-se o primeiro setor (Guarda-redes), para a zona de atletas nunca ficar vazia. A indicação "Escolha uma posição no campo…" mantém-se até haver interação.
- **Telemóvel:** separadores limpos por baixo do campo, sem caixas.

## Restantes secções
- **Agência:**
  - texto reescrito em PT e EN, com o mesmo sentido;
  - primeiro parágrafo em destaque, segundo mais discreto;
  - coluna mais estreita e justificada no computador.
- **Serviços:** linhas mais arejadas, fio dourado no hover, descrições mais legíveis, sem "/ 06".
- **Vídeos:** sem caixas. Miniatura com contorno fino que fica dourado no hover; metadados reduzidos a data e atleta.
- **Notícias:**
  - cartões mais limpos e títulos mais contidos;
  - o título fica dourado no hover;
  - texto da secção encurtado.
- **Parceiros:** sem a grelha em caixas; só separadores finos entre os logótipos.
- **Redes sociais:** ligações sublinhadas em vez de botões em caixa.
- **Fecho:** "A TUA PRÓXIMA JOGADA *começa aqui.*" com o e-mail, o telefone +1 (416) 419-5984 e o WhatsApp ao lado.
- **Texto corrido justificado** (com hifenização) a partir de 1024 px na agência, na biografia dos perfis e nas páginas de texto. No telemóvel fica alinhado à esquerda.

## Motion
- **Tipografia cinética:** os títulos de secção entram palavra a palavra, dentro de máscaras.
- Mantêm-se:
  - progressive enhancement;
  - "reduzir movimento" sem animações;
  - o mecanismo de segurança que mostra tudo se o script falhar.
- Não foi preciso GSAP.

## Validação
- **Testes:** 35 de 35 aprovados. Os testes do hero, do mapa (fotografias, nomes, ligações) e do fecho foram atualizados para o novo pedido.
- **Acessibilidade (axe):** 0 violações em 10 combinações de página e largura.
- **Capturas** revistas a 390, 768, 1024, 1440 e 1920 px, sem overflow horizontal.

## Adenda 2 — Refinamento de secções (tipografia e mapa de talentos)

Ramo `refine/section-typography`. Testes: 35/35; axe WCAG A/AA sem violações (10 combinações); sem overflow de 360 a 1920 px.

- **Hierarquia tipográfica:** Albertus apenas nos grandes títulos de secção. Títulos de serviços, cartões de notícias, nomes de atletas e restantes títulos de cartões passam a Gotham Bold.
- **Títulos de secção reduzidos** (MAPA DE TALENTOS, VÍDEOS HIGHLIGHTS, TUDO O QUE UMA CARREIRA PRECISA., NOTÍCIAS WEALTH, PARCEIROS): de ~77 px para ~43 px em 1440 px.
- **Texto removido:** parágrafo à direita dos títulos de Serviços e de Notícias.
- **Mapa de talentos:** campo mais pequeno à esquerda (fixo ao fazer scroll), sem pontos nem marcas de penálti; nomes das posições na vertical, centrados em cada zona; atletas com fotografia à direita do campo (3–4 colunas); no telemóvel, campo horizontal e cartões por baixo, com toque nas zonas.
