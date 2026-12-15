/** The z-score for a share in the middle of the normal curve, e.g. 0.95 gives 1.96. */
export function zFor(confidence: number): number {
  return normalQuantile(1 - (1 - confidence) / 2);
}

/** Inverse of the standard normal curve (Acklam's method, accurate to about 1e-9). */
export function normalQuantile(p: number): number {
  if (p <= 0 || p >= 1) throw new RangeError("p must be between 0 and 1");
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - lo) return -normalQuantile(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

export interface SurveyInput {
  /** 0.9, 0.95 or 0.99. */
  confidence: number;
  /** Margin of error, as a share: 0.05 is ±5%. */
  margin: number;
  /** The answer you expect, as a share. 0.5 is the safe choice when you don't know. */
  proportion: number;
  /** How many people there are in all. Leave out for a very large population. */
  population?: number | null;
  /** The share of people asked who will answer, 0 to 1. */
  responseRate?: number | null;
}

export interface SurveyResult {
  /** Answers needed. */
  sample: number;
  /** People to ask, after the response rate. Same as `sample` without one. */
  invite: number;
  /** The answers needed from an endless population, before the population size is taken into account. */
  infinite: number;
}

/** Cochran's formula for a proportion, with the finite population correction. */
export function surveySample(i: SurveyInput): SurveyResult {
  const z = zFor(i.confidence);
  const p = Math.min(0.99, Math.max(0.01, i.proportion));
  const n0 = (z * z * p * (1 - p)) / (i.margin * i.margin);
  const N = i.population && i.population > 0 ? i.population : null;
  const n = N ? n0 / (1 + (n0 - 1) / N) : n0;
  const sample = Math.ceil(n - 1e-9);
  const rate = i.responseRate && i.responseRate > 0 && i.responseRate < 1 ? i.responseRate : 1;
  const invite = N ? Math.min(N, Math.ceil(sample / rate - 1e-9)) : Math.ceil(sample / rate - 1e-9);
  return { sample, invite, infinite: Math.ceil(n0 - 1e-9) };
}

export interface CompareInput {
  /** The rate you have now, as a share: 0.1 is 10%. */
  baseline: number;
  /** The smallest change worth finding, in percentage points as a share: 0.02 finds 10% → 12%. */
  lift: number;
  /** 0.95 for the usual 5% significance, two-sided. */
  confidence: number;
  /** 0.8 or 0.9: the chance of finding a real change of that size. */
  power: number;
}

/** People needed in each group to compare two rates (two-sided test of two proportions). */
export function compareSample(i: CompareInput): number {
  const p1 = i.baseline;
  const p2 = Math.min(0.999, Math.max(0.001, p1 + i.lift));
  const d = Math.abs(p2 - p1);
  if (!d) return Infinity;
  const za = zFor(i.confidence);
  const zb = normalQuantile(i.power);
  const pbar = (p1 + p2) / 2;
  const top = za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
  return Math.ceil((top * top) / (d * d) - 1e-9);
}
