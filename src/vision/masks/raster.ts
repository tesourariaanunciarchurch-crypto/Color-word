import type { Mask } from '@/color-engine/types';

export interface Point {
  x: number;
  y: number;
}

export const emptyMask = (width: number, height: number): Mask => ({ width, height, data: new Uint8Array(width * height) });

/** Ponto dentro de polígono (regra par-ímpar). */
export function pointInPolygon(px: number, py: number, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Rasteriza um polígono (em pixels) na máscara, testando o centro de cada pixel. */
export function fillPolygon(mask: Mask, poly: Point[]): void {
  if (poly.length < 3) return;
  const xs = poly.map((p) => p.x);
  const ys = poly.map((p) => p.y);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)));
  const x1 = Math.min(mask.width - 1, Math.ceil(Math.max(...xs)));
  const y0 = Math.max(0, Math.floor(Math.min(...ys)));
  const y1 = Math.min(mask.height - 1, Math.ceil(Math.max(...ys)));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) if (pointInPolygon(x + 0.5, y + 0.5, poly)) mask.data[y * mask.width + x] = 255;
}

/** Preenche um anel (raio interno/externo) centrado em c. Raio interno 0 = disco. */
export function fillRing(mask: Mask, c: Point, rOuter: number, rInner = 0): void {
  const x0 = Math.max(0, Math.floor(c.x - rOuter));
  const x1 = Math.min(mask.width - 1, Math.ceil(c.x + rOuter));
  const y0 = Math.max(0, Math.floor(c.y - rOuter));
  const y1 = Math.min(mask.height - 1, Math.ceil(c.y + rOuter));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y);
      if (d <= rOuter && d >= rInner) mask.data[y * mask.width + x] = 255;
    }
}

/** Interseção (AND) de máscaras binárias. */
export function intersect(a: Mask, b: Mask): Mask {
  const out = emptyMask(a.width, a.height);
  for (let i = 0; i < a.data.length; i++) out.data[i] = a.data[i]! >= 128 && b.data[i]! >= 128 ? 255 : 0;
  return out;
}

/** Máscara binária a partir das categorias da segmentação. */
export function fromCategories(categoryMask: Mask, categories: number[]): Mask {
  const set = new Set(categories);
  const out = emptyMask(categoryMask.width, categoryMask.height);
  for (let i = 0; i < categoryMask.data.length; i++) if (set.has(categoryMask.data[i]!)) out.data[i] = 255;
  return out;
}

/** Erosão binária com janela quadrada (2r+1), separável — remove bordas misturadas. */
export function erode(mask: Mask, r: number): Mask {
  if (r <= 0) return mask;
  const { width: w, height: h } = mask;
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let on = 255;
      for (let k = -r; k <= r && on; k++) {
        const xx = x + k;
        if (xx < 0 || xx >= w || mask.data[y * w + xx]! < 128) on = 0;
      }
      tmp[y * w + x] = on;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let on = 255;
      for (let k = -r; k <= r && on; k++) {
        const yy = y + k;
        if (yy < 0 || yy >= h || tmp[yy * w + x]! < 128) on = 0;
      }
      out[y * w + x] = on;
    }
  return { width: w, height: h, data: out };
}

/** Redimensiona por vizinho mais próximo (para máscaras de categoria). */
export function resizeNearest(mask: Mask, width: number, height: number): Mask {
  if (mask.width === width && mask.height === height) return mask;
  const out = emptyMask(width, height);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(mask.height - 1, Math.floor(((y + 0.5) * mask.height) / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(mask.width - 1, Math.floor(((x + 0.5) * mask.width) / width));
      out.data[y * width + x] = mask.data[sy * mask.width + sx]!;
    }
  }
  return out;
}

export function countOn(m: Mask): number {
  let n = 0;
  for (let i = 0; i < m.data.length; i++) if (m.data[i]! >= 128) n++;
  return n;
}
