import { describe, expect, it } from "vitest";
import { SCRIPT_MODULE_IDS } from "./parts";
import { SCRIPT_MODULES, asScriptTag, buildScript } from "./ui-script-parts";
import { UI_JS, UI_SCRIPT } from "./ui-script-text";

describe("ui.js from its parts", () => {
  it("has the modules that parts.ts says components need, in the same order", () => {
    expect(SCRIPT_MODULES).toEqual([...SCRIPT_MODULE_IDS]);
  });

  it("with every module it is the file at /ui.js", () => {
    expect(buildScript(SCRIPT_MODULES, false)).toBe(UI_JS);
    expect(asScriptTag(buildScript(SCRIPT_MODULES, false))).toBe(UI_SCRIPT);
  });

  it("leaves a module out by giving it an empty function", () => {
    const js = buildScript(["uiTables"], false);
    expect(js).toContain("function uiCharts() {}");
    expect(js).toContain("function uiDataTables() {}");
    expect(js).toContain("function uiTables(");
    expect(js.length).toBeLessThan(UI_JS.length * 0.7);
  });

  it("the minified file is much smaller and keeps its first line and the version check", () => {
    const min = buildScript(SCRIPT_MODULES, true);
    expect(min.length).toBeLessThan(UI_JS.length * 0.6);
    expect(min.startsWith(UI_JS.split("\n")[0])).toBe(true);
    expect(min).toContain("window.uiEnhance.version>=");
    expect(min.split("\n").length).toBeLessThan(40);
    expect(buildScript([], true).length).toBeLessThan(min.length * 0.7);
  });
});
