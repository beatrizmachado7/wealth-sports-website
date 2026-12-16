# Testes automatizados (Playwright 1.63, Chromium)

Executar: `npm run build && npm test`. Resultados JSON em `test-results/results.json`.

**Última execução: 10 dez 2026 — 35/35 testes aprovados (25 originais + 10 da evolução de dezembro em `tests/enhancement.spec.ts`: hero, tipografia, textos aprovados, faixa, mapa de talentos com rato/teclado/toque, coerência grupo/posição, telefone e WhatsApp, movimento reduzido e com movimento). Auditoria axe WCAG 2 A/AA: 0 violações.**

| Teste | Resultado |
|---|---|
| Sem overflow horizontal em 13 páginas × 8 larguras (320, 375, 390, 430, 768, 1024, 1440, 1920 px) | ✅ 8/8 |
| Todas as páginas: status 200, título, canonical, meta description, um único H1, todas as imagens com `alt` | ✅ |
| Plantel: filtro por posição, pesquisa sem acentos, estado "sem resultados", limpar filtros, ordenação A–Z, "Mostrar mais" | ✅ |
| Modal de highlights: abre com iframe youtube-nocookie, link externo, foco no botão fechar, Escape fecha, iframe removido, foco devolvido ao cartão | ✅ |
| Perfil sem vídeos mostra estado vazio | ✅ |
| Embed VSPORTS oficial | ✅ |
| Menu móvel: abre, `aria-expanded`, fecha com Escape | ✅ |
| Formulário: validação com mensagens, honeypot, estado de sucesso e estado de erro | ✅ |
| `_redirects` 301 gerado com URLs WordPress | ✅ |
| Ligações internas sem 404 | ✅ |
| robots.txt, sitemap sem /admin, JSON-LD (SportsOrganization, Person, BreadcrumbList, VideoObject) | ✅ |

Consola do browser: sem erros nem violações de CSP.

**Não testado automaticamente (requer Netlify em produção):** receção real de submissões do formulário e notificações por e-mail; login OAuth do CMS; redirecionamentos servidos pelo Netlify (o ficheiro foi validado). A pré-visualização está protegida por SSO, por isso os testes correram sobre o build local idêntico.

## Screenshots

Desktop (1440 px): `screenshots/desktop-home.jpg`, `desktop-atletas.jpg`, `desktop-atletas-tiago-luis.jpg`, `desktop-equipa.jpg`, `desktop-en.jpg`, `desktop-en-athletes-miguel-patricio.jpg`

Mobile (390 px): `screenshots/mobile-home.jpg`, `mobile-en-athletes.jpg`

Testes adicionais nesta versão: seletor de idioma PT⇄EN no perfil, `lang`/`hreflang`, formulário em inglês, atletas removidos devolvem 404, nenhum subtítulo (`.eyebrow`) no site, 4 ícones sociais no cabeçalho, faixa "Wealth Sports Management | A Way Of Life", título "THE LATEST news.".
