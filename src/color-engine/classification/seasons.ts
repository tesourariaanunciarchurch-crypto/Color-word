import type { SkinAnalysis } from '../analyzers/skin';
import type { HairAnalysis } from '../analyzers/hair';
import type { EyeAnalysis } from '../analyzers/eyes';
import { THRESHOLDS } from '../thresholds';

/**
 * Sistema de 12 estações baseado em três eixos (temperatura, valor, croma),
 * com a característica dominante definindo a família — abordagem usada na
 * análise sazonal expandida (derivada de Munsell: matiz, valor, croma).
 */
export type Season =
  | 'light_spring' | 'true_spring' | 'bright_spring'
  | 'light_summer' | 'true_summer' | 'soft_summer'
  | 'soft_autumn' | 'true_autumn' | 'deep_autumn'
  | 'deep_winter' | 'true_winter' | 'bright_winter';

export const SEASON_LABELS_PT: Record<Season, string> = {
  light_spring: 'Primavera Clara',
  true_spring: 'Primavera Pura',
  bright_spring: 'Primavera Brilhante',
  light_summer: 'Verão Claro',
  true_summer: 'Verão Puro',
  soft_summer: 'Verão Suave',
  soft_autumn: 'Outono Suave',
  true_autumn: 'Outono Puro',
  deep_autumn: 'Outono Profundo',
  deep_winter: 'Inverno Profundo',
  true_winter: 'Inverno Puro',
  bright_winter: 'Inverno Brilhante',
};

export interface SeasonAxes {
  /** −1 frio … +1 quente */
  temperature: number;
  /** −1 escuro … +1 claro */
  value: number;
  /** −1 suave … +1 brilhante (inclui contraste) */
  chroma: number;
  /** ΔL* máximo entre as regiões (contraste pessoal). */
  contrastL: number;
}

export type Axis = 'temperature' | 'value' | 'chroma';

export interface SeasonResult {
  season: Season;
  dominantAxis: Axis;
  axes: SeasonAxes;
  /** 0–1: intensidade da característica dominante. */
  confidence: number;
  /** Preenchido quando dois eixos estão empatados (resultado de fronteira). */
  alternative?: Season;
}

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

export function computeAxes(skin: SkinAnalysis, hair: HairAnalysis, eyes: EyeAnalysis): SeasonAxes {
  const a = THRESHOLDS.axes;
  const temperature = clamp1(0.6 * skin.temperatureScore + 0.25 * hair.temperatureScore + 0.15 * eyes.temperatureScore);

  const meanL = 0.4 * skin.stats.median.L + 0.4 * hair.stats.median.L + 0.2 * eyes.dominant.L;
  const value = clamp1((meanL - a.valueMidL) / a.valueRangeL);

  const sL = skin.stats.median.L;
  const contrastL = Math.max(Math.abs(sL - hair.stats.median.L), Math.abs(sL - eyes.dominant.L));
  const meanC = (skin.stats.lch.C + hair.stats.lch.C + Math.hypot(eyes.dominant.a, eyes.dominant.b)) / 3;
  const chromaNorm = clamp1((meanC - a.chromaMid) / a.chromaRange);
  const contrastNorm = clamp1((contrastL - a.contrastMid) / a.contrastRange);
  const chroma = clamp1(0.5 * chromaNorm + 0.5 * contrastNorm);

  return { temperature, value, chroma, contrastL };
}

/** Estação dado o eixo dominante e os demais eixos (regra determinística). */
export function seasonFor(dominant: Axis, ax: SeasonAxes): Season {
  const warm = ax.temperature > 0 || (ax.temperature === 0 && ax.chroma >= 0);
  switch (dominant) {
    case 'temperature':
      if (ax.temperature >= 0) return ax.value + ax.chroma >= 0 ? 'true_spring' : 'true_autumn';
      return ax.chroma - ax.value >= 0 ? 'true_winter' : 'true_summer';
    case 'value':
      if (ax.value >= 0) return warm ? 'light_spring' : 'light_summer';
      return warm ? 'deep_autumn' : 'deep_winter';
    case 'chroma':
      if (ax.chroma >= 0) return warm ? 'bright_spring' : 'bright_winter';
      return warm ? 'soft_autumn' : 'soft_summer';
  }
}

export function classifySeason(axes: SeasonAxes): SeasonResult {
  const ranked = (['temperature', 'value', 'chroma'] as Axis[])
    .map((axis) => ({ axis, mag: Math.abs(axes[axis]) }))
    .sort((x, y) => y.mag - x.mag);
  const top = ranked[0]!;
  const second = ranked[1]!;
  const season = seasonFor(top.axis, axes);
  const result: SeasonResult = { season, dominantAxis: top.axis, axes, confidence: Math.min(1, top.mag) };
  if (top.mag - second.mag < THRESHOLDS.axes.ambiguityMargin) {
    const alt = seasonFor(second.axis, axes);
    if (alt !== season) result.alternative = alt;
  }
  return result;
}
