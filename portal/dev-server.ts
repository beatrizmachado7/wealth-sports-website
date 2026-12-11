/**
 * Porta de entrada para desenvolvimento local do portal (http://localhost:4321/admin/):
 *  - /api/*  → API do portal (neste processo)
 *  - o resto → servidor de desenvolvimento do Astro (PORTAL_UPSTREAM, por omissão http://localhost:4323)
 * Arranque: `npm run portal:dev` (corre o Astro e este servidor em conjunto).
 */
import { createServer, request as httpRequest } from 'node:http';
import { connect } from 'node:net';
import { createFromEnv } from './server/index.ts';

const api = await createFromEnv();
const port = Number(process.env.PORTAL_PORT || 4321);
const upstream = new URL(process.env.PORTAL_UPSTREAM || 'http://localhost:4323');

const server = createServer(async (nodeReq, nodeRes) => {
  if (!nodeReq.url?.startsWith('/api/')) {
    const up = httpRequest({ host: upstream.hostname, port: upstream.port, path: nodeReq.url, method: nodeReq.method, headers: nodeReq.headers }, (r) => { nodeRes.writeHead(r.statusCode || 502, r.headers); r.pipe(nodeRes); });
    up.on('error', () => { nodeRes.statusCode = 502; nodeRes.end('O servidor de desenvolvimento do Astro não está a correr.'); });
    nodeReq.on('error', () => up.destroy());
    nodeReq.pipe(up);
    return;
  }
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
});

// HMR do Vite (websocket)
server.on('upgrade', (req, socket, head) => {
  const up = connect(Number(upstream.port), upstream.hostname, () => {
    up.write(`${req.method} ${req.url} HTTP/1.1\r\n` + Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n') + '\r\n\r\n');
    up.write(head); socket.pipe(up).pipe(socket);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});
process.on('uncaughtException', (e) => console.error('[portal] erro de rede ignorado:', e.message));

server.listen(port, () => console.log(`[portal] http://localhost:${port}/admin/  (API local + site em desenvolvimento)`));
