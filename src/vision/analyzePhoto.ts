import type { ImageBuffer } from '@/color-engine/types';
import type { FaceSegmenter, SegmentationResult } from '@/application/ports/FaceSegmenter';
import { assessFace } from './masks/faceQuality';
import { buildRegionMasks, type RegionMasks } from './masks/regions';
import { assessQuality, type QualityReport, withVerdict } from './quality/quality';

export interface PhotoInspection {
  quality: QualityReport;
  segmentation?: SegmentationResult;
  regions?: RegionMasks;
}

/**
 * Inspeção completa de uma foto normalizada: qualidade da imagem + rosto +
 * máscaras de regiões. Independe de UI; o segmentador é injetado (porta).
 */
export async function inspectPhoto(uri: string, pixels: ImageBuffer, segmenter: FaceSegmenter): Promise<PhotoInspection> {
  const base = assessQuality(pixels).checks;
  if (!segmenter.available) {
    return {
      quality: withVerdict([...base, { id: 'face', status: 'pending', message: segmenter.unavailableReason ?? 'Detecção do rosto indisponível.' }]),
    };
  }
  let segmentation: SegmentationResult;
  try {
    segmentation = await segmenter.segment({ uri, pixels });
  } catch {
    return { quality: withVerdict([...base, { id: 'face', status: 'fail', message: 'Não foi possível analisar o rosto nesta foto.' }]) };
  }
  const faceChecks = assessFace(segmentation);
  const quality = withVerdict([...base, ...faceChecks]);
  const faceOk = faceChecks.every((c) => c.status !== 'fail');
  return { quality, segmentation, regions: faceOk ? buildRegionMasks(segmentation) : undefined };
}
