import { defineMiddleware } from 'astro:middleware';
import { htmlTransfermarkt } from './data/links';

/** Última rede de segurança, em cada página gerada (e na pré-visualização do painel): nenhum link sai para transfermarkt.pt. */
export const onRequest = defineMiddleware(async (ctx, next) => {
  const res = await next();
  if (!res.headers.get('content-type')?.includes('text/html') || ctx.url.pathname.startsWith('/admin')) return res;
  const html = await res.text();
  return new Response(htmlTransfermarkt(html), { status: res.status, statusText: res.statusText, headers: res.headers });
});
