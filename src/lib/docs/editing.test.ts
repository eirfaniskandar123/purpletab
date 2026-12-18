import { describe, expect, it } from "vitest";
import { changeGrid, csvOf, gridOf, History, pasteGrid, whereChanged } from "./editing";
import { drawDocChart } from "./figures";
import { newDoc, NEW_CHART, txt, type Doc } from "./model";

describe("undo history", () => {
  it("makes one step of quick typing, and a new one after a pause", () => {
    const h = new History<string>();
    h.push("", 1000);
    h.push("a", 1100);
    h.push("ab", 1200);
    h.push("abc", 2000);
    expect(h.undo("abcd")).toBe("abc");
    expect(h.undo("abc")).toBe("");
    expect(h.undo("")).toBeNull();
    expect(h.redo("")).toBe("abc");
    expect(h.redo("abc")).toBe("abcd");
    expect(h.canRedo).toBe(false);
  });

  it("keeps a slow drag in one step, and nothing for a drag that didn't move", () => {
    const h = new History<number>();
    h.hold(true);
    h.hold(false);
    expect(h.canUndo).toBe(false);
    h.hold(true);
    h.push(0, 1000);
    h.push(1, 9000);
    h.hold(false);
    h.push(2, 9010);
    expect(h.undo(3)).toBe(2);
    expect(h.undo(2)).toBe(0);
    h.push(0, 9999);
    expect(h.canRedo).toBe(false);
  });
});

describe("where a document changed", () => {
  const base = (): Doc => newDoc("review");
  const edit = (d: Doc, pi: number, bi: number, text: string): Doc => ({ ...d, pages: d.pages.map((p, k) => (k !== pi ? p : { ...p, blocks: p.blocks.map((b, j) => (j === bi && "text" in b ? { ...b, text: txt(text) } : b)) })) });
  it("finds the block and the caret", () => {
    const a = edit(base(), 1, 0, "one two three");
    const b = edit(a, 1, 0, "one three");
    expect(whereChanged(b, a)).toEqual({ pi: 1, id: a.pages[1].blocks[0].id, at: 9 });
    expect(whereChanged(a, b)).toEqual({ pi: 1, id: a.pages[1].blocks[0].id, at: 5 });
    const c = edit(a, 1, 0, "one two three. More.");
    expect(whereChanged(c, a)).toMatchObject({ at: 13 });
    expect(whereChanged(a, { ...a, title: "New name" })).toBeNull();
  });
  it("finds a page that came back, or went", () => {
    const a = base();
    const b = { ...a, pages: a.pages.slice(0, 2) };
    expect(whereChanged(b, a)).toMatchObject({ pi: 2, id: null });
    expect(whereChanged(a, b)).toMatchObject({ pi: 1, id: null });
  });
});

describe("rows and columns", () => {
  const g = [["a", "b"], ["1", "2"], ["3", "4"]];
  it("adds and removes at the cell, or at the end", () => {
    expect(changeGrid(g, "row", [1, 0], () => "")).toEqual([["a", "b"], ["1", "2"], ["", ""], ["3", "4"]]);
    expect(changeGrid(g, "row", null, () => "").at(-1)).toEqual(["", ""]);
    expect(changeGrid(g, "col", [0, 0], () => "x")[1]).toEqual(["1", "x", "2"]);
    expect(changeGrid(g, "unrow", [1, 1], () => "")).toEqual([["a", "b"], ["3", "4"]]);
    expect(changeGrid(g, "uncol", null, () => "", { rows: 2, cols: 2 })).toBe(g);
  });
  it("pastes cells, growing when needed", () => {
    expect(pasteGrid(g, "x\ty\r\nz\tw\r\n", [2, 1], (s) => s, () => "")).toEqual([["a", "b", ""], ["1", "2", ""], ["3", "x", "y"], ["", "z", "w"]]);
  });
  it("reads and writes a chart's numbers the same", () => {
    expect(csvOf(gridOf(NEW_CHART)).trim()).toBe(NEW_CHART);
    const odd = [["Name", "A, b"], ['say "hi"', "1"], ["", ""]];
    expect(gridOf(csvOf(odd))).toEqual(odd);
    expect(gridOf("")).toEqual([["", ""], ["", ""]]);
  });
  it("still draws a chart with an empty row", () => {
    expect(drawDocChart(csvOf(changeGrid(gridOf(NEW_CHART), "row", null, () => "")), "bar", false).svg).toContain("<svg");
  });
});
