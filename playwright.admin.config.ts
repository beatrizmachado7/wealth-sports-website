import { defineConfig } from '@playwright/test';
/** Testes do painel Wealth Control (precisam do servidor de desenvolvimento, que serve a API local). */
export default defineConfig({
  testDir: './tests/admin',
  timeout: 60_000,
  reporter: [['list']],
  retries: 1, // o servidor de desenvolvimento recarrega-se após testes que publicam conteúdo; uma repetição evita falsos negativos
  use: { baseURL: 'http://localhost:4330', reducedMotion: 'reduce' },
  webServer: { command: 'npx astro dev --port 4330', port: 4330, reuseExistingServer: true, timeout: 120_000 },
});
