import type { ImageBuffer } from '@/color-engine/types';
import { srgbChannelToLinear } from '@/color-engine/color/conversions';

/**
 * Checagem de qualidade da fotografia, ANTES de qualquer análise.
 * Funções puras sobre o buffer RGBA. Limiares heurísticos centralizados
 * abaixo, calibrados para imagens normalizadas com lado maior ≈ 1024 px.
 */
export const QUALITY_THRESHOLDS = {
  minShortSide: 480,
  /** Luma média (0–255). */
  darkMeanFail: 45,
  darkMeanWarn: 70,
  brightMeanFail: 225,
  brightMeanWarn: 200,
  /** Fração de pixels estourados (luma ≥ 250) / sem detalhe (≤ 5). */
  clippedHighWarn: 0.06,
  clippedLowWarn: 0.2,
  /** Variância do Laplaciano (nitidez). */
  sharpnessFail: 12,
  sharpnessWarn: 40,
  /** Razão máx/mín das médias lineares R,G,B (gray-world). A pele é naturalmente
   *  quente, então só alertamos para dominantes realmente fortes. */
  colorCastWarn: 2.2,
} as const;

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'pending';
export type CheckId =
  | 'resolution' | 'exposure' | 'clipping' | 'sharpness' | 'colorCast'
  | 'face' | 'faceSize' | 'facePose' | 'eyesOpen';

export interface QualityCheck {
  id: CheckId;
  status: CheckStatus;
  message: string;
  value?: number;
}

export interface QualityReport {
  verdict: 'ok' | 'warn' | 'reject';
  checks: QualityCheck[];
}

const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Imagem em tons de cinza, com passo opcional para acelerar imagens grandes. */
export function toGray(img: ImageBuffer): { gray: Float32Array; width: number; height: number } {
  const { width, height, data } = img;
  const gray = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) gray[i] = luma(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!);
  return { gray, width, height };
}

export function exposureStats(img: ImageBuffer) {
  const n = img.width * img.height;
  let sum = 0;
  let hi = 0;
  let lo = 0;
  for (let i = 0; i < n; i++) {
    const y = luma(img.data[i * 4]!, img.data[i * 4 + 1]!, img.data[i * 4 + 2]!);
    sum += y;
    if (y >= 250) hi++;
    if (y <= 5) lo++;
  }
  return { mean: sum / n, clippedHigh: hi / n, clippedLow: lo / n };
}

/** Variância do Laplaciano 3×3 (4-vizinhos): medida clássica de foco. */
export function laplacianVariance(img: ImageBuffer): number {
  const { gray, width, height } = toGray(img);
  if (width < 3 || height < 3) return 0;
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const v = gray[i - width]! + gray[i + width]! + gray[i - 1]! + gray[i + 1]! - 4 * gray[i]!;
      sum += v;
      sumSq += v * v;
      count++;
    }
  const mean = sum / count;
  return sumSq / count - mean * mean;
}

/** Dominante de cor global (gray-world) em RGB linear. 1 = neutro. */
export function grayWorldCastRatio(img: ImageBuffer): number {
  const n = img.width * img.height;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < n; i++) {
    r += srgbChannelToLinear(img.data[i * 4]!);
    g += srgbChannelToLinear(img.data[i * 4 + 1]!);
    b += srgbChannelToLinear(img.data[i * 4 + 2]!);
  }
  const min = Math.max(1e-6, Math.min(r, g, b));
  return Math.max(r, g, b) / min;
}

export function assessQuality(img: ImageBuffer): QualityReport {
  const T = QUALITY_THRESHOLDS;
  const checks: QualityCheck[] = [];

  const shortSide = Math.min(img.width, img.height);
  checks.push(
    shortSide < T.minShortSide
      ? { id: 'resolution', status: 'fail', value: shortSide, message: 'Resolução baixa demais. Use uma foto maior.' }
      : { id: 'resolution', status: 'pass', value: shortSide, message: 'Resolução adequada.' },
  );

  const ex = exposureStats(img);
  if (ex.mean < T.darkMeanFail)
    checks.push({ id: 'exposure', status: 'fail', value: ex.mean, message: 'Foto muito escura. Procure mais luz.' });
  else if (ex.mean > T.brightMeanFail)
    checks.push({ id: 'exposure', status: 'fail', value: ex.mean, message: 'Foto muito clara (superexposta).' });
  else if (ex.mean < T.darkMeanWarn || ex.mean > T.brightMeanWarn)
    checks.push({ id: 'exposure', status: 'warn', value: ex.mean, message: 'Iluminação no limite; o resultado pode variar.' });
  else checks.push({ id: 'exposure', status: 'pass', value: ex.mean, message: 'Iluminação adequada.' });

  if (ex.clippedHigh > T.clippedHighWarn)
    checks.push({ id: 'clipping', status: 'warn', value: ex.clippedHigh, message: 'Há áreas estouradas (reflexo forte ou flash).' });
  else if (ex.clippedLow > T.clippedLowWarn)
    checks.push({ id: 'clipping', status: 'warn', value: ex.clippedLow, message: 'Há sombras muito fortes.' });
  else checks.push({ id: 'clipping', status: 'pass', message: 'Sem áreas estouradas ou sombras extremas.' });

  const sharp = laplacianVariance(img);
  if (sharp < T.sharpnessFail)
    checks.push({ id: 'sharpness', status: 'fail', value: sharp, message: 'Foto desfocada ou tremida.' });
  else if (sharp < T.sharpnessWarn)
    checks.push({ id: 'sharpness', status: 'warn', value: sharp, message: 'Nitidez baixa.' });
  else checks.push({ id: 'sharpness', status: 'pass', value: sharp, message: 'Foto nítida.' });

  const cast = grayWorldCastRatio(img);
  checks.push(
    cast > T.colorCastWarn
      ? { id: 'colorCast', status: 'warn', value: cast, message: 'A luz tem um tom de cor forte (lâmpada amarela, por exemplo).' }
      : { id: 'colorCast', status: 'pass', value: cast, message: 'Sem dominante de cor forte.' },
  );

  return withVerdict(checks);
}

/** Recalcula o veredito: qualquer falha → recusa; qualquer alerta → atenção. */
export function withVerdict(checks: QualityCheck[]): QualityReport {
  const verdict = checks.some((c) => c.status === 'fail')
    ? 'reject'
    : checks.some((c) => c.status === 'warn')
      ? 'warn'
      : 'ok';
  return { verdict, checks };
}
