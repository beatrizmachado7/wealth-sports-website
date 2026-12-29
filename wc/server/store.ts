/** Armazenamento chave→texto. Em produção: Netlify Blobs (sem base de dados externa). Em testes: memória. */
export interface Store { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void>; del(key: string): Promise<void>; list(prefix?: string): Promise<string[]>; /** Cria só se ainda não existir (atómico): devolve false se já existia. */ setNew(key: string, value: string): Promise<boolean>; }

/** Corre `fn` sobre a lista com um máximo de `n` em simultâneo. */
export async function pool<T, R>(items: T[], n: number, fn: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); } }));
  return out;
}

export function memoryStore(): Store {
  const m = new Map<string, string>();
  return {
    async get(k) { return m.get(k) ?? null; },
    async set(k, v) { m.set(k, v); },
    async setNew(k, v) { if (m.has(k)) return false; m.set(k, v); return true; },
    async del(k) { m.delete(k); },
    async list(p = '') { return [...m.keys()].filter((k) => k.startsWith(p)).sort(); },
  };
}

export async function blobsStore(name: string): Promise<Store> {
  const { getStore } = await import('@netlify/blobs');
  const s = getStore({ name, consistency: 'strong' });
  return {
    async get(k) { return (await s.get(k, { type: 'text' })) ?? null; },
    async set(k, v) { await s.set(k, v); },
    async setNew(k, v) { return (await s.set(k, v, { onlyIfNew: true })).modified; },
    async del(k) { await s.delete(k); },
    async list(p = '') { const out: string[] = []; const r = await s.list({ prefix: p }); for (const b of r.blobs) out.push(b.key); return out.sort(); },
  };
}
