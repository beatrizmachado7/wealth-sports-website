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

/** Logótipo: valida o conteúdo real (sem SVG), apara as margens, centra num quadrado transparente e grava PNG (256 px). */
export async function processLogo(input: Buffer): Promise<Buffer> {
  const img = sharp(input, { failOn: 'error', limitInputPixels: 60_000_000 });
  const meta = await img.metadata().catch(() => null);
  if (!meta || !['jpeg', 'png', 'webp'].includes(meta.format || '')) throw new Error('Formato não suportado. Use PNG, JPG ou WEBP.');
  if ((meta.width || 0) < 32 || (meta.height || 0) < 32) throw new Error('O logótipo é demasiado pequeno (mínimo 32 px).');
  const base = await sharp(input).rotate().ensureAlpha().trim({ threshold: 12 }).toBuffer().catch(() => input);
  return sharp(base).resize({ width: 256, height: 256, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toBuffer();
}
