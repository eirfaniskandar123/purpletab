import UPNG from "upng-js";
import { autoLevels, sharpen } from "./enhance";
import { applyFilter, isNoFilter } from "./filters";
import type { Border, CropShape, ImageJob, JobResult, MarkPosition, OutMime, Watermark } from "./types";

/**
 * The image pipeline. It only uses canvas APIs, so the same code runs on the main thread
 * (HTMLCanvasElement) and in the worker (OffscreenCanvas).
 */

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type Ctx = CanvasRenderingContext2D;

export interface CanvasEnv {
  make(w: number, h: number): AnyCanvas;
  toBlob(c: AnyCanvas, mime: string, quality?: number): Promise<Blob>;
}

export type Source = CanvasImageSource & { width: number; height: number };

function ctx(c: AnyCanvas): Ctx {
  const x = c.getContext("2d") as unknown as Ctx | null;
  if (!x) throw new Error("Canvas 2D is not available");
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = "high";
  return x;
}

const LOSSY: OutMime[] = ["image/jpeg", "image/webp"];

export function resolveMime(job: ImageJob, srcMime: string): OutMime {
  // A shape or a rounded border needs transparent corners, which JPG can't store.
  if ((job.shape || (job.border && job.border.radius > 0)) && (job.format === "image/jpeg" || (job.format === "same" && srcMime === "image/jpeg"))) return "image/png";
  if (job.format !== "same") return job.format;
  if (srcMime === "image/jpeg" || srcMime === "image/png" || srcMime === "image/webp") return srcMime;
  return "image/png";
}

/** Work out the crop rectangle, the size before rotation, and the final output size. */
export function planGeometry(srcW: number, srcH: number, job: ImageJob) {
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (job.crop && job.crop.ratio > 0) {
    const r = job.crop.ratio;
    if (sw / sh > r) {
      const w = Math.round(sh * r);
      sx = Math.round((sw - w) * clamp01(job.crop.anchorX));
      sw = w;
    } else {
      const h = Math.round(sw / r);
      sy = Math.round((sh - h) * clamp01(job.crop.anchorY));
      sh = h;
    }
  }
  const quarter = job.rotate === 90 || job.rotate === 270;
  // Size after rotation, before resize.
  let outW = quarter ? sh : sw;
  let outH = quarter ? sw : sh;

  const rz = job.resize;
  if (rz) {
    if (rz.percent && rz.percent > 0) {
      outW = Math.round((outW * rz.percent) / 100);
      outH = Math.round((outH * rz.percent) / 100);
    } else if (rz.width || rz.height) {
      const w = rz.width || 0;
      const h = rz.height || 0;
      if (rz.keepRatio) {
        const k = Math.min(w ? w / outW : Infinity, h ? h / outH : Infinity);
        const kk = rz.allowUpscale ? k : Math.min(1, k);
        outW = Math.round(outW * kk);
        outH = Math.round(outH * kk);
      } else {
        outW = w || outW;
        outH = h || outH;
      }
    }
  }
  outW = Math.max(1, Math.min(outW, 16384));
  outH = Math.max(1, Math.min(outH, 16384));
  // The crop region is scaled to this size, then rotated.
  const drawW = quarter ? outH : outW;
  const drawH = quarter ? outW : outH;
  return { sx, sy, sw, sh, drawW, drawH, outW, outH, quarter };
}

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

/** Scale a region down in halving steps so large reductions stay sharp. Vector sources are drawn directly. */
function scaleRegion(env: CanvasEnv, src: Source, g: ReturnType<typeof planGeometry>, vector: boolean): AnyCanvas {
  let cur: CanvasImageSource = src;
  let cx = g.sx;
  let cy = g.sy;
  let cw = g.sw;
  let ch = g.sh;
  if (!vector) {
    while (cw / 2 >= g.drawW && ch / 2 >= g.drawH && cw > 2 && ch > 2) {
      const next = env.make(Math.round(cw / 2), Math.round(ch / 2));
      ctx(next).drawImage(cur, cx, cy, cw, ch, 0, 0, next.width, next.height);
      cur = next;
      cx = 0;
      cy = 0;
      cw = next.width;
      ch = next.height;
    }
  }
  const out = env.make(g.drawW, g.drawH);
  ctx(out).drawImage(cur, cx, cy, cw, ch, 0, 0, g.drawW, g.drawH);
  return out;
}

function orient(env: CanvasEnv, src: AnyCanvas, job: ImageJob, g: ReturnType<typeof planGeometry>, background: string | null): AnyCanvas {
  const rotate = job.rotate ?? 0;
  if (!rotate && !job.flipH && !job.flipV && !background) return src;
  const out = env.make(g.outW, g.outH);
  const x = ctx(out);
  if (background) {
    x.fillStyle = background;
    x.fillRect(0, 0, g.outW, g.outH);
  }
  x.translate(g.outW / 2, g.outH / 2);
  x.rotate((rotate * Math.PI) / 180);
  x.scale(job.flipH ? -1 : 1, job.flipV ? -1 : 1);
  x.drawImage(src, -g.drawW / 2, -g.drawH / 2, g.drawW, g.drawH);
  return out;
}

async function encodePng(env: CanvasEnv, c: AnyCanvas, colors: number): Promise<Blob> {
  if (!colors) return env.toBlob(c, "image/png");
  const data = ctx(c).getImageData(0, 0, c.width, c.height);
  const buf = UPNG.encode([data.data.buffer as ArrayBuffer], c.width, c.height, Math.min(256, Math.max(2, colors)));
  return new Blob([buf], { type: "image/png" });
}

async function encode(env: CanvasEnv, c: AnyCanvas, mime: OutMime, job: ImageJob): Promise<Omit<JobResult, "width" | "height">> {
  const limit = job.targetKB ? job.targetKB * 1024 : Infinity;

  if (mime === "image/png") {
    let colors = job.pngColors ?? 0;
    let blob = await encodePng(env, c, colors);
    if (blob.size > limit) {
      // Lossless PNG over budget: switch to a palette and shrink it until it fits.
      for (const n of [256, 128, 64, 32, 16]) {
        if (colors && n >= colors) continue;
        colors = n;
        blob = await encodePng(env, c, n);
        if (blob.size <= limit) break;
      }
    }
    return { blob, mime: blob.type, overBudget: blob.size > limit };
  }

  const first = await env.toBlob(c, mime, job.quality);
  if (first.type !== mime) {
    // e.g. Safari can't encode WebP and silently returns PNG.
    return { blob: first, mime: first.type, fellBack: true, overBudget: first.size > limit };
  }
  if (first.size <= limit) return { blob: first, mime, qualityUsed: job.quality };

  // Binary search for the highest quality that fits the target.
  let lo = 0.05;
  let hi = job.quality;
  let best: Blob | null = null;
  let bestQ = lo;
  for (let i = 0; i < 7; i++) {
    const q = (lo + hi) / 2;
    const b = await env.toBlob(c, mime, q);
    if (b.size <= limit) {
      best = b;
      bestQ = q;
      lo = q;
    } else hi = q;
  }
  if (best) return { blob: best, mime, qualityUsed: +bestQ.toFixed(2) };
  const smallest = await env.toBlob(c, mime, 0.05);
  return { blob: smallest, mime, qualityUsed: 0.05, overBudget: smallest.size > limit };
}

/** Top-left corner of a mark of size w × h for one of the 9 positions. */
export function markPosition(W: number, H: number, w: number, h: number, position: Exclude<MarkPosition, "tile">, margin: number) {
  const col = position[1];
  const row = position[0];
  const x = col === "l" ? margin : col === "r" ? W - w - margin : (W - w) / 2;
  const y = row === "t" ? margin : row === "b" ? H - h - margin : (H - h) / 2;
  return { x: Math.round(x), y: Math.round(y) };
}

/** Centres for the repeating pattern: a staggered grid that covers the whole (rotated) image. */
export function tilePositions(W: number, H: number, w: number, h: number) {
  const diag = Math.hypot(W, H);
  const stepX = w + Math.max(w * 0.6, 24);
  const stepY = h + Math.max(h * 2.4, 24);
  const out: { x: number; y: number }[] = [];
  let row = 0;
  for (let y = -diag / 2; y <= diag / 2; y += stepY, row++) {
    for (let x = -diag / 2 + (row % 2 ? stepX / 2 : 0); x <= diag / 2; x += stepX) out.push({ x, y });
  }
  return out;
}

/** Draw a watermark on a canvas. Shared by the pipeline (worker or main thread) and the live preview. */
export async function drawWatermark(c: AnyCanvas, wm: Watermark): Promise<void> {
  const W = c.width;
  const H = c.height;
  const x = ctx(c);
  let w = Math.max(4, W * wm.size);
  let h: number;
  let paint: (px: number, py: number) => void;

  if (wm.kind === "logo") {
    if (!wm.logo) return;
    const bmp = await createImageBitmap(wm.logo);
    h = (w * bmp.height) / bmp.width;
    paint = (px, py) => x.drawImage(bmp, px, py, w, h);
  } else {
    const text = wm.text.trim();
    if (!text) return;
    x.font = "600 100px sans-serif";
    const at100 = Math.max(1, x.measureText(text).width);
    const fs = Math.max(8, (100 * w) / at100);
    x.font = `600 ${fs}px sans-serif`;
    w = x.measureText(text).width;
    h = fs * 1.2;
    x.textBaseline = "top";
    paint = (px, py) => {
      x.shadowColor = "rgba(0,0,0,0.35)";
      x.shadowBlur = fs * 0.08;
      x.fillStyle = wm.color;
      x.fillText(text, px, py + fs * 0.1);
      x.shadowColor = "transparent";
    };
  }

  x.save();
  x.globalAlpha = Math.min(1, Math.max(0, wm.opacity));
  if (wm.position === "tile") {
    x.translate(W / 2, H / 2);
    x.rotate((wm.angle * Math.PI) / 180);
    for (const p of tilePositions(W, H, w, h)) paint(p.x - w / 2, p.y - h / 2);
  } else {
    const p = markPosition(W, H, w, h, wm.position, Math.round(Math.min(W, H) * 0.03));
    paint(p.x, p.y);
  }
  x.restore();
}

/** Keep only the inside of the shape; the rest becomes transparent. */
export function shapePath(x: Ctx, w: number, h: number, shape: CropShape) {
  x.beginPath();
  if (shape === "circle") {
    x.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else {
    const r = Math.min(w, h) * 0.12;
    x.moveTo(r, 0);
    x.arcTo(w, 0, w, h, r);
    x.arcTo(w, h, 0, h, r);
    x.arcTo(0, h, 0, 0, r);
    x.arcTo(0, 0, w, 0, r);
  }
  x.closePath();
}

function cutShape(c: AnyCanvas, shape: CropShape) {
  const x = ctx(c);
  x.save();
  x.globalCompositeOperation = "destination-in";
  shapePath(x, c.width, c.height, shape);
  x.fillStyle = "#000";
  x.fill();
  x.restore();
}

/** Where the picture sits inside its border, and the framed size. */
export function borderBox(w: number, h: number, b: Border): { width: number; height: number; x: number; y: number } {
  const pad = Math.round(Math.min(w, h) * Math.max(0, Math.min(0.25, b.width)));
  if (b.square) {
    const side = Math.max(w, h) + 2 * pad;
    return { width: side, height: side, x: Math.round((side - w) / 2), y: Math.round((side - h) / 2) };
  }
  return { width: w + 2 * pad, height: h + 2 * pad, x: pad, y: pad };
}

/** The corner sizes for a border: `inner` rounds the photo, `outer` the frame, so the frame stays the same width all round. */
export function borderRadii(w: number, h: number, b: Border): { inner: number; outer: number } {
  const box = borderBox(w, h, b);
  const inner = Math.min(w, h) * Math.max(0, Math.min(0.5, b.radius));
  if (inner <= 0) return { inner: 0, outer: 0 };
  const pad = Math.min(box.x, box.y);
  return { inner, outer: Math.min(inner + pad, Math.min(box.width, box.height) / 2) };
}

function roundRect(x: { beginPath(): void; moveTo(a: number, b: number): void; arcTo(a: number, b: number, c: number, d: number, r: number): void; closePath(): void }, left: number, top: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  x.beginPath();
  x.moveTo(left + k, top);
  x.arcTo(left + w, top, left + w, top + h, k);
  x.arcTo(left + w, top + h, left, top + h, k);
  x.arcTo(left, top + h, left, top, k);
  x.arcTo(left, top, left + w, top, k);
  x.closePath();
}

/** Draws the picture inside its border on a new canvas. Roundness curves the photo's corners, and the frame follows; outside the frame is transparent. */
export function drawBorder<C extends AnyCanvas>(make: (w: number, h: number) => C, src: CanvasImageSource & { width: number; height: number }, b: Border): C {
  const box = borderBox(src.width, src.height, b);
  const out = make(box.width, box.height);
  const x = ctx(out);
  const { inner, outer } = borderRadii(src.width, src.height, b);
  x.save();
  if (outer > 0) {
    roundRect(x, 0, 0, box.width, box.height, outer);
    x.clip();
  }
  x.fillStyle = b.color;
  x.fillRect(0, 0, box.width, box.height);
  if (inner > 0) {
    roundRect(x, box.x, box.y, src.width, src.height, inner);
    x.clip();
  }
  x.drawImage(src, box.x, box.y);
  x.restore();
  return out;
}

export async function runJob(src: Source, srcMime: string, job: ImageJob, env: CanvasEnv, vector = false): Promise<JobResult> {
  const mime = resolveMime(job, srcMime);
  const g = planGeometry(src.width, src.height, job);
  const scaled = scaleRegion(env, src, g, vector);
  const background = job.background ?? (mime === "image/jpeg" ? "#FFFFFF" : null);
  const out = orient(env, scaled, job, g, background);
  const pixels = (job.filter && !isNoFilter(job.filter)) || job.enhance?.auto || !!job.enhance?.sharpen;
  if (pixels) {
    // `out` is always a fresh canvas (scaleRegion makes one), so the decoded image is never changed.
    const x = ctx(out);
    const d = x.getImageData(0, 0, out.width, out.height);
    if (job.enhance?.auto) autoLevels(d.data);
    if (job.filter) applyFilter(d.data, out.width, out.height, job.filter);
    if (job.enhance?.sharpen) sharpen(d.data, out.width, out.height, job.enhance.sharpen);
    x.putImageData(d, 0, 0);
  }
  const framed = job.border ? drawBorder((w, h) => env.make(w, h), out, job.border) : out;
  if (job.shape) cutShape(framed, job.shape);
  if (job.watermark) await drawWatermark(framed, job.watermark);
  const enc = await encode(env, framed, mime, job);
  return { ...enc, width: framed.width, height: framed.height, mime: enc.mime, qualityUsed: LOSSY.includes(mime) ? enc.qualityUsed : undefined };
}
