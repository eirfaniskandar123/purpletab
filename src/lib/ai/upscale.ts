/** Making a picture larger with AI, a tile at a time. The sums only: the model runs in lib/workers/ai.worker.ts. */

/** The model always makes things four times as large. 2× is made from that. */
export const SCALE = 4;
/** The part of a tile that's kept, and the edge around it that gives the model something to go by. */
export const TILE = 128;
export const EDGE = 16;

export interface Tile {
  /** What the model sees. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The part of it that's kept: left, top, width, height, counted from the tile's own corner. */
  crop: [number, number, number, number];
}

export function tiles(width: number, height: number): Tile[] {
  const out: Tile[] = [];
  for (let y = 0; y < height; y += TILE)
    for (let x = 0; x < width; x += TILE) {
      const [x0, y0] = [Math.max(0, x - EDGE), Math.max(0, y - EDGE)];
      const [x1, y1] = [Math.min(width, x + TILE + EDGE), Math.min(height, y + TILE + EDGE)];
      out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, crop: [x - x0, y - y0, Math.min(TILE, width - x), Math.min(TILE, height - y)] });
    }
  return out;
}

/** See-through pixels have no colour of their own. They take it from their neighbours, or a dark line would show round every logo. */
export function spreadColour(rgba: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  const known = new Uint8Array(w * h);
  let edge: number[] = [];
  for (let i = 0; i < w * h; i++) if (rgba[i * 4 + 3] > 7) known[i] = 1;
  const around = (i: number) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1].filter((j) => j >= 0);
  };
  for (let i = 0; i < w * h; i++) if (!known[i] && around(i).some((j) => known[j])) edge.push(i);
  while (edge.length) {
    for (const i of edge) {
      const near = around(i).filter((j) => known[j] === 1);
      for (let c = 0; c < 3; c++) out[i * 4 + c] = near.reduce((a, j) => a + out[j * 4 + c], 0) / near.length;
      known[i] = 2;
    }
    const next = new Set<number>();
    for (const i of edge) {
      known[i] = 1;
      for (const j of around(i)) if (!known[j]) next.add(j);
    }
    edge = [...next];
  }
  return out;
}

type Model = (data: Float32Array, w: number, h: number) => Promise<ArrayLike<number>>;

/** One tile through the model: RGBA in, the kept part as RGBA out, four times as large. */
export async function upscaleTile(rgba: Uint8ClampedArray, w: number, h: number, [cx, cy, cw, ch]: Tile["crop"], model: Model): Promise<Uint8ClampedArray> {
  const n = w * h;
  let seen = false;
  let clear = false;
  for (let i = 0; i < n; i++) {
    if (rgba[i * 4 + 3] > 0) seen = true;
    if (rgba[i * 4 + 3] < 255) clear = true;
  }
  const [W, H] = [cw * SCALE, ch * SCALE];
  const out = new Uint8ClampedArray(W * H * 4);
  if (!seen) return out;
  const planes = (get: (i: number, c: number) => number) => {
    const a = new Float32Array(3 * n);
    for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) a[c * n + i] = get(i, c) / 255;
    return a;
  };
  const src = clear ? spreadColour(rgba, w, h) : rgba;
  const big = n * SCALE * SCALE;
  const put = (r: ArrayLike<number>, to: (at: number, from: number) => void) => {
    if (r.length !== 3 * big) throw new Error("The enlarged part has the wrong size.");
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) to((y * W + x) * 4, (y + cy * SCALE) * w * SCALE + x + cx * SCALE);
  };
  const colour = await model(planes((i, c) => src[i * 4 + c]), w, h);
  put(colour, (at, from) => {
    for (let c = 0; c < 3; c++) out[at + c] = colour[c * big + from] * 255;
    out[at + 3] = 255;
  });
  // The shape of a logo is in its see-through part, so that gets the model too and not a blurry copy.
  if (clear) {
    const shape = await model(planes((i) => rgba[i * 4 + 3]), w, h);
    put(shape, (at, from) => {
      const a = ((shape[from] + shape[big + from] + shape[2 * big + from]) / 3) * 255;
      out[at + 3] = a < 4 ? 0 : a > 251 ? 255 : a;
    });
  }
  return out;
}

const PAPER: [string, number, number][] = [
  ["A2", 594, 420],
  ["A3", 420, 297],
  ["A4", 297, 210],
  ["A5", 210, 148],
];
/** The largest paper a picture still prints well on, at about 240 dots an inch. */
export function paperFor(w: number, h: number): string | null {
  const [long, short] = [Math.max(w, h), Math.min(w, h)];
  return PAPER.find(([, a, b]) => (long / a) * 25.4 >= 240 && (short / b) * 25.4 >= 200)?.[0] ?? null;
}

/** A frame of a picture's own shape: left, top and size, as parts of the whole (0 to 1). */
export type Frame = { x: number; y: number; size: number };

export function framePixels(f: Frame, width: number, height: number) {
  const w = Math.max(1, Math.round(width * f.size));
  const h = Math.max(1, Math.round(height * f.size));
  return { x: Math.min(width - w, Math.round(width * f.x)), y: Math.min(height - h, Math.round(height * f.y)), w, h };
}
/** The largest frame allowed, in the middle, a little under the limit so it starts out usable. */
export function firstFrame(width: number, height: number, limit: number): Frame {
  const size = Math.min(1, Math.sqrt((limit * 0.95) / (width * height)));
  return { x: (1 - size) / 2, y: (1 - size) / 2, size };
}
export function moveFrame(f: Frame, dx: number, dy: number): Frame {
  const c = (v: number) => Math.max(0, Math.min(1 - f.size, v));
  return { ...f, x: c(f.x + dx), y: c(f.y + dy) };
}
/** Smallest size keeps at least 16 pixels on the short side. */
export function sizeFrame(f: Frame, size: number, least = 0.02): Frame {
  return { ...f, size: Math.max(least, Math.min(1 - f.x, 1 - f.y, size)) };
}
