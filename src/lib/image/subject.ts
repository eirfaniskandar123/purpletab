/**
 * Find the main subject of a photo with a small AI model that runs in the browser. Nothing is uploaded: the engine
 * (onnxruntime-web, MIT) and the model (U²-Net small, Apache 2.0) download once from this site, and the photo stays
 * on the device. The model works on a 320 × 320 copy and gives how likely each pixel is part of the subject.
 */

/** The installed onnxruntime-web version. scripts/copy-ai-files.mjs puts its files in public/ai/ort-<version>/. */
export const ORT_VERSION = "1.20.1";
export const ORT_BASE = `/ai/ort-${ORT_VERSION}/`;
/** U²-Net small (u2netp), converted to ONNX. Bump the -v1 when the file changes, so caches don't keep the old one. */
export const MODEL_URL = "/ai/u2netp-v1.onnx";
/** Sizes of the two downloads, for the progress bar (Cloudflare compresses them, so the response doesn't say). */
export const AI_BYTES = { engine: 11_246_032, model: 4_574_861 };
export const AI_TOTAL = AI_BYTES.engine + AI_BYTES.model;
export const MODEL_SIDE = 320;

const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

/** RGBA pixels of a side × side image, as the model's input: three planes of normalised colour. */
export function toModelInput(rgba: Uint8ClampedArray, side = MODEL_SIDE): Float32Array {
  const n = side * side;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) out[k * n + i] = (rgba[i * 4 + k] / 255 - MEAN[k]) / STD[k];
  return out;
}

/** The model's answer, stretched to 0–255 (it isn't always 0 to 1). A flat answer means nothing was found: all 0. */
export function toMask(values: ArrayLike<number>): Uint8ClampedArray {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < values.length; i++) {
    lo = Math.min(lo, values[i]);
    hi = Math.max(hi, values[i]);
  }
  const out = new Uint8ClampedArray(values.length);
  if (!(hi - lo > 1e-6)) return out;
  for (let i = 0; i < values.length; i++) out[i] = Math.round(((values[i] - lo) / (hi - lo)) * 255);
  return out;
}

/** Megabytes with one decimal, for "3.1 of 15.8 MB". */
export function mb(bytes: number): string {
  return (bytes / 1_000_000).toFixed(1);
}

type Tensor = { data: ArrayLike<number> };
type Session = { inputNames: string[]; outputNames: string[]; run(feeds: Record<string, unknown>): Promise<Record<string, Tensor>> };
type Ort = {
  env: { wasm: { wasmPaths: string; numThreads: number; proxy: boolean; wasmBinary?: ArrayBuffer } };
  Tensor: new (type: "float32", data: Float32Array, dims: number[]) => unknown;
  InferenceSession: { create(model: Uint8Array, options: object): Promise<Session> };
};

async function download(url: string, onBytes: (n: number) => void): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Couldn't download ${url} (${res.status}).`);
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
    onBytes(value.length);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load the AI."));
    document.head.appendChild(s);
  });
}

let loading: Promise<{ ort: Ort; session: Session }> | null = null;
const listeners = new Set<(got: number, total: number) => void>();

/**
 * Loads the engine and the model once per page. Progress goes to every caller while it downloads. The AI runs in a
 * worker (proxy), so the page stays responsive. If it fails, the next call tries again.
 */
export function loadSubjectModel(onProgress?: (got: number, total: number) => void): Promise<{ ort: Ort; session: Session }> {
  if (onProgress) listeners.add(onProgress);
  if (!loading) {
    let got = 0;
    const tick = (n: number) => {
      got += n;
      for (const l of listeners) l(Math.min(got, AI_TOTAL), AI_TOTAL);
    };
    loading = (async () => {
      const w = window as unknown as { ort?: Ort };
      if (!w.ort) await loadScript(`${ORT_BASE}ort.wasm.min.js`);
      const ort = w.ort!;
      const [engine, model] = await Promise.all([download(`${ORT_BASE}ort-wasm-simd-threaded.wasm`, tick), download(MODEL_URL, tick)]);
      ort.env.wasm.wasmPaths = ORT_BASE;
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = true;
      ort.env.wasm.wasmBinary = engine.buffer as ArrayBuffer;
      const session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
      return { ort, session };
    })();
    loading.catch(() => (loading = null)).finally(() => listeners.clear());
  }
  return loading;
}

/** The subject's mask for an image of w × h: 0 is background, 255 is subject. */
export async function findSubject(image: CanvasImageSource, w: number, h: number, onProgress?: (got: number, total: number) => void): Promise<Uint8ClampedArray> {
  const { ort, session } = await loadSubjectModel(onProgress);
  const small = document.createElement("canvas");
  small.width = small.height = MODEL_SIDE;
  const sx = small.getContext("2d", { willReadFrequently: true })!;
  sx.imageSmoothingQuality = "high";
  sx.drawImage(image, 0, 0, MODEL_SIDE, MODEL_SIDE);
  const input = toModelInput(sx.getImageData(0, 0, MODEL_SIDE, MODEL_SIDE).data);
  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, MODEL_SIDE, MODEL_SIDE]) });
  const mask = toMask(out[session.outputNames[0]].data);

  // Scale the 320 × 320 mask up to the image, smoothly.
  const m = sx.createImageData(MODEL_SIDE, MODEL_SIDE);
  for (let i = 0; i < mask.length; i++) m.data[i * 4 + 3] = mask[i];
  sx.clearRect(0, 0, MODEL_SIDE, MODEL_SIDE);
  sx.putImageData(m, 0, 0);
  const big = document.createElement("canvas");
  big.width = w;
  big.height = h;
  const bx = big.getContext("2d", { willReadFrequently: true })!;
  bx.imageSmoothingQuality = "high";
  bx.drawImage(small, 0, 0, w, h);
  const px = bx.getImageData(0, 0, w, h).data;
  const alpha = new Uint8ClampedArray(w * h);
  for (let i = 0; i < alpha.length; i++) alpha[i] = px[i * 4 + 3];
  return alpha;
}
