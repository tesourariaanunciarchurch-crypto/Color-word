import type { ImageBuffer } from '@/color-engine/types';
import { assessQuality, exposureStats, grayWorldCastRatio, laplacianVariance } from '../quality';
import { lcg } from '@/color-engine/testing/helpers';

/** Gera imagem de teste com uma função de cor por pixel. */
function makeImage(w: number, h: number, fn: (x: number, y: number) => [number, number, number]): ImageBuffer {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = fn(x, y);
      data.set([r, g, b, 255], (y * w + x) * 4);
    }
  return { width: w, height: h, data };
}

/** Textura com detalhe (ruído) em torno de um tom base: simula uma foto nítida. */
const textured = (w: number, h: number, base: [number, number, number], amp = 40, seed = 3) => {
  const rnd = lcg(seed);
  return makeImage(w, h, () => {
    const d = (rnd() - 0.5) * amp;
    return [base[0] + d, base[1] + d, base[2] + d];
  });
};

const status = (r: ReturnType<typeof assessQuality>, id: string) => r.checks.find((c) => c.id === id)?.status;

describe('checagem de qualidade', () => {
  it('foto boa: nítida, bem exposta, sem dominante → ok (exceto rosto pendente)', () => {
    const r = assessQuality(textured(640, 640, [150, 125, 110]));
    expect(r.verdict).toBe('ok');
    expect(status(r, 'face')).toBe('pending');
  });

  it('rejeita resolução baixa', () => {
    expect(status(assessQuality(textured(300, 400, [150, 125, 110])), 'resolution')).toBe('fail');
  });

  it('rejeita foto escura e foto superexposta', () => {
    expect(assessQuality(textured(500, 500, [25, 20, 18], 10)).verdict).toBe('reject');
    expect(status(assessQuality(textured(500, 500, [240, 238, 236], 10)), 'exposure')).toBe('fail');
  });

  it('rejeita foto desfocada (sem detalhe)', () => {
    // Gradiente suave: praticamente nenhuma resposta do Laplaciano.
    const blurry = makeImage(500, 500, (x) => [100 + x / 10, 90 + x / 10, 80 + x / 10]);
    expect(laplacianVariance(blurry)).toBeLessThan(1);
    expect(status(assessQuality(blurry), 'sharpness')).toBe('fail');
  });

  it('nitidez cresce com o detalhe', () => {
    expect(laplacianVariance(textured(200, 200, [120, 120, 120], 60))).toBeGreaterThan(
      laplacianVariance(textured(200, 200, [120, 120, 120], 10)),
    );
  });

  it('alerta dominante de cor forte', () => {
    const orange = textured(500, 500, [230, 140, 50], 30);
    expect(grayWorldCastRatio(orange)).toBeGreaterThan(2.2);
    expect(status(assessQuality(orange), 'colorCast')).toBe('warn');
    expect(grayWorldCastRatio(makeImage(10, 10, () => [128, 128, 128]))).toBeCloseTo(1);
  });

  it('alerta áreas estouradas', () => {
    const img = makeImage(500, 500, (x, y) => ((x + y) % 7 === 0 ? [255, 255, 255] : [140 + (x % 3) * 20, 120, 100]));
    expect(exposureStats(img).clippedHigh).toBeGreaterThan(0.1);
    expect(status(assessQuality(img), 'clipping')).toBe('warn');
  });
});
