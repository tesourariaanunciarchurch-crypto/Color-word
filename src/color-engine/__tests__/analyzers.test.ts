import { analyzeSkin, classifyDepth, classifyUndertone, computeITA } from '../analyzers/skin';
import { analyzeHair, classifyHairReflect, hairLevelFromLightness } from '../analyzers/hair';
import { analyzeEyes, classifyEyeFamily } from '../analyzers/eyes';
import { samplesAround } from '../testing/helpers';

describe('pele', () => {
  it('fórmula do ITA°', () => {
    expect(computeITA({ L: 50, a: 0, b: 20 })).toBeCloseTo(0);
    expect(computeITA({ L: 70, a: 0, b: 20 })).toBeCloseTo(45);
    expect(computeITA({ L: 30, a: 0, b: 20 })).toBeCloseTo(-45);
  });

  it('classes de Chardon', () => {
    expect(classifyDepth(60)).toBe('very_light');
    expect(classifyDepth(45)).toBe('light');
    expect(classifyDepth(30)).toBe('intermediate');
    expect(classifyDepth(15)).toBe('tan');
    expect(classifyDepth(0)).toBe('brown');
    expect(classifyDepth(-40)).toBe('dark');
  });

  it('subtom por matiz', () => {
    expect(classifyUndertone(66)).toBe('warm');
    expect(classifyUndertone(55)).toBe('neutral');
    expect(classifyUndertone(40)).toBe('cool');
  });

  it('pele clara de subtom quente', () => {
    const r = analyzeSkin(samplesAround({ L: 70, a: 10, b: 22 }, 600));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.depth).toBe('light');
    expect(r.value.undertone).toBe('warm');
    expect(r.value.temperatureScore).toBeGreaterThan(0);
  });

  it('pele clara de subtom frio', () => {
    const r = analyzeSkin(samplesAround({ L: 70, a: 14, b: 12 }, 600));
    expect(r.ok && r.value.undertone).toBe('cool');
  });

  it('peles morena e escura', () => {
    // ITA = atan((42−50)/20) ≈ −21.8° → brown; atan((30−50)/18) ≈ −48° → dark
    const brown = analyzeSkin(samplesAround({ L: 42, a: 12, b: 20 }, 600));
    expect(brown.ok && brown.value.depth).toBe('brown');
    const dark = analyzeSkin(samplesAround({ L: 30, a: 10, b: 18 }, 600));
    expect(dark.ok && dark.value.depth).toBe('dark');
  });
});

describe('cabelo', () => {
  it('nível 1–10 a partir de L*', () => {
    expect(hairLevelFromLightness(10)).toBe(1);
    expect(hairLevelFromLightness(45)).toBe(6);
    expect(hairLevelFromLightness(90)).toBe(10);
  });

  it('reflexos', () => {
    expect(classifyHairReflect(5, 80)).toBe('ash');
    expect(classifyHairReflect(39, 50)).toBe('copper');
    expect(classifyHairReflect(25, 76)).toBe('golden');
    expect(classifyHairReflect(12, 62)).toBe('neutral');
  });

  it('ruivo acobreado é quente', () => {
    const r = analyzeHair(samplesAround({ L: 40, a: 25, b: 30 }, 600));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.reflect).toBe('copper');
    expect(r.value.temperature).toBe('warm');
  });

  it('loiro acinzentado é frio', () => {
    const r = analyzeHair(samplesAround({ L: 65, a: 1, b: 4 }, 600));
    expect(r.ok && r.value.reflect).toBe('ash');
    expect(r.ok && r.value.temperature).toBe('cool');
  });
});

describe('olhos', () => {
  it('famílias', () => {
    expect(classifyEyeFamily({ L: 55, C: 20, h: 260 })).toBe('blue');
    expect(classifyEyeFamily({ L: 50, C: 15, h: 130 })).toBe('green');
    expect(classifyEyeFamily({ L: 50, C: 3, h: 200 })).toBe('gray');
    expect(classifyEyeFamily({ L: 25, C: 14, h: 56 })).toBe('dark_brown');
    expect(classifyEyeFamily({ L: 45, C: 18, h: 80 })).toBe('hazel');
    expect(classifyEyeFamily({ L: 38, C: 18, h: 55 })).toBe('brown');
  });

  it('ignora a esclera que vaza na borda do anel', () => {
    const iris = samplesAround({ L: 20, a: 6, b: 12 }, 250, 3, 1);
    const sclera = samplesAround({ L: 75, a: 1, b: 3 }, 70, 3, 2);
    const r = analyzeEyes([...iris, ...sclera]);
    expect(r.ok && r.value.family).toBe('dark_brown');
  });

  it('não confunde íris cinza com esclera', () => {
    const r = analyzeEyes(samplesAround({ L: 55, a: -1, b: -3 }, 300, 2, 4));
    expect(r.ok && r.value.family).toBe('gray');
  });

  it('usa o cluster dominante e ignora a pupila escura', () => {
    const iris = samplesAround({ L: 55, a: -3, b: -20 }, 300, 2, 1);
    const pupil = samplesAround({ L: 4, a: 0, b: 0 }, 150, 1, 2);
    const r = analyzeEyes([...iris, ...pupil]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.family).toBe('blue');
    expect(r.value.temperature).toBe('cool');
  });
});
