import type { Lab, RegionStats, Result, Temperature } from '../types';
import { ok } from '../types';
import { kMeansLab, robustRegionStats, type RobustOptions } from '../sampling/robust';
import { labToLch } from '../color/conversions';
import { THRESHOLDS } from '../thresholds';

export type EyeFamily = 'dark_brown' | 'brown' | 'hazel' | 'green' | 'blue' | 'gray';

export interface EyeAnalysis {
  kind: 'eyes';
  stats: RegionStats;
  /** Cor do cluster dominante da íris. */
  dominant: Lab;
  family: EyeFamily;
  temperature: Temperature;
  temperatureScore: number;
}

export function classifyEyeFamily({ L, C, h }: { L: number; C: number; h: number }): EyeFamily {
  const t = THRESHOLDS.eyes;
  if (C < t.grayChromaMax && L > 35) return 'gray';
  if (h >= t.blueHueMin && h <= t.blueHueMax) return 'blue';
  if (h >= t.greenHueMin && h < t.greenHueMax) return 'green';
  if (L <= t.darkBrownLMax) return 'dark_brown';
  // Matiz entre amarelo e verde com claridade média = avelã.
  if (h >= 75 && L > 40) return 'hazel';
  return 'brown';
}

function eyeTemperatureScore(family: EyeFamily, C: number): number {
  const intensity = Math.min(1, C / 25);
  switch (family) {
    case 'blue':
    case 'gray':
      return -0.5 - 0.3 * intensity;
    case 'hazel':
      return 0.4;
    case 'brown':
      return 0.2 + 0.3 * intensity;
    case 'green':
      return 0.1;
    default:
      return 0; // castanho escuro: temperatura pouco informativa
  }
}

/**
 * Espera pixels do anel da íris (já sem pupila/esclera pela máscara).
 * Remove adicionalmente pixels muito escuros (pupila residual, cílios),
 * reflexos especulares e esclera que vaza na borda, e usa o cluster dominante como cor dos olhos.
 */
export function analyzeEyes(labs: Lab[], opts?: RobustOptions): Result<EyeAnalysis> {
  const { scleraLMin, scleraChromaMax } = THRESHOLDS.eyes;
  const clean = labs.filter((c) => c.L > 8 && c.L < 92 && !(c.L > scleraLMin && Math.hypot(c.a, c.b) < scleraChromaMax));
  const r = robustRegionStats(clean, { minSamples: 60, lightnessPercentiles: [5, 95], maxRejected: 0.7, maxSpread: 16, ...opts });
  if (!r.ok) return r;
  const clusters = kMeansLab(clean, 2);
  const dominant = clusters[0]?.center ?? r.value.median;
  const lch = labToLch(dominant);
  const family = classifyEyeFamily(lch);
  const score = eyeTemperatureScore(family, lch.C);
  return ok({
    kind: 'eyes',
    stats: r.value,
    dominant,
    family,
    temperature: score > 0.15 ? 'warm' : score < -0.15 ? 'cool' : 'neutral',
    temperatureScore: score,
  });
}
