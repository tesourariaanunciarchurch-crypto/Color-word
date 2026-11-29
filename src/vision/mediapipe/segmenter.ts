import { requireOptionalNativeModule } from 'expo-modules-core';
import type { FaceSegmenter, SegmentationInput } from '@/application/ports/FaceSegmenter';
import { type NativeSegmentation, parseNativeSegmentation } from './parseNative';

interface NativeModule {
  segment(uri: string): Promise<NativeSegmentation>;
}

/** iOS/Android: usa o módulo nativo local `modules/mediapipe-vision`. */
const Native = requireOptionalNativeModule<NativeModule>('MediapipeVision');

export const faceSegmenter: FaceSegmenter = {
  available: Native != null,
  unavailableReason: Native
    ? undefined
    : 'A detecção do rosto exige a versão de desenvolvimento do app (não funciona no Expo Go).',
  async segment({ uri }: SegmentationInput) {
    if (!Native) throw new Error('Módulo MediaPipe indisponível.');
    return parseNativeSegmentation(await Native.segment(uri));
  },
};
