/**
 * Acesso ao conteúdo PUBLICADO (ficheiros do repositório).
 *  - fs: lê e escreve na pasta do projeto (desenvolvimento/testes)
 *  - github: lê o instantâneo incluído no deploy atual; escreve com UM commit por publicação
 *    (o Netlify faz o build quando o commit chega ao ramo de produção).
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';

export interface FileChange { path: string; content: Buffer | string | null } // null = apagar
export interface CommitResult { commit: string | null; mode: 'fs' | 'github' }
export interface ContentBackend {
  readText(path: string): Promise<string | null>;
  readBinary(path: string): Promise<Buffer | null>;
  list(dir: string): Promise<string[]>;
  commit(changes: FileChange[], message: string): Promise<CommitResult>;
}

/** Só permite caminhos dentro das pastas de conteúdo geridas pelo portal. */
const ALLOWED = ['src/content/', 'src/assets/uploads/', 'src/data/', 'public/parceiros/'];
export function assertManaged(path: string) {
  if (path.includes('..') || path.startsWith('/') || !ALLOWED.some((p) => path.startsWith(p))) throw new Error(`caminho não permitido: ${path}`);
}

export function createFsBackend(root: string): ContentBackend {
  const abs = (p: string) => {
    assertManaged(p);
    const f = resolve(root, p);
    if (!f.startsWith(resolve(root) + sep)) throw new Error('caminho fora da raiz');
    return f;
  };
  return {
    async readText(p) { try { return await readFile(abs(p), 'utf8'); } catch { return null; } },
    async readBinary(p) { try { return await readFile(abs(p)); } catch { return null; } },
    async list(dir) { try { return (await readdir(abs(dir.endsWith('/') ? dir : dir + '/'))).sort(); } catch { return []; } },
    async commit(changes) {
      for (const c of changes) {
        const f = abs(c.path);
        if (c.content === null) await rm(f, { force: true });
        else { await mkdir(dirname(f), { recursive: true }); await writeFile(f, c.content); }
      }
      return { commit: null, mode: 'fs' };
    },
  };
}

export interface GithubOpts { token: string; repo: string; branch: string; snapshotRoot: string; fetchImpl?: typeof fetch }

export function createGithubBackend(o: GithubOpts): ContentBackend {
  const snap = createFsBackend(o.snapshotRoot);
  const f = o.fetchImpl ?? fetch;
  const api = async (path: string, init: RequestInit = {}) => {
    const r = await f(`https://api.github.com/repos/${o.repo}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${o.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json', ...(init.headers || {}) },
    });
    if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return r.json() as Promise<any>;
  };
  return {
    readText: snap.readText, readBinary: snap.readBinary, list: snap.list,
    async commit(changes, message) {
      for (const c of changes) assertManaged(c.path);
      const ref = await api(`/git/ref/heads/${o.branch}`);
      const head = ref.object.sha as string;
      const headCommit = await api(`/git/commits/${head}`);
      const tree: any[] = [];
      for (const c of changes) {
        if (c.content === null) { tree.push({ path: c.path, mode: '100644', type: 'blob', sha: null }); continue; }
        const blob = await api('/git/blobs', { method: 'POST', body: JSON.stringify({ content: Buffer.from(c.content).toString('base64'), encoding: 'base64' }) });
        tree.push({ path: c.path, mode: '100644', type: 'blob', sha: blob.sha });
      }
      const newTree = await api('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: headCommit.tree.sha, tree }) });
      const commit = await api('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: newTree.sha, parents: [head] }) });
      await api(`/git/refs/heads/${o.branch}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
      return { commit: commit.sha as string, mode: 'github' };
    },
  };
}
