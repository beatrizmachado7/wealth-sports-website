# Demonstração do Wealth Control
Gera uma versão só-navegador do painel real: `build.py` empacota `src/admin/main.ts` com a API simulada `mock.ts` (memória do navegador) e usa um instantâneo do site real (`dist/`) no editor. Nada é guardado em ficheiros nem publicado. Caminhos absolutos em `build.py`/`mock.ts` são do ambiente de desenvolvimento.
