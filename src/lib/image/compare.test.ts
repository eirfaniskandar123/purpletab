import { describe, expect, it } from "vitest";
import { findChanges, matchSizes, paintChanges, pixelGaps, whereIs } from "./compare";

/** A plain picture with boxes drawn on it. */
function picture(w: number, h: number, boxes: [x: number, y: number, w: number, h: number, rgba: number[]][] = [], bg = [255, 255, 255, 255]) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < d.length; i += 4) d.set(bg, i);
  for (const [bx, by, bw, bh, c] of boxes) for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) d.set(c, (y * w + x) * 4);
  return d;
}
const RED = [220, 30, 30, 255];

describe("image compare", () => {
  it("finds nothing in two equal pictures", () => {
    const a = picture(200, 100, [[20, 20, 30, 30, RED]]);
    expect(findChanges(pixelGaps(a, a.slice()), 200, 100, 0)).toEqual({ areas: [], count: 0, percent: 0 });
  });

  it("finds two separate places with exact edges, the largest first", () => {
    const a = picture(400, 300);
    const b = picture(400, 300, [
      [30, 40, 20, 10, RED],
      [300, 200, 50, 60, RED],
    ]);
    const c = findChanges(pixelGaps(a, b), 400, 300, 0);
    expect(c.areas).toEqual([
      { x: 300, y: 200, w: 50, h: 60, count: 3000 },
      { x: 30, y: 40, w: 20, h: 10, count: 200 },
    ]);
    expect(c.percent).toBeCloseTo((3200 / 120000) * 100);
    expect(c.areas.map((p) => whereIs(p, 400, 300))).toEqual(["Bottom right", "Top left"]);
  });

  it("ignores small differences when asked, and tiny specks always", () => {
    const a = picture(100, 100);
    const b = picture(100, 100, [[10, 10, 20, 20, [240, 240, 240, 255]]]);
    expect(findChanges(pixelGaps(a, b), 100, 100, 0).areas).toHaveLength(1);
    expect(findChanges(pixelGaps(a, b), 100, 100, 10).areas).toHaveLength(0);
    const speck = findChanges(pixelGaps(a, picture(100, 100, [[50, 50, 2, 2, RED]])), 100, 100, 0);
    expect(speck.areas).toEqual([]);
    expect(speck.count).toBe(4);
  });

  it("doesn't count a colour hidden in see-through pixels", () => {
    const gaps = pixelGaps(picture(10, 10, [], [255, 0, 0, 0]), picture(10, 10, [], [0, 0, 255, 0]));
    expect(Math.max(...gaps)).toBe(0);
    expect(pixelGaps(picture(1, 1, [], [0, 0, 0, 0]), picture(1, 1, [], [0, 0, 0, 255]))[0]).toBe(255);
  });

  it("marks changes in pink and fades the rest", () => {
    const b = picture(4, 1, [[0, 0, 1, 1, [0, 0, 0, 255]]]);
    const out = new Uint8ClampedArray(16);
    paintChanges(b, pixelGaps(picture(4, 1), b), 0, out);
    expect(out[0]).toBeGreaterThan(out[1] + 80);
    expect([...out.slice(4, 8)]).toEqual([255, 255, 255, 255]);
  });

  it("matches sizes: same, the same shape, or lined up at the top", () => {
    expect(matchSizes({ width: 800, height: 600 }, { width: 800, height: 600 }).how).toBe("same");
    expect(matchSizes({ width: 800, height: 600 }, { width: 1600, height: 1201 })).toEqual({ w: 800, h: 600, second: 600, how: "scaled" });
    expect(matchSizes({ width: 800, height: 600 }, { width: 800, height: 900 })).toEqual({ w: 800, h: 900, second: 900, how: "aligned" });
    expect(matchSizes({ width: 800, height: 600 }, { width: 400, height: 200 })).toEqual({ w: 800, h: 600, second: 400, how: "aligned" });
  });
});
