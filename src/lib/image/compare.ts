/** Finds what changed between two pictures of the same size, given as RGBA pixels. */

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
  /** How many of its pixels changed. */
  count: number;
}
export interface Changes {
  /** Places that changed, the largest first. */
  areas: Area[];
  /** Changed pixels in the whole picture. */
  count: number;
  /** The same, as a share of the picture (0 to 100). */
  percent: number;
}

/** How far apart each pixel is, 0 to 255. See-through pixels count as equal whatever colour is hidden in them. */
export function pixelGaps(a: Uint8ClampedArray, b: Uint8ClampedArray): Uint8Array {
  const out = new Uint8Array(a.length / 4);
  for (let i = 0, p = 0; i < a.length; i += 4, p++) {
    const x = a[i + 3];
    const y = b[i + 3];
    const ka = x / 255;
    const kb = y / 255;
    out[p] = Math.max(Math.abs(a[i] * ka - b[i] * kb), Math.abs(a[i + 1] * ka - b[i + 1] * kb), Math.abs(a[i + 2] * ka - b[i + 2] * kb), Math.abs(x - y));
  }
  return out;
}

/** The largest gap still treated as the same, for "Ignore small differences" at 0 to 50 (%). */
export const gapLimit = (ignore: number) => 4 + ignore * 2.4;

/** Groups changed pixels into places. Parts close to each other count as one place. */
export function findChanges(gaps: Uint8Array, w: number, h: number, ignore: number): Changes {
  const limit = gapLimit(ignore);
  const size = Math.max(8, Math.round(w / 80));
  const gw = Math.ceil(w / size);
  const gh = Math.ceil(h / size);
  const cells = gw * gh;
  const n = new Uint32Array(cells);
  const left = new Uint32Array(cells).fill(0xffffffff);
  const top = new Uint32Array(cells).fill(0xffffffff);
  const right = new Uint32Array(cells);
  const bottom = new Uint32Array(cells);
  let count = 0;
  for (let y = 0, p = 0; y < h; y++) {
    const row = Math.floor(y / size) * gw;
    for (let x = 0; x < w; x++, p++) {
      if (gaps[p] <= limit) continue;
      const c = row + Math.floor(x / size);
      count++;
      n[c]++;
      if (x < left[c]) left[c] = x;
      if (x > right[c]) right[c] = x;
      if (y < top[c]) top[c] = y;
      if (y > bottom[c]) bottom[c] = y;
    }
  }
  const seen = new Uint8Array(cells);
  const areas: Area[] = [];
  for (let start = 0; start < cells; start++) {
    if (seen[start] || !n[start]) continue;
    const stack = [start];
    seen[start] = 1;
    let x0 = w;
    let y0 = h;
    let x1 = 0;
    let y1 = 0;
    let total = 0;
    while (stack.length) {
      const c = stack.pop()!;
      total += n[c];
      x0 = Math.min(x0, left[c]);
      x1 = Math.max(x1, right[c]);
      y0 = Math.min(y0, top[c]);
      y1 = Math.max(y1, bottom[c]);
      const cx = c % gw;
      const cy = Math.floor(c / gw);
      for (let ny = Math.max(0, cy - 2); ny <= Math.min(gh - 1, cy + 2); ny++)
        for (let nx = Math.max(0, cx - 2); nx <= Math.min(gw - 1, cx + 2); nx++) {
          const q = ny * gw + nx;
          if (!seen[q] && n[q]) {
            seen[q] = 1;
            stack.push(q);
          }
        }
    }
    // A handful of stray pixels isn't a place anyone would look at.
    if (total > 6) areas.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, count: total });
  }
  areas.sort((a, b) => b.count - a.count);
  return { areas, count, percent: (count / Math.max(1, w * h)) * 100 };
}

/** The second picture in pale grey, with changed pixels in pink. */
export function paintChanges(b: Uint8ClampedArray, gaps: Uint8Array, ignore: number, out: Uint8ClampedArray) {
  const limit = gapLimit(ignore);
  for (let i = 0, p = 0; i < b.length; i += 4, p++) {
    const k = b[i + 3] / 255;
    const grey = (b[i] * 0.3 + b[i + 1] * 0.59 + b[i + 2] * 0.11) * k + 255 * (1 - k);
    if (gaps[p] > limit) {
      out[i] = 229 * 0.55 + grey * 0.45;
      out[i + 1] = 20 * 0.55 + grey * 0.45;
      out[i + 2] = 110 * 0.55 + grey * 0.45;
    } else out[i] = out[i + 1] = out[i + 2] = 255 - (255 - grey) * 0.32;
    out[i + 3] = 255;
  }
}

export interface Match {
  /** The size both pictures are compared at. */
  w: number;
  h: number;
  /** How tall the second one is at that width. */
  second: number;
  /** "scaled": the same shape at another size. "aligned": a different shape, lined up at the top. */
  how: "same" | "scaled" | "aligned";
}

/** Puts two pictures on one size: the first keeps its own, the second follows. */
export function matchSizes(a: { width: number; height: number }, b: { width: number; height: number }): Match {
  if (a.width === b.width && a.height === b.height) return { w: a.width, h: a.height, second: b.height, how: "same" };
  const second = Math.max(1, Math.round((b.height * a.width) / b.width));
  if (Math.abs(second / a.height - 1) <= 0.01) return { w: a.width, h: a.height, second: a.height, how: "scaled" };
  return { w: a.width, h: Math.max(a.height, second), second, how: "aligned" };
}

/** "Top left", "Middle right" and so on. */
export function whereIs(a: Area, w: number, h: number): string {
  const x = (a.x + a.w / 2) / w;
  const y = (a.y + a.h / 2) / h;
  if (a.w > w * 0.8) return y < 0.34 ? "Across the top" : y < 0.67 ? "Across the middle" : "Across the bottom";
  return `${y < 0.34 ? "Top" : y < 0.67 ? "Middle" : "Bottom"} ${x < 0.34 ? "left" : x < 0.67 ? "centre" : "right"}`;
}
