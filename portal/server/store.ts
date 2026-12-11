/**
 * Armazenamento privado do portal (utilizadores, sessões, rascunhos, revisões, auditoria).
 * Nunca guarda conteúdo público: esse vive no repositório Git (fonte de verdade).
 *  - fs: pasta local (desenvolvimento e testes)
 *  - blobs: Netlify Blobs (produção; consistência forte)
 */
import { mkdir, readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export interface Store {
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
  getBinary(key: string): Promise<Buffer | null>;
  setBinary(key: string, data: Buffer): Promise<void>;
}

const safe = (key: string) => {
  if (!/^[a-zA-Z0-9_\-./]+$/.test(key) || key.includes('..')) throw new Error('chave inválida');
  return key;
};

export function createFsStore(dir: string): Store {
  const file = (k: string, ext: string) => join(dir, safe(k) + ext);
  return {
    async get(key) {
      try { return JSON.parse(await readFile(file(key, '.json'), 'utf8')); } catch { return null; }
    },
    async set(key, value) {
      const f = file(key, '.json');
      await mkdir(dirname(f), { recursive: true });
      await writeFile(f, JSON.stringify(value));
    },
    async delete(key) {
      await rm(file(key, '.json'), { force: true });
      await rm(file(key, '.bin'), { force: true });
    },
    async list(prefix) {
      const out: string[] = [];
      const walk = async (rel: string) => {
        let entries;
        try { entries = await readdir(join(dir, rel), { withFileTypes: true }); } catch { return; }
        for (const e of entries) {
          const p = rel ? `${rel}/${e.name}` : e.name;
          if (e.isDirectory()) await walk(p);
          else if (e.name.endsWith('.json')) { const k = p.slice(0, -5); if (k.startsWith(prefix)) out.push(k); }
        }
      };
      await walk('');
      return out.sort();
    },
    async getBinary(key) {
      try { return await readFile(file(key, '.bin')); } catch { return null; }
    },
    async setBinary(key, data) {
      const f = file(key, '.bin');
      await mkdir(dirname(f), { recursive: true });
      await writeFile(f, data);
    },
  };
}

export async function createBlobStore(name = 'wealth-portal'): Promise<Store> {
  const { getStore } = await import('@netlify/blobs');
  const s = getStore({ name, consistency: 'strong' });
  return {
    async get(key) { return (await s.get(safe(key), { type: 'json' })) as never; },
    async set(key, value) { await s.setJSON(safe(key), value as object); },
    async delete(key) { await s.delete(safe(key)); },
    async list(prefix) {
      const out: string[] = [];
      for await (const page of s.list({ prefix, paginate: true })) for (const b of page.blobs) out.push(b.key);
      return out.sort();
    },
    async getBinary(key) {
      const b = await s.get('bin/' + safe(key), { type: 'arrayBuffer' });
      return b ? Buffer.from(b) : null;
    },
    async setBinary(key, data) { await s.set('bin/' + safe(key), data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer); },
  };
}
