import { readFileSync } from "node:fs";
import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { buildUiJs, buildUiScript } from "../../../scripts/ui-script-build.mjs";
import { COLOUR_FIELD, SELECT_MENU } from "./components/forms-v2";
import { readSettings, uiCss } from "./css";
import { DEFAULT_UI, UTILITY_GROUPS, cleanSettings, colorNameProblem } from "./settings";
import { UI_JS, UI_SCRIPT } from "./ui-script-text";
import { RELEASES, UI_RELEASE, UI_VERSION, compareVersions, readVersion, versionName } from "./versions";

const selectors = (css: string) => {
  const out = new Set<string>();
  postcss.parse(css).walkRules((r) => r.selectors.forEach((s) => out.add(s.trim())));
  return out;
};

describe("ui.css versions", () => {
  it("every ui.css says its version (2.6.0) in the first line, and its feature number in --ui-version", () => {
    const css = uiCss(DEFAULT_UI);
    expect(css.split("\n")[0]).toContain(`· version ${UI_RELEASE} ·`);
    expect(css).toContain(`--ui-version: ${UI_VERSION};`);
    expect(readVersion(css)).toBe(UI_VERSION);
    expect(RELEASES[0]).toMatchObject({ level: UI_VERSION, version: UI_RELEASE });
  });

  it("releases are MAJOR.MINOR.PATCH, newest first; the feature number goes up by one with each MAJOR or MINOR, not with a PATCH", () => {
    const old = [...RELEASES].reverse();
    expect(old[0]).toMatchObject({ level: 1, version: "2.0.0" });
    for (let i = 1; i < old.length; i++) {
      const [a, b] = [old[i - 1], old[i]];
      expect(b.version, b.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(compareVersions(a.version, b.version), b.version).toBe(-1);
      expect(b.level, b.version).toBe(b.version.endsWith(".0") ? a.level + 1 : a.level);
    }
    // The old "version 1" to "version 6" are 2.0 to 2.5.
    for (let n = 1; n <= 6; n++) expect(versionName(n)).toBe(`2.${n - 1}`);
  });

  it("reads every kind of file: new ones, ones from before semver, and the first line alone", () => {
    const css = uiCss(DEFAULT_UI);
    const noVar = (s: string) => s.replace(/\s*--ui-version: \d+;[^\n]*/, "");
    // Made before December 2026: "· version 4 ·" and --ui-version: 4.
    const v4 = css.replace(`· version ${UI_RELEASE} ·`, "· version 4 ·").replace(`--ui-version: ${UI_VERSION};`, "--ui-version: 4;");
    expect(readVersion(v4)).toBe(4);
    expect(readVersion(noVar(v4))).toBe(4);
    // Only the first line: the release it names, or the newest one before it.
    expect(readVersion(noVar(css.replace(`· version ${UI_RELEASE} ·`, "· version 2.2.0 ·")))).toBe(3);
    expect(readVersion(noVar(css.replace(`· version ${UI_RELEASE} ·`, "· version 2.2.7 ·")))).toBe(3);
    // From a newer site than this one: the newest this site knows.
    expect(readVersion(noVar(css.replace(`· version ${UI_RELEASE} ·`, "· version 9.0.0 ·")))).toBe(UI_VERSION);
  });

  it("a ui.css from the Tailwind file (dropped in December 2026) still opens, and keeps Tailwind's widths as custom ones", () => {
    // The first lines of the real file, as the site served it at 2.5.0.
    const old = [
      "/*! ui.css (Tailwind v4) · Wind shop · version 2.5.0 · made with PurpleTab Theme Builder",
      " *  Only --ui-* variables and ui- tokens and classes, so it never changes your existing styles.",
      ' *  Add it after Tailwind in resources/css/app.css: @import "tailwindcss"; @import "./ui.css";',
      ` *  @settings ${JSON.stringify({ ...DEFAULT_UI, name: "Wind shop", breakpointPreset: "tailwind", breakpoints: { sm: 640, md: 768, lg: 1024, xl: 1280, xxl: 1536 } })}`,
      " */",
      ":root {\n  --ui-version: 6;\n}",
      "@theme inline {\n  --color-ui-primary: var(--ui-primary);\n}",
    ].join("\n");
    expect(readVersion(old)).toBe(6);
    const s = readSettings(old)!;
    expect(s).toMatchObject({ name: "Wind shop", breakpointPreset: "custom", breakpoints: { sm: 640, md: 768, lg: 1024, xl: 1280, xxl: 1536 } });
    const css = uiCss(s);
    expect(css.split("\n")[0]).toBe(`/*! ui.css · Wind shop · version ${UI_RELEASE} · made with PurpleTab Theme Builder`);
    expect(css).not.toContain("@theme");
    expect(css).toContain("@media (min-width: 1024px)");
  });

  it("a file from before versions is 2.0 (feature number 1), and its settings still open", () => {
    const old = uiCss(DEFAULT_UI).replace(/ · version [\d.]+ ·/, " ·").replace(/\s*--ui-version: \d+;[^\n]*/, "");
    expect(readVersion(old)).toBe(1);
    expect(readSettings(old)).toEqual(DEFAULT_UI);
    // Junk is version 1, not a crash.
    expect(readVersion("body { color: red }")).toBe(1);
  });
});

describe("utilities", () => {
  it("are all in the default Bootstrap file, and follow your own colours", () => {
    const sel = selectors(uiCss(cleanSettings({ ...DEFAULT_UI, extraColors: [{ name: "indigo", hex: "#6366f1" }] })));
    for (const s of [
      ".ui-bg-indigo-500",
      ".ui-bg-primary",
      ".ui-bg-danger-soft",
      ".ui-text-rose-700".replace("rose", "indigo"),
      ".ui-text-on-success",
      ".ui-border-primary-300",
      ".ui-bg-page",
      ".ui-text-xl",
      ".ui-text-5xl",
      ".ui-font-semibold",
      ".ui-rounded",
      ".ui-rounded-2xl",
      ".ui-rounded-t-none",
      ".ui-shadow-lg",
      ".ui-border",
      String.raw`.md\:ui-text-2xl`,
      String.raw`.xxl\:ui-rounded-full`,
      String.raw`.hover\:ui-bg-primary-600:hover`,
      String.raw`.focus\:ui-border-success-500:focus`,
    ])
      expect(sel.has(s), s).toBe(true);
  });

  it("each group can be left out, and the Tailwind file has none of them", () => {
    const has = (css: string, re: RegExp) => [...selectors(css)].some((s) => re.test(s));
    const groups = { colors: /^\.ui-bg-primary/, text: /^\.ui-text-xl$/, shape: /^\.ui-rounded-2xl$/, screens: /^\.md\\:ui-text-2xl$/, states: /^\.hover\\:/, gradients: /^\.ui-from-/ };
    for (const g of UTILITY_GROUPS) {
      const css = uiCss({ ...DEFAULT_UI, utilities: { ...DEFAULT_UI.utilities, [g]: false } });
      expect(has(css, groups[g]), g).toBe(false);
      // Hover and focus versions need the colours; the screen-size check looks for md:ui-text-2xl, which needs text sizes.
      const needs = (other: string) => (g === "colors" && other === "states") || (g === "text" && other === "screens");
      for (const other of UTILITY_GROUPS) if (other !== g && !needs(other)) expect(has(css, groups[other]), `${g} off, ${other} on`).toBe(true);
    }
  });

  it("utilities come after the components, so they win", () => {
    const css = uiCss(DEFAULT_UI);
    expect(css.indexOf(".ui-bg-primary {")).toBeGreaterThan(css.indexOf(".ui-btn {"));
    expect(css.indexOf(".ui-rounded-none {")).toBeGreaterThan(css.indexOf(".ui-card {"));
  });

  it("files from before utilities get them all; the choice is kept in the file", () => {
    expect(cleanSettings({ ...DEFAULT_UI, utilities: undefined }).utilities).toEqual(DEFAULT_UI.utilities);
    const s = cleanSettings({ ...DEFAULT_UI, utilities: { ...DEFAULT_UI.utilities, states: false } });
    expect(readSettings(uiCss(s))?.utilities.states).toBe(false);
  });

  it("names the utilities use can't be colour names", () => {
    for (const n of ["page", "subtle", "strong", "version", "white", "transparent"]) expect(colorNameProblem(n), n).toMatch(/already used/);
  });
});

describe("ui.js, the script for ui.css", () => {
  const sources = () => ["ui-script.js", "ui-chart.js", "ui-table.js", "ui-data-table.js"].map((f) => readFileSync(`src/lib/ui-theme/${f}`, "utf8")) as [string, ...string[]];

  it("is the same as ui-script.js and ui-chart.js (run node scripts/gen-ui-script.mjs after changing them)", () => {
    expect(UI_JS).toBe(buildUiJs(...sources()));
    expect(UI_SCRIPT).toBe(buildUiScript(...sources()));
    expect(UI_SCRIPT).toBe(`<script>\n${UI_JS.trim()}\n</script>`);
  });

  it("says the current version, and has no imports or exports left", () => {
    expect(UI_JS.split("\n")[0]).toContain(`· version ${UI_RELEASE} ·`);
    // Older ui.js files compare a whole number (>= 6), so a newer one still takes over from them.
    expect(UI_JS).toContain(`if (window.uiEnhance && window.uiEnhance.version >= ${UI_VERSION}) return;`);
    expect(UI_JS).toContain(`uiEnhance.version = ${UI_VERSION};`);
    expect(UI_JS).not.toMatch(/^\s*(import|export) /m);
    // It's one valid script.
    expect(() => new Function(UI_JS)).not.toThrow();
  });

  it("is safe inside a Blade file, and the Blade components leave it to ui.js", () => {
    expect(UI_SCRIPT).not.toMatch(/@|\{\{|\{!!/);
    for (const c of [SELECT_MENU, COLOUR_FIELD]) {
      expect(c.source).not.toContain("<script");
      expect(c.source).toContain("Needs ui.js");
      expect(c.since).toBe(2);
      expect(c.script).toBe(true);
    }
  });
});
