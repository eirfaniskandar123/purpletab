import { describe, expect, it } from "vitest";
import { applyEnhance, autoLevels, isNoEnhance, levels, sharpen } from "./enhance";
import { borderBox, borderRadii } from "./pipeline";

/** w × h grey pixels, from a function of x and y. */
function grey(w: number, h: number, f: (x: number, y: number) => number): Uint8ClampedArray {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = f(x, y);
      d[i + 3] = 255;
    }
  return d;
}

describe("autoLevels", () => {
  it("stretches a dull photo to use more of the range", () => {
    const d = grey(20, 10, (x) => 70 + x * 6); // 70 to 184
    const before = levels(d);
    autoLevels(d);
    const after = levels(d);
    expect(after.high - after.low).toBeGreaterThan((before.high - before.low) * 2);
    expect(after.low).toBeLessThan(10);
    expect(after.high).toBeGreaterThan(245);
  });

  it("stretches a very flat photo at most 2.5 times, so it doesn't turn harsh", () => {
    const d = grey(20, 10, (x) => 90 + x * 4); // 90 to 166
    autoLevels(d);
    const after = levels(d);
    expect(after.high - after.low).toBeLessThanOrEqual(Math.ceil(76 * 2.5) + 1);
    expect(after.low).toBeGreaterThan(25);
  });

  it("leaves a photo that already uses the full range, or a flat colour, alone", () => {
    const full = grey(256, 1, (x) => x);
    const copy = new Uint8ClampedArray(full);
    autoLevels(full);
    expect(full).toEqual(copy);
    const flat = grey(10, 10, () => 120);
    autoLevels(flat);
    expect(flat[0]).toBe(120);
  });

  it("keeps colours in balance: every channel moves the same way", () => {
    const d = new Uint8ClampedArray([100, 120, 140, 255, 150, 130, 110, 255, 125, 125, 125, 255]);
    autoLevels(d);
    // The first pixel stays bluer than it is red, and the second redder than it is blue.
    expect(d[2]).toBeGreaterThan(d[0]);
    expect(d[4]).toBeGreaterThan(d[6]);
  });

  it("ignores transparent pixels", () => {
    const d = grey(10, 1, (x) => 100 + x * 5);
    d[3] = 0;
    d[0] = d[1] = d[2] = 0; // a black but see-through pixel
    expect(levels(d).low).toBeGreaterThan(90);
  });
});

describe("sharpen", () => {
  it("makes an edge stronger and leaves flat areas alone", () => {
    const d = grey(10, 3, (x) => (x < 5 ? 100 : 160));
    sharpen(d, 10, 3, 100);
    const at = (x: number) => d[(1 * 10 + x) * 4];
    expect(at(4)).toBeLessThan(100); // darker just before the edge
    expect(at(5)).toBeGreaterThan(160); // lighter just after it
    expect(at(0)).toBe(100);
    expect(at(9)).toBe(160);
  });

  it("leaves tiny differences (grain) alone, and does nothing at 0", () => {
    const d = grey(6, 6, (x, y) => 128 + ((x + y) % 2));
    const copy = new Uint8ClampedArray(d);
    sharpen(d, 6, 6, 100);
    expect(d).toEqual(copy);
    const e = grey(6, 3, (x) => (x < 3 ? 0 : 255));
    const before = new Uint8ClampedArray(e);
    sharpen(e, 6, 3, 0);
    expect(e).toEqual(before);
  });

  it("applyEnhance does nothing when both are off", () => {
    expect(isNoEnhance({ auto: false, sharpen: 0 })).toBe(true);
    expect(isNoEnhance(null)).toBe(true);
    const d = grey(8, 2, (x) => 90 + x * 10);
    const copy = new Uint8ClampedArray(d);
    applyEnhance(d, 8, 2, { auto: false, sharpen: 0 });
    expect(d).toEqual(copy);
  });
});

describe("borderBox", () => {
  it("adds an even frame as a share of the shorter side", () => {
    expect(borderBox(400, 200, { width: 0.1, color: "#fff", radius: 0, square: false })).toEqual({ width: 440, height: 240, x: 20, y: 20 });
  });

  it("pads to a square, keeping the picture in the middle", () => {
    expect(borderBox(400, 200, { width: 0, color: "#fff", radius: 0, square: true })).toEqual({ width: 400, height: 400, x: 0, y: 100 });
    expect(borderBox(400, 200, { width: 0.05, color: "#fff", radius: 0, square: true })).toEqual({ width: 420, height: 420, x: 10, y: 110 });
  });

  it("caps the width at a quarter of the shorter side", () => {
    expect(borderBox(100, 100, { width: 3, color: "#fff", radius: 0, square: false }).width).toBe(150);
  });
});

describe("borderRadii", () => {
  const b = { width: 0.1, color: "#fff", square: false };
  it("rounds the photo and the frame together, so the frame keeps its width", () => {
    // 400 x 200 photo, 20 px frame: the photo gets 10% of 200, the frame that plus 20.
    expect(borderRadii(400, 200, { ...b, radius: 0.1 })).toEqual({ inner: 20, outer: 40 });
  });
  it("keeps square corners at 0", () => {
    expect(borderRadii(400, 200, { ...b, radius: 0 })).toEqual({ inner: 0, outer: 0 });
  });
  it("never rounds the frame past half its shorter side", () => {
    const r = borderRadii(400, 200, { ...b, radius: 0.5 });
    expect(r.inner).toBe(100);
    expect(r.outer).toBe(120);
  });
});
