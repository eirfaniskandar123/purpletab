import { describe, expect, it } from "vitest";
import { GROUPS, UI_COMPONENTS } from "./components";
import { defaultUiCss, readSettings, settingsLine, uiCss } from "./css";
import { COMPONENT_GROUPS, COMPONENT_IDS, COMPONENT_NAME, COMPONENT_USES, SCRIPT_NEEDS, SECTION_COMPONENTS, TONE_PREFIX, headingTitle, includedComponents, scriptFor, type ComponentId } from "./parts";
import { DEFAULT_UI, cleanSettings } from "./settings";

const FULL = defaultUiCss();
const without = (leaveOut: string[]) => uiCss({ ...DEFAULT_UI, leaveOut });
const only = (id: string) => without(COMPONENT_IDS.filter((x) => x !== id));
const classesIn = (css: string) => new Set([...css.matchAll(/\.(ui-[a-z0-9]+(?:-[a-z0-9]+)*)/g)].map((m) => m[1]));
const sectionTitles = (css: string) => css.split("\n\n").map(headingTitle).filter((t): t is string => t !== null);

describe("the component list", () => {
  it("names every component in the library, in its order, with what it is built from", () => {
    expect([...COMPONENT_IDS]).toEqual(UI_COMPONENTS.map((c) => c.id));
    for (const c of UI_COMPONENTS) expect([...COMPONENT_USES[c.id as ComponentId]].sort(), c.id).toEqual([...(c.uses ?? [])].sort());
  });

  it("has the library's groups and names", () => {
    expect(COMPONENT_GROUPS.map((g) => ({ id: g.id, label: g.label, ids: [...g.ids] }))).toEqual(GROUPS.map((g) => ({ id: g.id, label: g.label, ids: UI_COMPONENTS.filter((c) => c.group === g.id).map((c) => c.id) })));
    for (const c of UI_COMPONENTS) expect(COMPONENT_NAME[c.id as ComponentId], c.id).toBe(c.name);
  });

  it("keeps what a kept component is built from", () => {
    expect(includedComponents([]).size).toBe(COMPONENT_IDS.length);
    const inc = includedComponents(COMPONENT_IDS.filter((id) => id !== "alert"));
    expect([...inc].sort()).toEqual(["alert", "button", "icon"]);
    // Something left out stays when another one needs it.
    expect(includedComponents(["button", "icon"]).has("button")).toBe(true);
    expect(includedComponents(["button", "icon"]).has("icon")).toBe(true);
  });
});

describe("leaving components out of ui.css", () => {
  it("changes nothing when nothing is left out", () => {
    expect(without([])).toBe(FULL);
    expect(settingsLine(DEFAULT_UI)).not.toContain("leaveOut");
    expect(readSettings(FULL)).toEqual(DEFAULT_UI);
  });

  it("is saved in the file and read back", () => {
    const css = without(["card", "timeline"]);
    expect(css).toContain('"leaveOut":["card","timeline"]');
    expect(readSettings(css)?.leaveOut).toEqual(["card", "timeline"]);
  });

  it("only keeps known component ids, once each, in the library's order", () => {
    expect(cleanSettings({ leaveOut: ["timeline", "nope", "card", "card", 5] }).leaveOut).toEqual(["card", "timeline"]);
    expect(cleanSettings({ leaveOut: "card" }).leaveOut).toEqual([]);
    expect(cleanSettings({}).leaveOut).toEqual([]);
  });

  it("finds every section it has a rule for, and every section heading", () => {
    const titles = new Set(sectionTitles(FULL));
    for (const t of Object.keys(SECTION_COMPONENTS)) expect(titles.has(t), t).toBe(true);
    // A heading too long for its dashes would not be seen as one.
    for (const b of FULL.split("\n\n")) {
      const first = b.split("\n")[0];
      if (first.startsWith("/* ") && !first.endsWith("*/")) expect(headingTitle(b), first).not.toBeNull();
    }
  });

  it("drops a section and the colour variants of a component that is left out", () => {
    const css = without(["card", "stat", "auth-layout", "timeline", "avatar", "person", "data-table"]);
    const titles = sectionTitles(css);
    expect(titles).not.toContain("Card");
    expect(titles).not.toContain("Avatar");
    expect(titles).toContain("Button");
    const defined = classesIn(css);
    expect(defined.has("ui-card")).toBe(false);
    expect(defined.has("ui-avatar-success")).toBe(false);
    expect(defined.has("ui-timeline-dot-success")).toBe(false);
    expect(defined.has("ui-btn-success")).toBe(true);
    expect(defined.has("ui-badge-danger-700")).toBe(true);
    expect(css.length).toBeLessThan(FULL.length);
  });

  it("keeps a section while any of its components is kept", () => {
    // The data table and the table share rules.
    const css = without(["table", "pagination"]);
    expect(sectionTitles(css)).toContain("Table cells");
    expect(sectionTitles(css)).toContain("Pagination on phones");
  });

  it("leaves out the chart colours when every chart is left out", () => {
    const charts = ["line-chart", "column-chart", "bar-chart", "segmented-bar", "meter-list", "sparkline"];
    const css = without(charts);
    expect(css).not.toContain("--ui-chart-1");
    expect(sectionTitles(css)).not.toContain("Charts");
    // The stat card draws a sparkline only when it is given one, so it doesn't bring the charts back.
    expect(includedComponents(charts).has("stat")).toBe(true);
    expect(includedComponents(charts).has("sparkline")).toBe(false);
    expect(without(charts.filter((id) => id !== "meter-list"))).toContain("--ui-chart-1");
  });

  it("is much smaller with only one component", () => {
    expect(only("badge").length).toBeLessThan(FULL.length * 0.7);
  });

  it("keeps the colour variants for every component that is kept", () => {
    expect(TONE_PREFIX.map(([, id]) => id).every((id) => (COMPONENT_IDS as readonly string[]).includes(id))).toBe(true);
  });
});

describe("every component keeps what it needs", () => {
  const defined = classesIn(FULL);
  for (const c of UI_COMPONENTS) {
    it(`${c.id}: its classes are in ui.css when only it (and what it is built from) is kept`, () => {
      const partial = classesIn(only(c.id));
      // The component's own file. (An example can put other components next to it, and those are the reader's to keep.)
      const text = c.source;
      // A class the full file defines. (Variables, data attributes and made-up names aren't.)
      const used = new Set([...text.matchAll(/(?<![\w-])(ui-[a-z0-9]+(?:-[a-z0-9]+)*)/g)].map((m) => m[1]).filter((t) => defined.has(t)));
      const missing = [...used].filter((t) => !partial.has(t));
      expect(missing, `${c.id} is missing`).toEqual([]);
    });
  }
});

describe("what ui.js each component needs", () => {
  // From the attributes in the markup.
  const NEEDS: [RegExp, "core" | "uiCharts" | "uiTables" | "uiDataTables"][] = [
    [/data-ui-(?:chart|sparkline)\b/, "uiCharts"],
    [/data-ui-mobile\b/, "uiTables"],
    [/data-ui-(?:dt|toolbar|menu|columns?|bulk(?:-count|-clear)?|search|sort|select-all|autosubmit)\b/, "uiDataTables"],
    [/data-ui-colour\b/, "core"],
    [/<select[^>]*data-ui-select/, "core"],
  ];
  for (const c of UI_COMPONENTS) {
    it(`${c.id}`, () => {
      const markup = [c.source, ...c.examples.map((e) => e.html)].join("\n");
      const want = NEEDS.filter(([re]) => re.test(markup)).map(([, n]) => n);
      const got = scriptFor(COMPONENT_IDS.filter((x) => x !== c.id));
      for (const n of want) {
        if (n === "core") expect(got.needed, "needs ui.js").toBe(true);
        else expect(got.modules, n).toContain(n);
      }
      if (c.script) expect(got.needed).toBe(true);
    });
  }

  it("needs no ui.js without a component that uses it", () => {
    const leaveOut = COMPONENT_IDS.filter((id) => SCRIPT_NEEDS[id]);
    expect(scriptFor(leaveOut)).toEqual({ needed: false, modules: [] });
  });

  it("lists the modules in ui.js's order", () => {
    expect(scriptFor([]).modules).toEqual(["uiCharts", "uiTables", "uiDataTables"]);
    expect(scriptFor(COMPONENT_IDS.filter((id) => id !== "sparkline" && id !== "stat")).modules).toEqual(["uiCharts"]);
  });
});
