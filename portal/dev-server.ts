/** Servidor local da API do portal (porta 8788). O Astro faz proxy de /api para aqui (ver astro.config.mjs). */
import { createServer } from 'node:http';
import { createFromEnv } from './server/index.ts';

const api = await createFromEnv();
const port = Number(process.env.PORTAL_API_PORT || 8788);
createServer(async (nodeReq, nodeRes) => {
  const chunks: Buffer[] = [];
  for await (const c of nodeReq) chunks.push(c as Buffer);
  const host = nodeReq.headers.host || `localhost:${port}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(nodeReq.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const body = ['GET', 'HEAD'].includes(nodeReq.method || 'GET') ? undefined : Buffer.concat(chunks);
  const res = await api.handle(new Request(`http://${host}${nodeReq.url}`, { method: nodeReq.method, headers, body }));
  const out: Record<string, string> = {};
  res.headers.forEach((v, k) => { out[k] = v; });
  nodeRes.writeHead(res.status, out);
  nodeRes.end(Buffer.from(await res.arrayBuffer()));
}).listen(port, () => console.log(`[portal] API local em http://localhost:${port}`));
