import type { ImageBuffer, Lab, Mask, RegionStats, RGB, Result } from '../types';
import { fail, ok } from '../types';
import { deltaE76, labToLch, rgbToLab } from '../color/conversions';
import { applyGains, type WhiteBalanceGains } from '../whiteBalance/whiteBalance';

export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, (p / 100) * (s.length - 1)));
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return s[lo]! + (s[hi]! - s[lo]!) * (idx - lo);
}

export interface ExtractOptions {
  /** Limiar da máscara (0–255). Padrão 128. */
  maskThreshold?: number;
  /** Ganhos de balanço de branco, se houver referência neutra. */
  whiteBalance?: WhiteBalanceGains;
  /** Ignora pixels com alfa abaixo disto. */
  minAlpha?: number;
}

/** Extrai os pixels da imagem cobertos pela máscara, já convertidos para Lab. */
export function extractMaskedLab(img: ImageBuffer, mask: Mask, opts: ExtractOptions = {}): Result<Lab[]> {
  if (img.width !== mask.width || img.height !== mask.height) {
    return fail('DIMENSION_MISMATCH', 'Imagem e máscara têm dimensões diferentes.');
  }
  if (img.data.length !== img.width * img.height * 4 || mask.data.length !== mask.width * mask.height) {
    return fail('DIMENSION_MISMATCH', 'Tamanho do buffer incompatível com largura × altura.');
  }
  const threshold = opts.maskThreshold ?? 128;
  const minAlpha = opts.minAlpha ?? 200;
  const out: Lab[] = [];
  const n = img.width * img.height;
  for (let i = 0; i < n; i++) {
    if (mask.data[i]! < threshold) continue;
    const o = i * 4;
    if (img.data[o + 3]! < minAlpha) continue;
    let px: RGB = { r: img.data[o]!, g: img.data[o + 1]!, b: img.data[o + 2]! };
    if (opts.whiteBalance) px = applyGains(px, opts.whiteBalance);
    out.push(rgbToLab(px));
  }
  return ok(out);
}

export interface RobustOptions {
  /** Mínimo de pixels após filtragem. */
  minSamples?: number;
  /** Descarta pixels fora destes percentis de L* (sombras e reflexos). */
  lightnessPercentiles?: [number, number];
  /** Multiplicador do MAD para rejeição de outliers. */
  madK?: number;
  /** Fração máxima de rejeição aceitável. */
  maxRejected?: number;
  /** Dispersão máxima (MAD de ΔE76) para a região ser considerada homogênea. */
  maxSpread?: number;
}

/**
 * Estatística robusta: corta sombras/reflexos por percentil de L*,
 * depois rejeita outliers por distância à mediana (MAD).
 */
export function robustRegionStats(labs: Lab[], opts: RobustOptions = {}): Result<RegionStats> {
  const minSamples = opts.minSamples ?? 200;
  const [pLo, pHi] = opts.lightnessPercentiles ?? [10, 90];
  const k = opts.madK ?? 3;
  const maxRejected = opts.maxRejected ?? 0.6;
  const maxSpread = opts.maxSpread ?? 10;

  if (labs.length < minSamples) {
    return fail('INSUFFICIENT_PIXELS', `Região com ${labs.length} pixels; mínimo ${minSamples}.`);
  }
  const Ls = labs.map((c) => c.L);
  const lo = percentile(Ls, pLo);
  const hi = percentile(Ls, pHi);
  const trimmed = labs.filter((c) => c.L >= lo && c.L <= hi);

  const center = (arr: Lab[]): Lab => ({
    L: median(arr.map((c) => c.L)),
    a: median(arr.map((c) => c.a)),
    b: median(arr.map((c) => c.b)),
  });
  let m = center(trimmed);
  const dists = trimmed.map((c) => deltaE76(c, m));
  const mad = median(dists);
  const limit = Math.max(1, k * 1.4826 * mad);
  const kept = trimmed.filter((_, i) => dists[i]! <= limit);

  const rejectedFraction = 1 - kept.length / labs.length;
  if (kept.length < minSamples) {
    return fail('INSUFFICIENT_PIXELS', `Restaram ${kept.length} pixels confiáveis; mínimo ${minSamples}.`);
  }
  if (rejectedFraction > maxRejected) {
    return fail('UNRELIABLE_SAMPLE', 'A região é muito heterogênea (luz irregular, sombras ou objetos).');
  }
  m = center(kept);
  const spread = median(kept.map((c) => deltaE76(c, m)));
  if (spread > maxSpread) {
    return fail('UNRELIABLE_SAMPLE', 'A região mistura cores muito diferentes (verifique a iluminação e o enquadramento).');
  }
  return ok({ median: m, lch: labToLch(m), sampleCount: kept.length, rejectedFraction, spread });
}

export interface Cluster {
  center: Lab;
  size: number;
}

/**
 * k-means determinístico em Lab (inicialização k-means++ com escolha do ponto
 * mais distante, sem aleatoriedade). Ordena clusters do maior para o menor.
 */
export function kMeansLab(labs: Lab[], k: number, iterations = 20): Cluster[] {
  if (labs.length === 0 || k < 1) return [];
  const kk = Math.min(k, labs.length);
  const first = labs[0]!;
  // Centro inicial: ponto mais próximo da mediana (estável).
  const med: Lab = {
    L: median(labs.map((c) => c.L)),
    a: median(labs.map((c) => c.a)),
    b: median(labs.map((c) => c.b)),
  };
  let start = first;
  let best = Infinity;
  for (const c of labs) {
    const d = deltaE76(c, med);
    if (d < best) {
      best = d;
      start = c;
    }
  }
  const centers: Lab[] = [start];
  while (centers.length < kk) {
    let far = first;
    let farD = -1;
    for (const c of labs) {
      const d = Math.min(...centers.map((ct) => deltaE76(c, ct)));
      if (d > farD) {
        farD = d;
        far = c;
      }
    }
    centers.push(far);
  }
  const assign = new Array<number>(labs.length).fill(0);
  for (let it = 0; it < iterations; it++) {
    let changed = false;
    labs.forEach((c, i) => {
      let bi = 0;
      let bd = Infinity;
      centers.forEach((ct, j) => {
        const d = deltaE76(c, ct);
        if (d < bd) {
          bd = d;
          bi = j;
        }
      });
      if (assign[i] !== bi) {
        assign[i] = bi;
        changed = true;
      }
    });
    centers.forEach((_, j) => {
      const members = labs.filter((_, i) => assign[i] === j);
      if (members.length === 0) return;
      centers[j] = {
        L: members.reduce((s, c) => s + c.L, 0) / members.length,
        a: members.reduce((s, c) => s + c.a, 0) / members.length,
        b: members.reduce((s, c) => s + c.b, 0) / members.length,
      };
    });
    if (!changed && it > 0) break;
  }
  return centers
    .map((center, j) => ({ center, size: assign.filter((a) => a === j).length }))
    .filter((c) => c.size > 0)
    .sort((a, b) => b.size - a.size);
}
