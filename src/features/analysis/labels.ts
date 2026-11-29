import type { SkinDepth } from '@/color-engine/analyzers/skin';
import type { HairReflect } from '@/color-engine/analyzers/hair';
import type { EyeFamily } from '@/color-engine/analyzers/eyes';
import type { Axis } from '@/color-engine/classification/seasons';
import type { AnalysisErrorCode, Temperature } from '@/color-engine/types';

/** Rótulos em português para os resultados do motor (sem lógica de análise). */
export const DEPTH_PT: Record<SkinDepth, string> = {
  very_light: 'Muito clara',
  light: 'Clara',
  intermediate: 'Intermediária',
  tan: 'Morena clara',
  brown: 'Morena',
  dark: 'Escura',
};

export const TEMPERATURE_PT: Record<Temperature, string> = { warm: 'Quente', neutral: 'Neutro', cool: 'Frio' };

export const REFLECT_PT: Record<HairReflect, string> = {
  ash: 'Acinzentado',
  neutral: 'Neutro',
  golden: 'Dourado',
  copper: 'Acobreado',
};

export const EYE_FAMILY_PT: Record<EyeFamily, string> = {
  dark_brown: 'Castanho-escuro',
  brown: 'Castanho',
  hazel: 'Avelã',
  green: 'Verde',
  blue: 'Azul',
  gray: 'Cinza',
};

export const AXIS_PT: Record<Axis, { name: string; low: string; high: string }> = {
  temperature: { name: 'Temperatura', low: 'Fria', high: 'Quente' },
  value: { name: 'Claridade', low: 'Escura', high: 'Clara' },
  chroma: { name: 'Intensidade', low: 'Suave', high: 'Brilhante' },
};

export const HAIR_LEVEL_PT: Record<number, string> = {
  1: 'Preto', 2: 'Castanho muito escuro', 3: 'Castanho escuro', 4: 'Castanho médio', 5: 'Castanho claro',
  6: 'Loiro escuro', 7: 'Loiro médio', 8: 'Loiro claro', 9: 'Loiro muito claro', 10: 'Loiro claríssimo',
};

export const ERROR_PT: Record<AnalysisErrorCode, string> = {
  DIMENSION_MISMATCH: 'Erro interno ao preparar a imagem. Tente novamente.',
  INSUFFICIENT_PIXELS: 'Não há área visível suficiente para medir com segurança. Aproxime o rosto e deixe o cabelo e os olhos visíveis.',
  UNRELIABLE_SAMPLE: 'As cores medidas variam demais (luz irregular, sombras ou reflexos). Tente com uma luz mais uniforme.',
  INVALID_REFERENCE_WHITE: 'A referência branca da foto não pôde ser usada.',
};

/** Descreve a confiança (0–1) em palavras. */
export function confidencePT(c: number): string {
  if (c >= 0.6) return 'Alta';
  if (c >= 0.3) return 'Moderada';
  return 'Baixa';
}
