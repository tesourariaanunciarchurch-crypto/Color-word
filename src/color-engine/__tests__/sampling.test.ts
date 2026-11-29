import { extractMaskedLab, kMeansLab, median, percentile, robustRegionStats } from '../sampling/robust';
import { applyGains, colorCastRatio, gainsFromReference } from '../whiteBalance/whiteBalance';
import { samplesAround } from '../testing/helpers';

describe('estatística robusta', () => {
  it('mediana e percentis', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(Number.isNaN(median([]))).toBe(true);
    expect(percentile([0, 10, 20, 30, 40], 50)).toBe(20);
    expect(percentile([0, 10], 25)).toBe(2.5);
  });

  it('recupera a cor alvo mesmo com 20% de outliers (reflexos e sombras)', () => {
    const target = { L: 65, a: 12, b: 18 };
    const good = samplesAround(target, 800, 2);
    const highlights = samplesAround({ L: 95, a: 1, b: 3 }, 100, 1, 2);
    const shadows = samplesAround({ L: 25, a: 8, b: 10 }, 100, 1, 3);
    const r = robustRegionStats([...good, ...highlights, ...shadows]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Math.abs(r.value.median.L - target.L)).toBeLessThan(1);
    expect(Math.abs(r.value.median.a - target.a)).toBeLessThan(1);
    expect(Math.abs(r.value.median.b - target.b)).toBeLessThan(1);
    expect(r.value.rejectedFraction).toBeGreaterThan(0.15);
  });

  it('recusa região pequena demais em vez de inventar resultado', () => {
    const r = robustRegionStats(samplesAround({ L: 60, a: 10, b: 15 }, 50));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('INSUFFICIENT_PIXELS');
  });

  it('recusa região heterogênea demais', () => {
    const mix = [
      ...samplesAround({ L: 60, a: 10, b: 15 }, 300, 1, 1),
      ...samplesAround({ L: 60, a: -40, b: -30 }, 300, 1, 2),
      ...samplesAround({ L: 60, a: 50, b: -40 }, 300, 1, 3),
    ];
    const r = robustRegionStats(mix, { lightnessPercentiles: [0, 100] });
    expect(r.ok).toBe(false);
  });

  it('extractMaskedLab valida dimensões e respeita máscara/alfa', () => {
    const img = { width: 2, height: 1, data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 0]) };
    expect(extractMaskedLab(img, { width: 1, height: 1, data: new Uint8Array([255]) }).ok).toBe(false);
    const r = extractMaskedLab(img, { width: 2, height: 1, data: new Uint8Array([255, 255]) });
    expect(r.ok && r.value.length).toBe(1); // 2º pixel tem alfa 0
    const none = extractMaskedLab(img, { width: 2, height: 1, data: new Uint8Array([0, 0]) });
    expect(none.ok && none.value.length).toBe(0);
  });

  it('k-means é determinístico e separa dois grupos', () => {
    const data = [...samplesAround({ L: 30, a: 5, b: 10 }, 300, 1, 1), ...samplesAround({ L: 60, a: -5, b: -25 }, 100, 1, 2)];
    const c1 = kMeansLab(data, 2);
    const c2 = kMeansLab(data, 2);
    expect(c1).toEqual(c2);
    expect(c1[0]!.size).toBe(300);
    expect(c1[0]!.center.L).toBeCloseTo(30, 0);
    expect(c1[1]!.center.b).toBeCloseTo(-25, 0);
    expect(kMeansLab([], 2)).toEqual([]);
  });
});

describe('balanço de branco por referência neutra', () => {
  it('neutraliza uma referência com dominante quente', () => {
    const ref = { r: 230, g: 210, b: 180 };
    expect(colorCastRatio(ref)).toBeGreaterThan(1.3);
    const g = gainsFromReference(ref)!;
    const fixed = applyGains(ref, g);
    expect(colorCastRatio({ r: Math.round(fixed.r), g: Math.round(fixed.g), b: Math.round(fixed.b) })).toBeLessThan(1.02);
  });

  it('rejeita referência escura demais', () => {
    expect(gainsFromReference({ r: 10, g: 10, b: 10 })).toBeNull();
  });
});
