import { darkColors, lightColors } from '../theme/tokens';
import { hexToRgb, srgbChannelToLinear } from '@/color-engine/color/conversions';

/** Razão de contraste WCAG 2.x. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const { r, g, b: bl } = hexToRgb(hex);
    return 0.2126 * srgbChannelToLinear(r) + 0.7152 * srgbChannelToLinear(g) + 0.0722 * srgbChannelToLinear(bl);
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

describe.each([
  ['claro', lightColors],
  ['escuro', darkColors],
])('tema %s — acessibilidade (WCAG AA)', (_, c) => {
  it('texto principal ≥ 4.5:1', () => {
    expect(contrast(c.text, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.text, c.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('texto secundário ≥ 4.5:1', () => {
    expect(contrast(c.textMuted, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.textMuted, c.surfaceMuted)).toBeGreaterThanOrEqual(4.5);
  });
  it('selos de status ≥ 4.5:1', () => {
    for (const bg of [c.success, c.warning, c.danger]) expect(contrast(c.onStatus, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('botão primário ≥ 4.5:1', () => {
    expect(contrast(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(4.5);
  });
});
