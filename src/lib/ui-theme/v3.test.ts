import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { BAR_CHART, COLUMN_CHART, LINE_CHART, METER_LIST, SEGMENTED_BAR, SPARKLINE } from "./components/charts";
import { CHART_COLOURS, chartsSize, readSettings, uiCss } from "./css";
import { DEFAULT_UI, UI_COLORS, cleanSettings } from "./settings";
import { RELEASES, UI_VERSION } from "./versions";

const CHARTS = [LINE_CHART, COLUMN_CHART, BAR_CHART, SEGMENTED_BAR, METER_LIST, SPARKLINE];
const selectors = (css: string) => {
  const out = new Set<string>();
  postcss.parse(css).walkRules((r) => r.selectors.forEach((s) => out.add(s.trim())));
  return out;
};

describe("charts in ui.css (version 3)", () => {
  it("came with version 3", () => {
    expect(UI_VERSION).toBeGreaterThanOrEqual(3);
    expect(RELEASES.some((r) => r.level === 3 && r.title.startsWith("Charts"))).toBe(true);
    for (const c of CHARTS) expect(c.since, c.id).toBe(3);
  });

  it("ui.css has the chart styles and eight chart colours, light and dark", () => {
    const css = uiCss(DEFAULT_UI);
    const sel = selectors(css);
    for (const s of [".ui-chart", ".ui-chart-tip", ".ui-chart-sr", ".ui-seg", ".ui-meter", ".ui-sparkline"]) expect(sel.has(s), s).toBe(true);
    for (const hex of [...CHART_COLOURS.light, ...CHART_COLOURS.dark]) expect(css, hex).toContain(hex);
    expect(css).toContain("--ui-chart-8:");
    expect(css).toContain("--ui-chart-grid:");
  });

  it("the chart colours are never the theme's status colours", () => {
    const status = UI_COLORS.map((c) => DEFAULT_UI.colors[c].toLowerCase());
    for (const hex of [...CHART_COLOURS.light, ...CHART_COLOURS.dark]) expect(status).not.toContain(hex);
    expect(new Set(CHART_COLOURS.light).size).toBe(8);
    expect(new Set(CHART_COLOURS.dark).size).toBe(8);
  });

  it("can be left out, and files from before charts get them", () => {
    const off = cleanSettings({ ...DEFAULT_UI, charts: false });
    const css = uiCss(off);
    expect(css).not.toContain(".ui-chart");
    expect(css).not.toContain("--ui-chart-1");
    expect(readSettings(uiCss(off))?.charts).toBe(false);
    expect(cleanSettings({ ...DEFAULT_UI, charts: undefined }).charts).toBe(true);
    expect(uiCss(off).length).toBeLessThan(uiCss(DEFAULT_UI).length);
  });

  it("Theme Builder's quick size for the charts is close to what they really add", () => {
    for (const dark of ["attribute", "device", "off"] as const) {
      const s = cleanSettings({ ...DEFAULT_UI, dark });
      const real = uiCss(s).length - uiCss({ ...s, charts: false }).length;
      expect(Math.abs(chartsSize(s) - real) / real, dark).toBeLessThan(0.05);
    }
  });
});

describe("chart components", () => {
  it("line, column and bar charts are a table that ui.js draws", () => {
    for (const [c, type] of [[LINE_CHART, "line"], [COLUMN_CHART, "column"], [BAR_CHART, "bar"]] as const) {
      expect(c.script).toBe(true);
      expect(c.source).toContain(`data-ui-chart="${type}"`);
      expect(c.source).toContain("Needs ui.js");
      for (const e of c.examples) {
        expect(e.html, `${c.id}/${e.id}`).toMatch(new RegExp(`<table class="ui-table" data-ui-chart="${type}"`));
        expect(e.html).toMatch(/<th scope="col">/);
        expect(e.blade).toContain(`<x-pt.${type}-chart`);
      }
    }
    expect(COLUMN_CHART.examples.find((e) => e.id === "stacked")!.html).toContain("data-stacked");
  });

  it("bar and column charts can colour single bars by label; a line chart can't", () => {
    const html = (c: typeof BAR_CHART) => c.examples.find((e) => e.id === "colours")!;
    expect(html(BAR_CHART).html).toContain('<th scope="row" data-color="success">Paid</th>');
    expect(html(BAR_CHART).blade).toContain(":colors=\"['Paid' => 'success'");
    expect(html(COLUMN_CHART).html).toContain('<th scope="row" data-color="danger">Mar</th>');
    expect(html(COLUMN_CHART).blade).toContain(":colors=\"['Mar' => 'danger', 'Jun' => 'success']\"");
    expect(BAR_CHART.source).toContain('@isset($barColors[$label]) data-color="{{ $barColors[$label] }}" @endisset');
    expect(COLUMN_CHART.source).toContain('@isset($colors[$label]) data-color="{{ $colors[$label] }}" @endisset');
    expect(LINE_CHART.source).toContain('<th scope="row">{{ $label }}</th>');
  });

  it("the segmented bar and meter list need no script, and say everything to screen readers", () => {
    for (const c of [SEGMENTED_BAR, METER_LIST]) expect(c.script).toBeFalsy();
    const seg = SEGMENTED_BAR.examples[0].html;
    expect(seg).toContain('role="img" aria-label="Where orders came from: Online 46%, In store 31%, Marketplace 17%, Other 6%"');
    // The parts' sizes add up to the whole.
    const total = [...seg.matchAll(/--v: ([\d.]+)/g)].reduce((a, m) => a + Number(m[1]), 0);
    expect(total).toBeCloseTo(100, 0);
    expect(METER_LIST.examples[0].html).toContain('aria-valuetext="84% of RM 50,000"');
  });

  it("the Stat card can show a trend, with the sparkline component", async () => {
    const { STAT } = await import("./components/display-more");
    expect(STAT.uses).toContain("sparkline");
    expect(STAT.source).toContain(`<x-pt.sparkline :values="$trend" wide />`);
  });
});
