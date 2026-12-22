import { applyAlpha } from "@/lib/image/background";
import { findSubject } from "@/lib/image/subject";
import { canvas } from "./art";

/** Cutting a person out of a photo, with the same AI as Remove background. It runs on the device. */

export interface Edges {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The part of a mask that isn't see-through, or null when there is next to nothing. */
export function maskEdges(alpha: ArrayLike<number>, w: number, h: number, least = 40): Edges | null {
  let [l, t, r, b, n] = [w, h, -1, -1, 0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (alpha[y * w + x] > least) {
        n++;
        if (x < l) l = x;
        if (x > r) r = x;
        if (y < t) t = y;
        if (y > b) b = y;
      }
  // Under 1 in 200 pixels is a stray spot, not a person.
  return n < (w * h) / 200 ? null : { x: l, y: t, w: r - l + 1, h: b - t + 1 };
}

/** Clears the faint haze the AI leaves around things, and fills the nearly solid parts. */
export function firmUp(alpha: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(alpha.length);
  for (let i = 0; i < alpha.length; i++) out[i] = ((alpha[i] - 40) / 175) * 255;
  return out;
}

/** The cut-out trimmed to its edges, or null when nothing stood out. */
export async function cutOut(photo: HTMLCanvasElement, onProgress?: (got: number, total: number) => void): Promise<HTMLCanvasElement | null> {
  const { width: w, height: h } = photo;
  const alpha = firmUp(await findSubject(photo, w, h, onProgress));
  const e = maskEdges(alpha, w, h);
  if (!e) return null;
  const data = photo.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h);
  data.data.set(applyAlpha(data.data, alpha, null));
  const c = canvas(e.w, e.h);
  c.getContext("2d")!.putImageData(data, -e.x, -e.y);
  return c;
}

/** The same shape in white, for the line around a cut-out. */
export function whiteShape(p: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(p.width, p.height);
  const x = c.getContext("2d")!;
  x.drawImage(p, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, c.width, c.height);
  return c;
}
