import { readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { parseTemplate } from "@/lib/theme-studio/kit/template";
import { SAMPLE_SCREEN, STATES_SCREEN, SURPRISE_BRANDS, cardPreview, checkUiFile, darkerShade, exampleStartFile, fontFromName, randomTheme, readStartFile, readability } from "./builder";
import { defaultUiCss, uiCss } from "./css";
import { RELEASES, UI_RELEASE } from "./versions";
import { contrast } from "./scale";
import { DEFAULT_UI, cleanSettings } from "./settings";

const TEMPLATE = readFileSync(join(__dirname, "..", "theme-studio", "kit", "fixtures", "template.css"), "utf8");

describe("opening files on the Start step", () => {
  it("reads a Bootstrap template's colours", () => {
    const r = readStartFile("template", "styles.css", TEMPLATE, DEFAULT_UI);
    if ("error" in r) throw new Error(r.error);
    // The template sets --bs-primary three times; the last one wins, as in a browser.
    const primary = parseTemplate(TEMPLATE).colors.find((c) => c.name === "primary")!.hex;
    expect(primary).toBe("#2a7de1");
    expect(r.settings.colors.primary).toBe(primary);
    expect(r.summary).toMatch(/^Read styles\.css: brand #2a7de1, \d+ colours/);
  });

  it("reopens a ui.css with every setting", () => {
    const mine = cleanSettings({ ...DEFAULT_UI, name: "Teal shop", colors: { ...DEFAULT_UI.colors, primary: "#0f766e" }, radius: 14, motion: "lively" });
    const r = readStartFile("open", "ui.css", uiCss(mine), DEFAULT_UI);
    if ("error" in r) throw new Error(r.error);
    expect(r.settings).toEqual(mine);
  });

  it("opens a purpletab-theme.json from Theme Studio", () => {
    const json = JSON.stringify({ name: "Rose shop", brand: "#e11d48", neutral: "slate", radius: 0.75, font: "inter" });
    const r = readStartFile("open", "purpletab-theme.json", json, DEFAULT_UI);
    if ("error" in r) throw new Error(r.error);
    expect(r.settings.colors.primary).toBe("#e11d48");
    expect(r.settings.neutral).toBe("cool");
    expect(r.settings.font).toBe("inter");
  });

  it("finds the brand colour and corners in any CSS", () => {
    const r = readStartFile("own", "app.css", ":root { --primary: #e11d48; --radius: .75rem; }", DEFAULT_UI);
    if ("error" in r) throw new Error(r.error);
    expect(r.settings.colors.primary).toBe("#e11d48");
    expect(r.settings.radius).toBe(12);
  });

  it("explains what's wrong with a file it can't use", () => {
    expect(readStartFile("open", "x.css", "body { color: red }", DEFAULT_UI)).toHaveProperty("error");
    expect(readStartFile("own", "x.css", "body { display: block }", DEFAULT_UI)).toHaveProperty("error");
    expect(readStartFile("open", "big.css", "x".repeat(3_000_001), DEFAULT_UI)).toEqual({ error: "That file is too big to be a theme file." });
  });

  it("matches template fonts to the fonts on offer", () => {
    expect(fontFromName('"Plus Jakarta Sans", sans-serif')).toBe("plus-jakarta-sans");
    expect(fontFromName("Comic Sans MS")).toBeNull();
  });
});

describe("readability", () => {
  it("checks text on every colour, brand links and grey text", () => {
    const checks = readability(DEFAULT_UI);
    expect(checks).toHaveLength(8);
    expect(checks.find((c) => c.label === "Text on Warning buttons")!.fg).not.toBe("#ffffff");
  });
  it("the darker shade fix makes white text readable", () => {
    for (const hex of ["#22c55e", "#06b6d4", "#a78bfa"]) expect(contrast(darkerShade(hex), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the preview pages", () => {
  it("only use classes ui.css has (forced states aside)", () => {
    const defined = new Set<string>();
    postcss.parse(defaultUiCss()).walkRules((r) => {
      for (const m of r.selector.matchAll(/\.((?:[a-z]+\\:)?ui-[a-z0-9-]+)/g)) defined.add(m[1].replace("\\:", ":"));
    });
    const used = [...(SAMPLE_SCREEN + STATES_SCREEN).matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => /^([a-z]+:)?ui-/.test(c));
    expect([...new Set(used)].filter((c) => !defined.has(c))).toEqual([]);
  });
});

describe("the small preview beside the settings", () => {
  it("shows a badge for every colour, and a button for yours", () => {
    const html = cardPreview({ ...DEFAULT_UI, extraColors: [{ name: "accent", hex: "#db2777" }] });
    for (const c of ["primary", "secondary", "success", "warning", "danger", "info", "accent"]) expect(html).toContain(`ui-badge-${c}`);
    expect(html).toContain("ui-btn-accent");
  });
  it("escapes a colour name so it cannot add markup", () => {
    const html = cardPreview({ ...DEFAULT_UI, extraColors: [{ name: `x"><img>`, hex: "#db2777" }] });
    expect(html).not.toContain("<img>");
  });
});

describe("Update my ui.css", () => {
  it("says an older file is out of date, and what the new one adds", () => {
    const f = exampleStartFile("old");
    const r = checkUiFile(f.name, f.text, DEFAULT_UI);
    if ("error" in r) throw new Error(r.error);
    expect(r.kind).toBe("ui");
    expect(r.current).toBe(false);
    expect(r.adds.length).toBeGreaterThan(0);
    // The newest release that adds something: a fix release (2.7.1) adds nothing new.
    expect(r.adds.at(-1)?.version).toBe(RELEASES.find((x) => x.adds)?.version);
    expect(r.settings.name).toBe("My shop");
  });
  it("says a current file is up to date", () => {
    const f = exampleStartFile("new");
    const r = checkUiFile(f.name, f.text, DEFAULT_UI);
    if ("error" in r) throw new Error(r.error);
    expect(r.current).toBe(true);
    expect(r.adds).toEqual([]);
    expect(r.version).toBe(UI_RELEASE);
  });
  it("opens a Theme Studio file with nothing to update", () => {
    const r = checkUiFile("purpletab-theme.json", JSON.stringify({ name: "Studio", brand: "#0f766e" }), DEFAULT_UI);
    if ("error" in r) throw new Error(r.error);
    expect(r.kind).toBe("studio");
    expect(r.settings.colors.primary).toBe("#0f766e");
  });
  it("explains a file that is not a theme file", () => {
    expect("error" in checkUiFile("x.css", "body { color: red }", DEFAULT_UI)).toBe(true);
  });
  it("reads the example template", () => {
    const f = exampleStartFile("template");
    const r = readStartFile("template", f.name, f.text, DEFAULT_UI);
    if ("error" in r) throw new Error(r.error);
    expect(r.settings.colors.primary).toBe("#0f766e");
  });
});

describe("Surprise me", () => {
  it("only uses brand colours that pass under white text", () => {
    for (const hex of SURPRISE_BRANDS) expect(contrast("#ffffff", hex)).toBeGreaterThanOrEqual(4.5);
  });
  it("makes a valid theme that passes every readability check on its buttons", () => {
    let n = 0;
    const rnd = () => ((n = (n * 9301 + 49297) % 233280) || 1) / 233280;
    for (let i = 0; i < 30; i++) {
      const t = randomTheme(DEFAULT_UI, rnd);
      expect(cleanSettings(t)).toEqual(t);
      expect(readability(t).filter((c) => c.fix === "primary").every((c) => c.ratio >= 4.5)).toBe(true);
    }
  });
});
