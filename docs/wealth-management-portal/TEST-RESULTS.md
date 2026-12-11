# Resultados dos testes (11/12/2026)

| Suite | Resultado |
|---|---|
| `npm run test:portal` (API, 17 testes) | 17/17 passam |
| `npm run test:portal:e2e` (browser real, 9 testes) | 9/9 passam |
| Site público `tests/site.spec.ts` + `enhancement.spec.ts` | 34/35 |
| `npm run build` | 81 páginas, sem erros |

O teste público que falha ("Vídeos do YouTube entram automaticamente") **também falha no código original** (commit fe58a65): o primeiro vídeo do conteúdo é da VSports e o teste espera YouTube. Não é causado pelo portal.

Cobertura do portal: re-serialização byte a byte dos 33 ficheiros de atletas, autenticação, CSRF/Origin, rate limit, papéis, convites, rascunho→publicação, homónimos, concorrência, arquivo/restauro, revisões, validação, uploads maliciosos, ausência de overflow horizontal em 390/768/1024/1440/1920 px.
Capturas reais em `screenshots/`.
Não testado: GitHub real, Netlify real, MFA.
