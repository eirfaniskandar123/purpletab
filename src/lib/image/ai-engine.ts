/**
 * The in-browser AI engine (onnxruntime-web, MIT), shared by every model on the site. It downloads once from this site
 * and runs in a worker (proxy), so the page stays responsive. Nothing is uploaded: models and photos stay on the device.
 */

/** The installed onnxruntime-web version. scripts/copy-ai-files.mjs puts its files in public/ai/ort-<version>/. */
export const ORT_VERSION = "1.20.1";
export const ORT_BASE = `/ai/ort-${ORT_VERSION}/`;
/** Size of the engine's WebAssembly file, for progress bars (Cloudflare compresses it, so the response doesn't say). */
export const ENGINE_BYTES = 11_246_032;

export type OrtTensor = { data: ArrayLike<number>; dims: readonly number[] };
export type Session = {
  inputNames: string[];
  outputNames: string[];
  run(feeds: Record<string, unknown>): Promise<Record<string, OrtTensor>>;
};
export type Ort = {
  env: { wasm: { wasmPaths: string; numThreads: number; proxy: boolean; wasmBinary?: ArrayBuffer } };
  Tensor: new (type: "float32" | "int64", data: Float32Array | BigInt64Array, dims: number[]) => OrtTensor;
  InferenceSession: { create(model: Uint8Array, options: object): Promise<Session> };
};

/** Downloads a file, reporting each chunk's size as it arrives. */
export async function download(url: string, onBytes: (n: number) => void, signal?: AbortSignal): Promise<Uint8Array> {
  const res = await fetch(url, { signal });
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

let engine: Promise<Ort> | null = null;
let ready = false;
const listeners = new Set<(n: number) => void>();

/** True once the engine is downloaded, so a progress bar for a second model needn't count it. */
export function engineReady(): boolean {
  return ready;
}

/** Loads the engine once per page. onBytes hears every downloaded chunk while it loads. If it fails, the next call tries again. */
export function loadEngine(onBytes?: (n: number) => void): Promise<Ort> {
  if (onBytes && !ready) listeners.add(onBytes);
  if (!engine) {
    engine = (async () => {
      const w = window as unknown as { ort?: Ort };
      if (!w.ort) await loadScript(`${ORT_BASE}ort.wasm.min.js`);
      const ort = w.ort!;
      const wasm = await download(`${ORT_BASE}ort-wasm-simd-threaded.wasm`, (n) => listeners.forEach((l) => l(n)));
      ort.env.wasm.wasmPaths = ORT_BASE;
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = true;
      ort.env.wasm.wasmBinary = wasm.buffer as ArrayBuffer;
      ready = true;
      return ort;
    })();
    engine.catch(() => (engine = null)).finally(() => listeners.clear());
  }
  return engine;
}
