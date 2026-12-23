import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
const dir = 'public/media'; const sizes = new Map<string, string>();
for (const f of existsSync(dir) ? readdirSync(dir) : []) if (f.endsWith('.webp')) { const m = await sharp(join(dir, f)).metadata(); if (m.width && m.height) sizes.set(f, `--ar:${(m.width / m.height).toFixed(4)};--mw:${m.width}px`); }
/** proporção e largura original de uma fotografia carregada no editor (public/media), para o enquadramento do topo */
export const mediaRatio = (file: string) => sizes.get(file);
