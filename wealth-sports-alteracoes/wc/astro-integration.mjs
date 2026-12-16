/** Integração do Wealth Control para o servidor de desenvolvimento: expõe /__wc/api/* (só em `astro dev`). */
export default function wealthControl() {
  return {
    name: 'wealth-control-dev-api',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use('/__wc/api', async (req, res) => {
          try {
            if (req.url === '/auth/me') { res.setHeader('content-type', 'application/json'); return res.end('{"dev":true}'); }
            const mod = await server.ssrLoadModule('/wc/core/api.ts');
            const url = `http://${req.headers.host}/__wc/api${req.url}`;
            const chunks = [];
            if (req.method !== 'GET' && req.method !== 'DELETE') for await (const c of req) chunks.push(c);
            const body = chunks.length ? Buffer.concat(chunks) : undefined;
            if (body && body.length > 6_000_000) { res.statusCode = 413; return res.end('{}'); }
            const r = await mod.handle(new Request(url, { method: req.method, body, headers: { 'content-type': 'application/json' } }));
            res.statusCode = r.status;
            r.headers.forEach((v, k) => res.setHeader(k, v));
            res.end(Buffer.from(await r.arrayBuffer()));
          } catch (e) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: 'Erro interno' }));
            console.error('[wealth-control]', e);
          }
        });
      },
    },
  };
}
