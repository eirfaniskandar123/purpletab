/**
 * Erase and restore brushes that touch up a cut-out. They paint on their own layer above the mask that the AI or the
 * colour finder made, so changing a setting underneath keeps your touch-ups, and undo replays the strokes.
 *
 * The layer keeps two values per pixel: how much the brushes cover it (c) and the alpha they paint (t). The result is
 * base × (1 − c) + t × c. A new stroke of strength s and alpha T gives c' = 1 − (1 − c)(1 − s) and
 * t' = (t·c·(1 − s) + T·s) / c', the same as painting T over the result. Within one stroke a pixel only gets the
 * strongest dab, so going over the same spot doesn't build up a harder edge.
 */

export type BrushMode = "erase" | "restore";
export interface Stroke {
  mode: BrushMode;
  /** Diameter in image pixels. */
  size: number;
  points: [number, number][];
}
export interface Layer {
  w: number;
  h: number;
  cover: Uint8ClampedArray;
  value: Uint8ClampedArray;
  /** The strongest dab of the stroke being painted, per pixel. */
  stroke: Uint8ClampedArray;
  /** The part of the image the stroke being painted has touched, so the next stroke can clear it. */
  touched: Rect | null;
}
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function newLayer(w: number, h: number): Layer {
  return { w, h, cover: new Uint8ClampedArray(w * h), value: new Uint8ClampedArray(w * h), stroke: new Uint8ClampedArray(w * h), touched: null };
}

/** Starts a new stroke: what earlier strokes did stays, and the strongest-dab memory is cleared. */
export function beginStroke(layer: Layer): void {
  const t = layer.touched;
  if (t) for (let y = t.y0; y < t.y1; y++) layer.stroke.fill(0, y * layer.w + t.x0, y * layer.w + t.x1);
  layer.touched = null;
}

/**
 * One dab: a disc with a soft rim about a sixth of its radius wide (at least 1 px), so edges don't look cut out.
 * Returns the rectangle it changed.
 */
export function dab(layer: Layer, mode: BrushMode, cx: number, cy: number, size: number): Rect | null {
  const r = Math.max(0.5, size / 2);
  const rim = Math.max(1, r / 6);
  const x0 = Math.max(0, Math.floor(cx - r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const x1 = Math.min(layer.w, Math.ceil(cx + r) + 1);
  const y1 = Math.min(layer.h, Math.ceil(cy + r) + 1);
  if (x0 >= x1 || y0 >= y1) return null;
  const T = mode === "erase" ? 0 : 255;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d >= r) continue;
      const strength = Math.round(Math.min(1, (r - d) / rim) * 255);
      const i = y * layer.w + x;
      const before = layer.stroke[i];
      if (strength <= before) continue;
      layer.stroke[i] = strength;
      // Only the part that is stronger than this stroke's earlier dabs is new.
      const s = before === 255 ? 1 : (strength - before) / (255 - before);
      const c = layer.cover[i] / 255;
      const c2 = 1 - (1 - c) * (1 - s);
      layer.value[i] = c2 > 0 ? Math.round((layer.value[i] * c * (1 - s) + T * s) / c2) : 0;
      layer.cover[i] = Math.round(c2 * 255);
    }
  }
  const t = layer.touched;
  layer.touched = t ? { x0: Math.min(t.x0, x0), y0: Math.min(t.y0, y0), x1: Math.max(t.x1, x1), y1: Math.max(t.y1, y1) } : { x0, y0, x1, y1 };
  return { x0, y0, x1, y1 };
}

/** Dabs from (ax, ay) to (bx, by), close enough together to make a smooth line. */
export function line(layer: Layer, mode: BrushMode, ax: number, ay: number, bx: number, by: number, size: number): Rect | null {
  const step = Math.max(1, size / 6);
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
  let rect: Rect | null = null;
  for (let k = 1; k <= n; k++) {
    const r = dab(layer, mode, ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, size);
    if (r) rect = rect ? { x0: Math.min(rect.x0, r.x0), y0: Math.min(rect.y0, r.y0), x1: Math.max(rect.x1, r.x1), y1: Math.max(rect.y1, r.y1) } : r;
  }
  return rect;
}

/** Paints a whole stroke, as when undo replays the ones that are left. */
export function paintStroke(layer: Layer, s: Stroke): void {
  beginStroke(layer);
  const [first, ...rest] = s.points;
  if (!first) return;
  dab(layer, s.mode, first[0], first[1], s.size);
  let [px, py] = first;
  for (const [x, y] of rest) {
    line(layer, s.mode, px, py, x, y, s.size);
    px = x;
    py = y;
  }
}

/** A fresh layer with these strokes on it. */
export function replay(w: number, h: number, strokes: Stroke[]): Layer {
  const layer = newLayer(w, h);
  for (const s of strokes) paintStroke(layer, s);
  beginStroke(layer);
  return layer;
}

/** The touched-up alpha of one pixel. */
export function blend(base: number, layer: Layer, i: number): number {
  const c = layer.cover[i];
  if (c === 0) return base;
  return Math.round((base * (255 - c) + layer.value[i] * c) / 255);
}
