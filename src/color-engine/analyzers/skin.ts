import type { Lab, RegionStats, Result, Temperature } from '../types';
import { ok } from '../types';
import { robustRegionStats, type RobustOptions } from '../sampling/robust';
import { THRESHOLDS } from '../thresholds';

export type SkinDepth = 'very_light' | 'light' | 'intermediate' | 'tan' | 'brown' | 'dark';

export interface SkinAnalysis {
  kind: 'skin';
  stats: RegionStats;
  /** Ângulo tipológico individual, em graus. */
  ita: number;
  depth: SkinDepth;
  undertone: Temperature;
  /** Escore contínuo de temperatura: −1 (frio) … +1 (quente). */
  temperatureScore: number;
}

/** ITA° = arctan((L* − 50) / b*) × 180/π  (Chardon et al., 1991). */
export function computeITA({ L, b }: Lab): number {
  // atan2 trata b* ≈ 0 sem divisão por zero e mantém o quadrante correto para b* > 0.
  return (Math.atan2(L - 50, b) * 180) / Math.PI;
}

export function classifyDepth(ita: number): SkinDepth {
  const t = THRESHOLDS.ita;
  if (ita > t.veryLight) return 'very_light';
  if (ita > t.light) return 'light';
  if (ita > t.intermediate) return 'intermediate';
  if (ita > t.tan) return 'tan';
  if (ita > t.brown) return 'brown';
  return 'dark';
}

export function skinTemperatureScore(hue: number): number {
  const { warmHueMin, coolHueMax } = THRESHOLDS.skinUndertone;
  const mid = (warmHueMin + coolHueMax) / 2;
  const half = (warmHueMin - coolHueMax) / 2;
  // Satura em ±1 a uma "meia-faixa" além dos limiares.
  return Math.max(-1, Math.min(1, (hue - mid) / (half * 2)));
}

export function classifyUndertone(hue: number): Temperature {
  const { warmHueMin, coolHueMax } = THRESHOLDS.skinUndertone;
  if (hue >= warmHueMin) return 'warm';
  if (hue <= coolHueMax) return 'cool';
  return 'neutral';
}

export function analyzeSkin(labs: Lab[], opts?: RobustOptions): Result<SkinAnalysis> {
  const r = robustRegionStats(labs, opts);
  if (!r.ok) return r;
  const stats = r.value;
  const ita = computeITA(stats.median);
  return ok({
    kind: 'skin',
    stats,
    ita,
    depth: classifyDepth(ita),
    undertone: classifyUndertone(stats.lch.h),
    temperatureScore: skinTemperatureScore(stats.lch.h),
  });
}
