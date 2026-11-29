import { getMode, MODES } from '../modes';

describe('modalidades', () => {
  it('oferece exatamente as 4 modalidades, sem repetição', () => {
    expect(MODES.map((m) => m.mode).sort()).toEqual(['complete', 'eyes', 'hair', 'skin']);
  });

  it('cada modalidade tem metodologia e regiões coerentes', () => {
    for (const m of MODES) {
      expect(m.methodology.length).toBeGreaterThan(0);
      if (m.mode === 'complete') expect(m.regions.sort()).toEqual(['eyes', 'hair', 'skin']);
      else expect(m.regions).toEqual([m.mode]);
    }
  });

  it('getMode trata valores inválidos', () => {
    expect(getMode('skin')?.title).toBe('Pele');
    expect(getMode('xyz')).toBeUndefined();
    expect(getMode(undefined)).toBeUndefined();
  });
});
