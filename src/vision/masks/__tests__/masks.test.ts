import type { Landmark, SegmentationResult } from '@/application/ports/FaceSegmenter';
import { SEGMENT } from '@/application/ports/FaceSegmenter';
import { buildRegionMasks } from '../regions';
import { assessFace } from '../faceQuality';
import { countOn, erode, fillPolygon, fillRing, emptyMask, pointInPolygon, resizeNearest } from '../raster';
import {
  CHEEK_A, CHEEK_B, EYE_CONTOUR_A, EYE_CONTOUR_B, FOREHEAD, IRIS_A, IRIS_B, NOSE_TIP, EYE_OUTER_A, EYE_OUTER_B,
  EYE_INNER_A, EYE_INNER_B, UPPER_LID_A, LOWER_LID_A, UPPER_LID_B, LOWER_LID_B,
} from '../landmarks';

const W = 200;
const H = 200;

/** Coloca os índices em círculo/elipse em torno de (cx, cy). */
function ring(face: Landmark[], idx: number[], cx: number, cy: number, rx: number, ry = rx) {
  idx.forEach((i, k) => {
    const a = (2 * Math.PI * k) / idx.length;
    face[i] = { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), z: 0 };
  });
}

/** Rosto sintético com geometria conhecida (coordenadas normalizadas). */
function syntheticFace(opts: { scale?: number; noseX?: number; eyeOpen?: number } = {}): Landmark[] {
  const s = opts.scale ?? 1;
  const f: Landmark[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const at = (x: number, y: number) => ({ x: 0.5 + (x - 0.5) * s, y: 0.5 + (y - 0.5) * s, z: 0 });
  // Extensão vertical do rosto (queixo e topo).
  f[152] = at(0.5, 0.85);
  f[10] = at(0.5, 0.2);
  ring(f, CHEEK_A, 0.5 + (0.33 - 0.5) * s, 0.5 + (0.6 - 0.5) * s, 0.05 * s);
  ring(f, CHEEK_B, 0.5 + (0.67 - 0.5) * s, 0.5 + (0.6 - 0.5) * s, 0.05 * s);
  ring(f, FOREHEAD, 0.5, 0.5 + (0.3 - 0.5) * s, 0.07 * s, 0.04 * s);
  ring(f, EYE_CONTOUR_A, 0.5 + (0.36 - 0.5) * s, 0.5 + (0.45 - 0.5) * s, 0.06 * s, 0.035 * s);
  ring(f, EYE_CONTOUR_B, 0.5 + (0.64 - 0.5) * s, 0.5 + (0.45 - 0.5) * s, 0.06 * s, 0.035 * s);
  for (const [iris, cx] of [[IRIS_A, 0.36], [IRIS_B, 0.64]] as const) {
    f[iris.center] = at(cx, 0.45);
    ring(f, iris.ring, 0.5 + (cx - 0.5) * s, 0.5 + (0.45 - 0.5) * s, 0.03 * s);
  }
  f[EYE_OUTER_A] = at(0.3, 0.45);
  f[EYE_INNER_A] = at(0.42, 0.45);
  f[EYE_OUTER_B] = at(0.7, 0.45);
  f[EYE_INNER_B] = at(0.58, 0.45);
  const open = (opts.eyeOpen ?? 0.035) * s;
  f[UPPER_LID_A] = { ...at(0.36, 0.45), y: at(0.36, 0.45).y - open };
  f[LOWER_LID_A] = { ...at(0.36, 0.45), y: at(0.36, 0.45).y + open };
  f[UPPER_LID_B] = { ...at(0.64, 0.45), y: at(0.64, 0.45).y - open };
  f[LOWER_LID_B] = { ...at(0.64, 0.45), y: at(0.64, 0.45).y + open };
  f[NOSE_TIP] = at(opts.noseX ?? 0.5, 0.55);
  return f;
}

/** Segmentação: cabelo no topo (y < 0.25), pele do rosto no meio, fundo no resto. */
function syntheticCategories() {
  const data = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const ny = y / H;
      const nx = x / W;
      data[y * W + x] = ny < 0.22 ? SEGMENT.hair : nx > 0.2 && nx < 0.8 && ny < 0.9 ? SEGMENT.faceSkin : SEGMENT.background;
    }
  return { width: W, height: H, data };
}

const seg = (faces: Landmark[][]): SegmentationResult => ({ width: W, height: H, faces, categoryMask: syntheticCategories() });

describe('rasterização', () => {
  it('ponto em polígono', () => {
    const sq = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    expect(pointInPolygon(5, 5, sq)).toBe(true);
    expect(pointInPolygon(15, 5, sq)).toBe(false);
  });

  it('preenche polígono com a área esperada', () => {
    const m = emptyMask(50, 50);
    fillPolygon(m, [{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 30, y: 30 }, { x: 10, y: 30 }]);
    expect(countOn(m)).toBe(400);
  });

  it('anel exclui o centro', () => {
    const m = emptyMask(50, 50);
    fillRing(m, { x: 25, y: 25 }, 10, 5);
    expect(m.data[25 * 50 + 25]).toBe(0);
    expect(m.data[25 * 50 + 33]).toBe(255);
    expect(countOn(m)).toBeGreaterThan(Math.PI * (100 - 25) * 0.9);
  });

  it('erosão encolhe e respeita bordas da imagem', () => {
    const m = emptyMask(20, 20);
    fillPolygon(m, [{ x: 5, y: 5 }, { x: 15, y: 5 }, { x: 15, y: 15 }, { x: 5, y: 15 }]);
    expect(countOn(erode(m, 1))).toBe(64);
    expect(countOn(erode({ width: 3, height: 3, data: new Uint8Array(9).fill(255) }, 1))).toBe(1);
  });

  it('redimensiona máscara de categorias por vizinho mais próximo', () => {
    const m = { width: 2, height: 1, data: new Uint8Array([1, 3]) };
    expect(Array.from(resizeNearest(m, 4, 2).data)).toEqual([1, 1, 3, 3, 1, 1, 3, 3]);
  });
});

describe('máscaras de regiões', () => {
  const masks = buildRegionMasks(seg([syntheticFace()]));
  const cat = syntheticCategories();

  it('pele: só pixels de pele do rosto, nas bochechas e testa', () => {
    expect(countOn(masks.skin)).toBeGreaterThan(300);
    for (let i = 0; i < masks.skin.data.length; i++) if (masks.skin.data[i]) expect(cat.data[i]).toBe(SEGMENT.faceSkin);
    // Nada na região dos olhos.
    expect(masks.skin.data[Math.round(0.45 * H) * W + Math.round(0.36 * W)]).toBe(0);
  });

  it('cabelo: subconjunto erodido da categoria cabelo', () => {
    expect(countOn(masks.hair)).toBeGreaterThan(1000);
    for (let i = 0; i < masks.hair.data.length; i++) if (masks.hair.data[i]) expect(cat.data[i]).toBe(SEGMENT.hair);
    const borderRow = Math.floor(0.22 * H) - 1;
    expect(masks.hair.data[borderRow * W + 100]).toBe(0);
  });

  it('olhos: anel da íris, sem a pupila', () => {
    expect(countOn(masks.eyes)).toBeGreaterThan(40);
    for (const cx of [0.36, 0.64]) expect(masks.eyes.data[Math.round(0.45 * H) * W + Math.round(cx * W)]).toBe(0);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (masks.eyes.data[y * W + x]) {
          const d = Math.min(Math.hypot(x + 0.5 - 0.36 * W, y + 0.5 - 0.45 * H), Math.hypot(x + 0.5 - 0.64 * W, y + 0.5 - 0.45 * H));
          expect(d).toBeLessThanOrEqual(0.03 * W * 0.85 + 0.01);
          expect(d).toBeGreaterThanOrEqual(0.03 * W * 0.4 - 0.01);
        }
  });

  it('recusa rosto incompleto', () => {
    expect(() => buildRegionMasks(seg([[{ x: 0, y: 0, z: 0 }]]))).toThrow();
  });
});

describe('checagem do rosto', () => {
  const st = (s: SegmentationResult, id: string) => assessFace(s).find((c) => c.id === id)?.status;

  it('rosto bom: frontal, enquadrado e com olhos abertos', () => {
    expect(assessFace(seg([syntheticFace()])).every((c) => c.status === 'pass')).toBe(true);
  });
  it('sem rosto ou com dois rostos → recusa', () => {
    expect(st(seg([]), 'face')).toBe('fail');
    expect(st(seg([syntheticFace(), syntheticFace()]), 'face')).toBe('fail');
  });
  it('rosto pequeno → recusa', () => {
    expect(st(seg([syntheticFace({ scale: 0.2 })]), 'faceSize')).toBe('fail');
  });
  it('rosto virado → alerta', () => {
    expect(st(seg([syntheticFace({ noseX: 0.65 })]), 'facePose')).toBe('warn');
  });
  it('olhos fechados → alerta', () => {
    expect(st(seg([syntheticFace({ eyeOpen: 0.003 })]), 'eyesOpen')).toBe('warn');
  });
});
