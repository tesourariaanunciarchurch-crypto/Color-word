import type { Landmark, SegmentationResult } from '@/application/ports/FaceSegmenter';
import { resizeNearest } from '@/vision/masks/raster';
import { base64ToBytes } from './base64';

/** Formato devolvido pelo módulo nativo (Kotlin/Swift). */
export interface NativeSegmentation {
  width: number;
  height: number;
  /** Por rosto: [x0, y0, z0, x1, y1, z1, ...] normalizados. */
  faces: number[][];
  maskWidth: number;
  maskHeight: number;
  /** Máscara de categorias (1 byte por pixel) em base64. */
  categoryMask: string;
}

export function parseNativeSegmentation(n: NativeSegmentation): SegmentationResult {
  const faces: Landmark[][] = n.faces.map((flat) => {
    const pts: Landmark[] = [];
    for (let i = 0; i + 2 < flat.length; i += 3) pts.push({ x: flat[i]!, y: flat[i + 1]!, z: flat[i + 2]! });
    return pts;
  });
  const bytes = base64ToBytes(n.categoryMask);
  if (bytes.length !== n.maskWidth * n.maskHeight) throw new Error('Máscara de segmentação com tamanho inválido.');
  const mask = resizeNearest({ width: n.maskWidth, height: n.maskHeight, data: bytes }, n.width, n.height);
  return { width: n.width, height: n.height, faces, categoryMask: mask };
}
