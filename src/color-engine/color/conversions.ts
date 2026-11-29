import type { Lab, LCh, RGB } from '../types';

/**
 * Conversões colorimétricas padrão (IEC 61966-2-1 sRGB, iluminante D65, observador 2°).
 */

/** Branco de referência D65 (XYZ, Y=1). */
export const D65 = { X: 0.95047, Y: 1.0, Z: 1.08883 } as const;

export function srgbChannelToLinear(c255: number): number {
  const c = c255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearChannelToSrgb(lin: number): number {
  const c = lin <= 0.0031308 ? 12.92 * lin : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
  return c * 255;
}

export function linearRgbToXyz(r: number, g: number, b: number): { X: number; Y: number; Z: number } {
  return {
    X: 0.4124564 * r + 0.3575761 * g + 0.1804375 * b,
    Y: 0.2126729 * r + 0.7151522 * g + 0.072175 * b,
    Z: 0.0193339 * r + 0.119192 * g + 0.9503041 * b,
  };
}

export function xyzToLinearRgb(X: number, Y: number, Z: number): { r: number; g: number; b: number } {
  return {
    r: 3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
    g: -0.969266 * X + 1.8760108 * Y + 0.041556 * Z,
    b: 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z,
  };
}

const EPS = 216 / 24389;
const KAPPA = 24389 / 27;

function f(t: number): number {
  return t > EPS ? Math.cbrt(t) : (KAPPA * t + 16) / 116;
}

function fInv(t: number): number {
  const t3 = t * t * t;
  return t3 > EPS ? t3 : (116 * t - 16) / KAPPA;
}

export function xyzToLab(X: number, Y: number, Z: number): Lab {
  const fx = f(X / D65.X);
  const fy = f(Y / D65.Y);
  const fz = f(Z / D65.Z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function labToXyz({ L, a, b }: Lab): { X: number; Y: number; Z: number } {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  return { X: D65.X * fInv(fx), Y: D65.Y * fInv(fy), Z: D65.Z * fInv(fz) };
}

export function rgbToLab({ r, g, b }: RGB): Lab {
  const { X, Y, Z } = linearRgbToXyz(srgbChannelToLinear(r), srgbChannelToLinear(g), srgbChannelToLinear(b));
  return xyzToLab(X, Y, Z);
}

/** Converte Lab → sRGB. `inGamut` indica se a cor cabe no sRGB sem recorte. */
export function labToRgb(lab: Lab): { rgb: RGB; inGamut: boolean } {
  const { X, Y, Z } = labToXyz(lab);
  const lin = xyzToLinearRgb(X, Y, Z);
  const tol = 1e-4;
  const inGamut = [lin.r, lin.g, lin.b].every((v) => v >= -tol && v <= 1 + tol);
  const to255 = (v: number) => Math.round(Math.min(255, Math.max(0, linearChannelToSrgb(Math.min(1, Math.max(0, v))))));
  return { rgb: { r: to255(lin.r), g: to255(lin.g), b: to255(lin.b) }, inGamut };
}

export function labToLch({ L, a, b }: Lab): LCh {
  const C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L, C, h };
}

export function lchToLab({ L, C, h }: LCh): Lab {
  const rad = (h * Math.PI) / 180;
  return { L, a: C * Math.cos(rad), b: C * Math.sin(rad) };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const hx = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  return `#${hx(r)}${hx(g)}${hx(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): RGB {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!m) throw new Error(`Cor hexadecimal inválida: ${hex}`);
  return { r: parseInt(m[1]!, 16), g: parseInt(m[2]!, 16), b: parseInt(m[3]!, 16) };
}

/** Distância euclidiana simples em Lab (CIE76). Útil para estatística interna. */
export function deltaE76(x: Lab, y: Lab): number {
  return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b);
}
