/**
 * API do painel Wealth Control em produção. Só responde no site do PAINEL (WC_ADMIN_SITE=1); no site público devolve 404.
 * Variáveis (Netlify → Environment variables): WC_ADMIN_SITE, WC_SESSION_SECRET, WC_SETUP_CODE (só para o primeiro administrador),
 * GITHUB_TOKEN, GITHUB_REPO (dono/repositório), GITHUB_BRANCH.
 */
import type { Config } from '@netlify/functions';
import { join } from 'node:path';

export const config: Config = { path: '/__wc/api/*' };
let app: Awaited<ReturnType<typeof boot>> | null = null;

async function boot() {
  const root = '/tmp/wc';
  process.env.WC_CONTENT_ROOT = root; // tem de ser definido antes de carregar o núcleo
  const [{ createApp }, { blobsStore }, core] = await Promise.all([import('../../wc/server/app.ts'), import('../../wc/server/store.ts'), import('../../wc/core/api.ts')]);
  const e = process.env;
  return createApp({
    store: await blobsStore('wc-control'), bundle: process.env.LAMBDA_TASK_ROOT ?? process.cwd(), root,
    core: core.handle,
    env: { sessionSecret: e.WC_SESSION_SECRET ?? '', setupCode: e.WC_SETUP_CODE, github: e.GITHUB_TOKEN && e.GITHUB_REPO ? { token: e.GITHUB_TOKEN, repo: e.GITHUB_REPO, branch: e.GITHUB_BRANCH || 'main' } : undefined },
  });
}

export default async (req: Request) => {
  if (process.env.WC_ADMIN_SITE !== '1') return new Response('Not found', { status: 404 });
  app ??= await boot();
  return app.handle(req);
};
