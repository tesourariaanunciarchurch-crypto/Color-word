import type { ImageBuffer } from '@/color-engine/types';

/** Versão web: decodifica via <canvas> do navegador (sem carregar o CanvasKit). */
export async function decodeToRGBA(base64: string): Promise<ImageBuffer> {
  const img = new Image();
  img.src = `data:image/jpeg;base64,${base64}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas indisponível.');
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width, height, data };
}
