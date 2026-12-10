# Inventário de conteúdos e migração — wealthsports.pt → novo site

Auditoria feita a 3 nov 2026 ao site WordPress atual (WordPress 7.1 + Elementor + JetEngine). As páginas internas estavam acessíveis; a REST API do WordPress está fechada (401), por isso os conteúdos foram recolhidos das páginas públicas e do sitemap `wp-sitemap.xml`.

**Legenda:** ✅ confirmado (publicado pelo cliente no site atual) · ⚠️ pendente de validação/ficheiros · ⛔ não migrado / excluído

## 1. Estrutura de URLs e redirecionamentos 301

| URL antigo | Novo URL | Estado |
|---|---|---|
| `/` | `/` | ✅ |
| `/sobre/` | `/sobre/` | ✅ |
| `/agentes/` | `/equipa/` | ✅ 301 |
| `/atletas/` | `/atletas/` | ✅ |
| `/atleta/<nome-completo>/` (30) | `/atletas/<nome-curto>/` | ✅ 301 gerado automaticamente a partir do campo `legacyUrl` |
| `/noticias/` | `/noticias/` | ✅ (estava vazia no site atual) |
| `/contactos/` | `/contactos/` | ✅ |
| `/politica-privacidade/` | `/privacidade/` | ✅ 301 |
| `/politica-de-cookies/` | `/cookies/` | ✅ 301 |
| `/404-2/` | `/` | ✅ 301 |
| `/wp-admin/*`, `/wp-login.php` | `/admin/` | 302 |

O ficheiro `dist/_redirects` é gerado em cada build (ver `astro.config.mjs`).

## 2. Atletas (30 perfis no WordPress → 29 publicados)

Todos os dados (nome, posição, clube, competição, nacionalidade, data de nascimento, altura, pé, biografia, fotografia, links Transfermarkt/zerozero) foram migrados do perfil público de cada atleta. Todos ficam com estado editorial **"A validar"** no CMS até a Wealth confirmar.

| Atleta | Slug | Clube (site atual) | Biografia | Vídeos | Estado |
|---|---|---|---|---|---|
| Anton Fisun | `anton-fisun` | SC Farense S19 | ✅ | 0 | A validar |
| Antônio Germano | `antonio-germano` | Flamengo S20 | ✅ | 1 | A validar |
| Arnas Voitinovičius | `arnas-voitinovicius` | SL Benfica B | ✅ | 0 | A validar |
| Artiom Šankin | `artiom-sankin` | Riteriai FK | ⚠️ em falta | 0 | A validar |
| Benny Silva | `benny-silva` | Siauliai FA | ✅ | 1 | A validar |
| Camila Bastos | `camila-bastos` | Torreense Sub19 | ⚠️ em falta | 0 | A validar |
| Diogo Castro | `diogo-castro` | AD Machico | ✅ | 0 | A validar |
| Duarte Henriques | `duarte-henriques` | Atlético CP | ✅ | 2 | A validar |
| Fábio Amaral | `fabio-amaral` | Estrela da Amadora Sub 23 | ⚠️ em falta | 1 | A validar |
| Fábio Cruz | `fabio-cruz` | SC Covilhã | ✅ | 1 | A validar |
| Filipe Chaby | `filipe-chaby` | — | ✅ | 2 | A validar |
| Guilherme Alves | `guilherme-alves` | Sporting Sub17 | ✅ | 0 | A validar |
| Hugo Alves | `hugo-alves` | Becamex HCMC | ✅ | 0 | A validar |
| João Varudo | `joao-varudo` | Sintrense | ✅ | 1 | ⛔ removido no WP (não publicado) |
| Jota Garcês | `jota-garces` | CD Nacional | ✅ | 1 | A validar |
| Kristupas Liutvinas | `kristupas-liutvinas` | — | ⚠️ em falta | 0 | A validar |
| Lucas Landsmann | `lucas-landsmann` | GD Torre Moncorvo | ✅ | 1 | A validar |
| Marlon Júnior | `marlon-junior` | Portimonense | ⚠️ em falta | 2 | A validar |
| Matteo Cimicata | `matteo-cimicata` | Torreense Sub16 | ⚠️ em falta | 0 | A validar |
| Miguel Patrício | `miguel-patricio` | Rio Ave FC Sub19 | ✅ | 1 | A validar |
| Nojus Stankevicius | `nojus-stankevicius` | Siauliai FA | ⚠️ em falta | 0 | A validar |
| Rafael Moreira | `rafael-moreira` | Mafra | ✅ | 0 | A validar |
| Rodrigo Coutinho | `rodrigo-coutinho` | Naval 1893 | ✅ | 1 | A validar |
| Rodrigo Freitas | `rodrigo-ferreira-freitas` | Marítimo S19 | ✅ | 0 | A validar |
| Rodrigo Freitas | `rodrigo-gouveia-freitas` | União de Leiria Sub23 | ✅ | 1 | A validar |
| Rui Batalha | `rui-batalha` | Siauliai FA | ⚠️ em falta | 2 | A validar |
| Tiago Luís | `tiago-luis` | S. C. Beira-Mar | ✅ | 2 | A validar |
| Vicente Branco | `vicente-branco` | Belenenses B Sub17 | ⚠️ em falta | 1 | A validar |
| Vicente Gomes | `vicente-gomes` | Estrela da Amadora Sub17 | ✅ | 0 | A validar |
| Vítor São Bento | `vitor-sao-bento` | Leça FC | ✅ | 1 | A validar |

**Pontos a validar com o cliente:**
- ⚠️ **Plantel atual** — confirmar se todos os 29 atletas continuam representados e se há novos.
- ⚠️ **Sem clube** no site atual: Filipe Chaby, Kristupas Liutvinas (o campo estava vazio).
- ⚠️ **Sem biografia** no site atual: Artiom Šankin, Camila Bastos, Fábio Amaral, Kristupas Liutvinas, Marlon Júnior, Matteo Cimicata, Nojus Stankevičius, Rui Batalha, Vicente Branco → mostra "Biografia em atualização".
- ⚠️ **Biografias desatualizadas** — várias mencionam idades/épocas antigas (ex.: "jovem de 17 anos", "época 2024/25"). Rever textos.
- ⚠️ **Antônio Germano** — altura em branco no WP.
- ⚠️ **Dois "Rodrigo Freitas"** distintos (slugs `rodrigo-ferreira-freitas` e `rodrigo-gouveia-freitas`).
- ⛔ **João Varudo** — o perfil está no lixo do WordPress (`__trashed`). Migrado como **não publicado**; o URL antigo redireciona para `/atletas/`.
- ⚠️ **Menores de idade** — vários atletas são Sub-16/Sub-17. Confirmar que existe autorização dos encarregados de educação para fotografia e data de nascimento públicas.
- ⚠️ **Direitos das fotografias** — as fotos vêm do site atual; confirmar autoria/autorização (algumas são de clubes).

## 3. Highlights (vídeos)

- ✅ **21 vídeos do canal oficial YouTube @WealthsportsPT** associados a 16 atletas (20 visíveis — 1 pertence ao João Varudo, não publicado) (os links que já estavam nos perfis + os vídeos "Best of" mais recentes do canal). Reproduzidos via `youtube-nocookie.com`, só ao clicar.
- ✅/⚠️ **Miguel Patrício — golo vs Académico de Viseu (VSPORTS)**, vindo do protótipo; confirmar que o embed VSPORTS é autorizado para uso no site.
- ⛔ **Hugo Alves** — o vídeo ligado no site atual (`youtu.be/cenGsQdN3AU`) está indisponível/privado. Não migrado.
- ⚠️ Categorias Golos, Assistências, Entrevistas, Seleção estão preparadas mas só aparecem quando houver vídeos.

## 4. Equipa

| Nome | Cargo | Foto | Estado |
|---|---|---|---|
| Pedro Maia | CEO | ✅ | ✅ |
| Ricardo Unas | Agente FIFA | ✅ | ✅ |
| Bruno Almeida | Agente FIFA | ✅ | ✅ |
| Diogo Coelho | Sports Manager | ✅ | ✅ |

- ⛔ O cartão de Ricardo Unas no site atual tinha telefone/e-mail **de template** (`+1 (234) 567-879`, `info@example.com`) — não migrados.
- ⛔ "Diogo Silva", que estava no protótipo, não aparece no site atual — removido.
- ⚠️ E-mails individuais por agente: campo opcional no CMS, por preencher.

## 5. Textos institucionais

- ✅ Homepage, Sobre, Serviços (6 serviços), "O nosso trabalho", "A nossa proposta", mensagem do CEO e assinatura — textos oficiais do site atual (com pequenas correções ortográficas: "activa" → "ativa", "objectivos" → "objetivos").
- ⛔ **Contadores da página Sobre** ("+ Experiência no mercado", "+ Atletas agenciados"…) estavam a **0** no site atual (números não configurados). Não migrados até a Wealth fornecer valores reais.
- ⚠️ Ano de fundação: o protótipo dizia "EST. 2020" sem fonte — removido.

## 6. Contactos e dados legais

- ✅ WEALTH SPORTS MANAGEMENT, LDA · NIF 516081942 · Praça 25 de Abril 66, 1.º Esq., 2460-018 Alcobaça
- ✅ (+351) 962 802 138 · info@wealthsports.pt
- ✅ Presença: Lisboa · Porto (Portugal), São Paulo (Brasil), Toronto (Canadá)
- ✅ Instagram, YouTube, Facebook; LinkedIn (do protótipo, ⚠️ confirmar); Transfermarkt da agência.
- ✅ Política de Privacidade (23 jun 2025) e Política de Cookies migradas **sem alterações**.
- ⚠️ **Revisão legal necessária:** a Política de Cookies refere Google Analytics e "consentimento ao continuar a navegar" (consentimento implícito não é válido no RGPD). O novo site **não usa cookies analíticos nem de marketing**; recomenda-se atualizar o texto. A Política de Privacidade deve mencionar o Netlify (alojamento e formulários) como subcontratante.

## 7. Parceiros

- ⚠️ **Copiados tal como estão no site atual** (pedido da Beatriz): 5 logótipos — FLATY, THEDOORS, My House, Property, HumanShelter — em `public/parceiros/`, visíveis na homepage na secção "Os nossos parceiros".
- ⚠️ **Atenção:** são logótipos de template (imobiliárias fictícias, com "tagline here"), não parceiros reais da Wealth. No CMS estão marcados como *Logótipo provisório — substituir*. **Recomenda-se substituí-los pelos parceiros oficiais antes de publicar** em wealthsports.pt.

## 8. Notícias

- O site atual não tem notícias publicadas ("No Content Available").
- ✅ 1 notícia migrada do protótipo: "Miguel Patrício estreia-se a marcar na Primeira Liga" (fonte: A Bola) — ⚠️ validar.

## 8b. Identidade visual (copiada do site atual)

- ✅ **Cores (Elementor global):** preto `#050706` (primária), bronze `#A07E54` (secundária), bronze escuro `#88643D` (acento), cinza claro `#F4F4F4`, texto `#7A7A7A`, `#222`, branco.
- ✅ **Tipografia:** Inter (títulos semibold em caixa alta + texto 300/400) e Playfair Display itálico (destaques). Servidas localmente (licença OFL).
- ✅ **Logótipo:** monograma W + "WEALTH / SPORTS MANAGEMENT" (versões bronze/marfim/preto geradas a partir do PNG oficial) e favicon.
- ✅ **Padrão "pixel" em degrau** (overlays do site atual) aplicado no fundo dos heros, perfis e rodapé.
- ✅ **Imagens de fundo do site atual:** galeria `gal_001`–`gal_010` no slideshow do hero da homepage (como no site atual), `gal_011` no fundo dos perfis de atleta, `img_006` (Atletas), `gal_004` (Sobre), `gal_006` (Equipa), `gal_007` (Contactos); `gal_009`, `gal_005`, `gal_008` em Serviços, Notícias e 404 (páginas sem imagem própria). Também copiadas `img_007` e as fotos `arnas_opt`, `duarte_opt`.
- ⚠️ As imagens `gal_*` / `img_*` são fotografia de banco de imagens: confirmar que a licença foi adquirida pelo cliente (e não apenas incluída no template).
- ⛔ Não copiadas: `illuminated-house-at-night.jpg` (404) e `contemporary-design-living-houses…jpg` (Notícias) — fotos de casas/imobiliário do template, sem relação com a agência. Disponíveis se o cliente as quiser.
- ⛔ Contadores "0+" da página Sobre continuam por preencher (sem valores reais no site).

## 9. Conteúdo de demonstração removido

- Ilustrações SVG genéricas de jogadores → substituídas por fotografias reais.
- Notícias "placeholder" (convocatórias/transferências) → removidas.
- Newsletter por mailto → substituída por ligações para as redes sociais (newsletter só com serviço + double opt-in, se aprovada).
- Avisos "conceito de website / dados demonstrativos" → removidos (não há dados fictícios).

## 10. Ficheiros pedidos ao cliente

1. Confirmação do plantel atual (lista de atletas aprovados) e dados de clube em falta.
2. Biografias em falta/atualizadas.
3. Fotografias em alta resolução com autorização (idealmente 4:5, ≥1600 px) e autorização parental para menores.
4. Lista de vídeos oficiais adicionais (golos, entrevistas, seleção) e autorização do embed VSPORTS.
5. Logótipos de parceiros oficiais (SVG/PNG transparente) para substituir os 5 provisórios.
10. Confirmação da licença das fotografias de banco de imagens (galeria).
6. Valores reais para os contadores (anos de experiência, atletas, clubes, transferências).
7. Logótipo em vetor (SVG) — o atual foi extraído de um PNG.
8. Textos legais revistos (privacidade + cookies).
9. Endereço oficial que deve receber os pedidos do formulário (assumido info@wealthsports.pt).


## 11. Alterações de 3 nov 2026 (pedido da Beatriz)

- ⛔ **Removidos do site** (ficam no CMS como *não publicados*, podem voltar a ser ativados): Duarte Henriques, Hugo Alves, Lucas Landsmann (atletas) e Bruno Almeida (equipa). Os URLs antigos do WordPress destes atletas redirecionam para a lista de atletas. Tiago Luís passou para "Em destaque" no lugar de Duarte Henriques.
- ✅ Faixa animada da homepage: **"Wealth Sports Management | A Way Of Life"**.
- ✅ Notícias: título **"THE LATEST news."** (homepage e página de notícias).
- ✅ Removidos todos os subtítulos/sobretítulos (ex.: "01 / Talento em destaque", "THE WEALTH ROSTER", "WEALTH / ATHLETE PROFILE").
- ✅ Ícones de Instagram, YouTube, Facebook e LinkedIn na barra superior (direita) e no menu móvel.
- ✅ **Site bilingue**: português (/) e inglês (/en/), com seletor PT/EN, `hreflang`, URLs em inglês (/en/athletes/, /en/about/, …), biografias, serviços, textos institucionais, notícias e políticas traduzidas. As políticas legais em inglês indicam que prevalece a versão portuguesa. ⚠️ Rever as traduções com o cliente.
- ✅ **Fotos fictícias substituídas por fotos reais**: as imagens de banco (galeria `gal_*`, `img_*`, aspeto de composição/IA) foram retiradas e substituídas por 9 fotografias reais de estádios portugueses (Dragão, Luz, Alvalade, Braga, Bessa, Aveiro, Algarve) do Wikimedia Commons, com licenças Creative Commons. Os créditos obrigatórios estão na página **/creditos/** (ligada no rodapé). As fotografias dos atletas e da equipa já eram reais (site atual).
- ⚠️ As fotos mostram estádios de clubes (com publicidade e cores dos clubes). Se o cliente preferir imagens neutras ou próprias (jogos dos seus atletas), substituir pelo CMS.

## 12. Fotografias do Instagram @wealth_sports (3 nov 2026)

- ✅ Recolhidas as 8 publicações de imagem visíveis publicamente no Instagram oficial (out. 2026), na resolução máxima disponível (1350×1688 e 1500×2000 px). As 2 publicações de vídeo e as anteriores (só visíveis com sessão iniciada) não foram incluídas.
- ✅ Nova secção **@wealth_sports instagram.** na homepage (grelha de 8 imagens com ligação a cada publicação), editável no CMS em *Textos e definições → Instagram*.
- ✅ Fotos de jogo reais: Rodrigo Freitas (AD Machico) na página Sobre e como capa de notícia; Tiago Luís (Juventude SC) como capa de notícia.
- ✅ 2 notícias novas a partir das publicações: "Regresso em grande: Rodrigo Freitas decisivo no triunfo do AD Machico" e "Dia de estreia a marcar: Tiago Luís faz o primeiro golo pelo Juventude SC" (PT/EN, fonte: Instagram).
- ⚠️ O Instagram indica que **Tiago Luís joga agora no Juventude SC (Évora)** e **Vicente Branco no Casa Pia AC**, **Matteo Cimicata foi transferido para o GDRC Ponterrolense** — os perfis no site ainda mostram os clubes do site antigo. Confirmar e atualizar no CMS.

## 13. Fotografias da agência em vez de estádios (3 nov 2026)

- ✅ **Removidas todas as fotos de estádios** (Wikimedia Commons) e a página de créditos fotográficos.
- ✅ Todas as imagens do site são agora **fotografias da própria agência**: fotos de jogo dos atletas Wealth (site atual e Instagram oficial @wealth_sports / @wealth_sports.baltics).
- Seleção usada (em `src/assets/uploads/agencia/`):
  - Homepage (slideshow): Marlon Júnior, Rodrigo Freitas (AD Machico), Kristupas Liutvinas (SL Benfica), Jota Garcês, Tiago Luís (Juventude SC), Fábio Amaral.
  - Atletas: Kristupas Liutvinas · Sobre: Arnas Voitinovičius na baliza · Serviços: Fábio Cruz · Equipa: Jota Garcês · Notícias: Tiago Luís · Contactos: Antônio Germano · 404: Diogo Castro.
- ⚠️ As fotos de jogo do Instagram e do site têm no máximo 1350–1600 px; para ecrãs grandes ficariam ainda melhores com os ficheiros originais do fotógrafo (pedir ao cliente).
- ⚠️ O Instagram Baltics indica a transferência de **Kristupas Liutvinas para o SL Benfica** (jul. 2026); o perfil ainda não tem clube — confirmar.

## 14. Revisão de idiomas (3 nov 2026)

- ✅ **Versão PT 100% em português**: todos os títulos que estavam em inglês foram traduzidos ("ALÉM DO jogo.", "A PRÓXIMA GERAÇÃO.", "O TALENTO PRECISA DE visão.", "ÚLTIMOS vídeos.", "MAIS DO QUE REPRESENTAÇÃO.", "ÚLTIMAS notícias.", "VAMOS avançar.", "OS NOSSOS atletas.", "O perfil.", "MELHORES momentos.", "NAS NOTÍCIAS.", "OUTROS ATLETAS.", "CONHECE O PLANTEL.", "A NOSSA equipa.", "AS PESSOAS PRIMEIRO.", "FALA connosco.", "VAMOS FALAR DE FUTEBOL.", "MENSAGEM recebida.", "PÁGINA NÃO encontrada.", "POLÍTICA DE privacidade/cookies.", "ALÉM DO RELVADO.", "WEALTH, um modo de vida."); "highlights" → "vídeos"/"melhores momentos".
- ✅ **Versão EN sem termos em português**: escalões nos clubes (Sub19/S19 → U19), cidades (Lisboa → Lisbon), país da morada, página 404 em inglês (/en/404/).
- Mantidos em ambas as línguas (nomes próprios): a frase da faixa "Wealth Sports Management | A Way Of Life", nomes de clubes, competições oficiais (ex.: Campeonato de Portugal, Liga 3) e títulos dos vídeos do YouTube ("BEST OF | …").
- ✅ Novo teste automático que falha se aparecer inglês nos títulos/botões da versão PT ou português na versão EN.

## 15. Logótipo do Instagram (5 nov 2026)

- ✅ Logótipo do site substituído pela versão do perfil de Instagram @wealth_sports: monograma W + "WEALTH / SPORTS MANAGEMENT" em **dourado metálico** (gradiente #D6B482 → #7A5C3C) e emblema circular com anel dourado sobre preto.
- O Instagram só disponibiliza a foto de perfil publicamente a 150×150 px (insuficiente para o site). Por isso o logótipo foi **reconstruído em alta resolução** com as formas do PNG oficial (1920 px) e as cores/gradiente do Instagram: `src/assets/brand/wealth-logo-gold.png` (horizontal, cabeçalho), `wealth-stacked-gold.png` (vertical), `wealth-badge.png` (emblema 1080 px, rodapé), favicons.
- ⚠️ Pedir ao cliente o ficheiro original do logótipo (SVG/AI/PDF) para máxima nitidez.

## 16. Vídeos automáticos do YouTube, botões sem setas e versão telemóvel (5 nov 2026)

- ✅ **Highlights automáticos:** os vídeos do canal oficial do YouTube (Wealthsports Management) entram sozinhos no site. Cada vídeo é associado ao atleta cujo nome (ou "Nomes nos títulos do YouTube", campo novo no CMS) aparece no título. A página inicial mostra os 4 vídeos mais recentes do canal. A categoria (Golos, Assistências, Entrevistas, Seleção, Resumo) é deduzida do título.
- O site lê o feed RSS do canal em cada build (últimos 15 vídeos). Para incluir **todo o histórico**, definir a variável `YOUTUBE_API_KEY` no Netlify (chave gratuita da YouTube Data API v3).
- Atualização automática: a função agendada `netlify/functions/youtube-sync.mts` verifica o canal de 3 em 3 horas e, se houver vídeo novo, dispara um novo build. **Para ativar:** Netlify → Project configuration → Build & deploy → Build hooks → criar hook "YouTube" → copiar o URL para a variável de ambiente `BUILD_HOOK_URL`.
- Para esconder um vídeo do YouTube num perfil: adicioná-lo manualmente nos highlights desse atleta com "Publicado" desligado.
- ✅ Setas removidas de todos os botões e links de texto (as pequenas caixas ↗ nos cartões de atleta/vídeo mantêm-se como elemento gráfico; no telemóvel ficam ocultas).
- ✅ Ícones das redes sociais: sem caixa no hover, apenas muda a cor para dourado.
- ✅ Português adaptado (não traduzido à letra), registo formal.
- ✅ Telemóvel: vídeos em carrossel deslizante, equipa numa coluna, botões a toda a largura, títulos alinhados à esquerda, campos do formulário a 16 px (evita zoom no iPhone), espaçamentos reduzidos. Verificado a 320, 375 e 414 px.

## 17. Clubes atualizados e setas removidas (5 nov 2026)

- ✅ Setas ↗ removidas dos cartões de atleta, dos vídeos e da grelha do Instagram; o ▶ dos vídeos passou a ícone SVG (no iPhone estes caracteres apareciam como emoji).
- ✅ Clubes atualizados a partir dos destaques do Instagram @wealth_sports: Rui Batalha → Lusitano GC (Liga 3); Vítor São Bento → SC Vianense (Liga 3); Tiago Luís → Juventude SC (Camp. de Portugal); Guilherme Alves → Sporting CP Sub-19; Anton Fisun → CS Marítimo Sub-23; Arnas → SL Benfica (LP2 / Liga Revelação); Miguel Patrício → Rio Ave FC; Camila Bastos → SCU Torreense Sub-19; Benny → FA Šiauliai; Fábio Cruz (SC Covilhã) e Marlon Júnior (Portimonense SC) confirmados. Biografias de Vítor São Bento, Tiago Luís e Anton Fisun atualizadas (PT/EN).
- ✅ Atletas sem destaque no Instagram, atualizados pela folha JOGADORES WEALTH: Artiom Sankin → Transinvest; Jota Garcês e Rodrigo (Gouveia) Freitas → AD Machico; Vicente Branco → Casa Pia AC Sub-17; Matteo Cimicata → GDRC Ponterrolense Sub-17; Nojus Stankevicius → FA Šiauliai; Kristupas Liutvinas → SL Benfica Sub-17.
- ⚠️ A validar: Kristupas (o destaque mais recente com clube, de abril de 2026, mostra o Vilniaus FA; a folha diz SL Benfica); Rodrigo Ferreira Freitas aparece S/Clube na folha, mas o site mantém Marítimo S19; Filipe Chaby sem clube.

## 18. Clubes e fotografias pela folha JOGADORES WEALTH (5 nov 2026)

- ✅ Clubes alinhados com a folha "JOGADORES WEALTH" (Drive): Matteo Cimicata e Rodrigo Ferreira Freitas sem clube; Rafael Moreira → CD Mafra; Guilherme Alves → Sporting CP (Sub-19 / Liga Revelação); Camila Bastos → SCU Torreense (Sub-19 / Liga BPI); Kristupas → SL Benfica (Sub-17/Sub-19); Artiom Sankin → Transinvest (TOPLYGA / Pirma Lyga). Biografias de Jota Garcês e Rodrigo Ferreira Freitas ajustadas.
- ✅ Fotografias novas (pasta de fotos dos atletas no Drive, mais recentes e com o equipamento do clube atual, 1080×1350): Anton Fisun, Arnas, Artiom, Diogo Castro, Fábio Cruz, Guilherme Alves, Jota Garcês, Kristupas, Marlon Júnior, Matteo, Rodrigo Coutinho, Rodrigo (Gouveia) Freitas, Rui Batalha, Tiago Luís, Vicente Branco, Vítor São Bento.
- Mantidas (já atuais ou sem fotos novas no Drive): Benny, Nojus, Miguel Patrício, Rafael Moreira, Camila Bastos, Fábio Amaral, Vicente Gomes, Filipe Chaby, Germano, Rodrigo Ferreira Freitas.
- 🟡 Novos perfis em rascunho (não publicados) com clube e foto: Wesley Santana (AD Machico), Matias Silva (CD Nacional), Bianca Barros (Racing Power FC). Faltam posição, data de nascimento e nacionalidade para publicar.

## 19. Correção: vídeos no telemóvel (5 nov 2026)

- 🐞 No telemóvel, o leitor do YouTube dentro da janela ficava preto e o vídeo não abria; a janela também ficava encostada ao canto superior esquerdo.
- ✅ Em telemóveis (ecrã tátil até 900 px) o vídeo abre diretamente no YouTube (app ou página), que é o mais fiável. No computador continua a abrir na janela, agora centrada. Teste automático acrescentado (25/25).

## 20. Telemóvel: fotografias fora do texto (5 nov 2026)

- ✅ Página "Equipa": fotografia do jogador retirada do topo (fundo preto).
- ✅ Em telemóvel/tablet (até 970 px) as fotografias dos topos (início, agência, atletas, perfil do atleta, serviços, notícias, contactos) passam a aparecer num bloco próprio por cima do título, a cores e sem texto por cima. No computador mantém-se o painel lateral.

## 21. Novos textos (5 nov 2026)

Títulos e textos de introdução reescritos com mais personalidade, em PT e EN:

| Onde | Antes | Agora (PT / EN) |
|---|---|---|
| Início — título | MUITO ALÉM do jogo. | CARREIRAS QUE fazem história. / CAREERS THAT make history. |
| Início — texto | Apoiamos talentos desportivos com uma estratégia clara… | Estratégia, proximidade e visão de longo prazo para levar cada atleta mais longe. |
| Início — atletas | TALENTO EM DESTAQUE. | TALENTO QUE SE IMPÕE. / TALENT THAT STANDS OUT. |
| Início — agência | TALENTO COM visão. | CADA CARREIRA, um projeto. / EVERY CAREER, a project. |
| Início — vídeos | EM campo. | DIRETO DO relvado. / STRAIGHT FROM the pitch. |
| Início — serviços | MUITO MAIS DO QUE REPRESENTAÇÃO. | TUDO O QUE UMA CARREIRA PRECISA. / EVERYTHING A CAREER NEEDS. |
| Notícias | AS ÚLTIMAS novidades. | A WEALTH em movimento. / WEALTH in motion. |
| Parceiros | OS NOSSOS parceiros. | MAIS FORTES juntos. / STRONGER together. |
| Fecho | O PRÓXIMO PASSO começa aqui. | A SUA PRÓXIMA JOGADA começa aqui. / YOUR NEXT MOVE starts here. |
| Atletas | OS NOSSOS atletas. | O NOSSO plantel. / THE squad. |
| Perfil | O atleta. / MELHORES momentos. | PERCURSO e números. / LANCES QUE contam. |
| Equipa | A NOSSA equipa. | QUEM ESTÁ ao seu lado. / ALWAYS by your side. |
| Serviços | MUITO MAIS DO QUE representação. | TUDO O QUE UMA carreira precisa. |
| Contactos | FALE connosco. | VAMOS conversar. / LET'S talk. |
| 404 | PÁGINA NÃO encontrada. | FORA DE jogo. / OUT OF play. |

Mantidos: "WEALTH, uma forma de estar." (lema A Way Of Life), "DENTRO E FORA DE CAMPO.", "VAMOS FALAR DE FUTEBOL." e o slogan "Gerimos talentos, impulsionamos carreiras."

- 🔁 Ajuste (pedido da Beatriz): no telemóvel a fotografia fica no topo, a cores, e o título entra na parte de baixo da foto, que escurece em degradê. Assim o texto fica junto à foto e legível, sem tapar a cara dos jogadores.

## 22. Auditoria completa (5 nov 2026)

Verificação automática das 79 páginas (PT e EN, computador e telemóvel): links internos, imagens, erros de consola, títulos e descrições, acessibilidade (axe, WCAG AA), texto em português nas páginas EN, overflow horizontal. Revisão visual de todas as páginas-tipo.

Corrigido:
- Biografias com informação desatualizada: idades fixas ("de 17 anos", "de 24 anos"…), clubes antigos (Diogo Castro → AD Machico, Fábio Cruz → SC Covilhã, Rafael Moreira → CD Mafra, Vicente Gomes → Estrela da Amadora, Miguel Patrício → equipa principal do Rio Ave, Guilherme Alves → Sub-19 do Sporting, Filipe Chaby, Benny, Germano), estatísticas antigas e uma frase partida (Benny).
- "Liga Revelação" passou a "Liga Next Gen" (nome atual, igual à folha da agência).
- Marca escrita "WealthSports" corrigida para "Wealth Sports Management".
- Notícia do Miguel Patrício sem imagem (desalinhava a grelha) → fotografia do golo (Drive).
- Vídeos VSPORTS sem miniatura → passam a usar a fotografia do atleta.
- Vídeos repetidos no mesmo perfil (mesmo título) → aparece só o mais recente.
- Contraste de textos pequenos (dados do perfil, datas e tipo das notícias, números dos serviços, links do perfil, ajuda do formulário).
- Títulos das páginas dos atletas iguais em PT/EN e iguais para os dois "Rodrigo Freitas" → agora incluem posição e clube.
- Descrições curtas/duplicadas (cookies, privacidade, 404, mensagem enviada).
- Placeholder do e-mail em PT ("nome@exemplo.pt").
- Decoração em blocos do rodapé por cima dos links → mais discreta e escondida no telemóvel.

Por decidir (cliente): os 5 logótipos de parceiros são logótipos de modelo (FLATY, THEDOORS, My House…) copiados do site antigo — convém substituí-los por parceiros reais ou esconder a secção.

## 23. Evolução "clean restart" (10 dez 2026)

Recuperado o site original de 5 nov e aplicadas só as alterações aprovadas no novo caderno de encargos. Detalhe completo em `WEALTH-CLEAN-ENHANCEMENT-REPORT.md`.

- Tipografia oficial: Albertus Nova Bold (títulos), Albertus MT Std Italic (itálicos), Gotham Book/Bold (texto e interface). Fontes locais em `public/fonts/`. **Licenças web por confirmar antes de publicar.**
- Hero: "CARREIRAS QUE / FAZEM *história.*", sem "26 atletas", localizações Lisboa · Porto · Vilnius · São Paulo · Toronto.
- Faixa: WEALTH SPORTS MANAGEMENT — *A WAY OF LIFE*, mais lenta e com pausa.
- "MAPA DE TALENTOS": campo horizontal interativo, alimentado pelo campo "Grupo" dos atletas.
- Títulos: VÍDEOS HIGHLIGHTS, NOTÍCIAS WEALTH, PARCEIROS, A TUA PRÓXIMA JOGADA (sem o botão na homepage).
- Lituânia na presença internacional.
- Telefone +1 (416) 419-5984 e WhatsApp (campo novo no CMS).
- Motion design discreto, que respeita a opção "reduzir movimento".
