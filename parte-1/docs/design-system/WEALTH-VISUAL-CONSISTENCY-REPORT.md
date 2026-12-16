# Relatório de consistência visual

## Páginas inspecionadas
22 rotas PT e EN (homepage, diretório, 3 perfis de atleta de amostra e todos os publicados no teste, agência, serviços, equipa, notícias, contactos, privacidade, cookies) a 1440 px e 390 px. A rota `/treinadores/` devolve 404 (não existe índice de treinadores; o perfil de treinador é aberto a partir do diretório).

## Inconsistências encontradas e correções
| # | Inconsistência | Antes | Depois |
|---|---|---|---|
| 1 | H1 do diretório de atletas usava o tamanho do hero da homepage | 73,4 px | 56,2 px (token das páginas internas) |
| 2 | Posição vertical do título do diretório | 13 px abaixo das outras páginas | alinhado (±1 px) |
| 3 | Parágrafos legais | 18 px (privacidade), 17 px (cookies) | 16 px / linha 28,8 px; só o parágrafo de abertura usa `--t-lead` |
| 4 | Descrições de serviços e notícias | 13,5 px e 13 px | 14 px / 1,7 |
| 5 | Títulos H2 em textos legais | 20 px | 19,4 px (`--t-row`, igual aos serviços) |
| 6 | Breakpoint do título do diretório (970 px) diferente das restantes páginas (700 px) | 40 px vs 32 px a 768 px | iguais |

## Verificado sem problemas
H1 das páginas internas com o mesmo estilo calculado nas 16 rotas PT/EN; contentor idêntico (50/1339 px e 18/354 px); altura do topo idêntica (590 px desktop, 560 px mobile); nomes dos atletas publicados com um único token; botões primários com a mesma altura; sem overflow horizontal a 1440, 1024, 768, 390 e 320 px.

## Componentes alterados
`src/styles/system.css` (tokens `--t-text`, `--t-desc`, regras do diretório), `tests/roster.spec.ts` (título do diretório passa a comparar com a página interna), novo `tests/design-consistency.spec.ts`.

## Testes
75 testes Playwright passam (67 existentes e 8 de consistência, mais uma asserção atualizada). A compilação de produção termina sem erros.

## Desempenho
Não foi possível medir com Lighthouse neste ambiente (a ferramenta não está instalada), por isso não são apresentados valores. As alterações são apenas CSS, sem JavaScript novo nem imagens novas; não é esperada regressão. Recomenda-se medir em móvel após a publicação de pré-visualização.

## Limitações
- Não existe Safari neste ambiente; a compatibilidade foi tratada por prefixos e correções, sem teste real.
- Licença de embedding das fontes por confirmar.
- Os 7 ficheiros de atletas sem página publicada ficam fora do teste dos nomes.
- Os efeitos de movimento do ponto 13 já existiam e foram mantidos; não foi adicionada biblioteca nova.

## Capturas
`docs/design-system/screenshots/contact-sheet-headers-1440.png` e `...-390.png` mostram os topos lado a lado.
