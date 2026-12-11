import sharp from 'sharp';

/** Fotografia principal: valida o conteúdo real, corrige a orientação e gera um JPEG otimizado (máx. 2400 px). Sem SVG. */
export async function processPhoto(input: Buffer): Promise<Buffer> {
  const img = sharp(input, { failOn: 'error', limitInputPixels: 60_000_000 });
  const meta = await img.metadata().catch(() => null);
  if (!meta || !['jpeg', 'png', 'webp'].includes(meta.format || '')) throw new Error('Formato não suportado. Use JPG, PNG ou WEBP.');
  if ((meta.width || 0) < 400 || (meta.height || 0) < 400) throw new Error('A fotografia é demasiado pequena (mínimo 400 px).');
  return img.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
}

export const thumbnail = (input: Buffer, width: number) => sharp(input).resize({ width, withoutEnlargement: true }).jpeg({ quality: 78 }).toBuffer();
