import { hexToRgb, labToLch, labToRgb, lchToLab, rgbToHex, rgbToLab } from '../color/conversions';
import { deltaE2000 } from '../color/deltaE2000';

const close = (x: number, y: number, tol: number) => expect(Math.abs(x - y)).toBeLessThanOrEqual(tol);

describe('conversões sRGB ↔ CIELAB (D65)', () => {
  it.each([
    // [rgb, L, a, b] — valores de referência (Bruce Lindbloom / CIE)
    [{ r: 255, g: 255, b: 255 }, 100, 0, 0],
    [{ r: 0, g: 0, b: 0 }, 0, 0, 0],
    [{ r: 255, g: 0, b: 0 }, 53.2408, 80.0925, 67.2032],
    [{ r: 0, g: 255, b: 0 }, 87.7347, -86.1827, 83.1793],
    [{ r: 0, g: 0, b: 255 }, 32.297, 79.1875, -107.8602],
    [{ r: 128, g: 128, b: 128 }, 53.585, 0, 0],
  ])('%o', (rgb, L, a, b) => {
    const lab = rgbToLab(rgb);
    close(lab.L, L, 0.02);
    close(lab.a, a, 0.05);
    close(lab.b, b, 0.05);
  });

  it('ida e volta sRGB → Lab → sRGB é estável', () => {
    for (let r = 0; r <= 255; r += 51)
      for (let g = 0; g <= 255; g += 51)
        for (let b = 0; b <= 255; b += 51) {
          const back = labToRgb(rgbToLab({ r, g, b }));
          expect(back.inGamut).toBe(true);
          expect(back.rgb).toEqual({ r, g, b });
        }
  });

  it('detecta cor fora do gamut sRGB', () => {
    expect(labToRgb({ L: 50, a: 0, b: -150 }).inGamut).toBe(false);
  });

  it('LCh ↔ Lab', () => {
    const lch = labToLch({ L: 50, a: 0, b: 20 });
    close(lch.C, 20, 1e-9);
    close(lch.h, 90, 1e-9);
    const lab = lchToLab({ L: 50, C: 10, h: 180 });
    close(lab.a, -10, 1e-9);
    close(lab.b, 0, 1e-9);
    expect(labToLch({ L: 50, a: 1, b: -1 }).h).toBeCloseTo(315);
  });

  it('hex', () => {
    expect(rgbToHex({ r: 255, g: 8, b: 171 })).toBe('#FF08AB');
    expect(hexToRgb('#ff08ab')).toEqual({ r: 255, g: 8, b: 171 });
    expect(() => hexToRgb('xyz')).toThrow();
  });
});

describe('CIEDE2000 — conjunto de teste de Sharma, Wu & Dalal (2005)', () => {
  it.each([
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, 0, 0], [50, -1, 2], 2.3669],
    [[50, 2.49, -0.001], [50, -2.49, 0.0009], 7.1792],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[50, 2.5, 0], [50, 3.1736, 0.5854], 1.0],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
    [[63.0109, -31.0961, -5.8663], [62.8187, -29.7946, -4.0864], 1.263],
    [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
  ])('%j vs %j = %d', (p, q, expected) => {
    const x = { L: p[0]!, a: p[1]!, b: p[2]! };
    const y = { L: q[0]!, a: q[1]!, b: q[2]! };
    close(deltaE2000(x, y), expected, 1e-4);
    close(deltaE2000(y, x), expected, 1e-4); // simetria
  });

  it('cores idênticas → 0', () => {
    expect(deltaE2000({ L: 40, a: 10, b: -5 }, { L: 40, a: 10, b: -5 })).toBe(0);
  });
});
