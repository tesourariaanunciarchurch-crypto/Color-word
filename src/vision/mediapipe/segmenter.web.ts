import { FaceLandmarker, FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import type { FaceSegmenter, SegmentationInput } from '@/application/ports/FaceSegmenter';
import { resizeNearest } from '@/vision/masks/raster';

/** Web: MediaPipe Tasks (WASM) servido localmente a partir de /public/mediapipe. */
const BASE = '/mediapipe';
let loading: Promise<{ landmarker: FaceLandmarker; segmenter: ImageSegmenter }> | null = null;

function load() {
  loading ??= (async () => {
    const fileset = await FilesetResolver.forVisionTasks(`${BASE}/wasm`);
    const [landmarker, segmenter] = await Promise.all([
      FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${BASE}/models/face_landmarker.task`, delegate: 'CPU' },
        runningMode: 'IMAGE',
        numFaces: 2,
      }),
      ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${BASE}/models/selfie_multiclass_256x256.tflite`, delegate: 'CPU' },
        runningMode: 'IMAGE',
        outputCategoryMask: true,
        outputConfidenceMasks: false,
      }),
    ]);
    return { landmarker, segmenter };
  })();
  return loading;
}

export const faceSegmenter: FaceSegmenter = {
  available: true,
  async segment({ pixels }: SegmentationInput) {
    const { landmarker, segmenter } = await load();
    const img = new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height);
    const faces = landmarker.detect(img).faceLandmarks.map((f) => f.map(({ x, y, z }) => ({ x, y, z })));
    const res = segmenter.segment(img);
    try {
      const m = res.categoryMask;
      if (!m) throw new Error('Segmentação sem máscara de categorias.');
      const mask = { width: m.width, height: m.height, data: m.getAsUint8Array().slice() };
      return { width: pixels.width, height: pixels.height, faces, categoryMask: resizeNearest(mask, pixels.width, pixels.height) };
    } finally {
      res.close();
    }
  },
};
