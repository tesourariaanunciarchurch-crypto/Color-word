import type { Lab, RGB } from '../types';
import type { Season } from '../classification/seasons';
import { labToRgb, lchToLab, rgbToHex } from '../color/conversions';
import { deltaE2000 } from '../color/deltaE2000';

/**
 * Geração de paletas em LCh a partir de parâmetros por estação.
 * As faixas abaixo são uma primeira versão de referência e serão refinadas
 * com curadoria de consultoras de imagem.
 */
interface SeasonParams {
  L: [number, number];
  C: [number, number];
  hues: number[];
  /** Matiz dos neutros. */
  neutralHue: number;
}

const WARM_HUES = [35, 55, 75, 95, 120, 150, 195, 250];
const COOL_HUES = [15, 345, 320, 300, 280, 230, 165, 105];
const SOFT_WARM_HUES = [40, 65, 90, 120, 160, 200, 250, 20];
const SOFT_COOL_HUES = [10, 340, 310, 285, 240, 200, 160, 110];

export const SEASON_PARAMS: Record<Season, SeasonParams> = {
  light_spring: { L: [72, 88], C: [25, 45], hues: WARM_HUES, neutralHue: 75 },
  true_spring: { L: [55, 80], C: [40, 65], hues: WARM_HUES, neutralHue: 70 },
  bright_spring: { L: [50, 75], C: [55, 80], hues: WARM_HUES, neutralHue: 70 },
  light_summer: { L: [72, 88], C: [15, 30], hues: COOL_HUES, neutralHue: 260 },
  true_summer: { L: [55, 75], C: [15, 35], hues: COOL_HUES, neutralHue: 250 },
  soft_summer: { L: [45, 70], C: [10, 25], hues: SOFT_COOL_HUES, neutralHue: 240 },
  soft_autumn: { L: [45, 68], C: [12, 28], hues: SOFT_WARM_HUES, neutralHue: 70 },
  true_autumn: { L: [35, 60], C: [30, 55], hues: WARM_HUES, neutralHue: 65 },
  deep_autumn: { L: [25, 48], C: [25, 50], hues: WARM_HUES, neutralHue: 60 },
  deep_winter: { L: [20, 45], C: [30, 60], hues: COOL_HUES, neutralHue: 270 },
  true_winter: { L: [25, 60], C: [45, 75], hues: COOL_HUES, neutralHue: 270 },
  bright_winter: { L: [40, 65], C: [55, 85], hues: COOL_HUES, neutralHue: 280 },
};

/** Estação "oposta" (inversão da característica dominante), usada para cores a evitar. */
export const OPPOSITE_SEASON: Record<Season, Season> = {
  light_spring: 'deep_winter', deep_winter: 'light_spring',
  light_summer: 'deep_autumn', deep_autumn: 'light_summer',
  bright_spring: 'soft_summer', soft_summer: 'bright_spring',
  bright_winter: 'soft_autumn', soft_autumn: 'bright_winter',
  true_spring: 'true_summer', true_summer: 'true_spring',
  true_autumn: 'true_winter', true_winter: 'true_autumn',
};

export interface PaletteColor {
  hex: string;
  rgb: RGB;
  lab: Lab;
}

export interface Palette {
  season: Season;
  recommended: PaletteColor[];
  neutrals: PaletteColor[];
  avoid: PaletteColor[];
}

/** Reduz o croma até a cor caber no gamut sRGB, preservando L* e matiz. */
export function fitToGamut(L: number, C: number, h: number): PaletteColor {
  let c = C;
  for (let i = 0; i < 60; i++) {
    const lab = lchToLab({ L, C: c, h });
    const { rgb, inGamut } = labToRgb(lab);
    if (inGamut || c <= 0) return { hex: rgbToHex(rgb), rgb, lab };
    c = Math.max(0, c - 1.5);
  }
  const lab = lchToLab({ L, C: 0, h });
  const { rgb } = labToRgb(lab);
  return { hex: rgbToHex(rgb), rgb, lab };
}

function colorsFor(p: SeasonParams): PaletteColor[] {
  const [Lmin, Lmax] = p.L;
  const [Cmin, Cmax] = p.C;
  const out: PaletteColor[] = [];
  p.hues.forEach((h, i) => {
    // Alterna claridade/croma de forma determinística para variar a cartela.
    out.push(fitToGamut(Lmax - (i % 2) * 4, Cmin + (Cmax - Cmin) * 0.6, h));
    out.push(fitToGamut(Lmin + (i % 2) * 4, Cmax, h));
  });
  return out;
}

function neutralsFor(p: SeasonParams): PaletteColor[] {
  const [Lmin, Lmax] = p.L;
  return [Lmin - 10, Lmin, (Lmin + Lmax) / 2, Lmax, Math.min(96, Lmax + 6)].map((L) =>
    fitToGamut(Math.max(8, L), 6, p.neutralHue),
  );
}

/** Remove cores quase idênticas (ΔE2000 abaixo do limite). */
function dedupe(colors: PaletteColor[], minDE = 6): PaletteColor[] {
  const kept: PaletteColor[] = [];
  for (const c of colors) if (kept.every((k) => deltaE2000(k.lab, c.lab) >= minDE)) kept.push(c);
  return kept;
}

export function generatePalette(season: Season): Palette {
  const p = SEASON_PARAMS[season];
  const opp = SEASON_PARAMS[OPPOSITE_SEASON[season]];
  return {
    season,
    recommended: dedupe(colorsFor(p)),
    neutrals: dedupe(neutralsFor(p), 3),
    avoid: dedupe(colorsFor(opp)).slice(0, 6),
  };
}
