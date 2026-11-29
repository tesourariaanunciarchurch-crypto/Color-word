import type { ImageBuffer, Lab, Mask } from '../types';
import { labToRgb, rgbToLab } from '../color/conversions';

/** Gerador pseudoaleatório determinístico (LCG) — testes reprodutíveis. */
export function lcg(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/** Amostra de pixels (em Lab, quantizada via sRGB 8 bits) em torno de uma cor alvo. */
export function samplesAround(target: Lab, n: number, noise = 2, seed = 1): Lab[] {
  const rnd = lcg(seed);
  const out: Lab[] = [];
  for (let i = 0; i < n; i++) {
    const lab = {
      L: target.L + (rnd() - 0.5) * 2 * noise,
      a: target.a + (rnd() - 0.5) * 2 * noise,
      b: target.b + (rnd() - 0.5) * 2 * noise,
    };
    out.push(rgbToLab(labToRgb(lab).rgb));
  }
  return out;
}

/** Imagem com faixas verticais de cores e as máscaras correspondentes. */
export function stripedImage(colors: Lab[], stripeW = 20, h = 30, noise = 1.5) {
  const width = stripeW * colors.length;
  const data = new Uint8ClampedArray(width * h * 4);
  const rnd = lcg(7);
  const masks: Mask[] = colors.map(() => ({ width, height: h, data: new Uint8Array(width * h) }));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < width; x++) {
      const k = Math.floor(x / stripeW);
      const c = colors[k]!;
      const { rgb } = labToRgb({
        L: c.L + (rnd() - 0.5) * 2 * noise,
        a: c.a + (rnd() - 0.5) * 2 * noise,
        b: c.b + (rnd() - 0.5) * 2 * noise,
      });
      const i = y * width + x;
      data.set([rgb.r, rgb.g, rgb.b, 255], i * 4);
      masks[k]!.data[i] = 255;
    }
  const image: ImageBuffer = { width, height: h, data };
  return { image, masks };
}
