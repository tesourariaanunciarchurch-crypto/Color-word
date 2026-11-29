import { classifySeason, seasonFor, SEASON_LABELS_PT, type Season } from '../classification/seasons';
import { generatePalette, OPPOSITE_SEASON, SEASON_PARAMS } from '../palette/palette';
import { deltaE2000 } from '../color/deltaE2000';
import { runColorAnalysis } from '../pipeline';
import { stripedImage } from '../testing/helpers';

const ax = (temperature: number, value: number, chroma: number) => ({ temperature, value, chroma, contrastL: 30 });

describe('regras das 12 estações', () => {
  it.each<[number, number, number, Season]>([
    [0.9, 0.2, 0.1, 'true_spring'],
    [0.9, -0.3, -0.2, 'true_autumn'],
    [-0.9, -0.2, 0.3, 'true_winter'],
    [-0.9, 0.3, -0.2, 'true_summer'],
    [0.2, 0.9, 0.1, 'light_spring'],
    [-0.2, 0.9, 0.1, 'light_summer'],
    [0.2, -0.9, 0.1, 'deep_autumn'],
    [-0.2, -0.9, 0.1, 'deep_winter'],
    [0.2, 0.1, 0.9, 'bright_spring'],
    [-0.2, 0.1, 0.9, 'bright_winter'],
    [0.2, 0.1, -0.9, 'soft_autumn'],
    [-0.2, 0.1, -0.9, 'soft_summer'],
  ])('T=%d V=%d C=%d → %s', (t, v, c, expected) => {
    const r = classifySeason(ax(t, v, c));
    expect(r.season).toBe(expected);
    expect(r.alternative).toBeUndefined();
  });

  it('sinaliza fronteira quando dois eixos empatam', () => {
    const r = classifySeason(ax(0.6, -0.58, -0.1));
    expect(r.season).toBe('true_autumn');
    expect(r.alternative).toBe('deep_autumn');
  });

  it('seasonFor cobre todas as estações e todas têm rótulo', () => {
    expect(Object.keys(SEASON_LABELS_PT)).toHaveLength(12);
    expect(seasonFor('value', ax(0, 0.5, 0.5))).toBe('light_spring');
  });
});

describe('paletas', () => {
  const seasons = Object.keys(SEASON_PARAMS) as Season[];

  it.each(seasons)('%s: cores válidas, no gamut e sem duplicatas', (s) => {
    const p = generatePalette(s);
    expect(p.recommended.length).toBeGreaterThanOrEqual(8);
    expect(p.neutrals.length).toBeGreaterThanOrEqual(3);
    expect(p.avoid.length).toBeGreaterThan(0);
    for (const c of [...p.recommended, ...p.neutrals, ...p.avoid]) expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
    for (let i = 0; i < p.recommended.length; i++)
      for (let j = i + 1; j < p.recommended.length; j++)
        expect(deltaE2000(p.recommended[i]!.lab, p.recommended[j]!.lab)).toBeGreaterThanOrEqual(6);
  });

  it('é determinística', () => {
    expect(generatePalette('soft_summer')).toEqual(generatePalette('soft_summer'));
  });

  it('opostos são simétricos', () => {
    for (const s of seasons) expect(OPPOSITE_SEASON[OPPOSITE_SEASON[s]]).toBe(s);
  });

  it('respeita as faixas de claridade da estação', () => {
    const p = generatePalette('deep_winter');
    for (const c of p.recommended) expect(c.lab.L).toBeLessThanOrEqual(SEASON_PARAMS.deep_winter.L[1] + 0.5);
  });
});

describe('pipeline completo (imagem sintética)', () => {
  // Pele clara quente, cabelo loiro dourado, olhos azuis.
  const { image, masks } = stripedImage([
    { L: 72, a: 10, b: 24 },
    { L: 62, a: 6, b: 24 },
    { L: 55, a: -3, b: -20 },
  ]);
  const input = { image, masks: { skin: masks[0], hair: masks[1], eyes: masks[2] } };

  it('análise completa produz estação, eixos e paleta', () => {
    const r = runColorAnalysis('complete', input);
    expect(r.ok).toBe(true);
    if (!r.ok || r.value.result.kind !== 'complete') return;
    const res = r.value.result;
    expect(res.skin.undertone).toBe('warm');
    expect(res.hair.reflect).toBe('golden');
    expect(res.eyes.family).toBe('blue');
    expect(res.season.season).toBe('true_spring');
    expect(res.palette.season).toBe('true_spring');
    expect(r.value.whiteBalanced).toBe(false);
  });

  it('é determinístico', () => {
    expect(runColorAnalysis('complete', input)).toEqual(runColorAnalysis('complete', input));
  });

  it('modalidades individuais', () => {
    const s = runColorAnalysis('skin', { image, masks: { skin: masks[0] } });
    expect(s.ok && s.value.result.kind).toBe('skin');
    const e = runColorAnalysis('eyes', { image, masks: { eyes: masks[2] } });
    expect(e.ok && e.value.result.kind).toBe('eyes');
  });

  it('falha de forma explícita quando falta a máscara', () => {
    const r = runColorAnalysis('hair', { image, masks: {} });
    expect(r.ok).toBe(false);
  });

  it('recusa referência neutra inválida', () => {
    const r = runColorAnalysis('skin', { ...input, referenceWhite: { r: 5, g: 5, b: 5 } });
    expect(!r.ok && r.error.code).toBe('INVALID_REFERENCE_WHITE');
  });

  it('com referência neutra, registra que houve correção', () => {
    const r = runColorAnalysis('skin', { ...input, referenceWhite: { r: 240, g: 238, b: 235 } });
    expect(r.ok && r.value.whiteBalanced).toBe(true);
  });
});
