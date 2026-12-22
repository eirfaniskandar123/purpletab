/** Upscale image on the browser's side: canvases, the run itself, and saving. */
import { canvasToBlob } from "@/lib/image/decode";
import type { Pool } from "./pool";
import { SCALE, type Tile, tiles } from "./upscale";

export function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const x = c.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  return [c, x];
}

/** Gives a canvas's memory back at once, instead of when the browser gets round to it. */
export const drop = (c?: HTMLCanvasElement | null) => {
  if (c) c.width = c.height = 0;
};

/** Some browsers hand back an empty canvas when it's too large, without a word. This draws one dot and looks for it. */
export function canHold(w: number, h: number): boolean {
  try {
    const [c, x] = canvasOf(w, h);
    x.fillStyle = "#f00";
    x.fillRect(w - 1, h - 1, 1, 1);
    const ok = x.getImageData(w - 1, h - 1, 1, 1).data[0] === 255;
    drop(c);
    return ok;
  } catch {
    return false;
  }
}

export interface Small {
  canvas: HTMLCanvasElement;
  /** Some of it is see-through. */
  clear: boolean;
}

/** The part of a picture to enlarge, at its own size. */
export function takePart(source: CanvasImageSource, x: number, y: number, w: number, h: number): Small {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [w, h];
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(source, x, y, w, h, 0, 0, w, h);
  const px = c.getImageData(0, 0, w, h).data;
  let clear = false;
  for (let i = 3; i < px.length && !clear; i += 4) clear = px[i] < 255;
  return { canvas, clear };
}

/** Runs every tile and puts it in place. The result is four times as wide and high. */
export async function enlarge(small: Small, pool: Pool, onTile: (done: number, total: number, tile: Tile) => void): Promise<HTMLCanvasElement> {
  const { width, height } = small.canvas;
  const from = small.canvas.getContext("2d", { willReadFrequently: true })!;
  const [big, to] = canvasOf(width * SCALE, height * SCALE);
  const list = tiles(width, height);
  let next = 0;
  let done = 0;
  // Each copy of the AI asks for its next tile when it's done with one, so only a few are in memory at a time.
  await Promise.all(
    Array.from({ length: pool.size }, async () => {
      while (next < list.length) {
        const t = list[next++];
        const rgba = from.getImageData(t.x, t.y, t.w, t.h).data;
        const out = await pool.run<Uint8ClampedArray<ArrayBuffer>>({ kind: "upscale", rgba, w: t.w, h: t.h, crop: t.crop }, [rgba.buffer]);
        const [cx, cy, cw, ch] = t.crop;
        to.putImageData(new ImageData(out, cw * SCALE, ch * SCALE), (t.x + cx) * SCALE, (t.y + cy) * SCALE);
        onTile(++done, list.length, t);
      }
    }),
  ).catch((e) => {
    drop(big);
    throw e;
  });
  return big;
}

/** A part of the small picture, in its own pixels. */
export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Draws a part of the result to fill a canvas: the plain enlargement, with `detail` (0 to 1) of the AI's in it. */
export function paint(to: HTMLCanvasElement, small: Small, big: HTMLCanvasElement | null, detail: number, a: Area) {
  const x = to.getContext("2d")!;
  const { width: W, height: H } = to;
  x.save();
  x.clearRect(0, 0, W, H);
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = "high";
  const ai = big ? detail : 0;
  // Two half-clear layers on top of each other come out less clear than either. Adding them up doesn't do that.
  if (small.clear) x.globalAlpha = 1 - ai;
  if (ai < 1) x.drawImage(small.canvas, a.x, a.y, a.w, a.h, 0, 0, W, H);
  if (big && ai > 0) {
    x.globalAlpha = ai;
    if (small.clear) x.globalCompositeOperation = "lighter";
    x.drawImage(big, a.x * SCALE, a.y * SCALE, a.w * SCALE, a.h * SCALE, 0, 0, W, H);
  }
  x.restore();
}

export type SaveType = "jpg" | "png" | "webp";
export const SAVE_MIME: Record<SaveType, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** The finished picture as a file. JPG can't be see-through, so white goes behind it. */
export async function savePicture(small: Small, big: HTMLCanvasElement, o: { by: number; detail: number; type: SaveType }): Promise<Blob> {
  const { width, height } = small.canvas;
  const [c, x] = canvasOf(width * o.by, height * o.by);
  try {
    paint(c, small, big, o.detail, { x: 0, y: 0, w: width, h: height });
    if (o.type === "jpg" && small.clear) {
      x.globalCompositeOperation = "destination-over";
      x.fillStyle = "#fff";
      x.fillRect(0, 0, c.width, c.height);
    }
    return await canvasToBlob(c, SAVE_MIME[o.type], o.type === "png" ? undefined : 0.92);
  } finally {
    drop(c);
  }
}
