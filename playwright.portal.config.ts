import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/portal',
  testMatch: /.*\.e2e\.ts/,
  timeout: 60_000,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4322', reducedMotion: 'reduce', launchOptions: { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] } },
  webServer: [
    { command: 'npx astro dev --port 4323', port: 4323, reuseExistingServer: false, timeout: 120_000 },
    { command: 'bash tests/portal/start-api.sh', port: 4322, reuseExistingServer: false },
  ],
});
