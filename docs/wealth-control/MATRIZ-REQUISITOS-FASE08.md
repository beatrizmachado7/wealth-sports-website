# Matriz de requisitos — Fase 08 (auditoria inicial, 16/12/2026)

Estado verificado em navegador real (Playwright) sempre que indicado. PASS = implementado e testado; PARTIAL = incompleto; MISSING = não existe; BLOCKED = depende de configuração externa.

| § | Requisito | Estado | Evidência / problema |
|---|---|---|---|
| 05 | Navegação do painel (4 grupos pedidos) | PASS | `src/admin/modules.ts` já tem os 4 grupos e os módulos pedidos; sem Analytics |
| 05 | Módulos Histórico e Utilizadores | MISSING | declarados «Fase 06»; dependem de login/ZIP |
| 06 | Editor sem barra «Secções»; barra superior compacta | PASS | testes `editor`, `simplify`; cabe a 1280 px |
| 07 | Clique para editar texto/foto/secção; etiquetas; Esc | PASS | `audit-texts.spec` (todos os textos registados das 7 páginas abrem em edição) |
| 07 | Teclado/acessibilidade no editor | PARTIAL | Esc e foco do painel ok; navegar elemento a elemento por Tab não testado |
| 08 | Parágrafo «Colocamos o atleta no centro…» | PASS | está registado (`about.text` na Home e `intro.body` em A agência); clique testado |
| 08 | Todos os textos das páginas fixas | PARTIAL | textos registados: PASS. **Não registados**: etiquetas do perfil (Posição, Clube…), filtros do diretório, formulário de contactos, páginas legais (Privacidade, Cookies), cartões de notícias (vêm do módulo Notícias) |
| 08 | Chamada final «A tua próxima jogada» + contactos | PASS (novo) | registada como `shell.closing.*`; antes MISSING |
| 08 | Cabeçalho, menu, rodapé | PASS | `shell-edit.spec`, `inventory.spec` |
| 09 | Botões e ligações (janela, validação, esquemas seguros) | PARTIAL | janela e validação: PASS; só 4 botões registados; falta estilo/ícone/visibilidade por botão |
| 10 | Redes sociais (janela, adicionar, remover, ordenar, ícone próprio, global) | PASS | `social.spec`; fonte única `src/data/social.json`. Falta: WhatsApp como rede (usa-se o link de contacto) |
| 11 | Fotografias: substituir, posição, zoom, opacidade, fade, por dispositivo, optimização | PASS | testes `editor`/`global`; PNG transparente preservado |
| 11 | Escolher da biblioteca no editor; remover foto opcional | PARTIAL | biblioteca é só leitura; sem seletor no editor |
| 12 | Secções: altura, largura, padding, redimensionar | PARTIAL | altura/padding/largura: PASS. Falta cor/gradiente/foto de fundo e visibilidade por secção |
| 13 | Estilos globais | PASS | tipografia, cores, gradiente, margens, fotos, marca de água. Falta: dimensões do rodapé em «Estilos globais» (só pela secção) |
| 14 | Atletas: CRUD, arquivo, publicar, perfil automático | PASS | `people.spec`; **Remover com salvaguardas** MISSING (só arquivar) |
| 14 | Perfil novo abre no editor | PASS | lista de páginas do editor inclui perfis publicados |
| 15 | Treinadores | PASS | mesmas funções |
| 16 | Clubes: logótipo, associação, não apagar em uso | PARTIAL | logótipo/recorte/publicar: PASS. Arquivar clube sem uso e bloqueio de clube em uso: MISSING |
| 17 | Equipa: adicionar/editar/remover | PASS | `content.spec` + editor (lista). Reordenar: PASS no editor |
| 18 | Serviços: adicionar/editar/remover/reordenar | PASS | `lists.spec` |
| 19 | Notícias | PASS | `content.spec` |
| 19 | Highlights | MISSING | módulo «por construir» |
| 19 | Fotografias (biblioteca) | PARTIAL | só leitura: sem carregar/substituir/remover |
| 19 | Parceiros | PASS | `content.spec`; reordenar: PARTIAL |
| Seg. | `/admin/` fora do site publicado | PASS | `strip-admin` no build, verificado |
| Seg. | Login e permissões reais | BLOCKED | planeado para o fim (Fase 06) |
| Seg. | Publicação real (GitHub/Netlify) | BLOCKED | Fase 06; «Publicar» grava só localmente |

## Atualização — bloco 1 da Fase 08 (concluído)

| Requisito | Estado |
|---|---|
| Módulo Highlights (ligações YouTube/Vimeo por atleta/treinador, título, categoria, ordem, visibilidade, remoção, validação, duplicados) | PASS (grava diretamente na ficha; sem passo de rascunho) |
| Fotografias: carregar (WebP automático), pesquisar, marcar «em uso», remover só o que não está em uso (cópia em `.wc-data/removidos`) | PASS |
| «Escolher da biblioteca» no painel de fotografia do editor | PASS (ficheiros `m-*.webp`) |
| Remover atletas/treinadores (só arquivados, cópia em `src/content/_arquivo/removidos`) e clubes (recusado se em uso) | PASS |
| Corrigido erro na página Notícias (referência às redes sociais antigas) | PASS |
| Textos do perfil, páginas legais, formulário de contacto, janela de ligação em todos os botões, fundo de secção | PENDENTE |

## Atualização — bloco 2
| Requisito | Estado |
|---|---|
| Cor de fundo de secção (hex validado) e «Mostrar esta secção» (no editor a secção fica esbatida; no site desaparece) | PASS |
| Gradiente / fotografia de fundo de secção | PENDENTE |
| Textos do perfil, páginas legais, formulário, janela de ligação em todos os botões | PENDENTE |
