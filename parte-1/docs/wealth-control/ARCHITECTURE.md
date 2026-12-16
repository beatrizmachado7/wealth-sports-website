# Wealth Control — Arquitetura (Fase 01)

Estado: auditoria concluída; decisões abaixo por validar. Ramo `feature/wealth-control-v1`, ponto de recuperação `checkpoint/pre-wealth-control` (commit a4994ac).

## 1. Auditoria do projeto
- Astro 5.18 estático, PT (`/`) e EN (`/en/`), 28 rotas em `src/pages` (início, atletas + perfil, treinadores + perfil, notícias + artigo, sobre, serviços, equipa, contactos + obrigado, privacidade, cookies, 404, PT e EN).
- Conteúdo em ficheiros: `atletas` (36 ficheiros; 29 publicados), `treinadores` (1), `noticias` (3), `equipa` (5), `paginas` (4 legais), `_arquivo` (2); dados em `src/data/*` (site, serviços, parceiros, clubes.ts, países, posições, Instagram).
- Componentes públicos partilhados: Header, Footer, PageHero, AthleteCard, CoachCard, NewsCard, VideoCard, TalentMap, PitchMini, ClubTag, ClosingCta, Marquee, SectionBar.
- Design system: `src/styles/global.css` (tokens únicos) + `docs/design-system/`.
- Netlify: função agendada `youtube-sync`, Netlify Forms (`contacto`), cabeçalhos de segurança, `PUBLIC_NOINDEX`.
- CMS atual: Decap (`public/admin/config.yml`), nunca ligado (repositório por preencher). Será **substituído** pelo Wealth Control; não coexistem dois CMS.
- Testes: 81 Playwright a passar e build limpo no ponto de recuperação.
- Código anterior reutilizável (ZIP do ramo `feature/wealth-management-portal`, no Mac): autenticação por sessão assinada, armazenamento de dados privados em Netlify Blobs, backend GitHub (blob→tree→commit→ref), tratamento de imagem com sharp, API de atletas. Não foi testado contra o GitHub real. O esquema de atletas desse código está desatualizado e tem de ser adaptado.
- Protótipo V1.3 (ZIP): extensão Chrome + dashboard simulada; serve de referência visual e de interação (editor direto, pegas douradas, lista de secções), não de código.

## 2. Arquitetura proposta (sem base de dados externa)
| Camada | Solução |
|---|---|
| Site público | Astro atual, sem alterações de design |
| Painel `/admin/` | Astro + TypeScript, componentes próprios, PT-PT |
| API | Uma Netlify Function (`/api/*`) |
| Conteúdo publicado | Ficheiros no repositório GitHub (fonte única) |
| Rascunhos, utilizadores, sessões, auditoria, mensagens | Netlify Blobs (privado) |
| Propriedades visuais | `src/content/visual/*.json` com esquema validado (Zod), lidas pelos componentes reais |
| Imagens | `src/assets/uploads/*` otimizadas com sharp; logótipos sempre PNG |
| Publicação | Commit atómico na API git-data; o Netlify reconstrói a partir do repositório |

### Editor visual
- O canvas é um `iframe` do próprio site (componentes Astro reais) em modo de edição, carregado de `/__editar/<rota>` apenas com sessão válida e `noindex`.
- Elementos editáveis registam-se com atributos `data-wc-page`, `data-wc-section`, `data-wc-el`, `data-wc-field` (identificadores estáveis, nunca seletores CSS).
- Comunicação iframe↔painel por `postMessage` com origem e tipos de mensagem validados.
- Propriedades guardadas como esquema fechado (opacidade, fade, foco, recorte, altura, larguras, espaçamentos, por dispositivo); nunca HTML/CSS/JS livres.
- Rascunhos renderizam-se a partir do rascunho (Blobs), sem tocar no publicado.

### Autenticação
Sem serviço externo: utilizadores em Blobs, palavra-passe com scrypt + sal, sessão em cookie `HttpOnly`/`Secure`/`SameSite=Strict` assinado no servidor, limite de tentativas, papéis (Administrador, Editor, Consulta) verificados no servidor. Opção alternativa: convite por e-mail de ligação única (precisa de um serviço de envio; não incluído por omissão).

## 3. Dependências externas (bloqueios reais)
1. **GitHub:** para publicar preciso de um repositório e de um token com acesso só a esse repositório (Contents: ler/escrever). Esta sessão não tem acesso ao GitHub; o trabalho é feito localmente e entregue em ZIP/ramo.
2. **Netlify:** o projeto `wealth-sports-preview` hoje é publicado por upload manual. Para a publicação automática tem de ficar ligado ao repositório.
3. **Variáveis de ambiente** (só nomes): `WC_SESSION_SECRET`, `WC_SETUP_TOKEN`, `GITHUB_TOKEN`, `GITHUB_REPO`, `GITHUB_BRANCH`, `NETLIFY_API_TOKEN`, `NETLIFY_SITE_ID`.

## 4. Fases e pontos de recuperação
F01 arquitetura (este documento) → F02 painel → F03 editor visual (fatia vertical com a página inicial) → F04 gestão desportiva → F05 restantes módulos → F06 persistência e publicação → F07 migração e QA. Um commit/tag por fase.

## 5. Estado — Fase 02 (painel)
- Decisão de 14 dez: o painel é construído de raiz (não reutiliza o dashboard anterior) e **o início de sessão fica para o fim do projeto**. Até lá o painel só corre em ambiente local (`astro dev`), com a API em `/__wc/api/*` (integração `wc/astro-integration.mjs`, só em desenvolvimento). No site publicado, `/admin/` não tem API e mostra um aviso; **não publicar o painel sem autenticação**.
- Implementado: barra lateral (15 módulos, grupos pedidos, recolhível, gaveta no telemóvel), cabeçalho, Visão geral com números reais lidos do conteúdo (atletas, treinadores, notícias, highlights, rascunhos, perfis por confirmar, publicações pendentes), ações rápidas, estado vazio honesto para a atividade. Módulos ainda por construir dizem a fase em que ficam prontos.
- Decap CMS: removido de `public/admin` e arquivado em `docs/legacy-decap/` (substituído pelo Wealth Control; não coexistem dois CMS).
- Testes do painel: `npx playwright test -c playwright.admin.config.ts` (4 testes; usam o servidor de desenvolvimento).

## 6. Estado da Fase 03
Editor visual da página inicial concluído (ver `VISUAL-EDITOR.md`). Corrigido durante o fecho: o agente do editor era empacotado no JS público; passou a `import()` dinâmico só em dev (verificado: nenhum JS público contém o editor).

## 7. Roteiro atualizado
F01 ✔ · F02 ✔ · F03 ✔ (página inicial) · **F03.1 ✔ Estilos globais e cópia de trabalho** · **F03.2 ✔ páginas principais + substituir fotografia** · F04 atletas/treinadores/clubes · F05 conteúdos e multimédia · F06 persistência/publicação/login · F07 migração e QA. As fases seguintes não mudam, exceto a integração dos estilos globais no fluxo de publicação da F06 (`design.json` publica-se com o commit).

## 8. Decisão da cliente sobre entrega (dez 2026)
O Wealth Control é construído integralmente nesta sessão; **não há ligação direta a GitHub nem a Netlify a partir daqui**. A entrega é por ficheiros: no fim de cada fase (ou quando a cliente pedir) é gerado um ZIP do projeto (sem `node_modules`, `dist` e `.wc-data`) que a cliente arrasta para o repositório GitHub, como no início do projeto, e o Netlify publica a partir daí.
Consequências para o roteiro: a Fase 06 deixa de incluir token GitHub e chamadas à API do Netlify; passa a incluir exportação do projeto (ZIP) e do conteúdo alterado (rascunhos publicados localmente), histórico/versões locais e perfis de utilizador com login. O login continua a ser a última peça.
