# Relatório de segurança (estado atual)

## Implementado e testado
- Palavras-passe com scrypt; mínimo 12 caracteres.
- Sessão em cookie HttpOnly, SameSite=Strict, Secure em produção; expira por inatividade (8h) e absoluta (24h).
- Token CSRF por sessão + verificação de Origin; cookie adulterado recusado.
- Limite de tentativas de login (5 falhas/15 min por IP+email).
- Permissões no servidor (ADMINISTRADOR, EDITOR, CONSULTA); proteção do último administrador.
- Convites e recuperação por ligação de uso único (72h), copiada pelo administrador (não é enviado email).
- Uploads: só JPG/PNG/WEBP verificados pelo conteúdo, SVG recusado, limite 15 MB, reprocessamento com sharp.
- Escrita no repositório restrita a `src/content/`, `src/assets/uploads/`, `src/data/`.
- Nenhum segredo no repositório (`.env.example` só com nomes).

## Não implementado / riscos conhecidos
- MFA (TOTP): não implementado.
- Backend GitHub não testado contra o GitHub real.
- Rate limit em memória por instância (em serverless é aproximado).
- `npm audit` e revisão de dependências por fazer.
- Controlo específico para atletas menores: por fazer.
