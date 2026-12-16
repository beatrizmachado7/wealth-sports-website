# Wealth Sports — Refinamento de direção de arte e movimento (relatório)

Ramo: `refine/art-direction` (a partir da versão publicada em wealth-sports-preview). Ponto de recuperação: etiqueta `checkpoint-pre-art-direction`.

## O que foi feito nesta ronda
1. **Auditoria visual**: capturas de todas as páginas (início, plantel, perfil de atleta, perfil de treinador, agência, serviços, equipa, notícias, artigo, contactos) a 1440 px e 390 px, sem overflow horizontal. Guardadas em `qa/screens/audit/before/`; as de depois em `qa/screens/audit/after/`.
2. **Plantel — reorganização animada (FLIP)**: ao filtrar, pesquisar, ordenar ou "mostrar mais", os cartões que permanecem deslizam para a nova posição e os novos revelam a fotografia por máscara, em sequência, seguida do nome e dos dados. Respeita `prefers-reduced-motion`.
3. **Plantel — estado preservado**: ao voltar do perfil com o botão "atrás", repõe filtro, pesquisa, ordenação, "mostrar mais" e posição de scroll.
4. **Transição partilhada plantel → perfil**: a fotografia do cartão passa para a do perfil (View Transitions API, Chromium). Nos restantes navegadores a navegação é normal. Não consegui ver a animação a correr, apenas garantir que a navegação e o histórico funcionam.
5. **Mapa de talentos**: ao trocar de setor, as fotografias são reveladas por máscara em sequência; a área de resultados só cresce, para a secção não saltar.
6. **Testes**: 3 novos (estado ao voltar, filtros sem erros, estabilidade do mapa). Suite completa: 63 testes a passar; verificação de acessibilidade (axe) sem violações em início, plantel e perfil.

## Auditoria de dados
- **Tiago Luís**: campos estruturados = Médio Defensivo, 185 cm; biografia = "médio ofensivo", 1,88 m. **Conflito por resolver.** Tentei confirmar no zerozero mas o computador deixou de responder durante a sessão. Não alterei nada: é preciso confirmar na fonte antes de escolher.
- **Dois Rodrigo Freitas**: são pessoas distintas (já verificado em rondas anteriores): `rodrigo-gouveia-freitas` (Médio Ofensivo, AD Machico) e `rodrigo-ferreira-freitas` (Médio Defensivo, ex-Marítimo, sem clube). Nada foi fundido nem apagado. Falta decidir nomes públicos que os distingam.
- Mantêm-se as divergências folha ↔ site já documentadas (João Varudo, Rui Batalha, Hugo Alves, Lucas Landsmann, Welsey/Wesley Santana).

## Não feito nesta ronda (limitações)
O pedido é muito extenso. Não foram implementados: movimento cinematográfico do hero e parallax, revelações por máscara nas restantes secções da página inicial, hovers dos serviços, refinamento das secções Instagram/Parceiros/Contacto, justificação de parágrafos, refinamento das páginas internas, e revisão a 360/768/1024/1920 px. Escudos de clubes continuam sem ficheiros. Estatísticas só entram com dados verificados.

## Ficheiros alterados
`src/scripts/site.ts`, `src/components/TalentMap.astro`, `src/styles/system.css`, `tests/art.spec.ts`.
Sem novas dependências.
