# Resultados de testes
| Fase | Suite pública | Suite admin |
|---|---|---|
| F02 | 81 ✓ | 4 ✓ |
| F03 | 81 ✓ | 17 ✓ (4 shell, 10 editor, 3 esquema) |
Build: 89 páginas OK. Capturas reais do editor feitas em computador e telemóvel.
| F03.1 | 81 ✓ | 28 ✓ (+11: 10 de estilos globais/identidade, 1 de esquema) |

F03.1 verificado ainda com build de produção com `design.json` de teste (CSS gerado na página, sem código do editor) e com o ficheiro vazio (estilo vazio, site igual).
| F03.2 | 81 ✓ | 36 ✓ (+8: 6 páginas PT/EN, substituir fotografia, publicar fotografia) |

Verificação adicional F03.2: build de produção com `about.json` e `home.json` de teste (título malicioso escapado, `/media/…` usado no topo e no hero da inicial, altura aplicada).
