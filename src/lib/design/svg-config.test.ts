import { optimize } from "svgo";
import { describe, expect, it } from "vitest";
import { SVG_START, type SvgOptions, svgoConfig } from "./svg-config";
import { SVG_SAMPLES } from "./svg-samples";

const run = (svg: string, o: Partial<SvgOptions> = {}) => optimize(svg, svgoConfig({ ...SVG_START, ...o })).data;
const [badge, chart, wave] = SVG_SAMPLES.map((s) => s.text);

describe("SVG optimizer settings", () => {
  it("makes every example a lot smaller", () => {
    for (const s of SVG_SAMPLES) expect(run(s.text).length, s.name).toBeLessThan(s.text.length * 0.75);
  });
  it("removes editor leftovers and keeps them when asked", () => {
    expect(run(badge)).not.toMatch(/inkscape|metadata|<!--/);
    expect(run(badge, { leftovers: false })).toMatch(/inkscape/);
  });
  it("removes hidden shapes and keeps them when asked", () => {
    expect(run(chart)).not.toContain("red");
    expect(run(chart, { hidden: false })).toMatch(/red|#f00/);
  });
  it("keeps ids when asked", () => {
    expect(run(chart)).not.toContain("id=");
    expect(run(chart, { ids: false })).toContain('id="Rectangle_1"');
  });
  it("rounds to the chosen number of decimals", () => {
    const most = (s: string) => Math.max(...[...s.matchAll(/\.(\d+)/g)].map((m) => m[1].length), 0);
    expect(most(run(wave, { decimals: 1 }))).toBeLessThanOrEqual(1);
    expect(most(run(wave, { decimals: 3 }))).toBe(3);
  });
  it("lets it fill its box, keeping the view box", () => {
    const out = run(wave, { fill: true });
    expect(out).toContain('viewBox="0 0 200 80"');
    expect(/<svg[^>]*>/.exec(out)![0]).not.toMatch(/ (width|height)=/);
  });
  it("uses the text colour, for shapes with a colour and for plain black ones", () => {
    expect(run(chart, { text: true })).toContain("currentColor");
    const bare = run('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M1 1h7v7z"/></svg>', { text: true });
    expect(bare).toContain('fill="currentColor"');
    const styled = run('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path style="fill:#f63;stroke:none" d="M1 1h7v7z"/></svg>', { text: true });
    expect(styled).toContain('fill="currentColor"');
    expect(styled).not.toContain("f63");
    const line = run('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" fill="none" stroke="#000"><path d="M1 1h7v7"/></svg>', { text: true });
    expect(line).toContain('fill="none"');
    expect(line).toContain('stroke="currentColor"');
  });
});
