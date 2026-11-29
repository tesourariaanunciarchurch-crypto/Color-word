import type { ImageBuffer, Mask } from '@/color-engine/types';

/** Ponto do Face Landmarker, normalizado (x, y ∈ [0,1] relativos à imagem). */
export interface Landmark {
  x: number;
  y: number;
  z: number;
}

/**
 * Categorias do modelo `selfie_multiclass_256x256` (MediaPipe):
 * 0 fundo · 1 cabelo · 2 pele do corpo · 3 pele do rosto · 4 roupa · 5 outros (acessórios).
 */
export const SEGMENT = { background: 0, hair: 1, bodySkin: 2, faceSkin: 3, clothes: 4, others: 5 } as const;

export interface SegmentationResult {
  width: number;
  height: number;
  /** Um array de 478 pontos por rosto detectado. */
  faces: Landmark[][];
  /** Máscara de categorias, já no tamanho da imagem (valor = índice da categoria). */
  categoryMask: Mask;
}

export interface SegmentationInput {
  /** Arquivo local da imagem normalizada (usado no nativo). */
  uri: string;
  /** Pixels já decodificados (usados na web). */
  pixels: ImageBuffer;
}

/** Porta da camada de visão: o restante do app não conhece o MediaPipe diretamente. */
export interface FaceSegmenter {
  readonly available: boolean;
  /** Motivo quando indisponível (ex.: Expo Go). */
  readonly unavailableReason?: string;
  segment(input: SegmentationInput): Promise<SegmentationResult>;
}
