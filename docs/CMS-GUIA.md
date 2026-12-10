# Guia do painel de conteúdos (Decap CMS)

Endereço: **https://wealthsports.pt/admin/** (depois do lançamento). Entrar com **Login with GitHub**.

## Fluxo de publicação

Todas as alterações passam por 3 colunas no separador **Workflow**:

1. **Rascunho** — a gravar, ninguém vê.
2. **Em revisão** — pronto para aprovação; o Netlify gera um link de pré-visualização.
3. **Pronto** → botão **Publicar** — entra no site em 1–3 minutos.

## Atletas

- **Novo atleta:** Atletas → *Novo Atleta*. Preencher nome, posição, grupo (para os filtros), fotografia (vertical 4:5, ≥1080 px) e biografia.
- **Destaque na homepage:** ativar *Em destaque* e definir *Ordem* (1 = primeiro).
- **Esconder um atleta:** desativar *Publicado no site* (o perfil desaparece mas os dados ficam guardados).
- **Estado editorial:** "A validar" / "Confirmado" — uso interno, não aparece no site. Use os filtros da lista para ver o que falta validar.

### Adicionar um vídeo de highlights

No atleta → **Player highlights** → *Adicionar*:

| Campo | Exemplo |
|---|---|
| Título | BEST OF 2025/26 |
| Categoria | Highlights / Golos / Assistências / Entrevistas / Seleção |
| Plataforma | YouTube |
| URL do vídeo | https://www.youtube.com/watch?v=XXXXXXXX |
| URL de embed | só para VSPORTS (link "embd") |
| Data | 03/07/2026 |
| Miniatura | opcional (recomendado 1280×720) |
| Créditos | Wealthsports Management (YouTube oficial) |

Só usar vídeos oficiais ou com autorização. As categorias só aparecem no site quando têm vídeos.

## Notícias

Notícias → *Nova Notícia*: título, data, tipo (Notícia, Convocatória, Transferência, Renovação, Marco de carreira), resumo, atletas relacionados (a notícia aparece também no perfil do atleta), fonte.

## Equipa, serviços, textos e parceiros

- **Equipa:** nome, cargo, fotografia, ordem.
- **Textos e definições:** contactos, morada, redes sociais, textos da homepage, atleta da imagem principal, mensagem do CEO, serviços, parceiros (a secção só aparece quando existir pelo menos um).
- **Páginas legais:** privacidade e cookies.

## Dar acesso a um novo editor

1. A pessoa cria conta gratuita no GitHub.
2. No repositório: *Settings → Collaborators → Add people* (permissão *Write*).
3. A pessoa entra em /admin/ com o GitHub.
