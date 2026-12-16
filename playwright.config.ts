import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testIgnore: '**/admin/**',
  timeout: 60_000,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { baseURL: process.env.BASE_URL || 'http://localhost:4321', reducedMotion: 'reduce' },
  webServer: process.env.BASE_URL ? undefined : { command: 'npm run preview -- --port 4321', port: 4321, reuseExistingServer: true },
});
