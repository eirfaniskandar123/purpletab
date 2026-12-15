/**
 * Remove a plain background by colour, without AI.
 * 1. Find the background colour: the most common colour along the image border.
 * 2. Clear every pixel connected to the border (or, optionally, anywhere) that is close to that colour.
 * 3. Pixels near the threshold become partly transparent, and the background tint is taken out of them,
 *    so edges are smooth with no coloured halo.
 */

export type Rgb = [number, number, number];

/** Perceptually weighted RGB distance ("redmean"), 0 to about 765. */
export function colourDistance(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

export function detectBackground(data: Uint8ClampedArray, w: number, h: number): Rgb {
  const counts = new Map<number, { n: number; r: number; g: number; b: number }>();
  const add = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    if (data[i + 3] < 128) return;
    const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
    const c = counts.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    c.n++;
    c.r += data[i];
    c.g += data[i + 1];
    c.b += data[i + 2];
    counts.set(key, c);
  };
  for (let x = 0; x < w; x++) {
    add(x, 0);
    add(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    add(0, y);
    add(w - 1, y);
  }
  let best: { n: number; r: number; g: number; b: number } | null = null;
  for (const c of counts.values()) if (!best || c.n > best.n) best = c;
  if (!best) return [255, 255, 255];
  return [Math.round(best.r / best.n), Math.round(best.g / best.n), Math.round(best.b / best.n)];
}

export interface MaskOptions {
  background: Rgb;
  /** 0–100: how different a colour may be and still count as background. */
  tolerance: number;
  /** 0–100: width of the soft edge beyond the tolerance. */
  softness: number;
  /** Remove the colour everywhere, not only areas connected to the border. */
  global: boolean;
  /** Extra spots clicked by the user; each removes the connected area of its own colour. */
  seeds: { x: number; y: number }[];
}

const MAX_D = 765;

/** Alpha (0–255) for every pixel: 0 = removed, 255 = kept. */
export function buildAlpha(data: Uint8ClampedArray, w: number, h: number, o: MaskOptions): Uint8ClampedArray {
  const n = w * h;
  const alpha = new Uint8ClampedArray(n).fill(255);
  const t = (o.tolerance / 100) * MAX_D * 0.5;
  const soft = Math.max(1, (o.softness / 100) * MAX_D * 0.25);

  const alphaFor = (d: number) => (d <= t ? 0 : d >= t + soft ? 255 : Math.round(((d - t) / soft) * 255));
  const dist = (i: number, ref: Rgb) => colourDistance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2], ref[0], ref[1], ref[2]);

  const flood = (starts: number[], ref: Rgb) => {
    const seen = new Uint8Array(n);
    const stack: number[] = [];
    for (const s of starts) {
      if (!seen[s] && dist(s, ref) < t + soft) {
        seen[s] = 1;
        stack.push(s);
      }
    }
    while (stack.length) {
      const i = stack.pop()!;
      const a = alphaFor(dist(i, ref));
      if (a < alpha[i]) alpha[i] = a;
      // Only spread through pixels that are fully background, so soft edge pixels don't leak into the subject.
      if (a > 0) continue;
      const x = i % w;
      const y = (i - x) / w;
      const next = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const j of next) {
        if (j < 0 || seen[j]) continue;
        seen[j] = 1;
        if (dist(j, ref) < t + soft) stack.push(j);
      }
    }
  };

  if (o.global) {
    for (let i = 0; i < n; i++) {
      const a = alphaFor(dist(i, o.background));
      if (a < alpha[i]) alpha[i] = a;
    }
  } else {
    const border: number[] = [];
    for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
    for (let y = 1; y < h - 1; y++) border.push(y * w, y * w + w - 1);
    flood(border, o.background);
  }

  for (const s of o.seeds) {
    if (s.x < 0 || s.y < 0 || s.x >= w || s.y >= h) continue;
    const i = s.y * w + s.x;
    flood([i], [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]);
  }

  // Already transparent pixels stay transparent.
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] < alpha[i]) alpha[i] = data[i * 4 + 3];
  return alpha;
}

/**
 * How much of the image's border is the background colour, 0 to 1 (already transparent pixels count). A plain
 * background, like a logo on white, is close to 1; a photo of a busy scene is far lower.
 */
export function borderMatch(data: Uint8ClampedArray, w: number, h: number, bg: Rgb, tolerance = 14): number {
  const t = (tolerance / 100) * MAX_D * 0.5;
  let hit = 0;
  let all = 0;
  const check = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    all++;
    if (data[i + 3] < 128 || colourDistance(data[i], data[i + 1], data[i + 2], bg[0], bg[1], bg[2]) <= t) hit++;
  };
  for (let x = 0; x < w; x++) {
    check(x, 0);
    if (h > 1) check(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    check(0, y);
    if (w > 1) check(w - 1, y);
  }
  return all ? hit / all : 1;
}

/** At or above this much of the border in one colour, the tool starts in Plain background instead of the AI. */
export const PLAIN_BORDER = 0.8;

/**
 * New RGBA data with the alpha applied. With a background colour, its tint is also taken out of semi-transparent
 * edge pixels (for Plain background); without one (the AI), the colours stay as they are.
 */
export function applyAlpha(data: Uint8ClampedArray, alpha: Uint8ClampedArray, bg: Rgb | null): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i] / 255;
    const k = i * 4;
    if (bg && a > 0 && a < 1 && data[k + 3] === 255) {
      for (let c = 0; c < 3; c++) out[k + c] = (data[k + c] - bg[c] * (1 - a)) / a;
    } else {
      out[k] = data[k];
      out[k + 1] = data[k + 1];
      out[k + 2] = data[k + 2];
    }
    out[k + 3] = alpha[i];
  }
  return out;
}

export function rgbToHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
