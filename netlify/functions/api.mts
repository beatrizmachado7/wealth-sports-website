import type { Config } from '@netlify/functions';
import { createFromEnv } from '../../portal/server/index.ts';

let api: Awaited<ReturnType<typeof createFromEnv>> | null = null;

export default async (req: Request) => {
  try {
    api ??= await createFromEnv();
  } catch (e) {
    console.error('[portal] configuração inválida:', (e as Error).message);
    return new Response(JSON.stringify({ error: 'O portal não está configurado (ver SETUP-GUIDE.md).' }), { status: 503, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
  return api.handle(req);
};

export const config: Config = { path: '/api/*' };
