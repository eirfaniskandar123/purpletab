import { describe, expect, it } from "vitest";
import { type ChartOptions, columns, drawChart, niceLabel, pickColumns, pngSize, stats, ticks } from "./chart";
import { parseCsv } from "./csv";

const CSV = ["Treatment,Week,Height_cm", "A,1,2", "A,1,4", "A,2,5", "B,1,3", "B,2,7", "B,2,9", "C,1,1", "C,2,x"].join("\n");
const base: ChartOptions = { type: "line", x: "Week", y: "Height_cm", group: "Treatment", agg: "mean", err: "se", trend: true, points: true, bins: 5, title: "", xLabel: "Week", yLabel: "Height (cm)", size: "one", grey: false, serif: false, pt: 8, key: "top", grid: false };
const table = parseCsv(CSV);

describe("charts", () => {
  it("reads columns and picks sensible ones", () => {
    const cols = columns(table);
    expect(cols.map((c) => [c.name, c.numeric])).toEqual([
      ["Treatment", false],
      ["Week", true],
      ["Height_cm", false],
    ]);
    const good = columns(parseCsv("Group,Score\nA,1\nB,2\nA,3"));
    expect(pickColumns(good, "bar")).toEqual({ x: "Group", y: "Score", group: "" });
    expect(pickColumns(good, "hist")).toEqual({ x: "", y: "Score", group: "" });
  });
  it("labels columns", () => {
    expect(niceLabel("Height_cm")).toBe("Height (cm)");
    expect(niceLabel("growth_pct")).toBe("Growth (%)");
    expect(niceLabel("score")).toBe("Score");
  });
  it("says why it can't draw", () => {
    expect(drawChart(table, base).problem).toMatch(/Height_cm has words/);
    expect(drawChart(parseCsv(""), base).problem).toMatch(/Add some data/);
    expect(drawChart(parseCsv("a,b\nx,1\ny,2"), { ...base, type: "scatter", x: "a", y: "b", group: "" }).problem).toMatch(/scatter chart needs numbers across/);
  });
  it("draws every type, skipping rows without a number", () => {
    const t = parseCsv(CSV.replace("C,2,x", "C,2,"));
    for (const type of ["bar", "line", "scatter", "box", "hist"] as const) {
      const c = drawChart(t, { ...base, type, x: type === "scatter" ? "Week" : "Week" });
      expect(c.problem, type).toBeUndefined();
      expect(c.svg.startsWith("<svg")).toBe(true);
      expect(c.skipped).toBe(1);
    }
    const line = drawChart(t, base);
    expect(line.svg).toContain("Error bars: SE");
    expect(line.svg).toContain(">A</text>");
    expect(line.w).toBe(321);
  });
  it("escapes names in the SVG", () => {
    const c = drawChart(parseCsv('G,V\n"<b>&",1\n"<b>&",2\nx,3\nx,4'), { ...base, type: "bar", x: "G", y: "V", group: "G", title: "A & B" });
    expect(c.svg).toContain("&lt;b&gt;&amp;");
    expect(c.svg).not.toContain("<b>");
  });
  it("works out stats, ticks and sizes", () => {
    const s = stats([2, 4, 6, 8]);
    expect(s.mean).toBe(5);
    expect(s.sd).toBeCloseTo(2.582, 3);
    expect(s.ci).toBeCloseTo(3.182 * (2.582 / 2), 2);
    expect(ticks(0, 17).t).toEqual([0, 5, 10, 15, 20]);
    expect(ticks(3.2, 17.9, 8).t).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18]);
    expect(pngSize([85, 64], 300)).toEqual([1004, 756]);
  });
});
