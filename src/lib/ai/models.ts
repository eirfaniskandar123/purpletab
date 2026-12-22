import { download, ENGINE_BYTES, ORT_BASE } from "@/lib/image/ai-engine";

/** The AI models behind Text from a picture, Voice cleanup and Upscale image. Bump the -v1 when a file changes: they're cached for a year. */
export const MODELS = {
  find: { url: "/ai/ppocr5-det-v1.onnx", bytes: 4_826_518 },
  read: { url: "/ai/ppocr5-latin-v1.onnx", bytes: 8_042_023 },
  voice: { url: "/ai/dpdfnet2-48k-v1.onnx", bytes: 10_493_337 },
  upscale: { url: "/ai/realesr-general-x4v3-v1.onnx", bytes: 4_866_396 },
} as const;
export type ModelName = keyof typeof MODELS;

/** What the engine weighs on the way down: Cloudflare compresses it, the models it doesn't. */
const ENGINE_SENT = 2_800_000;

/** What a first visit loads, in MB, for "this loads 15.6 MB". */
export const firstLoad = (names: ModelName[]) => ((ENGINE_SENT + names.reduce((a, n) => a + MODELS[n].bytes, 0)) / 1_000_000).toFixed(1);

/** Downloads kept for the rest of the visit, so a second picture starts at once. */
const kept = new Map<string, Uint8Array>();

export interface Loaded {
  engine: Uint8Array;
  models: Partial<Record<ModelName, Uint8Array>>;
}

/** Gets the engine and the models. `onProgress` counts them as they're sent, so the numbers match what a visitor's connection carries. */
export async function getModels(names: ModelName[], onProgress: (got: number, total: number) => void, signal?: AbortSignal): Promise<Loaded> {
  const files = [
    { url: `${ORT_BASE}ort-wasm-simd-threaded.wasm`, scale: ENGINE_SENT / ENGINE_BYTES, sent: ENGINE_SENT, size: ENGINE_BYTES },
    ...names.map((n) => ({ url: MODELS[n].url, scale: 1, sent: MODELS[n].bytes, size: MODELS[n].bytes })),
  ];
  const missing = files.filter((f) => !kept.has(f.url));
  const total = missing.reduce((a, f) => a + f.sent, 0);
  let got = 0;
  if (total) onProgress(0, total);
  await Promise.all(
    missing.map(async (f) => {
      const bytes = await download(
        f.url,
        (n) => {
          got += n * f.scale;
          onProgress(Math.min(got, total), total);
        },
        signal,
      );
      // A file of another size is a mix-up or was cut off on the way. The engine would fail on it with no clear reason.
      if (bytes.length !== f.size) throw new Error("the file arrived incomplete");
      kept.set(f.url, bytes);
    }),
  );
  return { engine: kept.get(files[0].url)!, models: Object.fromEntries(names.map((n) => [n, kept.get(MODELS[n].url)!])) };
}
