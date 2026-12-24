import { AFTER, GROUND, INK, mix, noise, type Painter, type RGB, type Scene } from "./scene";

const FADE = 150;
const SPREAD = 360;
const SCATTER = 140;

/** The page changes colour in squares, spreading from the folder that opens. At rest a few faint ones blink. */
export function pixels(s: Scene): Painter {
  const { size } = s;
  const cols = Math.ceil(s.w / size);
  const rows = Math.ceil(s.h / size);
  const n = cols * rows;
  const had = new Int8Array(n).fill(-1);
  const gets = new Int8Array(n).fill(-1);
  const start = new Float64Array(n);
  // Each square's own shade, and the few that blink.
  const tone = Uint8Array.from({ length: n }, (_, i) => [0.3, 0.72, 0.94, 2].findIndex((v) => noise(i) < v));
  const blinks = Float32Array.from({ length: n }, (_, i) => (noise(i + 3) < 0.09 ? noise(i + 5) * 6.28 : -1));
  const ground = s.dark ? GROUND.dark : GROUND.light;
  const ink = s.dark ? INK.dark : INK.light;
  // Phones have text all over it, so it stays lighter there.
  const depth = s.w < 760 ? [0.1, 0.12, 0.14, 0.155] : [0.12, 0.15, 0.18, 0.22];
  const shades = new Map<number, RGB[]>();
  const shade = (folder: number, i: number) => {
    let list = shades.get(folder);
    if (!list) shades.set(folder, (list = depth.map((t) => mix(ground, s.colour(folder), t))));
    return list[tone[i]];
  };
  let image: ImageData | undefined;
  let end = 0;
  let drawn = 0;
  let begin = 0;
  return {
    // One dot of the canvas for each square: the browser makes them big.
    box: { x: 0, y: 0, w: cols * size, h: rows * size, dot: size },
    open(folder, t) {
      const o = s.at(folder < 0 ? Math.max(gets[0], 0) : folder);
      const far = Math.hypot(Math.max(o.x, s.w - o.x), o.y);
      for (let i = 0; i < n; i++) {
        if (t > start[i] + FADE / 2) had[i] = gets[i];
        gets[i] = folder;
        const d = Math.hypot(((i % cols) + 0.5) * size - o.x, (((i / cols) | 0) + 0.5) * size - o.y) / far;
        start[i] = t + AFTER + d * SPREAD + noise(i + 7) * SCATTER;
      }
      begin = t + AFTER;
      end = t + AFTER + SPREAD * 1.5 + SCATTER + FADE;
    },
    draw(ctx, t, calm) {
      // Every other frame is enough for squares, and leaves room for the folders to move evenly.
      const moving = !calm && t < end;
      if (moving && (t - drawn < 30 || t < begin)) return true;
      drawn = t;
      image ??= ctx.createImageData(cols, rows);
      const px = image.data;
      for (let i = 0; i < n; i++) {
        const p = calm ? 1 : Math.min(1, Math.max(0, (t - start[i]) / FADE));
        const rest = blinks[i] < 0 ? 0 : (0.5 + 0.5 * Math.sin((calm ? 0 : t * 0.0011) + blinks[i])) * 19;
        const a = had[i];
        const b = gets[i];
        const from = a < 0 ? null : shade(a, i);
        const to = b < 0 ? null : shade(b, i);
        const k = i * 4;
        for (let c = 0; c < 3; c++) {
          const v = from ?? to ?? ink;
          px[k + c] = v[c] + ((to ?? v)[c] - v[c]) * p;
          if (p === 1) px[k + c] = (to ?? ink)[c];
        }
        const fromA = from ? 255 : rest;
        px[k + 3] = fromA + ((to ? 255 : rest) - fromA) * p;
      }
      ctx.putImageData(image, 0, 0);
      return moving;
    },
  };
}
