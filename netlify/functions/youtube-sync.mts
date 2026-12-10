/**
 * Verifica o canal de YouTube da Wealth de 3 em 3 horas.
 * Quando aparece um vídeo novo, pede ao Netlify para reconstruir o site
 * (o build vai buscar os vídeos e associa-os aos atletas automaticamente).
 *
 * Configuração (Netlify → Project configuration → Environment variables):
 *   BUILD_HOOK_URL  — URL do build hook (Build & deploy → Build hooks → "YouTube")
 */
import type { Config } from '@netlify/functions';
import { getStore } from '@netlify/blobs';

const CHANNEL_ID = 'UCyzBFegWAiTMd1f91dgl9Sg';

export default async () => {
  const hook = process.env.BUILD_HOOK_URL;
  if (!hook) {
    console.log('[youtube-sync] BUILD_HOOK_URL não definido — nada a fazer.');
    return;
  }
  const xml = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`).then((r) => r.text());
  const ids = [...xml.matchAll(/<yt:videoId>([^<]+)</g)].map((m) => m[1]);
  if (!ids.length) return;
  const signature = ids.join(',');
  const store = getStore('youtube-sync');
  const previous = await store.get('ids');
  if (previous === signature) {
    console.log('[youtube-sync] Sem vídeos novos.');
    return;
  }
  await store.set('ids', signature);
  if (previous === null) {
    console.log('[youtube-sync] Primeira execução — estado guardado.');
    return;
  }
  const res = await fetch(hook, { method: 'POST' });
  console.log(`[youtube-sync] Vídeos alterados — rebuild pedido (${res.status}).`);
};

export const config: Config = { schedule: '17 */3 * * *' };
