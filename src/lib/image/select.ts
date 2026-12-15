/**
 * Select: find the thing you click on, with SlimSAM (a compressed Segment Anything model, Apache 2.0) running in the
 * browser. It reads the picture once (the slow part, seconds), then each click takes a fraction of a second. Nothing
 * is uploaded: the model downloads once from this site, and the photo stays on the device.
 *
 * The model sees the picture with its longest side at 1024 px, padded to a 1024 square, and answers on a 256 × 256 grid
 * over that square. Masks are kept on that grid (only the part over the picture) and scaled up when they're used.
 */

import { download, engineReady, ENGINE_BYTES, loadEngine, type Ort, type OrtTensor, type Session } from "./ai-engine";

export const SAM_SIDE = 1024;
export const SAM_GRID = 256;
/** Bump the -v1 when a file changes, so caches don't keep the old one. */
export const SAM_URLS = { encoder: "/ai/slimsam-encoder-v1.onnx", decoder: "/ai/slimsam-decoder-v1.onnx" };
/** Sizes of the downloads, for the progress bar (Cloudflare compresses them, so the response doesn't say). */
export const SAM_BYTES = { encoder: 8_882_165, decoder: 4_903_810 };
export const SAM_TOTAL = SAM_BYTES.encoder + SAM_BYTES.decoder;

const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

/** How a w × h picture sits in the model's square: scale s, resized size rw × rh, and its part of the grid, gw × gh. */
export interface Fit {
  w: number;
  h: number;
  s: number;
  rw: number;
  rh: number;
  gw: number;
  gh: number;
}

export function samFit(w: number, h: number): Fit {
  const s = SAM_SIDE / Math.max(w, h);
  const rw = Math.round(w * s);
  const rh = Math.round(h * s);
  return { w, h, s, rw, rh, gw: Math.ceil(rw / 4), gh: Math.ceil(rh / 4) };
}

/** RGBA pixels of the resized picture (rw × rh) as the model's input: three planes of normalised colour, padded with 0. */
export function toSamInput(rgba: Uint8ClampedArray, rw: number, rh: number): Float32Array {
  const n = SAM_SIDE * SAM_SIDE;
  const out = new Float32Array(3 * n);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const i = (y * rw + x) * 4;
      const o = y * SAM_SIDE + x;
      for (let k = 0; k < 3; k++) out[k * n + o] = (rgba[i + k] / 255 - MEAN[k]) / STD[k];
    }
  }
  return out;
}

/**
 * A mask on the grid: one byte per cell, gw × gh. 128 is the edge; above is the thing. The bytes hold the model's
 * confidence (128 + 32 × its score, clamped), so scaling up keeps a smooth, accurate edge.
 */
export interface GridMask {
  gw: number;
  gh: number;
  a: Uint8Array;
}

/**
 * The model gives three answers per click: a small part, a bigger part, the whole thing. For one click, take the
 * biggest answer it is fairly sure of, so a click on a sandwich picks the sandwich, not a crumb. Otherwise its best.
 */
export function chooseMask(scores: ArrayLike<number>, logits: ArrayLike<number>, wholeThing: boolean): number {
  let best = 0;
  for (let k = 1; k < 3; k++) if (scores[k] > scores[best]) best = k;
  if (!wholeThing) return best;
  const cells = SAM_GRID * SAM_GRID;
  let pick = -1;
  let pickArea = -1;
  for (let k = 0; k < 3; k++) {
    if (scores[k] < 0.8) continue;
    let area = 0;
    for (let i = 0; i < cells; i++) if (logits[k * cells + i] > 0) area++;
    if (area > pickArea) {
      pick = k;
      pickArea = area;
    }
  }
  return pick < 0 ? best : pick;
}

/** Answer k of the model's 3 × 256 × 256 output, cut to the picture's part of the grid. */
export function toGridMask(logits: ArrayLike<number>, k: number, gw: number, gh: number): GridMask {
  const a = new Uint8Array(gw * gh);
  const base = k * SAM_GRID * SAM_GRID;
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) a[y * gw + x] = Math.max(0, Math.min(255, Math.round(128 + 32 * logits[base + y * SAM_GRID + x])));
  }
  return { gw, gh, a };
}

export function maskArea(m: GridMask): number {
  let n = 0;
  for (let i = 0; i < m.a.length; i++) if (m.a[i] > 128) n++;
  return n;
}

/** How much two masks overlap: 0 (not at all) to 1 (the same). */
export function overlap(p: GridMask, q: GridMask): number {
  let both = 0;
  let either = 0;
  for (let i = 0; i < p.a.length; i++) {
    const a = p.a[i] > 128;
    const b = q.a[i] > 128;
    if (a && b) both++;
    if (a || b) either++;
  }
  return either ? both / either : 0;
}

/** Whether a point of the picture (in its own pixels) is inside the mask. */
export function inMask(m: GridMask, fit: Fit, x: number, y: number): boolean {
  const gx = Math.min(m.gw - 1, Math.max(0, Math.floor((x * fit.s) / 4)));
  const gy = Math.min(m.gh - 1, Math.max(0, Math.floor((y * fit.s) / 4)));
  return m.a[gy * m.gw + gx] > 128;
}

/** The centres of an n × n grid over the picture: where the scan clicks. */
export function gridPoints(w: number, h: number, n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) out.push([((gx + 0.5) * w) / n, ((gy + 0.5) * h) / n]);
  return out;
}

/** A thing the scan found: its mask, the point that found it, and how sure the model was. */
export interface Thing {
  mask: GridMask;
  x: number;
  y: number;
  score: number;
}

/**
 * Adds one scan answer to the things found so far. It's skipped when the model wasn't sure, or when it's a speck or
 * most of the picture. When it's mostly the same as one already found, the surer of the two is kept.
 */
export function addThing(found: Thing[], t: Thing): void {
  const share = maskArea(t.mask) / t.mask.a.length;
  if (t.score < 0.85 || share < 0.01 || share > 0.6) return;
  const same = found.findIndex((f) => overlap(f.mask, t.mask) > 0.6);
  if (same < 0) found.push(t);
  else if (t.score > found[same].score) found[same] = t;
}

/** For each grid cell, the index of the smallest thing over it (so a finger wins over the hand), or -1. */
export function thingAt(things: Thing[]): Int16Array {
  if (!things.length) return new Int16Array(0);
  const { gw, gh } = things[0].mask;
  const map = new Int16Array(gw * gh).fill(-1);
  const order = things.map((t, i) => [i, maskArea(t.mask)]).sort((p, q) => q[1] - p[1]);
  for (const [i] of order) {
    const a = things[i].mask.a;
    for (let c = 0; c < a.length; c++) if (a[c] > 128) map[c] = i;
  }
  return map;
}

/** Scales a mask up to the picture: 0 (not the thing) to 255 (the thing), with an edge about a pixel soft. */
export function expandMask(m: GridMask, fit: Fit): Uint8ClampedArray {
  const small = document.createElement("canvas");
  small.width = m.gw;
  small.height = m.gh;
  const sx = small.getContext("2d")!;
  const img = sx.createImageData(m.gw, m.gh);
  for (let i = 0; i < m.a.length; i++) img.data[i * 4 + 3] = m.a[i];
  sx.putImageData(img, 0, 0);
  const big = document.createElement("canvas");
  big.width = fit.w;
  big.height = fit.h;
  const bx = big.getContext("2d", { willReadFrequently: true })!;
  bx.imageSmoothingQuality = "high";
  // The grid's cells are 4 model pixels; the picture's part of the last cell may be partial.
  bx.drawImage(small, 0, 0, fit.rw / 4, fit.rh / 4, 0, 0, fit.w, fit.h);
  const px = bx.getImageData(0, 0, fit.w, fit.h).data;
  const out = new Uint8ClampedArray(fit.w * fit.h);
  for (let i = 0; i < out.length; i++) out[i] = (px[i * 4 + 3] - 128) * 8 + 128;
  return out;
}

type Models = { ort: Ort; encoder: Session; decoder: Session };
let loading: Promise<Models> | null = null;
const listeners = new Set<(got: number, total: number) => void>();

/** Loads Select once per page, with progress for every caller. If it fails, the next call tries again. */
export function loadSelectModel(onProgress?: (got: number, total: number) => void): Promise<Models> {
  if (onProgress) listeners.add(onProgress);
  if (!loading) {
    const total = engineReady() ? SAM_TOTAL : SAM_TOTAL + ENGINE_BYTES;
    let got = 0;
    const tick = (n: number) => {
      got += n;
      for (const l of listeners) l(Math.min(got, total), total);
    };
    loading = (async () => {
      const [ort, enc, dec] = await Promise.all([loadEngine(tick), download(SAM_URLS.encoder, tick), download(SAM_URLS.decoder, tick)]);
      const options = { executionProviders: ["wasm"] };
      const encoder = await ort.InferenceSession.create(enc, options);
      const decoder = await ort.InferenceSession.create(dec, options);
      return { ort, encoder, decoder };
    })();
    loading.catch(() => (loading = null)).finally(() => listeners.clear());
  }
  return loading;
}

/** What Select knows about one picture after reading it. */
export interface Reading {
  fit: Fit;
  embeddings: OrtTensor;
  positions: OrtTensor;
}

/** Reads a picture: the slow step, once per picture. */
export async function readPicture(image: CanvasImageSource, w: number, h: number): Promise<Reading> {
  const { ort, encoder } = await loadSelectModel();
  const fit = samFit(w, h);
  const c = document.createElement("canvas");
  c.width = fit.rw;
  c.height = fit.rh;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.imageSmoothingQuality = "high";
  x.drawImage(image, 0, 0, fit.rw, fit.rh);
  const input = toSamInput(x.getImageData(0, 0, fit.rw, fit.rh).data, fit.rw, fit.rh);
  const out = await encoder.run({ pixel_values: new ort.Tensor("float32", input, [1, 3, SAM_SIDE, SAM_SIDE]) });
  return { fit, embeddings: out.image_embeddings, positions: out.image_positional_embeddings };
}

// One click at a time: the model runs in a worker, and overlapping runs would only queue up.
let queue: Promise<unknown> = Promise.resolve();

/**
 * The thing at a point of the picture (in its own pixels). wholeThing picks the biggest sure answer, as for a click;
 * otherwise the model's best, as for the scan.
 */
export function findThing(r: Reading, x: number, y: number, wholeThing = true): Promise<{ mask: GridMask; score: number }> {
  const run = queue.then(async () => {
    const { ort, decoder } = await loadSelectModel();
    // The worker takes over the buffers it's given, so each run gets its own copy of the reading.
    const copy = (t: OrtTensor) => new ort.Tensor("float32", Float32Array.from(t.data), [...t.dims]);
    const out = await decoder.run({
      input_points: new ort.Tensor("float32", new Float32Array([x * r.fit.s, y * r.fit.s]), [1, 1, 1, 2]),
      input_labels: new ort.Tensor("int64", new BigInt64Array([BigInt(1)]), [1, 1, 1]),
      image_embeddings: copy(r.embeddings),
      image_positional_embeddings: copy(r.positions),
    });
    const logits = out.pred_masks.data;
    const scores = out.iou_scores.data;
    const k = chooseMask(scores, logits, wholeThing);
    return { mask: toGridMask(logits, k, r.fit.gw, r.fit.gh), score: scores[k] };
  });
  queue = run.catch(() => undefined);
  return run;
}

/** The scan: clicks an n × n grid and keeps the different things it finds. */
export async function scanPicture(r: Reading, n = 8, onStep?: (done: number, total: number) => void): Promise<Thing[]> {
  const found: Thing[] = [];
  const points = gridPoints(r.fit.w, r.fit.h, n);
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    const { mask, score } = await findThing(r, x, y, false);
    addThing(found, { mask, x, y, score });
    onStep?.(i + 1, points.length);
  }
  return found;
}
