import { statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  SAM_BYTES,
  SAM_GRID,
  SAM_SIDE,
  SAM_URLS,
  addThing,
  chooseMask,
  gridPoints,
  inMask,
  maskArea,
  overlap,
  samFit,
  thingAt,
  toGridMask,
  toSamInput,
  type GridMask,
  type Thing,
} from "./select";

const cells = SAM_GRID * SAM_GRID;
/** Three answers of logits: each is +4 inside its square (from 0,0 to size,size) and −4 outside. */
function answers(...sizes: number[]): Float32Array {
  const l = new Float32Array(3 * cells).fill(-4);
  sizes.forEach((n, k) => {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) l[k * cells + y * SAM_GRID + x] = 4;
  });
  return l;
}
function square(gw: number, gh: number, x0: number, y0: number, x1: number, y1: number): GridMask {
  const a = new Uint8Array(gw * gh);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) a[y * gw + x] = 255;
  return { gw, gh, a };
}

describe("select", () => {
  it("fits a picture into the model's square, longest side 1024", () => {
    expect(samFit(900, 1600)).toEqual({ w: 900, h: 1600, s: 0.64, rw: 576, rh: 1024, gw: 144, gh: 256 });
    expect(samFit(387, 297).rw).toBe(1024);
  });

  it("normalises colour into three planes and pads the rest with 0", () => {
    const t = toSamInput(new Uint8ClampedArray([255, 0, 128, 255]), 1, 1);
    expect(t.length).toBe(3 * SAM_SIDE * SAM_SIDE);
    expect(t[0]).toBeCloseTo((1 - 0.485) / 0.229, 4);
    expect(t[SAM_SIDE * SAM_SIDE]).toBeCloseTo((0 - 0.456) / 0.224, 4);
    expect(t[1]).toBe(0);
  });

  it("for a click, picks the biggest answer the model is sure of, not a crumb", () => {
    const l = answers(60, 30, 5);
    expect(chooseMask([0.83, 0.7, 0.94], l, true)).toBe(0);
    expect(chooseMask([0.83, 0.7, 0.94], l, false)).toBe(2);
    // When it isn't sure of any, its best answer.
    expect(chooseMask([0.5, 0.6, 0.7], l, true)).toBe(2);
  });

  it("keeps the model's confidence on the grid, cut to the picture", () => {
    const m = toGridMask(answers(2, 0, 0), 0, 3, 2);
    expect(Array.from(m.a)).toEqual([255, 255, 0, 255, 255, 0]);
    expect(maskArea(m)).toBe(4);
  });

  it("measures overlap and finds points inside a mask", () => {
    const a = square(10, 10, 0, 0, 5, 5);
    const b = square(10, 10, 0, 0, 5, 10);
    expect(overlap(a, a)).toBe(1);
    expect(overlap(a, b)).toBe(0.5);
    expect(overlap(a, square(10, 10, 5, 5, 10, 10))).toBe(0);
    const fit = samFit(40, 40); // with s = 1, a grid cell is 4 picture pixels
    expect(inMask(a, { ...fit, s: 1 }, 2, 2)).toBe(true);
    expect(inMask(a, { ...fit, s: 1 }, 30, 2)).toBe(false);
  });

  it("clicks an even grid for the scan", () => {
    expect(gridPoints(100, 50, 2)).toEqual([
      [25, 12.5],
      [75, 12.5],
      [25, 37.5],
      [75, 37.5],
    ]);
  });

  it("keeps different, sure things from the scan and merges repeats", () => {
    const found: Thing[] = [];
    const hand = square(20, 20, 0, 0, 10, 10);
    addThing(found, { mask: hand, x: 1, y: 1, score: 0.9 });
    addThing(found, { mask: hand, x: 2, y: 2, score: 0.95 }); // the same: the surer one stays
    addThing(found, { mask: square(20, 20, 12, 12, 18, 18), x: 15, y: 15, score: 0.92 });
    addThing(found, { mask: square(20, 20, 12, 0, 18, 6), x: 15, y: 3, score: 0.5 }); // not sure: skipped
    addThing(found, { mask: square(20, 20, 0, 0, 20, 20), x: 9, y: 9, score: 0.99 }); // most of the picture: skipped
    expect(found.map((t) => [t.x, t.score])).toEqual([
      [2, 0.95],
      [15, 0.92],
    ]);
  });

  it("finds the smallest thing under a cell, so a finger wins over the hand", () => {
    const hand = { mask: square(4, 1, 0, 0, 4, 1), x: 0, y: 0, score: 1 };
    const finger = { mask: square(4, 1, 1, 0, 2, 1), x: 1, y: 0, score: 1 };
    expect(Array.from(thingAt([hand, finger]))).toEqual([0, 1, 0, 0]);
    expect(thingAt([]).length).toBe(0);
  });

  it("matches the model files that are served, so the progress bar adds up", () => {
    expect(statSync(`public${SAM_URLS.encoder}`).size).toBe(SAM_BYTES.encoder);
    expect(statSync(`public${SAM_URLS.decoder}`).size).toBe(SAM_BYTES.decoder);
  });
});
