import { describe, expect, it } from "vitest";
import { cleanMarks, emptyMarks, kOf, type Marks, marksDocument, markSvg, moveMark, nextNumber, norm, notesText, removeMark, roughMeasure, stripHeight } from "./annot";

const sample = (): Marks => ({
  W: 1440,
  H: 900,
  burn: false,
  shapes: [
    { t: "num", x: 10, y: 10, n: 1, c: "#f25a18" },
    { t: "box", x: 100, y: 100, w: -50, h: -40, c: "#2f6fdf", s: "mid" },
    { t: "num", x: 20, y: 20, n: 2, c: "#f25a18" },
    { t: "num", x: 30, y: 30, n: 3, c: "#f25a18" },
  ],
  notes: { 1: "one", 2: "two", 3: "three" },
});

describe("marks", () => {
  it("renumbers the rest, with their notes, when a number goes", () => {
    const m = removeMark(sample(), 2);
    expect(m.shapes.filter((s) => s.t === "num").map((s) => (s.t === "num" ? s.n : 0))).toEqual([1, 2]);
    expect(m.notes).toEqual({ 1: "one", 2: "three" });
    expect(nextNumber(m)).toBe(3);
  });

  it("keeps notes when another mark goes", () => {
    const m = removeMark(sample(), 1);
    expect(m.shapes).toHaveLength(3);
    expect(m.notes).toEqual(sample().notes);
  });

  it("copies notes as a numbered list", () => {
    expect(notesText(sample())).toBe("1. one\n2. two\n3. three");
  });

  it("makes boxes drawn backwards positive, and moves marks", () => {
    expect(norm({ x: 100, y: 100, w: -50, h: -40 })).toEqual({ x: 50, y: 60, w: 50, h: 40 });
    expect(moveMark({ t: "arrow", x1: 0, y1: 0, x2: 5, y2: 5, c: "#111111", s: "thin" }, 3, 4)).toMatchObject({ x1: 3, y1: 4, x2: 8, y2: 9 });
  });

  it("scales marks with the picture and adds room for notes", () => {
    expect(kOf({ W: 2880, H: 1800 })).toBe(2);
    expect(kOf({ W: 390, H: 844 })).toBe(0.6);
    expect(stripHeight(sample())).toBe(0);
    expect(stripHeight({ ...sample(), burn: true })).toBe(34 + 3 * 40);
    expect(stripHeight({ ...emptyMarks(100, 100), burn: true })).toBe(0);
  });

  it("escapes text and only draws hide and blur outlines while editing", () => {
    const m: Marks = { ...emptyMarks(800, 600), shapes: [{ t: "text", x: 1, y: 1, text: "<script>&", c: "#ffffff" }, { t: "hide", x: 1, y: 1, w: 10, h: 10, c: "#111111", s: "mid" }] };
    const svg = marksDocument(m, roughMeasure);
    expect(svg).toContain("&lt;script&gt;&amp;");
    expect(svg).not.toContain("<script");
    expect(markSvg(m.shapes[1], 1, m, roughMeasure)).toBe("");
    expect(markSvg(m.shapes[1], 1, m, roughMeasure, true)).toContain("stroke-dasharray");
    // White text marks get dark letters.
    expect(svg).toContain('fill="#111111">&lt;');
  });

  it("drops anything odd from a saved file", () => {
    const m = cleanMarks(
      {
        shapes: [
          { t: "box", x: 1, y: 2, w: 3, h: 4, c: "red;}<x", s: "huge" },
          { t: "num", x: 1, y: 1, n: 0 },
          { t: "script", x: 1 },
          { t: "text", x: 1, y: 1, text: "a".repeat(500), c: "#2f6fdf" },
          { t: "arrow", x1: 1, y1: 1, x2: "2", y2: 2 },
        ],
        notes: { 1: "ok", x: "no", 2: 5 },
        burn: "yes",
      },
      100,
      50,
    );
    expect(m.shapes.map((s) => s.t)).toEqual(["box", "text"]);
    expect(m.shapes[0]).toMatchObject({ c: "#f25a18", s: "mid" });
    expect(m.shapes[1].t === "text" && m.shapes[1].text.length).toBe(200);
    expect(m.notes).toEqual({ 1: "ok" });
    expect(m.burn).toBe(false);
    expect([m.W, m.H]).toEqual([100, 50]);
  });
});
