import { describe, expect, it } from "vitest";
import { check, JOURNALS, layout, letterPoints, pin, pixelsAt, realDpi, type Shape, unpin } from "./figure";

const pic = (pixels: number | null, ratio = 4 / 3, name = "a.png"): Shape => ({ name, ratio, pixels });

describe("the layout", () => {
  it("keeps every picture's own shape, and fills the width", () => {
    const l = layout([pic(1, 2), pic(1, 0.5), pic(1, 1)], { width: 184, cols: 2, gap: 4, line: "width" });
    expect(l.boxes).toEqual([{ x: 0, y: 0, w: 90, h: 45 }, { x: 94, y: 0, w: 90, h: 180 }, { x: 0, y: 184, w: 90, h: 90 }]);
    expect(l.h).toBe(274);
  });
  it("can give a row one height, with the widths adding up", () => {
    const l = layout([pic(1, 2), pic(1, 1), pic(1, 1)], { width: 94, cols: 2, gap: 4, line: "height" });
    expect(l.boxes.map((b) => [b.w, b.h])).toEqual([[60, 30], [30, 30], [45, 45]]);
  });
  it("puts one picture across the whole width", () => {
    expect(layout([pic(1, 2)], { width: 90, cols: 4, gap: 5, line: "width" })).toEqual({ boxes: [{ x: 0, y: 0, w: 90, h: 45 }], w: 90, h: 45 });
  });
});

describe("the checks", () => {
  const run = (j: keyof typeof JOURNALS, shapes: Shape[], width: number, dpi: number, more = {}) => check(JOURNALS[j], shapes, layout(shapes, { width, cols: 2, gap: 4, line: "width" }), { dpi, letters: "A", pt: null, ...more });
  it("counts the dpi from the size each picture is placed at", () => {
    expect(realDpi(640, 93)).toBe(174);
    const l = run("elsevier", [pic(2400), pic(640, 4 / 3, "screenshot.jpg")], 190, 500);
    expect(l[0]).toEqual({ ok: false, title: "B isn’t sharp enough.", text: "screenshot.jpg has 640 pixels for 93 mm, so 174 dpi of the 500 needed. It passes up to 32.5 mm wide, or save it larger from the program that made it." });
    expect(l[1]).toEqual({ ok: true, text: "The others have at least 500 dpi at this size." });
  });
  it("keeps the marker on its letter when the layout changes", () => {
    const shapes = Array.from({ length: 4 }, () => ({ ratio: 4 / 3 }));
    const ids = [7, 8, 9, 10];
    const two = layout(shapes, { width: 190, cols: 2, gap: 4, line: "width" });
    const kept = pin([0.6, 0.3, 0.0114], ids, two);
    expect(kept.pic).toBe(8);
    // In the space between the rows, it belongs to the nearest picture.
    expect(pin([0.6, 0.39, 0.0114], ids, two).pic).toBe(10);
    expect(unpin(kept, ids, two)!.map((v) => +v.toFixed(6))).toEqual([0.6, 0.3, 0.0114]);
    const four = layout(shapes, { width: 190, cols: 4, gap: 4, line: "width" });
    const now = unpin(kept, ids, four)!;
    // Pictures go from 93 mm to 44.5 mm wide, so the letters are less than half as big.
    expect(letterPoints(now[2], 190) / letterPoints(0.0114, 190)).toBeCloseTo(44.5 / 93, 4);
    expect(now[0] * 190).toBeGreaterThan(four.boxes[1].x);
    expect(now[0] * 190).toBeLessThan(four.boxes[2].x);
    expect(unpin(kept, [7, 9, 10], four)).toBeNull();
  });
  it("passes a picture that has exactly enough", () => {
    expect(run("elsevier", [pic(pixelsAt(90, 1000) + 1)], 90, 1000).every((x) => x.ok)).toBe(true);
    expect(run("elsevier", [pic(pixelsAt(90, 1000) - 2)], 90, 1000)[0].ok).toBe(false);
  });
  it("doesn't fault a drawing, and says what it can't check", () => {
    const l = run("ieee", [pic(null), pic(null)], 182, 600);
    expect(l.every((x) => x.ok)).toBe(true);
    expect(l[0].text).toContain("Photos inside them aren’t checked.");
  });
  it("knows the tallest figure, the letter sizes and the letters of each journal", () => {
    expect(run("nature", [pic(9000, 0.5)], 89, 450).find((x) => !x.ok)!.title).toBe("Too tall.");
    expect(run("elsevier", [pic(9000, 0.2)], 90, 300).every((x) => x.ok)).toBe(true);
    expect(run("nature", [pic(9000), pic(9000)], 183, 450).find((x) => !x.ok)!.title).toBe("Letters on the pictures.");
    expect(run("ieee", [pic(9000)], 88.9, 300, { pt: 8.2 }).at(-1)).toEqual({ ok: false, title: "Small letters.", text: "The marked one prints at 8.2 pt, and 9 pt is the least." });
    expect(run("plos", [pic(9000)], 132, 300, { pt: 13 }).at(-1)!.title).toBe("Large letters.");
    // A 10 pt capital letter is about 2.5 mm high.
    expect(letterPoints(2.526 / 190, 190)).toBeCloseTo(10, 1);
  });
});
