/** Publicação real: um único commit no GitHub com os ficheiros alterados (o Netlify reconstrói o site a partir daí). O token vive só nas variáveis do Netlify. */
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
