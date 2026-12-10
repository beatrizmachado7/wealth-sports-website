# Proposta técnica

## O que foi encontrado no código existente

O protótipo era um único HTML (~92 KB) com CSS inline, dados em `window.WEALTH_DATA` e um router por hash (`#/atletas/...`). O design já era sólido e responsivo (cartões de atleta, filtros, perfil com modal de vídeo, páginas institucionais), mas: as fotografias eram ilustrações SVG genéricas; o plantel vinha do Transfermarkt e não do site oficial; a equipa, os parceiros e as notícias tinham conteúdo provisório; o formulário apenas abria o programa de e-mail; e as rotas `#/` impediam SEO, partilha e redirecionamentos. O site atual (WordPress + Elementor + JetEngine) tem 30 perfis de atleta, 4 profissionais, textos institucionais e políticas legais — tudo isto foi migrado.

## Identidade visual

Aplicada a identidade do site atual: preto #050706, bronze #A07E54 e #88643D, cinza #F4F4F4; títulos em Inter semibold (caixa alta) com a segunda linha em Playfair Display itálico bronze; monograma W; padrão pixel em degrau; slideshow do hero com a galeria do site atual. Contraste verificado: bronze #A07E54 sobre preto 5,4:1; #88643D sobre #F4F4F4 4,9:1 (AA).

## Stack escolhida: Astro 5 + Decap CMS + Netlify

| Critério | Astro + Decap (escolhido) | Next.js + Sanity | WordPress headless |
|---|---|---|---|
| Custo mensal | 0 € (Netlify Free + GitHub Free) | 0–15 € (Sanity Free; Vercel Hobby não permite uso comercial → Pro 20 $/mês) | Alojamento WP atual + hosting frontend |
| Simplicidade para o cliente | Painel simples em /admin, campos em PT | Studio muito completo, mais curva | Painel conhecido, mas Elementor/JetEngine não se reaproveitam |
| Performance | HTML estático, 0 JS de framework | Boa, mais JS | Depende da API |
| Segurança | Sem servidor/BD expostos | Boa | Superfície de ataque do WP mantém-se |
| Escala futura | Migrável para Sanity/Next mantendo componentes | Alta | Média |

**Recomendação:** Astro + Decap para o lançamento. Se no futuro a Wealth precisar de várias equipas editoriais com permissões finas ou de um site bilingue grande, os conteúdos (Markdown/JSON) migram facilmente para Sanity.

**Autenticação do CMS:** o Git Gateway do Netlify foi descontinuado; a configuração usa o backend **GitHub + OAuth do Netlify** (cada editor precisa de conta GitHub gratuita com acesso ao repositório). Alternativa sem contas GitHub: **Decap Turbo** (disponível desde o Decap 3.17), a avaliar com o cliente.

## Estrutura de componentes

- `Base.astro` — head (title, description, canonical, Open Graph 1200×630 gerado automaticamente, Twitter card, JSON-LD `SportsOrganization`, CSP, noindex opcional).
- `Header` / `Footer` / `Brand` — navegação com `aria-current`, menu móvel acessível, logótipo oficial (W).
- `PageHero`, `SectionBar`, `ClosingCta`, `Marquee` — blocos editoriais do protótipo.
- `AthleteCard` — foto real em `<picture>` WebP responsivo, P&B → cor no hover, contagem de vídeos.
- `VideoCard` + `VideoDialog` — cartão com miniatura, categoria, data e fonte; modal `<dialog>` nativo (foco no botão fechar, Escape, clique fora, devolve foco ao cartão, remove o iframe ao fechar), lista branca de domínios de embed, *fallback* "Ver na plataforma original".
- `NewsCard` — notícias com tipo (Notícia, Convocatória, Transferência, Renovação, Marco de carreira).
- Páginas: `/`, `/atletas/`, `/atletas/[slug]/`, `/sobre/`, `/servicos/`, `/equipa/`, `/noticias/`, `/noticias/[slug]/`, `/contactos/`, `/contactos/obrigado/`, `/privacidade/`, `/cookies/`, `404`.

## Perfil de atleta

Hero com fotografia, faixa de estatísticas (só mostra campos preenchidos), biografia, conquistas (opcional), ligações Transfermarkt/zerozero/Instagram, **PLAYER HIGHLIGHTS** (0, 1 ou vários vídeos; filtros por categoria só quando existe mais de uma; estado vazio elegante sem vídeos), notícias relacionadas (opcional), outros atletas da mesma posição. JSON-LD `Person`, `BreadcrumbList` e `VideoObject`.

## SEO técnico

URLs limpas com barra final; canonical; sitemap automático (exclui /admin e /obrigado); robots.txt; Open Graph por página com imagem do atleta; dados estruturados; 301 de todos os URLs WordPress. `hreflang` não aplicado (não existe versão inglesa) — a estrutura permite acrescentar `/en/` mais tarde.

## Acessibilidade

Skip link, um H1 por página, landmarks, foco visível dourado, `aria-pressed` nos filtros, `aria-live` nas contagens e no estado do formulário, labels em todos os campos, mensagens de erro associadas (`aria-describedby`), alt text em todas as fotografias, `prefers-reduced-motion` respeitado (sem animações nem marquee).

## Performance

Imagens otimizadas no build (WebP, 3 tamanhos, `sizes` corretos, `loading=lazy` exceto acima da dobra, `fetchpriority=high` no hero); fontes locais com `font-display: swap`; ~6 KB de JS (gzip ~3 KB); vídeos carregados só ao clicar; cache imutável para `/_astro/*`.

## Segurança e RGPD

- CSP por página (só YouTube-nocookie, Vimeo e VSPORTS em `frame-src`), HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`.
- Formulário: Netlify Forms com honeypot + filtro anti-spam (Akismet) do Netlify, validação no cliente, consentimento RGPD obrigatório, limite de 1 envio/30 s por sessão e página de confirmação sem JS. Para rate-limiting por IP no servidor, ativar reCAPTCHA (`data-netlify-recaptcha`) ou mover para uma Netlify Function — ver nota abaixo.
- Sem cookies de tracking → **não é necessário banner de cookies**. Se for adicionada analítica, usar uma solução sem cookies (Plausible/Netlify Analytics) ou implementar consentimento prévio.
- YouTube via `youtube-nocookie.com`, só após clique do utilizador.

**Upgrade opcional do formulário:** Netlify Function `/api/contacto` com validação no servidor, rate limit por IP (Netlify Blobs) e envio por Resend/Postmark (≈0 € até 3 000 e-mails/mês). Requer chave de API do cliente.

## Newsletter

Não implementada (não aprovada). Recomendação, se aprovada: Brevo ou MailerLite (planos gratuitos, double opt-in nativo, servidores na UE).
