import type { ImageBuffer, Mask, RGB, Result } from './types';
import { fail, ok } from './types';
import { extractMaskedLab } from './sampling/robust';
import { gainsFromReference, type WhiteBalanceGains } from './whiteBalance/whiteBalance';
import { analyzeSkin, type SkinAnalysis } from './analyzers/skin';
import { analyzeHair, type HairAnalysis } from './analyzers/hair';
import { analyzeEyes, type EyeAnalysis } from './analyzers/eyes';
import { classifySeason, computeAxes, type SeasonResult } from './classification/seasons';
import { generatePalette, type Palette } from './palette/palette';

export type AnalysisMode = 'skin' | 'hair' | 'eyes' | 'complete';

export interface AnalysisInput {
  image: ImageBuffer;
  /** Máscaras produzidas pela camada de visão (MediaPipe). Só as necessárias ao modo. */
  masks: { skin?: Mask; hair?: Mask; eyes?: Mask };
  /** Cor média de uma referência neutra na foto (cartão branco/cinza), se houver. */
  referenceWhite?: RGB;
}

export interface CompleteAnalysis {
  kind: 'complete';
  skin: SkinAnalysis;
  hair: HairAnalysis;
  eyes: EyeAnalysis;
  season: SeasonResult;
  palette: Palette;
}

export type AnalysisOutput = SkinAnalysis | HairAnalysis | EyeAnalysis | CompleteAnalysis;

export interface AnalysisReport {
  mode: AnalysisMode;
  result: AnalysisOutput;
  /** Indica se houve correção por referência neutra (transparência ao usuário). */
  whiteBalanced: boolean;
  engineVersion: string;
}

export const ENGINE_VERSION = '0.1.0';

function requireMask(m: Mask | undefined, name: string): Result<Mask> {
  return m ? ok(m) : fail('INSUFFICIENT_PIXELS', `Máscara de ${name} não fornecida.`);
}

export function runColorAnalysis(mode: AnalysisMode, input: AnalysisInput): Result<AnalysisReport> {
  let wb: WhiteBalanceGains | undefined;
  if (input.referenceWhite) {
    const g = gainsFromReference(input.referenceWhite);
    if (!g) return fail('INVALID_REFERENCE_WHITE', 'A referência neutra está escura ou saturada demais.');
    wb = g;
  }
  const sample = (m: Mask) => extractMaskedLab(input.image, m, { whiteBalance: wb });

  const skin = (): Result<SkinAnalysis> => {
    const m = requireMask(input.masks.skin, 'pele');
    if (!m.ok) return m;
    const px = sample(m.value);
    return px.ok ? analyzeSkin(px.value) : px;
  };
  const hair = (): Result<HairAnalysis> => {
    const m = requireMask(input.masks.hair, 'cabelo');
    if (!m.ok) return m;
    const px = sample(m.value);
    return px.ok ? analyzeHair(px.value) : px;
  };
  const eyes = (): Result<EyeAnalysis> => {
    const m = requireMask(input.masks.eyes, 'olhos');
    if (!m.ok) return m;
    const px = sample(m.value);
    return px.ok ? analyzeEyes(px.value) : px;
  };

  let result: Result<AnalysisOutput>;
  if (mode === 'skin') result = skin();
  else if (mode === 'hair') result = hair();
  else if (mode === 'eyes') result = eyes();
  else {
    const s = skin();
    if (!s.ok) return s;
    const h = hair();
    if (!h.ok) return h;
    const e = eyes();
    if (!e.ok) return e;
    const season = classifySeason(computeAxes(s.value, h.value, e.value));
    result = ok({
      kind: 'complete',
      skin: s.value,
      hair: h.value,
      eyes: e.value,
      season,
      palette: generatePalette(season.season),
    });
  }
  if (!result.ok) return result;
  return ok({ mode, result: result.value, whiteBalanced: !!wb, engineVersion: ENGINE_VERSION });
}
