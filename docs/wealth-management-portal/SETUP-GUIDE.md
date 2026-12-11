# Guia de instalação

## Desenvolvimento local
```
npm install
cp .env.example .env.local   # preencher PORTAL_SESSION_SECRET (≥32 caracteres) e PORTAL_SETUP_TOKEN
npm run portal:dev           # painel em http://localhost:4321/admin/
```
No primeiro acesso, abrir `#/configurar` e criar o administrador com o código `PORTAL_SETUP_TOKEN`.

## Produção (Netlify) — só com aprovação da Beatriz
1. Ligar o repositório `beatrizmachado7/wealth-sports-website` ao projeto Netlify `wealth-management-portal` (na interface do Netlify).
2. Variáveis de ambiente (nunca no repositório): `PORTAL_MODE=github`, `PORTAL_SESSION_SECRET`, `PORTAL_SETUP_TOKEN`, `GITHUB_TOKEN` (fine-grained, só este repo, permissão Contents: leitura/escrita), `GITHUB_REPO`, `GITHUB_BRANCH`, opcionalmente `NETLIFY_API_TOKEN`, `NETLIFY_SITE_ID`.
3. Pendente: configurar `included_files` em `netlify.toml` para a função ler o conteúdo.
4. Criar o primeiro administrador e **remover** `PORTAL_SETUP_TOKEN` depois.
