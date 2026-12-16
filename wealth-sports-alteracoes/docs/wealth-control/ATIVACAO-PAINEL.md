# Ativar o painel (Fase 06) — ligar o painel ao site

## Como funciona
- Há **dois sites no Netlify, ligados ao mesmo repositório do GitHub**:
  1. **Site público** (o atual `wealth-sports-preview`, mais tarde o domínio final). Não tem painel, nem agente de edição, nem a função `wc` (devolve 404).
  2. **Site do painel** (novo, p. ex. `wealth-sports-painel`). Tem `/admin/` com **início de sessão obrigatório**, está em `noindex` e usa a função `wc`.
- No painel, **Publicar** cria **um commit no GitHub** (com o nome e e-mail de quem publicou). O Netlify reconstrói os dois sites a partir desse commit (1 a 2 minutos).
- Os **rascunhos** ficam no Netlify Blobs (sem base de dados externa). O **Histórico** é guardado aí e cada publicação tem ligação ao commit.
- **Reverter** uma publicação = reverter o commit no GitHub.

## O que tens de fazer (uma vez)
1. **Repositório**: arrasta o ZIP para o GitHub (ramo `main`) e confirma que o site público está ligado a esse repositório (Netlify → Site configuration → Build & deploy → Continuous deployment).
2. **Criar o site do painel**: Netlify → Add new site → Import from Git → mesmo repositório e ramo.
3. No **site do painel**, em Environment variables, define (os valores só existem aí):
   | Variável | Valor |
   |---|---|
   | `PUBLIC_WC_ADMIN` | `1` |
   | `WC_ADMIN_SITE` | `1` |
   | `PUBLIC_NOINDEX` | `true` |
   | `WC_SESSION_SECRET` | texto aleatório com 40+ caracteres (gerador de palavras-passe) |
   | `WC_SETUP_CODE` | um código à tua escolha (só serve para criar o primeiro administrador; podes apagar depois) |
   | `GITHUB_REPO` | `dono/repositorio` |
   | `GITHUB_BRANCH` | `main` |
   | `GITHUB_TOKEN` | token do passo 4 |
4. **Token do GitHub** (nunca o envies por chat): GitHub → Settings → Developer settings → Fine-grained tokens → só este repositório → permissão **Contents: Read and write** (e nada mais) → validade à tua escolha. Cola-o só na variável `GITHUB_TOKEN`.
5. Faz deploy do site do painel, abre `https://<site-do-painel>/admin/`, e cria o **primeiro administrador** (e-mail, palavra-passe com 12+ caracteres, código de configuração). Depois cria os restantes utilizadores em **Utilizadores**.
6. No site **público**, **não** definas nenhuma destas variáveis.

## Perfis
- **Administrador**: tudo, incluindo Utilizadores, estilos globais, definições do site, redes sociais e clubes.
- **Editor**: edita e publica páginas, atletas, treinadores, notícias, equipa, parceiros, highlights e fotografias.

## Segurança (resumo)
Palavras-passe com scrypt; sessão em cookie `HttpOnly`, `Secure`, `SameSite=Strict`, 12 h; 5 falhas bloqueiam 15 min; pedidos de escrita só da mesma origem; desativar um utilizador corta o acesso de imediato; o token do GitHub nunca chega ao navegador; o site público não inclui o painel nem o agente.

## Limitações conhecidas (testes)
- O painel edita sobre o conteúdo do **último deploy**. Depois de publicar, espera o fim do build (1 a 2 min) antes de nova edição das mesmas coisas.
- Cada «Publicar» no editor pode gerar até 4 commits (página, rodapé/cabeçalho, estilos globais, redes sociais) e, por isso, vários builds.
- Duas pessoas a publicarem exatamente o mesmo ficheiro ao mesmo tempo: ganha a última publicação.
- Um erro do GitHub (token, permissões) é mostrado no painel e **nada é dado como publicado**.

## Testes automáticos
`npx playwright test -c playwright.server.config.ts` (login, utilizadores, permissões, publicação para um GitHub simulado, falha de GitHub).
