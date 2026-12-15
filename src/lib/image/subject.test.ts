import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_BYTES, AI_TOTAL, MODEL_URL, ORT_BASE, ORT_VERSION, mb, toMask, toModelInput } from "./subject";

describe("subject", () => {
  it("normalises colour into three planes, the way the model was trained", () => {
    const rgba = new Uint8ClampedArray([255, 0, 128, 255, 0, 255, 0, 255]);
    const t = toModelInput(rgba, 1);
    expect(t.length).toBe(3);
    expect(t[0]).toBeCloseTo((1 - 0.485) / 0.229, 4);
    expect(t[1]).toBeCloseTo((0 - 0.456) / 0.224, 4);
    expect(t[2]).toBeCloseTo((128 / 255 - 0.406) / 0.225, 4);
  });

  it("stretches the answer to 0-255, and a flat answer finds nothing", () => {
    expect(Array.from(toMask([0, 0.5, 1]))).toEqual([0, 128, 255]);
    expect(Array.from(toMask([0.5, 0.5]))).toEqual([0, 0]);
  });

  it("shows megabytes with one decimal", () => {
    expect(mb(AI_TOTAL)).toBe("15.8");
  });

  it("matches the files that are served, so the progress bar adds up", () => {
    expect(ORT_VERSION).toBe(JSON.parse(readFileSync("node_modules/onnxruntime-web/package.json", "utf8")).version);
    expect(statSync(`public${MODEL_URL}`).size).toBe(AI_BYTES.model);
    expect(statSync(`node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm`).size).toBe(AI_BYTES.engine);
    expect(ORT_BASE).toBe(`/ai/ort-${ORT_VERSION}/`);
  });
});
