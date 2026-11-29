import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Lado maior das imagens processadas: suficiente para cor e rosto, leve para memória. */
export const MAX_SIDE = 1024;

export interface NormalizedPhoto {
  uri: string;
  width: number;
  height: number;
  /** JPEG em base64 — usado só em memória para decodificar os pixels. */
  base64: string;
}

export function targetSize(width: number, height: number, maxSide = MAX_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Redimensiona (lado maior ≤ 1024) e regrava como JPEG de alta qualidade.
 * O decodificador nativo aplica a orientação EXIF ao carregar; a imagem salva
 * já sai com a orientação correta e SEM metadados EXIF (inclusive localização).
 */
export async function normalizePhoto(uri: string, width: number, height: number): Promise<NormalizedPhoto> {
  const size = targetSize(width, height);
  const ctx = ImageManipulator.manipulate(uri);
  if (size.width !== width || size.height !== height) ctx.resize(size);
  const ref = await ctx.renderAsync();
  try {
    const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.92, base64: true });
    if (!out.base64) throw new Error('Falha ao codificar a imagem.');
    return { uri: out.uri, width: out.width, height: out.height, base64: out.base64 };
  } finally {
    ref.release();
    ctx.release();
  }
}
