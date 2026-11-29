import type { Lab, RegionStats, Result, Temperature } from '../types';
import { ok } from '../types';
import { robustRegionStats, type RobustOptions } from '../sampling/robust';
import { THRESHOLDS } from '../thresholds';

export type HairReflect = 'ash' | 'neutral' | 'golden' | 'copper';

export interface HairAnalysis {
  kind: 'hair';
  stats: RegionStats;
  /** Nível aproximado na escala de colorimetria capilar (1 = preto … 10 = loiro muito claro). */
  level: number;
  reflect: HairReflect;
  temperature: Temperature;
  temperatureScore: number;
}

/**
 * Mapeia L* para a escala 1–10. Aproximação linear entre L*≈15 (nível 1) e
 * L*≈75 (nível 10); a calibrar com cartela física de referência.
 */
export function hairLevelFromLightness(L: number): number {
  const level = 1 + ((L - 15) / (75 - 15)) * 9;
  return Math.round(Math.max(1, Math.min(10, level)));
}

export function classifyHairReflect(C: number, h: number): HairReflect {
  const t = THRESHOLDS.hair;
  if (C < t.ashChromaMax) return 'ash';
  if (h < t.copperHueMax && C >= t.copperChromaMin) return 'copper';
  if (h >= t.goldenHueMin) return 'golden';
  return 'neutral';
}

export function hairTemperatureScore(C: number, reflect: HairReflect): number {
  const intensity = Math.min(1, C / 30);
  switch (reflect) {
    case 'ash':
      return -0.6;
    case 'copper':
      return 0.4 + 0.6 * intensity;
    case 'golden':
      return 0.2 + 0.5 * intensity;
    default:
      return 0;
  }
}

export function analyzeHair(labs: Lab[], opts?: RobustOptions): Result<HairAnalysis> {
  // Cabelo tem mais variação natural (mechas, brilho): percentis e MAD mais tolerantes.
  const r = robustRegionStats(labs, { lightnessPercentiles: [15, 85], madK: 3.5, maxRejected: 0.7, maxSpread: 16, ...opts });
  if (!r.ok) return r;
  const stats = r.value;
  const reflect = classifyHairReflect(stats.lch.C, stats.lch.h);
  const score = hairTemperatureScore(stats.lch.C, reflect);
  return ok({
    kind: 'hair',
    stats,
    level: hairLevelFromLightness(stats.median.L),
    reflect,
    temperature: score > 0.15 ? 'warm' : score < -0.15 ? 'cool' : 'neutral',
    temperatureScore: score,
  });
}
