/**
 * Tipos do motor cromático.
 * Este módulo NÃO depende de React, Expo ou MediaPipe: recebe pixels e máscaras
 * e devolve resultados numéricos determinísticos.
 */

export interface RGB {
  r: number; // 0–255
  g: number;
  b: number;
}

export interface Lab {
  L: number; // 0–100
  a: number;
  b: number;
}

export interface LCh {
  L: number;
  C: number; // croma
  h: number; // ângulo de matiz em graus, 0–360
}

/** Buffer RGBA no formato de ImageData (4 bytes por pixel). */
export interface ImageBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}

/** Máscara binária/probabilística (1 byte por pixel, 0–255). Pixel incluso se >= limiar. */
export interface Mask {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
}

export type AnalysisErrorCode =
  | 'DIMENSION_MISMATCH'
  | 'INSUFFICIENT_PIXELS'
  | 'UNRELIABLE_SAMPLE'
  | 'INVALID_REFERENCE_WHITE';

export class AnalysisError extends Error {
  constructor(
    public readonly code: AnalysisErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AnalysisError';
  }
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: AnalysisError };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = <T>(code: AnalysisErrorCode, message: string): Result<T> => ({
  ok: false,
  error: new AnalysisError(code, message),
});

/** Estatística robusta de uma região amostrada. */
export interface RegionStats {
  /** Cor mediana em Lab (após remoção de outliers). */
  median: Lab;
  lch: LCh;
  /** Pixels usados após filtragem. */
  sampleCount: number;
  /** Fração de pixels descartados como outliers (0–1). */
  rejectedFraction: number;
  /** Dispersão típica (MAD de ΔE76 em torno da mediana). */
  spread: number;
}

export type Temperature = 'warm' | 'neutral' | 'cool';
