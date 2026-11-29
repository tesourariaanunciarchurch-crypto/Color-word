import type { FaceSegmenter } from '@/application/ports/FaceSegmenter';
import { inspectPhoto } from '../analyzePhoto';
import { base64ToBytes } from '../mediapipe/base64';
import { parseNativeSegmentation } from '../mediapipe/parseNative';
import { lcg } from '@/color-engine/testing/helpers';

const rnd = lcg(5);
const W = 500;
const H = 600;
const data = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < W * H; i++) {
  const d = (rnd() - 0.5) * 40;
  data.set([150 + d, 125 + d, 110 + d, 255], i * 4);
}
const pixels = { width: W, height: H, data };

const segmenter = (impl: Partial<FaceSegmenter>): FaceSegmenter => ({ available: true, segment: jest.fn(), ...impl });

describe('inspectPhoto', () => {
  it('sem segmentador (Expo Go): checagem do rosto pendente, sem máscaras', async () => {
    const r = await inspectPhoto('f', pixels, { available: false, unavailableReason: 'x', segment: jest.fn() });
    expect(r.quality.checks.find((c) => c.id === 'face')?.status).toBe('pending');
    expect(r.regions).toBeUndefined();
  });

  it('nenhum rosto → recusa, sem máscaras', async () => {
    const seg = segmenter({
      segment: async () => ({ width: W, height: H, faces: [], categoryMask: { width: W, height: H, data: new Uint8Array(W * H) } }),
    });
    const r = await inspectPhoto('f', pixels, seg);
    expect(r.quality.verdict).toBe('reject');
    expect(r.regions).toBeUndefined();
  });

  it('falha do segmentador → recusa com mensagem, sem quebrar', async () => {
    const r = await inspectPhoto('f', pixels, segmenter({ segment: () => Promise.reject(new Error('boom')) }));
    expect(r.quality.checks.find((c) => c.id === 'face')?.status).toBe('fail');
  });
});

describe('dados do módulo nativo', () => {
  it('base64 → bytes', () => {
    expect(Array.from(base64ToBytes('AAEC/w=='))).toEqual([0, 1, 2, 255]);
    expect(Array.from(base64ToBytes('AQID'))).toEqual([1, 2, 3]);
  });

  it('converte pontos achatados e redimensiona a máscara', () => {
    const r = parseNativeSegmentation({
      width: 4, height: 2, faces: [[0.1, 0.2, 0, 0.3, 0.4, 0.01]], maskWidth: 2, maskHeight: 1, categoryMask: 'AQM=',
    });
    expect(r.faces[0]).toEqual([{ x: 0.1, y: 0.2, z: 0 }, { x: 0.3, y: 0.4, z: 0.01 }]);
    expect(Array.from(r.categoryMask.data)).toEqual([1, 1, 3, 3, 1, 1, 3, 3]);
  });

  it('recusa máscara com tamanho inconsistente', () => {
    expect(() =>
      parseNativeSegmentation({ width: 4, height: 2, faces: [], maskWidth: 3, maskHeight: 3, categoryMask: 'AQM=' }),
    ).toThrow();
  });
});
