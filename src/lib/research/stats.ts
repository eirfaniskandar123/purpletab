/**
 * Descriptive statistics and t tests for the Statistics calculator. Plain functions, no dependencies.
 * Quartiles use the inclusive method (Excel QUARTILE.INC, Google Sheets QUARTILE, R type 7).
 */

/** Numbers from pasted text: split on spaces, new lines, commas, semicolons and tabs. Anything else is skipped. */
export function parseNumbers(text: string): { nums: number[]; skipped: string[] } {
  const nums: number[] = [];
  const skipped: string[] = [];
  for (const raw of text.split(/[\s,;]+/)) {
    if (!raw) continue;
    const t = raw.replace(/^[−–]/, "-").replace(/%$/, "");
    if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) nums.push(Number(t));
    else skipped.push(raw);
  }
  return { nums, skipped };
}

/** The value at share p (0 to 1) of a sorted list, inclusive method. */
export function quantile(sorted: readonly number[], p: number): number {
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (h - lo);
}

// ---- The t distribution -------------------------------------------------

function logGamma(x: number): number {
  // Lanczos approximation, g = 7.
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

function betaCf(a: number, b: number, x: number): number {
  const tiny = 1e-300;
  let c = 1;
  let d = 1 - ((a + b) * x) / (a + 1);
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return h;
}

/** The regularised incomplete beta function I_x(a, b). */
function betaInc(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (front * betaCf(a, b, x)) / a : 1 - (front * betaCf(b, a, 1 - x)) / b;
}

/** P(T ≤ t) for Student's t with df degrees of freedom. */
export function tCdf(t: number, df: number): number {
  const tail = 0.5 * betaInc(df / 2, 0.5, df / (df + t * t));
  return t >= 0 ? 1 - tail : tail;
}

/** The t value with P(T ≤ t) = p. */
export function tQuantile(p: number, df: number): number {
  if (p === 0.5) return 0;
  if (p < 0.5) return -tQuantile(1 - p, df);
  let lo = 0;
  let hi = 1;
  while (tCdf(hi, df) < p && hi < 1e7) hi *= 2;
  for (let i = 0; i < 200 && hi - lo > 1e-12 * hi; i++) {
    const mid = (lo + hi) / 2;
    if (tCdf(mid, df) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ---- One set of numbers ---------------------------------------------------

export interface Summary {
  n: number;
  sum: number;
  min: number;
  max: number;
  mean: number;
  median: number;
  /** Values that appear most often, if any appears more than once. */
  modes: number[];
  /** Standard deviation: divides by n − 1 for a sample, n for everyone. */
  sd: number;
  variance: number;
  /** Standard error of the mean (always from the sample spread). */
  se: number;
  /** Confidence range for the mean, from the t distribution. */
  ci: [number, number];
  q1: number;
  q3: number;
  iqr: number;
  /** The 1.5 × IQR fences: values outside them are unusual. */
  fences: [number, number];
  outliers: number[];
  /** Adjusted Fisher–Pearson skewness (as Excel's SKEW). 0 when it can't be worked out. */
  skew: number;
  sorted: number[];
}

export function summarise(nums: readonly number[], opts: { population?: boolean; confidence?: number } = {}): Summary | null {
  const n = nums.length;
  if (n < 2) return null;
  const confidence = opts.confidence ?? 0.95;
  const sorted = [...nums].sort((a, b) => a - b);
  const sum = nums.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const ss = nums.reduce((a, b) => a + (b - mean) ** 2, 0);
  const sampleSd = Math.sqrt(ss / (n - 1));
  const variance = ss / (opts.population ? n : n - 1);
  const se = sampleSd / Math.sqrt(n);
  const t = tQuantile(1 - (1 - confidence) / 2, n - 1);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const fences: [number, number] = [q1 - 1.5 * iqr, q3 + 1.5 * iqr];
  const counts = new Map<number, number>();
  for (const v of nums) counts.set(v, (counts.get(v) ?? 0) + 1);
  const top = Math.max(...counts.values());
  const modes = top > 1 ? [...counts].filter(([, c]) => c === top).map(([v]) => v).sort((a, b) => a - b) : [];
  const skew = n > 2 && sampleSd > 0 ? (n / ((n - 1) * (n - 2))) * nums.reduce((a, b) => a + ((b - mean) / sampleSd) ** 3, 0) : 0;
  return {
    n,
    sum,
    min: sorted[0],
    max: sorted[n - 1],
    mean,
    median: quantile(sorted, 0.5),
    modes,
    sd: Math.sqrt(variance),
    variance,
    se,
    ci: [mean - t * se, mean + t * se],
    q1,
    q3,
    iqr,
    fences,
    outliers: sorted.filter((v) => v < fences[0] || v > fences[1]),
    skew,
    sorted,
  };
}

/** Equal-width bins for a histogram (Sturges' rule, 4 to 20 bins). */
export function histogram(sorted: readonly number[]): { from: number; to: number; count: number }[] {
  const n = sorted.length;
  if (!n) return [];
  const min = sorted[0];
  const max = sorted[n - 1];
  if (min === max) return [{ from: min, to: max, count: n }];
  const k = Math.max(4, Math.min(20, Math.ceil(Math.log2(n) + 1)));
  const w = (max - min) / k;
  const bins = Array.from({ length: k }, (_, i) => ({ from: min + i * w, to: i === k - 1 ? max : min + (i + 1) * w, count: 0 }));
  for (const v of sorted) bins[Math.min(k - 1, Math.floor((v - min) / w))].count++;
  return bins;
}

// ---- Two sets of numbers --------------------------------------------------

export interface Comparison {
  /** Mean of B minus mean of A (for paired data, the mean of B − A). */
  diff: number;
  ci: [number, number];
  t: number;
  df: number;
  /** Two-sided p value. */
  p: number;
  /** Cohen's d: the difference in standard deviations (pooled, or of the differences when paired). */
  d: number;
  paired: boolean;
}

/** Welch's t test for two separate groups, or a paired t test for the same people measured twice. */
export function compare(a: readonly number[], b: readonly number[], opts: { paired?: boolean; confidence?: number } = {}): Comparison | null {
  const confidence = opts.confidence ?? 0.95;
  const mean = (x: readonly number[]) => x.reduce((s, v) => s + v, 0) / x.length;
  const varOf = (x: readonly number[], m: number) => x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1);
  if (opts.paired) {
    if (a.length !== b.length || a.length < 2) return null;
    const diffs = a.map((v, i) => b[i] - v);
    const m = mean(diffs);
    const sd = Math.sqrt(varOf(diffs, m));
    const se = sd / Math.sqrt(diffs.length);
    const df = diffs.length - 1;
    const t = se > 0 ? m / se : m === 0 ? 0 : Infinity * Math.sign(m);
    const tc = tQuantile(1 - (1 - confidence) / 2, df);
    return { diff: m, ci: [m - tc * se, m + tc * se], t, df, p: se > 0 ? 2 * (1 - tCdf(Math.abs(t), df)) : m === 0 ? 1 : 0, d: sd > 0 ? m / sd : 0, paired: true };
  }
  if (a.length < 2 || b.length < 2) return null;
  const ma = mean(a);
  const mb = mean(b);
  const va = varOf(a, ma);
  const vb = varOf(b, mb);
  const qa = va / a.length;
  const qb = vb / b.length;
  const se = Math.sqrt(qa + qb);
  const diff = mb - ma;
  const df = se > 0 ? (qa + qb) ** 2 / (qa ** 2 / (a.length - 1) + qb ** 2 / (b.length - 1)) : a.length + b.length - 2;
  const t = se > 0 ? diff / se : diff === 0 ? 0 : Infinity * Math.sign(diff);
  const tc = tQuantile(1 - (1 - confidence) / 2, df);
  const pooled = Math.sqrt(((a.length - 1) * va + (b.length - 1) * vb) / (a.length + b.length - 2));
  return { diff, ci: [diff - tc * se, diff + tc * se], t, df, p: se > 0 ? 2 * (1 - tCdf(Math.abs(t), df)) : diff === 0 ? 1 : 0, d: pooled > 0 ? diff / pooled : 0, paired: false };
}

/** How big a Cohen's d is, in words (Cohen's usual cut-offs). */
export function effectWord(d: number): string {
  const x = Math.abs(d);
  return x < 0.2 ? "very small" : x < 0.5 ? "small" : x < 0.8 ? "medium" : "large";
}
