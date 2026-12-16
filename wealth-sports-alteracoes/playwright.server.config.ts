import { defineConfig } from '@playwright/test';
/** Testes do servidor do painel (login, utilizadores, publicação no GitHub simulado). Não precisam de navegador nem de servidor web. */
export default defineConfig({ testDir: 'tests/server', timeout: 60_000, workers: 1, reporter: 'list' });
