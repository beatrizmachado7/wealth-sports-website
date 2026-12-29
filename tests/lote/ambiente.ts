/** Ambiente isolado: 24 atletas fictícios, armazenamento em memória, GitHub simulado (com commits e ficheiros de verdade) e Netlify simulado. */
import { createServer, type Server } from 'node:http';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

export const BASE = 'https://painel.test';
const gitSha = (b: Buffer) => createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
const walk = (d: string, r = ''): string[] => readdirSync(join(d, r), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d, join(r, e.name)) : [join(r, e.name)]));
export const id = (n: number) => `atleta-ficticio-${String(n).padStart(2, '0')}`;
export const nome = (n: number) => `Atleta Fictício ${String(n).padStart(2, '0')}`;
export const N = 24;

export const foto = (cor: string, w = 600, h = 800) => sharp({ create: { width: w, height: h, channels: 3, background: cor } }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><circle cx="${w / 2}" cy="${h * .35}" r="${w * .18}" fill="#fff" opacity=".85"/><rect x="${w * .2}" y="${h * .58}" width="${w * .6}" height="${h * .42}" rx="60" fill="#fff" opacity=".85"/></svg>`) }]).jpeg().toBuffer();
export const recorte = (cor: string) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><circle cx="300" cy="230" r="120" fill="${cor}"/><rect x="110" y="370" width="380" height="530" rx="70" fill="${cor}"/></svg>`)).png().toBuffer();
export const cor = (n: number, l = 40) => `hsl(${(n * 47) % 360},55%,${l}%)`;

export class FakeGitHub {
  blobs = new Map<string, Buffer>(); trees = new Map<string, Map<string, string>>(); commits = new Map<string, { tree: string; parent: string; message: string; files: string[]; date: number }>();
  head = ''; /** commits que entraram no ramo pelo painel */ pushed: string[] = []; /** publicações que o Netlify teria feito */ deploys: string[] = []; blobUploads = 0; requests: string[] = [];
  /** avarias a simular */ fail: { blobAt?: number; tree?: boolean; patch?: 'antes' | 'depois'; beforePatch?: () => void | Promise<void>; delay?: number } = {};
  server!: Server; url = ''; private n = 0;
  private sha(x: string) { return createHash('sha1').update(x + this.n++).digest('hex'); }
  seed(dir: string) { const t = new Map<string, string>(); for (const f of walk(dir)) { const b = readFileSync(join(dir, f)); const s = gitSha(b); this.blobs.set(s, b); t.set(f, s); } const ts = this.sha('t'); this.trees.set(ts, t); this.head = this.sha('c'); this.commits.set(this.head, { tree: ts, parent: '', message: 'início', files: [], date: Date.now() - 30 * 86_400_000 }); }
  files() { return this.trees.get(this.commits.get(this.head)!.tree)!; }
  read(p: string) { const s = this.files().get(p); return s ? this.blobs.get(s)! : null; }
  private apply(tree: Map<string, string>, message: string, parent = this.head) { const ts = this.sha('t'); this.trees.set(ts, tree); const before = this.trees.get(this.commits.get(parent)!.tree)!; const files = [...new Set([...before.keys(), ...tree.keys()])].filter((p) => before.get(p) !== tree.get(p)); const c = this.sha('c'); this.commits.set(c, { tree: ts, parent, message, files, date: Date.now() }); return c; }
  /** outra pessoa grava no repositório (fora do painel) */
  external(path: string, text: string) { const b = Buffer.from(text); const s = gitSha(b); this.blobs.set(s, b); const t = new Map(this.files()); t.set(path, s); this.head = this.apply(t, 'alteração externa'); }
  private history() { const out: string[] = []; for (let c = this.head; c; c = this.commits.get(c)!.parent) out.push(c); return out; }
  /** o Netlify acaba de publicar: o pacote do painel passa a ter o conteúdo do repositório */
  deployTo(dir: string) { rmSync(join(dir, 'src'), { recursive: true, force: true }); for (const [p, s] of this.files()) { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), this.blobs.get(s)!); } }
  async start() {
    this.server = createServer((req, res) => { const ch: Buffer[] = []; req.on('data', (c) => ch.push(c)); req.on('end', async () => {
      const b: any = ch.length ? JSON.parse(Buffer.concat(ch).toString()) : {}; const u = new URL(req.url!, 'http://x'); const p = u.pathname.replace('/repos/ficticio/site', ''); this.requests.push(`${req.method} ${p}`);
      const out = (o: unknown, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (req.headers.authorization !== 'Bearer simulado') return out({ message: 'Bad credentials' }, 401);
      if (this.fail.delay) await new Promise((r) => setTimeout(r, this.fail.delay));
      let m: RegExpMatchArray | null;
      if (p === '/git/ref/heads/main') return out({ object: { sha: this.head } });
      if ((m = p.match(/^\/git\/commits\/(\w+)$/))) return out({ tree: { sha: this.commits.get(m[1])!.tree } });
      if ((m = p.match(/^\/git\/trees\/(\w+)$/))) return out({ tree: [...this.trees.get(m[1])!].map(([path, sha]) => ({ path, sha, type: 'blob' })) });
      if ((m = p.match(/^\/git\/blobs\/(\w+)$/))) return out({ content: this.blobs.get(m[1])!.toString('base64') });
      if (p === '/commits') { const l = this.history().map((c) => this.commits.get(c)!).filter((c) => c.files.includes(u.searchParams.get('path')!) && c.date >= +new Date(u.searchParams.get('since')!)); return out(l.slice(0, 1).map(() => ({ sha: 'x' }))); }
      if ((m = p.match(/^\/compare\/(\w+)\.\.\.main$/))) return this.commits.has(m[1]) ? out({ status: this.head === m[1] ? 'identical' : this.history().includes(m[1]) ? 'ahead' : 'diverged' }) : out({ message: 'Not Found' }, 404);
      if (p === '/git/blobs') { this.blobUploads++; if (this.fail.blobAt === this.blobUploads) return out({ message: 'avaria simulada' }, 422); const buf = Buffer.from(b.content, 'base64'); const s = gitSha(buf); this.blobs.set(s, buf); return out({ sha: s }, 201); }
      if (p === '/git/trees') { if (this.fail.tree) return out({ message: 'avaria simulada' }, 500); const t = new Map(this.trees.get(b.base_tree)!); for (const e of b.tree) { if (e.sha === null) { if (!t.delete(e.path)) return out({ message: 'GitRPC::BadObjectState' }, 422); } else { const s = e.content !== undefined ? gitSha(Buffer.from(e.content)) : e.sha; if (e.content !== undefined) this.blobs.set(s, Buffer.from(e.content)); if (!this.blobs.has(s)) return out({ message: 'blob desconhecido' }, 422); t.set(e.path, s); } } const ts = this.sha('t'); this.trees.set(ts, t); return out({ sha: ts }, 201); }
      if (p === '/git/commits') { const c = this.apply(this.trees.get(b.tree)!, b.message, b.parents[0]); return out({ sha: c }, 201); }
      if (p === '/git/refs/heads/main') {
        const hook = this.fail.beforePatch; this.fail.beforePatch = undefined; await hook?.();
        if (this.fail.patch === 'antes') return out({ message: 'avaria simulada' }, 500);
        if (this.commits.get(b.sha)!.parent !== this.head) return out({ message: 'Update is not a fast forward' }, 422);
        this.head = b.sha; this.pushed.push(b.sha); this.deploys.push(b.sha); // o Netlify publica uma vez por cada avanço do ramo
        if (this.fail.patch === 'depois') { req.socket.destroy(); return; }
        return out({});
      }
      out({ message: 'nope ' + p }, 404);
    }); });
    await new Promise<void>((r) => this.server.listen(0, r)); this.url = `http://127.0.0.1:${(this.server.address() as any).port}`;
  }
}

export async function ambiente(opts: { budgetMs?: number } = {}) {
  const base = mkdtempSync(join(tmpdir(), 'wc-lote-')); const bundle = join(base, 'pacote'), repo = join(base, 'repo'), root = join(base, 'area');
  const put = (p: string, b: Buffer | string) => { mkdirSync(dirname(join(repo, p)), { recursive: true }); writeFileSync(join(repo, p), b); };
  for (let n = 1; n <= N; n++) {
    put(`src/assets/uploads/atletas/${id(n)}.jpg`, await foto(cor(n)));
    if (n % 3 === 0) put(`src/assets/uploads/perfil/${id(n)}-${'0'.repeat(10)}${String(n).padStart(2, '0')}.png`, await recorte(cor(n)));
    put(`src/content/atletas/${id(n)}.md`, `---\nname: "${nome(n)}"\nposition: "Médio Centro"\ncountries: ["PT"]\nclub: "Clube Fictício ${1 + (n % 4)}"\ncompetition: "Liga Fictícia"\nbirthDate: ${n === 21 ? new Date().getFullYear() - 15 : 2000}-03-10\nheight: ${170 + n}\nfoot: "Direito"\nphoto: ../../assets/uploads/atletas/${id(n)}.jpg\n${n % 3 === 0 ? `perfilPng: ../../assets/uploads/perfil/${id(n)}-${'0'.repeat(10)}${String(n).padStart(2, '0')}.png\n` : ''}order: 100\npublished: ${n !== 22}\nstatus: "validar"\n${n === 21 ? 'hideFields: ["birthDate"]\n' : ''}links:\n  transfermarkt: "https://www.transfermarkt.com/ficticio/${n}"\nhighlights: []\n---\n\nBiografia fictícia ${n}.\n`);
  }
  put('src/data/ordem-atletas.json', JSON.stringify({ ordem: [id(1)], alas: [] })); for (const p of ['src/content/visual', 'public/media', 'src/data/site.json', 'src/data/social.json', 'src/data/partners.json']) cpSync(p, join(repo, p), { recursive: true });
  cpSync(repo, bundle, { recursive: true }); mkdirSync(root, { recursive: true }); process.env.WC_CONTENT_ROOT = root;
  const gh = new FakeGitHub(); gh.seed(repo); await gh.start();
  const { createApp } = await import('../../wc/server/app.ts'); const { memoryStore } = await import('../../wc/server/store.ts'); const core = await import('../../wc/core/api.ts');
  const store = memoryStore();
  // cada instância da função tem a sua própria área de trabalho, como em produção
  let k = 0; const mk = (batchBudgetMs = opts.budgetMs) => { const area = k++ ? `${root}-${k}` : root; return Object.assign(createApp({ store, bundle, root: area, core: core.handle, batchBudgetMs, env: { sessionSecret: 'x'.repeat(40), setupCode: 'codigo-de-teste', secureCookie: false, github: { token: 'simulado', repo: 'ficticio/site', branch: 'main', api: gh.url } } }), { area }); };
  const app = mk();
  const call = async (a: any, method: string, path: string, body?: unknown, cookie = '', origin: string | null = BASE) => { if (!path.startsWith('/lote/')) process.env.WC_CONTENT_ROOT = a.area; const r: Response = await a.handle(new Request(BASE + '/__wc/api' + path, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...(origin ? { origin } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })); let j: any = null; try { j = await r.clone().json(); } catch { /* não é JSON */ } return { status: r.status, j, r, cookie: r.headers.get('set-cookie')?.split(';')[0] ?? '' }; };
  const admin = (await call(app, 'POST', '/auth/setup', { email: 'teste@exemplo.pt', name: 'Pessoa de Teste', password: 'Palavra-passe-12345', code: 'codigo-de-teste' })).cookie;
  /** guarda um rascunho exatamente como o formulário do painel */
  const rascunho = async (n: number, change: Record<string, unknown> = {}, imgs: { foto?: string; png?: string | null } = {}, a: any = app) => {
    const d = (await call(a, 'GET', `/people/atletas/${id(n)}`, undefined, admin)).j; const s = d.draft ?? d.published; const extra: Record<string, unknown> = {};
    if (imgs.foto) extra.photo = (await call(a, 'POST', '/people/photo', { data: (await foto(imgs.foto)).toString('base64') }, admin)).j.photo;
    if (imgs.png) extra.perfilPng = (await call(a, 'POST', '/people/perfil-png', { data: (await recorte(imgs.png)).toString('base64') }, admin)).j.perfilPng; else if (imgs.png === null) extra.perfilPng = '';
    const r = await call(a, 'PUT', `/people/atletas/${id(n)}/draft`, { ...s.front, body: s.body, birthDate: String(s.front.birthDate).slice(0, 10), published: s.front.published !== false, ...extra, ...change }, admin);
    if (r.status !== 200) throw new Error(JSON.stringify(r.j));
  };
  const pendentes = async () => (await store.list('draft:people/atletas/')).map((k) => k.slice(21, -5));
  const limpar = async () => { for (const k of await store.list('draft:')) await store.del(k); await store.set('drafts:version', String(Math.random())); gh.fail = {}; };
  return { gh, store, app, mk, call, admin, bundle, root, rascunho, pendentes, limpar, fim: () => { gh.server.close(); rmSync(base, { recursive: true, force: true }); } };
}
