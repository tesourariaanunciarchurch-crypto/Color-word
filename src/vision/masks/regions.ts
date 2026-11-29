import type { Mask } from '@/color-engine/types';
import { type Landmark, SEGMENT, type SegmentationResult } from '@/application/ports/FaceSegmenter';
import {
  CHEEK_A, CHEEK_B, EYE_CONTOUR_A, EYE_CONTOUR_B, FOREHEAD, IRIS_A, IRIS_B, LANDMARK_COUNT,
} from './landmarks';
import { emptyMask, erode, fillPolygon, fillRing, fromCategories, intersect, type Point } from './raster';

export interface RegionMasks {
  skin: Mask;
  hair: Mask;
  eyes: Mask;
}

const toPx = (l: Landmark, w: number, h: number): Point => ({ x: l.x * w, y: l.y * h });

/**
 * Constrói as máscaras de amostragem a partir dos pontos faciais e da
 * segmentação multiclasse. Exige exatamente um rosto (validado antes).
 */
export function buildRegionMasks(seg: SegmentationResult): RegionMasks {
  const { width: w, height: h } = seg;
  const face = seg.faces[0];
  if (!face || face.length < LANDMARK_COUNT) throw new Error('Pontos faciais incompletos.');
  const P = (i: number) => toPx(face[i]!, w, h);

  // Escala do rosto: distância entre os cantos externos dos olhos.
  const eyeSpan = Math.hypot(P(33).x - P(263).x, P(33).y - P(263).y);

  // ── Pele: bochechas + testa, restritas à pele do rosto segundo a segmentação
  //    (remove franja, óculos, barba) e erodidas para afastar das bordas.
  const skinGeo = emptyMask(w, h);
  for (const poly of [CHEEK_A, CHEEK_B, FOREHEAD]) fillPolygon(skinGeo, poly.map(P));
  const faceSkin = fromCategories(seg.categoryMask, [SEGMENT.faceSkin]);
  const skin = intersect(skinGeo, erode(faceSkin, Math.max(1, Math.round(eyeSpan * 0.02))));

  // ── Cabelo: categoria "cabelo" erodida (bordas misturam fundo e pele).
  const hair = erode(fromCategories(seg.categoryMask, [SEGMENT.hair]), Math.max(1, Math.round(eyeSpan * 0.03)));

  // ── Olhos: anel da íris (sem pupila e sem borda escura do limbo),
  //    limitado à abertura do olho (exclui pálpebras e cílios).
  const eyes = emptyMask(w, h);
  for (const [iris, contour] of [
    [IRIS_A, EYE_CONTOUR_A],
    [IRIS_B, EYE_CONTOUR_B],
  ] as const) {
    const c = P(iris.center);
    const r = iris.ring.reduce((s, i) => s + Math.hypot(P(i).x - c.x, P(i).y - c.y), 0) / iris.ring.length;
    const ring = emptyMask(w, h);
    fillRing(ring, c, r * 0.85, r * 0.4);
    const opening = emptyMask(w, h);
    fillPolygon(opening, contour.map(P));
    const part = intersect(ring, erode(opening, 1));
    for (let i = 0; i < part.data.length; i++) if (part.data[i]) eyes.data[i] = 255;
  }

  return { skin, hair, eyes };
}
