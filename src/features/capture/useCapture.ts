import { useCallback, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import type { AnalysisMode } from '@/color-engine/pipeline';
import { normalizePhoto } from '@/vision/image/normalize';
import { decodeToRGBA } from '@/vision/image/decode';
import { inspectPhoto } from '@/vision/analyzePhoto';
import { faceSegmenter } from '@/vision/mediapipe/segmenter';
import { photoSession } from './photoSession';

export type CaptureSource = 'camera' | 'gallery';

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 1,
  exif: false,
  allowsEditing: false,
};

export function useCapture(mode: AnalysisMode) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const capture = useCallback(
    async (source: CaptureSource) => {
      setError(null);
      try {
        const perm =
          source === 'camera'
            ? await ImagePicker.requestCameraPermissionsAsync()
            : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setError(
            source === 'camera'
              ? 'Permita o acesso à câmera nas configurações do aparelho para tirar a foto.'
              : 'Permita o acesso às fotos nas configurações do aparelho para escolher uma imagem.',
          );
          return;
        }
        const res =
          source === 'camera'
            ? await ImagePicker.launchCameraAsync({ ...PICKER_OPTIONS, cameraType: ImagePicker.CameraType.front })
            : await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
        const asset = res.canceled ? undefined : res.assets[0];
        if (!asset) return;

        setBusy(true);
        const photo = await normalizePhoto(asset.uri, asset.width, asset.height);
        const pixels = await decodeToRGBA(photo.base64);
        const inspection = await inspectPhoto(photo.uri, pixels, faceSegmenter);
        photoSession.set({
          mode,
          uri: photo.uri,
          width: pixels.width,
          height: pixels.height,
          pixels,
          quality: inspection.quality,
          regions: inspection.regions,
          source,
        });
        if (process.env.EXPO_PUBLIC_VISION_DEBUG === '1') {
          (globalThis as Record<string, unknown>).__visionDebug = { pixels, regions: inspection.regions, quality: inspection.quality };
        }
        router.push({ pathname: '/review/[mode]', params: { mode } });
      } catch {
        setError('Não foi possível processar a foto. Tente novamente com outra imagem.');
      } finally {
        setBusy(false);
      }
    },
    [mode],
  );

  return { capture, busy, error };
}
