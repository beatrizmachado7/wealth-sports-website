import { defineConfig } from '@playwright/test';
/**
 * Testes da publicação em lote de atletas. Só dados fictícios, numa pasta temporária, com GitHub e Netlify simulados: nada sai deste computador.
 * Na raiz do projeto: `WC_KEEP_ADMIN=1 npm run build` (o teste do painel usa a página real construída) e depois `npx playwright test -c tests/lote/playwright.config.ts`.
 */
export default defineConfig({
  testDir: '.', timeout: 120_000, workers: 1, reporter: 'list',
  projects: [{ name: 'servidor', testMatch: 'servidor.spec.ts' }, { name: 'painel', testMatch: 'painel.spec.ts', use: { reducedMotion: 'reduce', deviceScaleFactor: 2 } }],
});
