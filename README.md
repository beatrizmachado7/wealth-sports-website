# Wealth Sports Management — website oficial

Site estático em **Astro 5** com **Decap CMS**, pronto para **Netlify**. Site bilingue (PT/EN). Evolução do protótipo com a **identidade visual oficial do wealthsports.pt** (preto #050706, bronze #A07E54/#88643D, Inter + Playfair Display, monograma W, padrão pixel, imagens da galeria), agora com URLs limpas, conteúdos reais migrados de wealthsports.pt, fotografias otimizadas e highlights oficiais.

> ⚠️ **Nada foi publicado em wealthsports.pt.** O site de produção atual não foi alterado. A pré-visualização está num projeto Netlify separado e protegido (`wealth-sports-preview`), com `noindex`.

## Idiomas

Português (PT-PT) em `/` e inglês em `/en/`. Textos da interface em `src/i18n/index.ts`; conteúdos com campos `...En` no CMS (biografia EN, título/resumo/texto EN das notícias, serviços, textos da homepage). Cada página é um *view* em `src/views/` usado pelas rotas PT e EN em `src/pages/`.

## Documentação

| Documento | Conteúdo |
|---|---|
| [docs/INVENTARIO.md](docs/INVENTARIO.md) | Auditoria do site atual, dados confirmados / pendentes / excluídos, redirecionamentos, ficheiros a pedir ao cliente |
| [docs/PROPOSTA-TECNICA.md](docs/PROPOSTA-TECNICA.md) | Stack, avaliação de CMS e custos, estrutura de componentes, SEO, acessibilidade, RGPD |
| [docs/CMS-GUIA.md](docs/CMS-GUIA.md) | Guia para o cliente: como entrar no painel e editar atletas, vídeos, notícias, equipa |
| [docs/TESTES.md](docs/TESTES.md) | Resultados dos testes Playwright e screenshots desktop/mobile |

## Executar localmente

Requisitos: Node 22+.

```bash
npm install
npm run dev          # http://localhost:4321
npm run build        # gera dist/ (inclui _redirects e sitemap)
npm run preview      # serve dist/
npx playwright install chromium   # apenas na 1.ª vez
npm test             # testes Playwright (usa o preview em :4321)
```

**CMS em local** (sem login, grava diretamente nos ficheiros):

```bash
npm run cms          # terminal 1 — decap-server
npm run dev          # terminal 2
# abrir http://localhost:4321/admin/
```

## Estrutura

```
src/
  content/
    atletas/*.md        ← um ficheiro por atleta (dados + highlights + biografia)
    noticias/*.md       ← notícias, convocatórias, transferências
    equipa/*.json       ← profissionais da equipa
    paginas/*.md        ← privacidade, cookies
  content.config.ts     ← esquema/validação de todos os conteúdos
  data/                 ← site.json (contactos, textos homepage), services.json, approach.json, partners.json
  assets/uploads/       ← fotografias (otimizadas automaticamente em WebP com vários tamanhos)
  components/           ← Header, Footer, AthleteCard, VideoCard, VideoDialog, PageHero, …
  layouts/Base.astro    ← <head> com SEO, Open Graph, JSON-LD, CSP
  pages/                ← rotas (/, /atletas/, /atletas/[slug]/, /noticias/[slug]/, …)
  scripts/site.ts       ← menu, filtros do plantel, modal de vídeo, formulário, animações
  styles/prototype.css  ← CSS original do protótipo (base do design)
  styles/site.css       ← extensões: fotografia real, highlights, formulários, reveal
  styles/brand.css      ← identidade oficial (cores, Inter/Playfair, padrão pixel, slideshow)
public/admin/           ← Decap CMS (config.yml + pré-visualização)
tests/site.spec.ts      ← testes Playwright
netlify.toml            ← build, cabeçalhos de segurança, noindex em previews
```

## Deploy (produção)

1. Criar repositório GitHub (ex.: `wealthsports/wealth-sports-website`) e fazer push deste projeto.
2. Netlify → **Add new project → Import from Git** → escolher o repositório. Build: `npm run build`, publish: `dist` (já definidos em `netlify.toml`).
3. Em `public/admin/config.yml`, substituir `OWNER/wealth-sports-website` pelo repositório real.
4. Netlify → **Project configuration → Access & security → OAuth** → *Install provider* → GitHub (criar uma OAuth App no GitHub com callback `https://api.netlify.com/auth/done`).
5. Netlify → **Forms** → ativar deteção de formulários; em *Form notifications* adicionar e-mail para `info@wealthsports.pt`.
6. Validar o site no URL `*.netlify.app` com o cliente (ver `docs/INVENTARIO.md`).
7. **Só depois da aprovação do cliente:** Domain management → adicionar `wealthsports.pt` e `www.wealthsports.pt`, apontar DNS (A/ALIAS + CNAME) e ativar HTTPS. Os 301 do WordPress ficam ativos automaticamente.
8. Após a mudança: Google Search Console → submeter `https://wealthsports.pt/sitemap-index.xml` e verificar cobertura dos redirecionamentos.

### Pré-visualização atual

- Projeto Netlify: `wealth-sports-preview` → https://wealth-sports-preview.netlify.app
- Protegido por login da equipa Netlify (SSO). Para partilhar com o cliente: *Project configuration → Access & security → Visitor access → Password protection*.
- Variável `PUBLIC_NOINDEX=true` (nenhuma página é indexada).

## Manutenção

- **Conteúdos**: pelo CMS (`/admin/`). Cada gravação cria um commit no GitHub; o Netlify reconstrói o site em ~1–3 min. Com o *editorial workflow*, as alterações ficam em **Rascunho → Em revisão → Pronto**, e só vão para o site quando publicadas.
- **Imagens**: carregar JPG/PNG grandes; o build gera WebP e tamanhos responsivos.
- **Vídeos**: adicionar só URLs oficiais/autorizados (YouTube, Vimeo, VSPORTS ou ficheiro próprio em `public/videos/`). O site só aceita embeds destes domínios.
- **Dependências**: `npm outdated` / `npm update` trimestralmente; correr `npm test` antes de publicar.
- **Fontes**: Inter e Playfair Display (licença OFL) são servidas localmente — sem pedidos ao Google.
- **Identidade**: tokens de cor e tipografia em `src/styles/brand.css`.
