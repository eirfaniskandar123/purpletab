import { describe, expect, it } from "vitest";
import { beginStroke, blend, dab, line, newLayer, paintStroke, replay, type Stroke } from "./brush";

const at = (w: number, x: number, y: number) => y * w + x;

describe("brush", () => {
  it("erase takes a pixel to 0 and restore takes it to 255, whatever is under it", () => {
    const l = newLayer(40, 40);
    beginStroke(l);
    dab(l, "erase", 20, 20, 16);
    expect(blend(255, l, at(40, 20, 20))).toBe(0);
    expect(blend(255, l, at(40, 0, 0))).toBe(255);
    beginStroke(l);
    dab(l, "restore", 20, 20, 16);
    expect(blend(0, l, at(40, 20, 20))).toBe(255);
  });

  it("has a soft rim, so the edge is between the two", () => {
    const l = newLayer(60, 60);
    beginStroke(l);
    dab(l, "erase", 30, 30, 48);
    const edge = blend(255, l, at(60, 30 + 23, 30));
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(255);
  });

  it("doesn't build up where dabs of one stroke overlap", () => {
    const a = newLayer(80, 40);
    beginStroke(a);
    dab(a, "erase", 20, 20, 30);
    const once = blend(255, a, at(80, 20 + 13, 20));
    dab(a, "erase", 20, 20, 30);
    expect(blend(255, a, at(80, 20 + 13, 20))).toBe(once);
  });

  it("returns the rectangle it changed, inside the image", () => {
    const l = newLayer(20, 20);
    expect(dab(l, "erase", 0, 0, 10)).toEqual({ x0: 0, y0: 0, x1: 6, y1: 6 });
    expect(dab(l, "erase", -50, -50, 10)).toBeNull();
    const r = line(l, "erase", 2, 10, 18, 10, 4)!;
    expect(r.x0).toBeLessThanOrEqual(2);
    expect(r.x1).toBe(20);
  });

  it("replaying strokes gives the same layer as painting them live", () => {
    const strokes: Stroke[] = [
      { mode: "erase", size: 12, points: [[10, 10], [30, 14], [50, 30]] },
      { mode: "restore", size: 8, points: [[30, 14], [32, 40]] },
    ];
    const live = newLayer(64, 64);
    for (const s of strokes) paintStroke(live, s);
    const again = replay(64, 64, strokes);
    expect(Array.from(again.cover)).toEqual(Array.from(live.cover));
    expect(Array.from(again.value)).toEqual(Array.from(live.value));
  });

  it("a later stroke covers an earlier one", () => {
    const l = replay(40, 40, [
      { mode: "erase", size: 20, points: [[20, 20]] },
      { mode: "restore", size: 20, points: [[20, 20]] },
    ]);
    expect(blend(0, l, at(40, 20, 20))).toBe(255);
  });
});
