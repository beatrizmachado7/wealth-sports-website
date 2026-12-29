/** Publicação real: um único commit no GitHub com os ficheiros alterados (o Netlify reconstrói o site a partir daí). O token vive só nas variáveis do Netlify. */
import { createHash } from 'node:crypto';

export type FileChange = { path: string; content: Buffer | null };
export type GhConfig = { token: string; repo: string; branch: string; api?: string; prefix?: string };

export async function commitChanges(cfg: GhConfig, changes: FileChange[], message: string, who: { name: string; email: string }): Promise<{ sha: string; url: string }> {
  const api = (cfg.api ?? 'https://api.github.com').replace(/\/$/, '');
  const h = { authorization: `Bearer ${cfg.token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'wealth-control' };
  const call = async (method: string, path: string, body?: unknown) => {
    const r = await fetch(`${api}/repos/${cfg.repo}${path}`, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text(); if (!r.ok) throw new Error(`GitHub ${r.status}: ${t.slice(0, 160)}`); return t ? JSON.parse(t) : {};
  };
  const ref = await call('GET', `/git/ref/heads/${cfg.branch}`);
  const head = await call('GET', `/git/commits/${ref.object.sha}`);
  const pre = (cfg.prefix ?? '').replace(/^\/|\/$/g, ''); const full = (p: string) => (pre ? `${pre}/${p}` : p);
  const tree: unknown[] = [];
  for (const c of changes) {
    if (c.content === null) { tree.push({ path: full(c.path), mode: '100644', type: 'blob', sha: null }); continue; }
    const b = await call('POST', '/git/blobs', { content: c.content.toString('base64'), encoding: 'base64' });
    tree.push({ path: full(c.path), mode: '100644', type: 'blob', sha: b.sha });
  }
  const t = await call('POST', '/git/trees', { base_tree: head.tree.sha, tree });
  const now = new Date().toISOString();
  const commit = await call('POST', '/git/commits', { message, tree: t.sha, parents: [ref.object.sha], author: { name: who.name, email: who.email, date: now } });
  await call('PATCH', `/git/refs/heads/${cfg.branch}`, { sha: commit.sha, force: false });
  return { sha: commit.sha, url: `https://github.com/${cfg.repo}/commit/${commit.sha}` };
}

/* ---------- Publicação em lote: leitura do ramo e commit em passos ---------- */
export class GhError extends Error { constructor(public status: number, msg: string) { super(msg); } }
/** Identificador que o git dá a um ficheiro: permite saber se o conteúdo é o mesmo sem o descarregar. */
export const gitSha = (b: Buffer) => createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
export type TreeEntry = { path: string; mode: '100644'; type: 'blob'; sha?: string | null; content?: string };

export function ghClient(cfg: GhConfig) {
  const base = `${(cfg.api ?? 'https://api.github.com').replace(/\/$/, '')}/repos/${cfg.repo}`;
  const h = { authorization: `Bearer ${cfg.token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'wealth-control' };
  const pre = (cfg.prefix ?? '').replace(/^\/|\/$/g, ''); const full = (p: string) => (pre ? `${pre}/${p}` : p);
  const call = async (method: string, path: string, body?: unknown, ms = 20_000) => {
    const r = await fetch(base + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(ms) });
    const t = await r.text(); if (!r.ok) throw new GhError(r.status, `GitHub ${r.status}: ${t.slice(0, 160)}`); return t ? JSON.parse(t) : {};
  };
  return {
    /** Último commit do ramo e identificador de cada ficheiro. */
    async head(): Promise<{ commit: string; tree: string; files: Map<string, string> }> {
      const ref = await call('GET', `/git/ref/heads/${cfg.branch}`); const c = await call('GET', `/git/commits/${ref.object.sha}`);
      const t = await call('GET', `/git/trees/${c.tree.sha}?recursive=1`); if (t.truncated) throw new Error('O repositório é demasiado grande para ser lido de uma vez.');
      const files = new Map<string, string>(); for (const e of t.tree) if (e.type === 'blob' && (!pre || e.path.startsWith(pre + '/'))) files.set(pre ? e.path.slice(pre.length + 1) : e.path, e.sha);
      return { commit: ref.object.sha, tree: c.tree.sha, files };
    },
    async readText(sha: string): Promise<string> { return Buffer.from((await call('GET', `/git/blobs/${sha}`)).content, 'base64').toString('utf8'); },
    /** Houve algum commit neste ficheiro depois desta data? */
    async changedSince(path: string, since: string): Promise<boolean> { const l = await call('GET', `/commits?sha=${encodeURIComponent(cfg.branch)}&path=${encodeURIComponent(full(path))}&since=${encodeURIComponent(since)}&per_page=1`); return Array.isArray(l) && l.length > 0; },
    async uploadBase64(content: string): Promise<string> { return (await call('POST', '/git/blobs', { content, encoding: 'base64' }, 30_000)).sha; },
    /** Prepara o commit sem o pôr no ramo: até `moveBranch`, nada muda no site. */
    async prepareCommit(on: { commit: string; tree: string }, tree: TreeEntry[], message: string, who: { name: string; email: string }): Promise<string> {
      const t = await call('POST', '/git/trees', { base_tree: on.tree, tree: tree.map((e) => ({ ...e, path: full(e.path) })) });
      return (await call('POST', '/git/commits', { message, tree: t.sha, parents: [on.commit], author: { name: who.name, email: who.email, date: new Date().toISOString() } })).sha;
    },
    async moveBranch(sha: string): Promise<void> { await call('PATCH', `/git/refs/heads/${cfg.branch}`, { sha, force: false }); },
    /** O commit já faz parte do ramo? (para não repetir uma publicação cuja resposta se perdeu) */
    async isOnBranch(sha: string): Promise<boolean> {
      try { const c = await call('GET', `/compare/${sha}...${encodeURIComponent(cfg.branch)}`); return c.status === 'ahead' || c.status === 'identical'; } catch (e) { if (e instanceof GhError && e.status === 404) return false; throw e; }
    },
    url: (sha: string) => `https://github.com/${cfg.repo}/commit/${sha}`,
  };
}
