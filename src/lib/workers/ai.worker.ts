/// <reference lib="webworker" />
/**
 * One copy of the AI. It runs the models for Text from a picture, Voice cleanup and Upscale image, one job at a time
 * (see lib/ai/pool.ts). The engine and the models arrive as bytes from the page, and nothing leaves the device.
 */
import LETTERS from "../ai/letters.json";
import START from "../ai/voice-state.json";
import { detectorInput, readLetters, stripInput } from "../ai/ocr";
import type { ModelName } from "../ai/models";
import type { Task } from "../ai/pool";
import { upscaleTile } from "../ai/upscale";
import { cleanSound } from "../ai/voice";
import { ORT_BASE, type Ort, type OrtTensor, type Session } from "../image/ai-engine";

let ort: Ort;
let models: Partial<Record<ModelName, Uint8Array>> = {};
const sessions: Partial<Record<ModelName, Promise<Session>>> = {};

function start(engine: Uint8Array) {
  importScripts(`${ORT_BASE}ort.wasm.min.js`);
  ort = (self as unknown as { ort: Ort }).ort;
  ort.env.wasm.wasmPaths = ORT_BASE;
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  ort.env.wasm.wasmBinary = engine.buffer as ArrayBuffer;
}

/** Each model is prepared the first time it's needed. */
function session(name: ModelName): Promise<Session> {
  return (sessions[name] ??= ort.InferenceSession.create(models[name]!, { executionProviders: ["wasm"], logSeverityLevel: 3 }).then((s) => {
    delete models[name];
    return s;
  }));
}

async function run(name: ModelName, data: Float32Array, dims: number[]): Promise<OrtTensor> {
  const s = await session(name);
  return Object.values(await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", data, dims) }))[0];
}

async function work(t: Task): Promise<{ result: unknown; move: Transferable[] }> {
  switch (t.kind) {
    case "upscale": {
      const out = await upscaleTile(t.rgba, t.w, t.h, t.crop, async (d, w, h) => (await run("upscale", d, [1, 3, h, w])).data);
      return { result: out, move: [out.buffer] };
    }
    case "find": {
      const r = await run("find", detectorInput(t.rgba, t.w, t.h), [1, 3, t.h, t.w]);
      const out = Float32Array.from(r.data);
      return { result: out, move: [out.buffer] };
    }
    case "read": {
      const r = await run("read", stripInput(t.rgba, t.w), [1, 3, 48, t.w]);
      const [, steps, classes] = r.dims;
      if (classes !== LETTERS.length + 1) throw new Error("The letters don't match the reader.");
      return { result: readLetters(r.data, steps, classes, LETTERS), move: [] };
    }
    case "voice": {
      const s = await session("voice");
      let state: ArrayLike<number> = Float32Array.from({ length: START.size }, (_, i) => START.start[i] ?? 0);
      const step = async (spec: Float32Array) => {
        const r = await s.run({ spec: new ort.Tensor("float32", spec, [1, 1, spec.length / 2, 2]), state_in: new ort.Tensor("float32", state as Float32Array, [START.size]) });
        state = r.state_out.data;
        return r.spec_e.data;
      };
      const out = await cleanSound(t.sound, t.skip, t.take, step, (part) => self.postMessage({ part }));
      return { result: out, move: [out.buffer] };
    }
  }
}

self.onmessage = async ({ data }: MessageEvent<Task | { engine: Uint8Array; models: typeof models }>) => {
  try {
    if ("engine" in data) {
      models = data.models;
      start(data.engine);
      self.postMessage({ ready: true });
      return;
    }
    const { result, move } = await work(data);
    self.postMessage({ result }, move);
  } catch (e) {
    self.postMessage({ error: (e as Error)?.message || "The AI stopped." });
  }
};
