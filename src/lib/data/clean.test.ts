import { describe, expect, it } from "vitest";
import { cleanTable, type CleanOptions } from "./clean";

const t = {
  headers: ["name", "n"],
  rows: [
    ["  Bo  Lee ", "10"],
    ["Ana", "9"],
    ["", ""],
    ["Bo Lee", "10"],
    ["cara", ""],
  ],
};
const none: CleanOptions = { trim: false, dropEmpty: false, dedupe: false, search: "", sort: null, keep: [0, 1] };

describe("cleanTable", () => {
  it("changes nothing with every option off", () => {
    expect(cleanTable(t, none).rows).toEqual(t.rows);
  });

  it("trims, drops empty rows and repeats, and counts them", () => {
    const r = cleanTable(t, { ...none, trim: true, dropEmpty: true, dedupe: true });
    expect(r.rows).toEqual([
      ["Bo Lee", "10"],
      ["Ana", "9"],
      ["cara", ""],
    ]);
    expect([r.trimmed, r.empties, r.dupes]).toEqual([1, 1, 1]);
  });

  it("sorts numbers by value and puts empty cells last", () => {
    expect(cleanTable(t, { ...none, dropEmpty: true, sort: { col: 1, dir: 1 } }).rows.map((r) => r[1])).toEqual(["9", "10", "10", ""]);
    expect(cleanTable(t, { ...none, dropEmpty: true, sort: { col: 1, dir: -1 } }).rows.map((r) => r[1])).toEqual(["10", "10", "9", ""]);
    expect(cleanTable(t, { ...none, trim: true, dropEmpty: true, sort: { col: 0, dir: 1 } }).rows.map((r) => r[0])).toEqual(["Ana", "Bo Lee", "Bo Lee", "cara"]);
  });

  it("searches the shown columns and keeps the chosen ones", () => {
    const r = cleanTable(t, { ...none, search: "BO", keep: [0] });
    expect(r.headers).toEqual(["name"]);
    expect(r.rows).toEqual([["  Bo  Lee "], ["Bo Lee"]]);
    expect(r.hidden).toBe(3);
    expect(cleanTable(t, { ...none, search: "10", keep: [0] }).rows).toEqual([]);
  });
});
