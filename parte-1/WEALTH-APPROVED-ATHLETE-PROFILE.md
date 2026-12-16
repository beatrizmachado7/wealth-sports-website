# Perfil de atleta aprovado — relatório

Ramo: `feature/approved-profile` (sobre a versão de wealth-sports-preview, sem carrossel, mais a ronda `refine/art-direction`). Ponto de recuperação: etiqueta `checkpoint-pre-approved-profile`.

## Aviso importante
O mockup aprovado do Tiago Luís **não está na pasta do projeto nem nos ficheiros desta sessão**. Implementei a partir da descrição escrita do pedido. Se me enviares o mockup, comparo e ajusto as proporções.

## O que foi implementado (template único para atletas e treinadores)
- **Herói:** fundo com a fotografia do estádio (já existente, escurecida e esbatida), fotografia do atleta à direita com esbatido lateral e inferior em direção à barra de informação, nome em duas linhas (Albertus Nova Bold, o mesmo token para todos), botão VER HIGHLIGHT só quando há vídeos, sem metadados.
- **Barra de informação:** integrada no fundo escuro, sem cartões, com divisórias verticais finas. Posição com mini campo tático (ponto na zona real), clube, país com bandeira, competição, nascimento, altura e pé preferido. Campos sem dados são omitidos.
- **Transição escuro → claro** antes de "PERCURSO e números." e linha fina horizontal sob o título.
- **Movimento:** entrada coordenada (fundo, fotografia, nome linha a linha, botão, barra de informação com divisórias e campo tático a desenhar-se); parallax discreto da fotografia e do fundo (só desktop); linha do título de secção a desenhar-se ao entrar no ecrã. Só com `html.motion-ok`; com movimento reduzido tudo aparece de imediato.
- **Enquadramento por atleta:** novo campo opcional `focusMobile` (além do `focus`) no esquema e no CMS, só para ajustar a fotografia.
- **Transição plantel → perfil** e **estado do plantel ao voltar**: incluídos neste ramo (vêm da ronda `refine/art-direction`).
- Treinador (António Oliveira): mesmo template, sem posição nem pé preferido.

## Não implementado / limitações
- **Cronologia de carreira com escudos:** não existem dados estruturados verificados de percurso nem ficheiros de escudos; a biografia mantém-se como está.
- **Estatísticas:** não existem no esquema de dados; nada foi inventado.
- Escudos de clubes continuam por colocar (só o nome do clube).
- Não testei a olho todos os atletas nem 360/768/1024/1920 px; vi o Tiago Luís a 1440 e 390 px.
- Animações validadas por testes e capturas, não vistas a correr em tempo real.

## Verificação de dados — Tiago Luís (CONFLITO POR RESOLVER)
| Campo | Site (campo) | Biografia | zerozero | Transfermarkt |
|---|---|---|---|---|
| Posição | Médio Defensivo | médio ofensivo | Médio Centro | Médio Centro |
| Altura | 185 cm | 1,88 m | 190 cm | 1,87 m |
Naturalidade: Queluz (zerozero) vs Amadora (Transfermarkt). Nada foi alterado: é preciso decidir qual a fonte de referência.
Os dois Rodrigo Freitas continuam a ser pessoas distintas (`rodrigo-gouveia-freitas` e `rodrigo-ferreira-freitas`), nada foi fundido.

## Testes
66 testes (incluindo 6 novos de perfil e plantel) a passar; axe sem violações nas páginas auditadas. Build de produção concluído.

## Pré-visualização local
`npx astro build && npx astro preview --port 4321` e abrir `http://localhost:4321/atletas/tiago-luis/`.

## Ficheiros alterados
`src/views/Athlete.astro`, `src/styles/system.css`, `src/scripts/site.ts`, `src/content.config.ts`, `public/admin/config.yml`, `tests/art.spec.ts`.
