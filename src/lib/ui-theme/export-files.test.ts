import { describe, expect, it } from "vitest";
import { cssLine, cssName, exportCss, jsLine, jsName, sizeLabel, starterLayout } from "./export-files";
import { readSettings, uiCss } from "./css";
import { previewCss } from "./library";
import { DEFAULT_UI, cleanSettings } from "./settings";

describe("export files", () => {
  it("names the files and the lines to add", () => {
    expect([cssName(false), cssName(true), jsName(false), jsName(true)]).toEqual(["ui.css", "ui.min.css", "ui.js", "ui.min.js"]);
    expect(cssLine(true)).toBe(`<link rel="stylesheet" href="{{ asset('css/ui.min.css') }}">`);
    expect(jsLine(false)).toBe(`<script src="{{ asset('js/ui.js') }}" defer></script>`);
    expect(jsLine(true, true)).toBe(`<script src="js/ui.min.js" defer></script>`);
  });

  it("makes ui.min.css smaller, and it still opens in Theme Builder", () => {
    const s = cleanSettings({ ...DEFAULT_UI, name: "Shop", leaveOut: ["card", "timeline"], colors: { ...DEFAULT_UI.colors, primary: "#0d9488" } });
    const full = exportCss(s, false);
    const min = exportCss(s, true);
    expect(full).toBe(uiCss(s));
    expect(min.length).toBeLessThan(full.length * 0.9);
    expect(readSettings(min)).toEqual(s);
    expect(readSettings(full)).toEqual(s);
  });

  it("keeps every component in the preview, whatever the file leaves out", () => {
    const s = cleanSettings({ ...DEFAULT_UI, leaveOut: ["breadcrumb"] });
    expect(uiCss(s)).not.toContain(".ui-breadcrumb");
    expect(previewCss(s)).toContain(".ui-breadcrumb");
  });

  it("writes sizes in KB", () => {
    expect(sizeLabel(9.4 * 1024)).toBe("9.4 KB");
    expect(sizeLabel(162 * 1024)).toBe("162 KB");
  });

  it("makes a starting layout with the files that were exported", () => {
    const full = starterLayout({ dark: "attribute", minified: false, script: true });
    expect(full).toContain(cssLine(false));
    expect(full).toContain(jsLine(false));
    expect(full).toContain("dataset.bsTheme");
    expect(full).toContain("{{ $slot }}");
    const small = starterLayout({ dark: "device", minified: true, script: false });
    expect(small).toContain(cssLine(true));
    expect(small).not.toContain("ui.min.js");
    expect(small).not.toContain("dataset.bsTheme");
    expect(starterLayout({ dark: "off", minified: false, script: false })).not.toContain("<script>");
  });
});
