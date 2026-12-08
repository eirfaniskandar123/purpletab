import { transform } from "lightningcss";
import postcss, { type Rule } from "postcss";
import { describe, expect, it } from "vitest";
import { defaultUiCss, fontImport, readSettings, settingsLine, uiCss } from "./css";
import { buildScale, contrast, inkOn } from "./scale";
import { DEFAULT_UI, LOOKS, RESERVED_COLOR_WORDS, SHADES, UI_COLORS, cleanSettings, colorHex, colorNameProblem, colorNames, withColor, withLook, type UiSettings } from "./settings";

/** An uploaded font: two files and a variable italic. */
const SATOSHI = {
  family: "Satoshi",
  faces: [
    { file: "Satoshi-Regular.woff2", weight: 400, style: "normal" as const, variable: false },
    { file: "Satoshi-Bold.ttf", weight: 700, style: "normal" as const, variable: false },
    { file: "Satoshi-VariableItalic.woff2", weight: 400, style: "italic" as const, variable: true },
  ],
};

/** A theme that turns on every optional part of the file. */
const BUSY: UiSettings = {
  ...withLook(DEFAULT_UI, "bold"),
  name: "Order desk",
  colors: { ...DEFAULT_UI.colors, primary: "#7c3aed", warning: "#facc15" },
  extraColors: [{ name: "accent", hex: "#db2777" }],
  neutral: "brand",
  dark: "device",
  font: "ibm-plex-sans",
  ring: { width: 3, color: "match", gap: 0 },
  breakpointPreset: "custom",
  breakpoints: { sm: 500, md: 700, lg: 900, xl: 1100, xxl: 1300 },
  motion: "lively",
};
const VARIANTS: [string, UiSettings][] = [
  ["default", DEFAULT_UI],
  ["busy", BUSY],
  ...(Object.keys(LOOKS) as (keyof typeof LOOKS)[]).map((l) => [`look ${l}`, withLook(DEFAULT_UI, l)] as [string, UiSettings]),
  ["ring text, light only, motion off", { ...DEFAULT_UI, ring: { width: 2, color: "text", gap: 2 }, dark: "off", motion: "off" }],
  ["uploaded font", { ...DEFAULT_UI, font: "custom", customFont: SATOSHI }],
];

const vars = (css: string, selector: string) => {
  const out: Record<string, string> = {};
  postcss.parse(css).walkRules((r) => {
    if (r.selector === selector) r.walkDecls((d) => void (out[d.prop] = d.value));
  });
  return out;
};

describe("ui.css only touches ui- things", () => {
  it.each(VARIANTS)("%s: every selector, custom property and keyframe is scoped", (_name, s) => {
    const root = postcss.parse(uiCss(s));
    const bad: string[] = [];
    root.walkAtRules((a) => {
      if (a.name === "keyframes" && !a.params.startsWith("ui-")) bad.push(`@keyframes ${a.params}`);
      // An uploaded font only under its own ui- name, so it can't replace a font the page loads.
      if (a.name === "font-face") {
        const family = a.nodes?.find((n) => n.type === "decl" && n.prop === "font-family");
        if (!family || !/^"ui-/.test((family as postcss.Declaration).value)) bad.push("@font-face without a ui- name");
        return;
      }
      // @property only for ui- variables (the gradient parts, which mustn't pass down to children).
      if (a.name === "property" && !a.params.startsWith("--ui-")) bad.push(`@property ${a.params}`);
      if (!["import", "media", "keyframes", "container", "supports", "property", "starting-style"].includes(a.name)) bad.push(`@${a.name}`);
    });
    root.walkRules((r: Rule) => {
      if (r.parent?.type === "atrule" && (r.parent as postcss.AtRule).name === "keyframes") return;
      // A ui- class, or a data-ui- attribute (<div data-ui-mobile="cards"> around a table).
      const scopedToComponent = r.selectors.every((sel) => /\.([a-z]+\\:)?ui-[a-z]|\[data-ui-[a-z]/.test(sel));
      const themeBlock = r.selectors.every((sel) => /^(:root|\[data-(bs-)?theme="(light|dark)"\])/.test(sel));
      if (!scopedToComponent && !themeBlock) bad.push(r.selector);
      r.walkDecls((d) => {
        if (!d.prop.startsWith("--")) {
          if (themeBlock) bad.push(`${r.selector} sets ${d.prop}`);
          return;
        }
        // Bootstrap's own variables only on a Bootstrap element that also has a ui- skin class.
        const skin = r.selectors.every((sel) => /^\.(dropdown-menu|modal|offcanvas|navbar)\.ui-[a-z]+$/.test(sel));
        const ok = d.prop.startsWith("--ui-") || (scopedToComponent && /^--c(-[a-z]+)?$/.test(d.prop)) || (skin && d.prop.startsWith("--bs-"));
        if (!ok) bad.push(`${r.selector} sets ${d.prop}`);
      });
    });
    expect(bad).toEqual([]);
  });

  it.each(VARIANTS)("%s: parses as valid CSS", (_name, s) => {
    const res = transform({ filename: "ui.css", code: Buffer.from(uiCss(s)), errorRecovery: false });
    expect(res.warnings).toEqual([]);
  });

  it("never styles Bootstrap's classes or plain elements", () => {
    const css = uiCss(BUSY);
    for (const cls of [".btn", ".card", ".form-control", ".alert", ".badge", ".btn-primary"]) expect(css).not.toMatch(new RegExp(`\\${cls}[\\s,{:.]`));
    expect(css).not.toMatch(/^(body|html|a|button|input)\s*[{,]/m);
  });
});

describe("the default file", () => {
  const css = defaultUiCss();
  it("needs no setup: no font download, follows Bootstrap's dark switch, not the device", () => {
    expect(css).not.toContain("@import");
    expect(css).not.toContain("--ui-font:");
    expect(css).toContain('[data-bs-theme="dark"]');
    expect(css).not.toContain("prefers-color-scheme");
    expect(vars(css, ":root")["--ui-primary"]).toBe("#4f46e5");
  });
  it("has light and dark colours for components", () => {
    const light = vars(css, ':root,\n[data-bs-theme="light"],\n[data-theme="light"]');
    const dark = vars(css, '[data-bs-theme="dark"],\n[data-theme="dark"]');
    expect(light["--ui-bg"]).toBe("#ffffff");
    expect(dark["--ui-bg"]).not.toBe("#ffffff");
  });
  it("coloured text is readable on the background in light and dark", () => {
    const light = vars(css, ':root,\n[data-bs-theme="light"],\n[data-theme="light"]');
    const dark = vars(css, '[data-bs-theme="dark"],\n[data-theme="dark"]');
    for (const c of UI_COLORS) {
      expect(contrast(light[`--ui-${c}-text`], light["--ui-bg"])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark[`--ui-${c}-text`], dark["--ui-bg"])).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("text on every solid colour and shade picks the more readable ink", () => {
    const root = vars(css, ":root");
    for (const c of UI_COLORS) expect(root[`--ui-${c}-on`]).toBe(inkOn(root[`--ui-${c}`]));
    expect(root["--ui-warning-on"]).not.toBe("#ffffff");
    expect(root["--ui-primary-on"]).toBe("#ffffff");
  });
  it("has responsive classes with the backslash kept, inside the right media query", () => {
    expect(css).toContain(".md\\:ui-btn-lg {");
    const root = postcss.parse(css);
    const media: string[] = [];
    root.walkRules((r) => {
      if (r.selector === ".md\\:ui-btn-lg") media.push((r.parent as postcss.AtRule).params);
    });
    expect(media).toEqual(["(min-width: 768px)"]);
  });
  it("has no long floating-point numbers", () => {
    expect(css).not.toMatch(/\d\.\d{6,}/);
  });
  it("has a slower spinner and no movement for reduced motion", () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*--ui-press: 1;[\s\S]*\.ui-spinner/);
  });
});

describe("settings", () => {
  it("round-trip through the file header", () => {
    for (const [, s] of VARIANTS) expect(readSettings(uiCss(s))).toEqual(cleanSettings(s));
  });
  it("a hostile name can't end the comment or add rules", () => {
    const evil = { ...DEFAULT_UI, name: "x */ body { display: none } /* \n" };
    const css = uiCss(evil);
    const selectors: string[] = [];
    postcss.parse(css).walkRules((r) => void selectors.push(r.selector));
    expect(selectors).not.toContain("body");
    expect(css.split("*/")[0]).toContain("@settings");
    expect(readSettings(css)!.name).toBe("x body { display: none } /*");
  });
  it.each(["**//", "x **// body { display: none } /*", "a ***/// b", "*/*/ body{color:red}"])("name %j can't close the header comment either", (name) => {
    const css = uiCss({ ...DEFAULT_UI, name });
    const selectors: string[] = [];
    postcss.parse(css).walkRules((r) => void selectors.push(r.selector));
    expect(selectors.filter((sel) => /(^|[\s,])body\b/.test(sel))).toEqual([]);
    expect(css.indexOf("*/")).toBeGreaterThan(css.indexOf("@settings"));
    expect(readSettings(css)!.name).not.toContain("*/");
  });
  it("slashes in the name are escaped in the header and come back", () => {
    const s = { ...DEFAULT_UI, name: "Shop / admin" };
    expect(settingsLine(cleanSettings(s))).toContain("Shop \\/ admin");
    expect(readSettings(uiCss(s))!.name).toBe("Shop / admin");
  });
  it("bad values fall back to the defaults", () => {
    const s = cleanSettings({
      colors: { primary: "red; } body { color: red", success: "#12345" },
      font: "evil'); @import url(x",
      radius: 999,
      border: -4,
      base: "16",
      breakpointPreset: "custom",
      breakpoints: { sm: 900, md: 700, lg: 1000, xl: 1200, xxl: 1400 },
      ring: { width: 40, color: "pink", gap: 1 },
      look: "brutal",
    });
    expect(s.colors.primary).toBe(DEFAULT_UI.colors.primary);
    expect(s.colors.success).toBe(DEFAULT_UI.colors.success);
    expect(s.font).toBe("inherit");
    expect(s.radius).toBe(24);
    expect(s.border).toBe(0);
    expect(s.base).toBe(16);
    expect(s.breakpoints).toEqual({ sm: 576, md: 768, lg: 992, xl: 1200, xxl: 1400 });
    expect(s.ring).toEqual({ width: 4, color: "brand", gap: 1 });
    expect(s.look).toBe("modern");
  });
  it("reading a file without settings, or broken settings, gives null", () => {
    expect(readSettings("body { color: red }")).toBeNull();
    expect(readSettings("/* @settings {not json} */")).toBeNull();
    expect(readSettings('/* @settings {"v":2} */')).toBeNull();
    expect(readSettings(`${" ".repeat(30_000)}/* @settings {"v":1} */`)).toBeNull();
    expect(readSettings(42 as unknown as string)).toBeNull();
  });
});

describe("theme options", () => {
  it("custom screen sizes drive the responsive classes", () => {
    const css = uiCss(BUSY);
    expect(css).toContain("@media (min-width: 700px)");
    expect(css).not.toContain("@media (min-width: 768px)");
  });
  it("dark mode: device adds a prefers-color-scheme block, off leaves dark out", () => {
    expect(uiCss(BUSY)).toContain("@media (prefers-color-scheme: dark)");
    const off = uiCss({ ...DEFAULT_UI, dark: "off" });
    expect(off).not.toContain('[data-bs-theme="dark"]');
  });
  it("a Google font is the first rule, with weights the font has", () => {
    const css = uiCss(BUSY);
    const firstRule = css.split("*/").slice(1).join("*/").trim().split("\n")[0];
    expect(firstRule).toBe(`@import url("${fontImport(cleanSettings(BUSY))}");`);
    expect(fontImport(cleanSettings(BUSY))).toContain("IBM+Plex+Sans:wght@400;500;600;700&");
    expect(vars(css, ":root")["--ui-font"]).toContain('"IBM Plex Sans"');
  });
  it("match rings use each button's colour, with the brand for everything else", () => {
    const css = uiCss(BUSY);
    expect(vars(css, ".ui-btn")["--ui-ring-color"]).toBe("var(--c)");
    expect(vars(css, ":root")["--ui-ring-color"]).toBe("var(--ui-primary)");
  });
  it("text-coloured rings are declared per light/dark block, so they follow dark sections", () => {
    const css = uiCss({ ...DEFAULT_UI, ring: { width: 2, color: "text", gap: 2 } });
    expect(vars(css, '[data-bs-theme="dark"],\n[data-theme="dark"]')["--ui-ring-color"]).toBe("var(--ui-text)");
    expect(vars(css, ":root")["--ui-ring-color"]).toBeUndefined();
  });
  it("motion off stops movement and presses", () => {
    const root = vars(uiCss({ ...DEFAULT_UI, motion: "off" }), ":root");
    expect(root["--ui-fast"]).toBe("0ms");
    expect(root["--ui-press"]).toBe("1");
  });
});

describe("colour scales", () => {
  it("keep the exact colour at its nearest shade, lightest to darkest", () => {
    for (const hex of ["#4f46e5", "#7c3aed", "#facc15", "#1e1b4b", "#16a34a"]) {
      const { shades, anchor } = buildScale(hex);
      expect(shades[anchor]).toBe(hex);
      for (const s of SHADES) expect(shades[s]).toMatch(/^#[0-9a-f]{6}$/);
      expect(contrast(shades[50], "#ffffff")).toBeLessThan(contrast(shades[950], "#ffffff"));
    }
    expect(buildScale("#1e1b4b").anchor).toBeGreaterThanOrEqual(900);
    expect(buildScale("#facc15").anchor).toBeLessThanOrEqual(400);
  });
});

describe("an uploaded font", () => {
  const s = cleanSettings({ ...DEFAULT_UI, font: "custom", customFont: SATOSHI });

  it("loads its files from a fonts folder next to ui.css, under a ui- name", () => {
    const css = uiCss(s);
    expect(css).toContain('font-family: "ui-Satoshi";');
    expect(css).toContain('src: url("fonts/Satoshi-Regular.woff2") format("woff2");');
    expect(css).toContain('src: url("fonts/Satoshi-Bold.ttf") format("truetype");');
    expect(css).toContain("font-weight: 100 900;"); // the variable font
    expect(css).toContain("font-style: italic;");
    expect(css).toContain("font-display: swap;");
    expect(vars(css, ":root")["--ui-font"]).toBe('"ui-Satoshi", ui-sans-serif, system-ui, sans-serif');
    expect(css).toContain("save its files in a fonts folder next to this file (fonts/Satoshi-Regular.woff2, fonts/Satoshi-Bold.ttf, fonts/Satoshi-VariableItalic.woff2)");
    expect(fontImport(s)).toBeNull();
  });

  it("survives the settings line, and the previews leave the files out", async () => {
    expect(readSettings(uiCss(s))).toEqual(s);
    const { previewCss } = await import("./library");
    expect(previewCss(s)).not.toContain("@font-face");
    expect(previewCss(s)).toContain('--ui-font: "ui-Satoshi"');
  });

  it("refuses names and files that could break out of the CSS", () => {
    const bad = (customFont: unknown) => cleanSettings({ ...DEFAULT_UI, font: "custom", customFont });
    expect(bad({ family: "X\";}@import 'https://evil.example/z", faces: SATOSHI.faces }).font).toBe("inherit");
    expect(bad({ family: "X", faces: [{ file: "../../x.woff2", weight: 400 }] }).font).toBe("inherit");
    expect(bad({ family: "X", faces: [{ file: 'x.woff2") ; } body { color: red', weight: 400 }] }).font).toBe("inherit");
    expect(bad({ family: "X", faces: [{ file: "x.exe", weight: 400 }] }).font).toBe("inherit");
    expect(bad({ family: "X", faces: [] }).font).toBe("inherit");
    // Weights are rounded to a real weight; repeated files are dropped; at most 8 files.
    const ok = bad({ family: "  My Font ", faces: [{ file: "A.woff2", weight: 451 }, { file: "A.woff2", weight: 700 }, ...Array.from({ length: 10 }, (_, i) => ({ file: `F${i}.woff`, weight: 400 }))] });
    expect(ok.font).toBe("custom");
    expect(ok.customFont!.family).toBe("My Font");
    expect(ok.customFont!.faces[0]).toEqual({ file: "A.woff2", weight: 500, style: "normal", variable: false });
    expect(ok.customFont!.faces).toHaveLength(8);
    // "Your own font" without its names falls back to the default.
    expect(cleanSettings({ ...DEFAULT_UI, font: "custom", customFont: null }).font).toBe("inherit");
  });
});

describe("your own colours", () => {
  const ACCENT = cleanSettings({ ...DEFAULT_UI, extraColors: [{ name: "accent", hex: "#DB2777" }, { name: "brand-2", hex: "#0d9488" }] });

  it("get everything a built-in colour gets, in both files", () => {
    const css = uiCss(ACCENT);
    expect(css).toContain("--ui-accent: #db2777;");
    expect(css).toContain("--ui-accent-on: ");
    expect(css).toContain("--ui-accent-950: ");
    expect(css).toContain("--ui-accent-text: ");
    expect(css).toMatch(/\.ui-btn-accent,\n\.ui-badge-accent,\n\.ui-alert-accent/);
    expect(css).toContain(".ui-btn-brand-2-700,");
    expect(css).toContain(".ui-text-brand-2 {");
    expect(readSettings(css)!.extraColors).toEqual([{ name: "accent", hex: "#db2777" }, { name: "brand-2", hex: "#0d9488" }]);
  });

  it("names that would clash, bad colours and too many are left out", () => {
    const s = cleanSettings({
      ...DEFAULT_UI,
      extraColors: [
        { name: "primary", hex: "#111111" },
        { name: "muted", hex: "#111111" },
        { name: "accent-700", hex: "#111111" },
        { name: "accent-on", hex: "#111111" },
        { name: "Accent", hex: "#db2777" },
        { name: "accent", hex: "#000000" },
        { name: "x;}body{", hex: "#111111" },
        { name: "teal", hex: "red" },
        ...Array.from({ length: 12 }, (_, i) => ({ name: `c${i + 1}`, hex: "#123456" })),
      ],
    });
    expect(s.extraColors.map((c) => c.name)).toEqual(["accent", ...Array.from({ length: 10 }, (_, i) => `c${i + 1}`)]);
    expect(colorNameProblem("primary-2")).toMatch(/already used/);
    expect(colorNameProblem("text")).toMatch(/already used/);
    expect(colorNameProblem("brand-50")).toMatch(/Don't end/);
    expect(colorNameProblem("Brand")).toMatch(/lower-case/);
    expect(colorNameProblem("accent", ["accent"])).toMatch(/already have/);
    expect(colorNameProblem("brand-2")).toBeNull();
  });

  it("the list of words ui.css uses is complete, so no colour name can clash", () => {
    const used = new Set<string>();
    for (const look of Object.keys(LOOKS) as (keyof typeof LOOKS)[]) {
      const css = uiCss({ ...withLook(DEFAULT_UI, look), dark: "device" });
      for (const m of css.matchAll(/--(?:color-)?ui-([a-z0-9-]+)/g)) used.add(m[1].split("-")[0]);
      for (const m of css.matchAll(/\.(?:[a-z]+\\:)?ui-(?:btn|badge|alert|progress|avatar|toast|timeline-dot|text|bg|border)-([a-z0-9-]+)/g)) used.add(m[1].split("-")[0]);
      for (const m of css.matchAll(/@utility [a-z]+-ui-([a-z0-9-]+)/g)) used.add(m[1].split("-")[0]);
    }
    const allowed = new Set<string>([...UI_COLORS, ...RESERVED_COLOR_WORDS]);
    // A colour name starts with a letter, so ui-text-2xl can never clash.
    expect([...used].filter((w) => !allowed.has(w) && !/^\d/.test(w))).toEqual([]);
  });

  it("show in the readability checks and the colour helpers", () => {
    expect(colorNames(ACCENT)).toEqual([...UI_COLORS, "accent", "brand-2"]);
    expect(colorHex(ACCENT, "brand-2")).toBe("#0d9488");
    expect(withColor(ACCENT, "accent", "#be185d").extraColors[0]).toEqual({ name: "accent", hex: "#be185d" });
    expect(withColor(ACCENT, "danger", "#b91c1c").colors.danger).toBe("#b91c1c");
  });
});
