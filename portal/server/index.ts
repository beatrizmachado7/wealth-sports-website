import { createApi } from './api.ts';
import { createFsStore, createBlobStore } from './store.ts';
import { createFsBackend, createGithubBackend } from './content-backend.ts';
import { processPhoto, processLogo, thumbnail } from './image.ts';

/**
 * Configuração por variáveis de ambiente (ver .env.example).
 *  PORTAL_MODE=local  → conteúdo e dados privados em pastas locais (desenvolvimento)
 *  PORTAL_MODE=github → leitura do instantâneo do deploy; publicação por commit no GitHub; dados privados em Netlify Blobs
 */
export async function createFromEnv(env: Record<string, string | undefined> = process.env) {
  const mode = env.PORTAL_MODE === 'github' ? 'github' : 'local';
  const openAccess = env.PORTAL_OPEN_ACCESS === 'sim';
  const secret = env.PORTAL_SESSION_SECRET || (openAccess && env.GITHUB_TOKEN ? 'acesso-direto:' + env.GITHUB_TOKEN : '');
  if (secret.length < 32) throw new Error('PORTAL_SESSION_SECRET em falta ou demasiado curta (mínimo 32 caracteres).');
  const root = env.PORTAL_CONTENT_ROOT || process.cwd();
  let store, content;
  if (mode === 'github') {
    if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) throw new Error('GITHUB_TOKEN e GITHUB_REPO são obrigatórios em PORTAL_MODE=github.');
    store = await createBlobStore();
    content = createGithubBackend({ token: env.GITHUB_TOKEN, repo: env.GITHUB_REPO, branch: env.GITHUB_BRANCH || 'main', snapshotRoot: root });
  } else {
    store = createFsStore(env.PORTAL_DATA_DIR || `${root}/.portal-data`);
    content = createFsBackend(root);
  }
  return createApi({
    store, content, secret, setupToken: env.PORTAL_SETUP_TOKEN || undefined, openAccess, secureCookies: mode === 'github' || env.PORTAL_SECURE_COOKIES === '1',
    processImage: processPhoto, processLogo, thumbnail,
    netlify: env.NETLIFY_API_TOKEN && env.NETLIFY_SITE_ID ? { token: env.NETLIFY_API_TOKEN, siteId: env.NETLIFY_SITE_ID } : undefined,
  });
}
