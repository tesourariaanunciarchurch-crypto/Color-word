import { useSyncExternalStore } from 'react';
import type { AnalysisMode } from '@/color-engine/pipeline';
import type { ImageBuffer } from '@/color-engine/types';
import type { QualityReport } from '@/vision/quality/quality';
import { deleteTempPhoto } from '@/security/tempFiles';
import type { RegionMasks } from '@/vision/masks/regions';

/**
 * Foto em análise — mantida SOMENTE em memória. Ao limpar, o arquivo
 * temporário é apagado. Nada é persistido nem enviado.
 */
export interface PhotoSession {
  mode: AnalysisMode;
  uri: string;
  width: number;
  height: number;
  pixels: ImageBuffer;
  quality: QualityReport;
  /** Máscaras de pele/cabelo/olhos (ausentes se o rosto não foi validado). */
  regions?: RegionMasks;
  source: 'camera' | 'gallery';
}

let current: PhotoSession | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const photoSession = {
  get: () => current,
  set(s: PhotoSession) {
    if (current && current.uri !== s.uri) deleteTempPhoto(current.uri);
    current = s;
    emit();
  },
  clear() {
    if (current) deleteTempPhoto(current.uri);
    current = null;
    emit();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export const usePhotoSession = () => useSyncExternalStore(photoSession.subscribe, photoSession.get, photoSession.get);
