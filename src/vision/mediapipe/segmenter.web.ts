import { FaceLandmarker, FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import type { FaceSegmenter, SegmentationInput } from '@/application/ports/FaceSegmenter';
import { resizeNearest } from '@/vision/masks/raster';
import { base64ToBytes } from './base64';

/** Web: MediaPipe Tasks (WASM) servido localmente a partir de /public/mediapipe. */
const BASE = '/mediapipe';
/**
 * Carrega um modelo inteiro ou, se não existir, em partes (`.part0`, `.part1`…),
 * para hospedagens com limite de tamanho por arquivo.
 */
/** Servidores de página única devolvem o index.html (200) para arquivos inexistentes. */
const isFile = (r: Response) => r.ok && !(r.headers.get('content-type') ?? '').includes('text/html');

async function loadModel(path: string): Promise<Uint8Array> {
  const whole = await fetch(path);
  if (isFile(whole)) return new Uint8Array(await whole.arrayBuffer());
  const parts: Uint8Array[] = [];
  for (let i = 0; ; i++) {
    const r = await fetch(`${path}.part${i}`);
    if (!isFile(r)) break;
    parts.push(new Uint8Array(await r.arrayBuffer()));
  }
  if (parts.length === 0) {
    // Hospedagens que só servem tipos web: modelo em base64 (`.b64.partN.txt`).
    let b64 = '';
    for (let i = 0; ; i++) {
      const r = await fetch(`${path}.b64.part${i}.txt`);
      if (!isFile(r)) break;
      b64 += await r.text();
    }
    if (b64) return base64ToBytes(b64);
    throw new Error(`Modelo não encontrado: ${path}`);
  }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

let loading: Promise<{ landmarker: FaceLandmarker; segmenter: ImageSegmenter }> | null = null;

function load() {
  loading ??= (async () => {
    const fileset = await FilesetResolver.forVisionTasks(`${BASE}/wasm`);
    const [faceModel, segModel] = await Promise.all([
      loadModel(`${BASE}/models/face_landmarker.task`),
      loadModel(`${BASE}/models/selfie_multiclass_256x256.tflite`),
    ]);
    const [landmarker, segmenter] = await Promise.all([
      FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetBuffer: faceModel, delegate: 'CPU' },
        runningMode: 'IMAGE',
        numFaces: 2,
      }),
      ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetBuffer: segModel, delegate: 'CPU' },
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
