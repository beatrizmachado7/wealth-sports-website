# Arquitetura — Wealth Management Portal (v1.0, primeira fatia)

## Decisão: sem Supabase
Por decisão da Beatriz, **não é usado Supabase** (nem outra base de dados externa). Tudo corre em GitHub + Netlify.

| Dados | Onde vivem |
|---|---|
| Conteúdo publicado (atletas, fotos, dados) | Repositório GitHub (fonte única de verdade) |
| Utilizadores, sessões, rascunhos, revisões, auditoria | Netlify Blobs (privado, consistência forte) |
| Site público | Astro estático, construído pelo Netlify a cada publicação |

## Fluxo de publicação
1. Editor guarda **rascunho** (só no Blobs; o site público não muda).
2. Submete para **revisão**; um **administrador** publica.
3. A publicação cria **um commit** no GitHub (API git-data: blob → tree → commit → ref). O Netlify reconstrói o site.
4. Cada publicação guarda uma **revisão** restaurável; tudo fica em **auditoria**.
5. Se o ficheiro mudou entretanto (`baseSha`), a publicação é recusada (conflito); rascunhos usam `expectedVersion` (409).

## Componentes
- `portal/server/` — API (auth, utilizadores, atletas, fotografias, auditoria), `store.ts` (fs/Blobs), `content-backend.ts` (fs/GitHub).
- `netlify/functions/api.mts` — função Netlify em `/api/*`.
- `src/admin/` + `src/pages/admin/index.astro` — painel (TypeScript, sem framework), PT-PT, não indexável.
- `portal/dev-server.ts` — gateway local (`npm run portal:dev`).

## Modos
- `PORTAL_MODE=local`: ficheiros locais (desenvolvimento e testes).
- `PORTAL_MODE=github`: GitHub + Blobs (produção). **O backend GitHub foi desenhado mas ainda não foi testado contra o GitHub real.**

## Âmbito desta entrega
Implementado: autenticação, utilizadores/papéis, atletas (4 separadas Geral/Fotografias/Biografia/Vídeos), fotografia única, rascunho/revisão/publicação/arquivo, histórico, auditoria, visão geral.
Por fazer: treinadores, clubes (logótipo PNG), notícias, highlights globais, biblioteca de fotos, páginas, equipa, parceiros, traduções, contactos, definições, editor visual, pré-visualização real, estado do deploy via API Netlify, MFA.
