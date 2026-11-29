import type { RGB } from '../types';
import { linearChannelToSrgb, srgbChannelToLinear } from '../color/conversions';

/**
 * Correção de balanço de branco por adaptação de von Kries em RGB linear,
 * a partir de uma referência sabidamente neutra (ex.: cartão branco/cinza na foto).
 *
 * Não estimamos o iluminante "às cegas" a partir da pele: isso enviesaria
 * justamente o subtom que queremos medir.
 */
export interface WhiteBalanceGains {
  r: number;
  g: number;
  b: number;
}

/** Calcula ganhos que tornam `reference` neutro, preservando a luminância do verde. */
export function gainsFromReference(reference: RGB): WhiteBalanceGains | null {
  const r = srgbChannelToLinear(reference.r);
  const g = srgbChannelToLinear(reference.g);
  const b = srgbChannelToLinear(reference.b);
  // Referência escura demais ou saturada não serve como neutro.
  if (Math.min(r, g, b) < 0.02) return null;
  return { r: g / r, g: 1, b: g / b };
}

export function applyGains(px: RGB, gains: WhiteBalanceGains): RGB {
  const ch = (v: number, k: number) =>
    Math.min(255, Math.max(0, linearChannelToSrgb(Math.min(1, srgbChannelToLinear(v) * k))));
  return { r: ch(px.r, gains.r), g: ch(px.g, gains.g), b: ch(px.b, gains.b) };
}

/**
 * Mede o desvio de cor de uma referência que deveria ser neutra:
 * razão entre o maior e o menor canal linear (1 = neutra).
 */
export function colorCastRatio(reference: RGB): number {
  const v = [reference.r, reference.g, reference.b].map(srgbChannelToLinear);
  const min = Math.max(1e-6, Math.min(...v));
  return Math.max(...v) / min;
}
