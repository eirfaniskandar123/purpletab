/**
 * Writes ui.css: `--ui-*` variables plus the `ui-` component classes.
 *
 * Rules this file keeps (tests check them):
 * - Every selector is :root, a theme attribute, or contains a `ui-` class, and every custom property
 *   it sets starts with --ui- (or is a component's own short --c… variable on a ui- element). So adding
 *   ui.css to a Bootstrap page changes nothing that is already there.
 * - Values that read other variables (rings, shadows that use the text colour, the "match" ring colour)
 *   are declared on the light/dark blocks or on the component itself, never only on :root, so they
 *   follow data-bs-theme="dark" on any part of the page.
 * - Dark mode follows Bootstrap's switch (data-bs-theme) by default, not the device.
 */
import { SITE_URL } from "@/lib/site";
import { UI_RELEASE, UI_VERSION } from "./versions";
import { GRADIENT_SPACE, gradientShortcuts, gradientUtilities, gradientVars } from "./gradients";
import { CHART_COMPONENTS, TONE_PREFIX, dropSections, includedComponents } from "./parts";
import { dataTableClasses, dataTablesSkin, tableClasses, tableModes } from "./tables";
import { DARK_INK, buildScale, inkOn, mixHex, contrast, type Scale } from "./scale";
import {
  BREAKPOINT_NAMES,
  DEFAULT_UI,
  SHADES,
  colorHex,
  colorNames,
  UI_FONTS,
  cleanSettings,
  customFamily,
  fontStack,
  type NeutralId,
  type UiSettings,
} from "./settings";

const LIGHT = ':root,\n[data-bs-theme="light"],\n[data-theme="light"]';
const DARK = '[data-bs-theme="dark"],\n[data-theme="dark"]';
const DEVICE_DARK = ':root:not([data-bs-theme="light"]):not([data-theme="light"])';

interface Mode {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  strong: string;
}
const NEUTRALS: Record<Exclude<NeutralId, "brand">, { light: Mode; dark: Mode }> = {
  gray: {
    light: { bg: "#ffffff", surface: "#f4f4f5", text: "#18181b", muted: "#71717a", border: "#e4e4e7", strong: "#a1a1aa" },
    dark: { bg: "#18181b", surface: "#27272a", text: "#fafafa", muted: "#a1a1aa", border: "#303036", strong: "#52525b" },
  },
  cool: {
    light: { bg: "#ffffff", surface: "#f1f5f9", text: "#0f172a", muted: "#64748b", border: "#e2e8f0", strong: "#94a3b8" },
    dark: { bg: "#0f172a", surface: "#1e293b", text: "#f8fafc", muted: "#94a3b8", border: "#273449", strong: "#475569" },
  },
  warm: {
    light: { bg: "#ffffff", surface: "#f5f5f4", text: "#1c1917", muted: "#78716c", border: "#e7e5e4", strong: "#a8a29e" },
    dark: { bg: "#1c1917", surface: "#292524", text: "#fafaf9", muted: "#a8a29e", border: "#36322f", strong: "#57534e" },
  },
};

/** The theme's light and dark backgrounds, text and borders. */
export function themeSurfaces(s: UiSettings): { light: Mode; dark: Mode } {
  return neutrals(s, buildScale(s.colors.primary).shades);
}

function neutrals(s: UiSettings, p: Scale["shades"]): { light: Mode; dark: Mode } {
  if (s.neutral !== "brand") return NEUTRALS[s.neutral];
  return {
    light: { bg: "#ffffff", surface: mixHex(p[50], "#f4f4f5", 0.7), text: mixHex(p[950], "#000000", 0.55), muted: mixHex(p[700], "#71717a", 0.3), border: mixHex(p[100], "#e4e4e7", 0.6), strong: mixHex(p[300], "#a1a1aa", 0.5) },
    dark: { bg: mixHex(p[950], "#000000", 0.6), surface: mixHex(p[900], "#000000", 0.5), text: mixHex(p[50], "#ffffff", 0.4), muted: mixHex(p[300], "#a1a1aa", 0.35), border: mixHex(p[900], "#000000", 0.75), strong: mixHex(p[700], "#52525b", 0.4) },
  };
}

const DENSITY = { compact: { sm: 30, md: 34, lg: 42, space: 0.8 }, comfy: { sm: 32, md: 38, lg: 46, space: 1 }, roomy: { sm: 36, md: 42, lg: 50, space: 1.2 } } as const;
const HOVER = { subtle: { mix: 94, soft: 12, softHover: 18 }, medium: { mix: 88, soft: 14, softHover: 22 }, strong: { mix: 80, soft: 16, softHover: 28 } } as const;
const PRESS = { none: 1, slight: 0.97, deep: 0.94 } as const;
const MOTION = {
  off: { fast: 0, base: 0, slow: 0, ease: "ease", lift: 0, enter: 0 },
  subtle: { fast: 120, base: 180, slow: 240, ease: "cubic-bezier(.2, .8, .2, 1)", lift: 2, enter: 8 },
  lively: { fast: 160, base: 240, slow: 340, ease: "cubic-bezier(.34, 1.4, .64, 1)", lift: 4, enter: 14 },
} as const;
const TRACKING = { classic: "normal", modern: "-.01em", soft: "-.01em", bold: "-.02em" } as const;

/** [small controls, cards, raised cards] per shadow setting, for light and dark. */
function shadows(id: UiSettings["shadow"], mode: "light" | "dark"): [string, string, string] {
  const ink = mode === "light" ? "16 24 40" : "0 0 0";
  const a = (n: number) => (mode === "light" ? n : +Math.min(0.6, n * 3).toFixed(2));
  if (id === "none") return ["none", "none", `0 12px 24px -10px rgb(${ink} / ${a(0.2)})`];
  if (id === "offset") return ["2px 2px 0 var(--ui-text)", "4px 4px 0 var(--ui-text)", "6px 6px 0 var(--ui-text)"];
  if (id === "raised")
    return [`0 1px 2px rgb(${ink} / ${a(0.1)})`, `0 1px 2px rgb(${ink} / ${a(0.06)}), 0 8px 20px -6px rgb(${ink} / ${a(0.16)})`, `0 16px 32px -10px rgb(${ink} / ${a(0.28)})`];
  return [`0 1px 2px rgb(${ink} / ${a(0.08)})`, `0 1px 2px rgb(${ink} / ${a(0.06)}), 0 1px 3px rgb(${ink} / ${a(0.1)})`, `0 2px 4px rgb(${ink} / ${a(0.06)}), 0 12px 24px -8px rgb(${ink} / ${a(0.18)})`];
}

/** px → rem, e.g. 15 → ".9375rem". */
export function rem(px: number): string {
  const v = +(px / 16).toFixed(4);
  return v === 0 ? "0" : `${String(v).replace(/^0\./, ".")}rem`;
}

function rule(selector: string, lines: (string | false | null | undefined)[]): string {
  const body = lines.filter((l): l is string => typeof l === "string" && l !== "");
  return `${selector} {\n${body.map((l) => `  ${l}`).join("\n")}\n}`;
}
const heading = (title: string, ...notes: string[]) => {
  const top = `/* ${title} `.padEnd(76, "-");
  return notes.length ? `${top}\n${notes.map((n) => `   ${n}`).join("\n")} */` : `${top} */`;
};
const indent = (block: string) => block.replace(/^(?=.)/gm, "  ");

/** The settings, as one line of JSON that can't end the comment it sits in. */
export function settingsLine(s: UiSettings): string {
  // Left out when empty, so a file with every component stays as it always was.
  const { leaveOut, ...rest } = s;
  return JSON.stringify(leaveOut.length ? s : rest).replace(/\//g, "\\/");
}

/** Read the settings back out of a ui.css. null when the file has none or they can't be read. */
export function readSettings(css: string): UiSettings | null {
  if (typeof css !== "string") return null;
  const m = css.slice(0, 20_000).match(/@settings (\{[^\n]*\})/);
  if (!m) return null;
  try {
    const raw = JSON.parse(m[1]) as unknown;
    if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return null;
    return cleanSettings(raw);
  } catch {
    return null;
  }
}

/** The Google Fonts address for the theme's font, or null when it loads nothing. */
export function fontImport(s: UiSettings): string | null {
  const f = UI_FONTS[s.font];
  if (!f.google) return null;
  const weights = [...new Set([400, 500, 600, Math.min(f.max, s.headWeight)])].sort((a, b) => a - b).join(";");
  return `https://fonts.googleapis.com/css2?family=${f.google.replace(/ /g, "+")}:wght@${weights}&display=swap`;
}

const FONT_FORMAT: Record<string, string> = { woff2: "woff2", woff: "woff", ttf: "truetype", otf: "opentype" };

/**
 * @font-face rules for an uploaded font. The files sit in a fonts folder next to ui.css, and a
 * relative url() is read from where ui.css is (public/css/fonts, or resources/css/fonts with Vite).
 */
export function fontFaces(s: UiSettings): string[] {
  const cf = s.font === "custom" ? s.customFont : null;
  if (!cf) return [];
  return cf.faces.map((f) =>
    rule("@font-face", [
      `font-family: "${customFamily(cf)}";`,
      `src: url("fonts/${f.file}") format("${FONT_FORMAT[f.file.split(".").pop()!.toLowerCase()]}");`,
      `font-weight: ${f.variable ? "100 900" : f.weight};`,
      `font-style: ${f.style};`,
      "font-display: swap;",
    ]),
  );
}

/* ---------- Variables ---------- */

function colorVars(s: UiSettings, scales: Record<string, Scale>): string[] {
  const out: string[] = [];
  for (const c of colorNames(s)) {
    out.push(`--ui-${c}: ${colorHex(s, c)};`, `--ui-${c}-on: ${inkOn(colorHex(s, c))};`);
    for (const sh of SHADES) out.push(`--ui-${c}-${sh}: ${scales[c].shades[sh]};`);
  }
  return out;
}

/** The shade used for coloured text: dark enough on the light background, light enough on the dark one. */
function textShade(scale: Scale, bg: string, mode: "light" | "dark"): string {
  const order = mode === "light" ? ([700, 800, 900] as const) : ([300, 200, 100] as const);
  return order.map((sh) => scale.shades[sh]).find((hex) => contrast(hex, bg) >= 4.5) ?? scale.shades[order[2]];
}

function modeVars(s: UiSettings, m: Mode, mode: "light" | "dark", scales: Record<string, Scale>): string[] {
  const [sm, card, raised] = shadows(s.shadow, mode);
  return [
    `--ui-bg: ${m.bg};`,
    `--ui-surface: ${m.surface};`,
    `--ui-text: ${m.text};`,
    `--ui-muted: ${m.muted};`,
    `--ui-border: ${m.border};`,
    `--ui-border-strong: ${m.strong};`,
    `--ui-field: ${s.look === "soft" ? m.surface : m.bg};`,
    ...colorNames(s).map((c) => `--ui-${c}-text: ${textShade(scales[c], m.bg, mode)};`),
    `--ui-shadow-sm: ${sm};`,
    `--ui-shadow: ${card};`,
    `--ui-shadow-raised: ${raised};`,
    s.ring.color === "text" && "--ui-ring-color: var(--ui-text);",
    ...(s.charts ? chartVars(mode) : []),
  ].filter((l): l is string => !!l);
}

/**
 * Colours for charts with two or more series, always used in this order. The order keeps
 * neighbours easy to tell apart, also for colour-blind people (checked by simulation, separately
 * for the light and the dark background). A chart with one series uses --ui-primary instead.
 */
export const CHART_COLOURS = {
  light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"],
  dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"],
} as const;

function chartVars(mode: "light" | "dark"): string[] {
  return [
    ...CHART_COLOURS[mode].map((hex, i) => `--ui-chart-${i + 1}: ${hex};`),
    "--ui-chart-grid: color-mix(in srgb, var(--ui-border) 70%, var(--ui-bg));",
    "--ui-chart-axis: var(--ui-border-strong);",
  ];
}

function settingVars(s: UiSettings): string[] {
  const D = DENSITY[s.density];
  const H = HOVER[s.hover];
  const M = MOTION[s.motion];
  const stack = fontStack(s);
  return [
    `--ui-version: ${UI_VERSION};  /* the feature number of ui.css ${UI_RELEASE}, for scripts that check it: ${SITE_URL}/components/whats-new#version */`,
    "/* The theme gradient, from Theme Builder */",
    ...gradientVars(s),
    "/* Pictures for checkboxes and dropdowns */",
    `--ui-check-image: ${images(s).check};`,
    `--ui-dash-image: ${images(s).dash};`,
    `--ui-chevron-image: ${images(s).chevron};`,
    "/* Text */",
    stack && `--ui-font: ${stack};`,
    `--ui-text-base: ${rem(s.base)};`,
    `--ui-head-weight: ${s.headWeight};`,
    `--ui-tracking: ${TRACKING[s.look]};`,
    "/* Shape */",
    `--ui-radius: ${s.radius}px;`,
    `--ui-radius-card: ${Math.min(28, Math.round(s.radius * 1.5))}px;`,
    `--ui-radius-badge: ${Math.round(s.radius * 0.75)}px;`,
    `--ui-bw: ${s.border}px;`,
    `--ui-h-sm: ${rem(D.sm)};`,
    `--ui-h-md: ${rem(D.md)};`,
    `--ui-h-lg: ${rem(D.lg)};`,
    `--ui-fs-sm: ${rem(s.base * 0.8125)};`,
    `--ui-fs-md: ${rem(s.base * 0.9375)};`,
    `--ui-fs-lg: ${rem(s.base * 1.0625)};`,
    `--ui-space: ${D.space};`,
    "/* States */",
    `--ui-hover-mix: ${H.mix}%;  /* solid buttons on hover: this much colour, the rest black */`,
    `--ui-soft: ${H.soft}%;  /* soft buttons and badges: this much colour */`,
    `--ui-soft-hover: ${H.softHover}%;`,
    `--ui-ring-width: ${s.ring.width}px;  /* keyboard focus ring */`,
    `--ui-ring-gap: ${s.ring.gap}px;`,
    // "match" buttons use their own colour (set on .ui-btn); everything else falls back to the brand.
    s.ring.color !== "text" && "--ui-ring-color: var(--ui-primary);",
    `--ui-press: ${s.motion === "off" ? 1 : PRESS[s.press]};  /* buttons shrink to this when pressed */`,
    `--ui-disabled: ${s.disabled / 100};  /* opacity of disabled controls */`,
    "/* Motion. Set the three speeds to 0ms to turn it off. */",
    `--ui-fast: ${M.fast}ms;  /* hover, press, focus */`,
    `--ui-base: ${M.base}ms;  /* cards, switches */`,
    `--ui-slow: ${M.slow}ms;  /* messages arriving */`,
    `--ui-ease: ${M.ease};`,
    `--ui-lift: ${M.lift}px;  /* clickable cards rise on hover */`,
    `--ui-enter: ${M.enter}px;  /* how far messages travel in */`,
  ].filter((l): l is string => !!l);
}

/* ---------- Components ---------- */

const T = (props: string[], speed = "fast") => `transition: ${props.map((p) => `${p} var(--ui-${speed}) var(--ui-ease)`).join(",\n    ")};`;
const RING = "--ui-ring: 0 0 0 var(--ui-ring-gap) var(--ui-bg), 0 0 0 calc(var(--ui-ring-gap) + var(--ui-ring-width)) color-mix(in srgb, var(--ui-ring-color) 60%, transparent);";
const svgUrl = (svg: string) => `url("data:image/svg+xml,${svg.replace(/</g, "%3c").replace(/>/g, "%3e").replace(/#/g, "%23")}")`;

const SIZE = {
  sm: ["height: var(--ui-h-sm);", "padding: 0 calc(var(--ui-h-sm) * .38);", "font-size: var(--ui-fs-sm);"],
  md: ["height: var(--ui-h-md);", "padding: 0 calc(var(--ui-h-md) * .42);", "font-size: var(--ui-fs-md);"],
  lg: ["height: var(--ui-h-lg);", "padding: 0 calc(var(--ui-h-lg) * .46);", "font-size: var(--ui-fs-lg);"],
};

function buttons(s: UiSettings): string[] {
  return [
    heading("Button", '<button class="ui-btn">, plus a style (ui-btn-soft, -outline, -ghost, -link), a colour', "(ui-btn-danger, ui-btn-primary-700) and a size (ui-btn-sm, ui-btn-lg, md:ui-btn-lg)."),
    rule(".ui-btn", [
      "--c: var(--ui-primary);",
      "--c-on: var(--ui-primary-on);",
      "--c-text: var(--ui-primary-text);",
      s.ring.color === "match" && "--ui-ring-color: var(--c);",
      RING,
      "box-sizing: border-box;",
      "display: inline-flex;",
      "align-items: center;",
      "justify-content: center;",
      "gap: .5em;",
      ...SIZE.md,
      "margin: 0;",
      "font-family: var(--ui-font, inherit);",
      "font-weight: 600;",
      "line-height: 1;",
      "letter-spacing: normal;",
      "white-space: nowrap;",
      "text-decoration: none;",
      "vertical-align: middle;",
      "color: var(--c-on);",
      "background-color: var(--c);",
      "border: var(--ui-bw) solid transparent;",
      "border-radius: var(--ui-radius);",
      "box-shadow: var(--ui-shadow-sm);",
      "cursor: pointer;",
      "user-select: none;",
      "-webkit-tap-highlight-color: transparent;",
      T(["color", "background-color", "border-color", "box-shadow", "transform"]),
    ]),
    rule(".ui-btn:hover", ["color: var(--c-on);", "background-color: color-mix(in srgb, var(--c) var(--ui-hover-mix), #000);", "text-decoration: none;"]),
    rule(".ui-btn:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule('.ui-btn:active:not(:disabled):not([aria-disabled="true"])', ["transform: scale(var(--ui-press));"]),
    rule('.ui-btn:disabled,\n.ui-btn[aria-disabled="true"]', ["opacity: var(--ui-disabled);", "box-shadow: none;", "pointer-events: none;"]),
    rule('.ui-btn[aria-busy="true"]', ["pointer-events: none;"]),
    rule(".ui-btn > svg,\n.ui-btn > .ui-icon", ["width: 1.15em;", "height: 1.15em;", "flex: none;"]),
    "/* Styles */",
    rule(".ui-btn-soft", ["color: var(--c-text);", "background-color: color-mix(in srgb, var(--c) var(--ui-soft), transparent);", "box-shadow: none;"]),
    rule(".ui-btn-soft:hover", ["color: var(--c-text);", "background-color: color-mix(in srgb, var(--c) var(--ui-soft-hover), transparent);"]),
    rule(".ui-btn-outline", ["color: var(--c-text);", "background-color: transparent;", "border-width: max(1px, var(--ui-bw));", "border-color: color-mix(in srgb, var(--c) 55%, var(--ui-border));", "box-shadow: none;"]),
    rule(".ui-btn-outline:hover", ["color: var(--c-text);", "background-color: color-mix(in srgb, var(--c) 9%, transparent);"]),
    rule(".ui-btn-ghost", ["color: var(--c-ghost, var(--ui-text));", "background-color: transparent;", "box-shadow: none;"]),
    rule(".ui-btn-ghost:hover", ["color: var(--c-ghost, var(--ui-text));", "background-color: color-mix(in srgb, var(--c-ghost, var(--ui-text)) 8%, transparent);"]),
    rule(".ui-btn.ui-btn-link", ["height: auto;", "padding: 0;", "color: var(--c-text);", "background-color: transparent;", "box-shadow: none;", "text-decoration: underline;", "text-underline-offset: .2em;"]),
    rule(".ui-btn.ui-btn-link:hover", ["color: var(--c-text);", "background-color: transparent;", "text-decoration: underline;", "text-decoration-thickness: 2px;"]),
    "/* Sizes and shapes */",
    rule(".ui-btn-sm", SIZE.sm),
    rule(".ui-btn-md", SIZE.md),
    rule(".ui-btn-lg", SIZE.lg),
    rule(".ui-btn.ui-btn-icon", ["aspect-ratio: 1;", "width: auto;", "padding: 0;"]),
    rule(".ui-btn-block", ["display: flex;", "width: 100%;"]),
  ];
}

/** The tick, dash and select arrow, drawn in the right colours for the theme. */
function images(s: UiSettings) {
  const ink = inkOn(s.colors.primary);
  return {
    check: svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><path fill='none' stroke='${ink}' stroke-linecap='round' stroke-linejoin='round' stroke-width='2.5' d='m3.5 8.5 3 3 6-7'/></svg>`),
    dash: svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><path fill='none' stroke='${ink}' stroke-linecap='round' stroke-width='2.5' d='M4 8h8'/></svg>`),
    chevron: svgUrl("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><path fill='none' stroke='#71717a' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.75' d='m4 6 4 4 4-4'/></svg>"),
  };
}

function others(s: UiSettings): string[] {
  const { check, dash, chevron } = images(s);
  return [
    heading("Card", '<div class="ui-card">, with ui-card-title and ui-card-text. Make it a link with ui-card-link.'),
    rule(".ui-card", [
      "box-sizing: border-box;",
      "display: flex;",
      "flex-direction: column;",
      "gap: calc(.75rem * var(--ui-space));",
      "min-width: 0;",
      "padding: calc(1.25rem * var(--ui-space));",
      "color: var(--ui-text);",
      "background-color: var(--ui-bg);",
      "border: var(--ui-bw) solid var(--ui-border);",
      "border-radius: var(--ui-radius-card);",
      "box-shadow: var(--ui-shadow);",
    ]),
    rule(".ui-card-title", ["margin: 0;", "font-size: 1.125em;", "font-weight: var(--ui-head-weight);", "line-height: 1.3;", "letter-spacing: var(--ui-tracking);", "color: inherit;"]),
    rule(".ui-card-text", ["margin: 0;", "color: var(--ui-muted);"]),
    rule(".ui-card-header", ["display: flex;", "flex-wrap: wrap;", "align-items: flex-start;", "justify-content: space-between;", "gap: .5rem .75rem;"]),
    rule(".ui-card-footer", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .5rem;", "margin-top: auto;", "padding-top: calc(.25rem * var(--ui-space));"]),
    rule(".ui-card-link", [RING, "text-decoration: none;", "cursor: pointer;", T(["transform", "box-shadow", "border-color"], "base")]),
    rule(".ui-card-link:hover", ["color: var(--ui-text);", "text-decoration: none;", "transform: translateY(calc(-1 * var(--ui-lift)));", "box-shadow: var(--ui-shadow-raised);"]),
    rule(".ui-card-link:active", ["transform: translateY(0);", "transition-duration: var(--ui-fast);"]),
    rule(".ui-card-link:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),

    heading("Badge", '<span class="ui-badge">, soft by default. ui-badge-solid, ui-badge-outline, ui-badge-dot.'),
    rule(".ui-badge", [
      "--c: var(--ui-primary);",
      "--c-on: var(--ui-primary-on);",
      "--c-text: var(--ui-primary-text);",
      "box-sizing: border-box;",
      "display: inline-flex;",
      "align-items: center;",
      "gap: .35em;",
      "padding: .2em .6em;",
      "font-family: var(--ui-font, inherit);",
      "font-size: .75em;",
      "font-weight: 600;",
      "line-height: 1.25;",
      "white-space: nowrap;",
      "vertical-align: middle;",
      "color: var(--c-text);",
      "background-color: color-mix(in srgb, var(--c) var(--ui-soft), transparent);",
      "border: var(--ui-bw) solid transparent;",
      "border-radius: var(--ui-radius-badge);",
    ]),
    rule(".ui-badge-solid", ["color: var(--c-on);", "background-color: var(--c);"]),
    rule(".ui-badge-outline", ["background-color: transparent;", "border-width: max(1px, var(--ui-bw));", "border-color: color-mix(in srgb, var(--c) 55%, var(--ui-border));"]),
    rule(".ui-badge-dot::before", ['content: "";', "width: .5em;", "height: .5em;", "border-radius: 50%;", "background-color: var(--c);"]),

    heading("Alert", '<div class="ui-alert ui-alert-success" role="status">, with an icon and ui-alert-body.'),
    rule(".ui-alert", [
      "--c: var(--ui-info);",
      "--c-on: var(--ui-info-on);",
      "--c-text: var(--ui-info-text);",
      "box-sizing: border-box;",
      "display: flex;",
      "align-items: flex-start;",
      "gap: .75em;",
      "padding: calc(.875rem * var(--ui-space)) calc(1rem * var(--ui-space));",
      "font-size: calc(var(--ui-text-base) * .9375);",
      "line-height: 1.5;",
      "color: var(--ui-text);",
      "background-color: color-mix(in srgb, var(--c) 9%, var(--ui-bg));",
      "border: max(1px, var(--ui-bw)) solid color-mix(in srgb, var(--c) 30%, transparent);",
      "border-radius: var(--ui-radius);",
      "animation: ui-enter var(--ui-slow) var(--ui-ease) both;",
    ]),
    rule(".ui-alert > svg,\n.ui-alert > .ui-icon", ["flex: none;", "width: 1.25em;", "height: 1.25em;", "margin-top: .1em;", "color: var(--c-text);"]),
    rule(".ui-alert-body", ["flex: 1;", "min-width: 0;"]),
    rule(".ui-alert-title", ["margin: 0 0 .15em;", "font-weight: 600;"]),
    rule(".ui-alert-body > p", ["margin: 0;"]),

    heading("Form fields", '<div class="ui-field"> with ui-label, an input, select or textarea with ui-input,', "and ui-help or ui-error. Laravel's is-invalid class and aria-invalid both show the error state."),
    rule(".ui-field", ["display: flex;", "flex-direction: column;", "gap: .375rem;", "min-width: 0;"]),
    rule(".ui-label", ["font-size: calc(var(--ui-text-base) * .875);", "font-weight: 600;", "line-height: 1.4;", "color: var(--ui-text);"]),
    rule("legend.ui-label", ["float: none;", "width: auto;", "padding: 0;", "margin: 0 0 .25rem;"]),
    rule("fieldset.ui-field", ["min-width: 0;", "margin: 0;", "padding: 0;", "border: 0;"]),
    rule(".ui-input", [
      "--ui-field-ring: var(--ui-primary);",
      "box-sizing: border-box;",
      "display: block;",
      "width: 100%;",
      "height: var(--ui-h-md);",
      "margin: 0;",
      "padding: 0 .75em;",
      "font-family: var(--ui-font, inherit);",
      "font-size: var(--ui-text-base);",
      "line-height: 1.5;",
      "color: var(--ui-text);",
      "background-color: var(--ui-field);",
      "border: max(1px, var(--ui-bw)) solid var(--ui-border);",
      "border-radius: var(--ui-radius);",
      "box-shadow: none;",
      "appearance: none;",
      T(["border-color", "box-shadow", "background-color"]),
    ]),
    rule(".ui-input::placeholder", ["color: var(--ui-muted);", "opacity: 1;"]),
    rule(".ui-input:focus", ["outline: none;", "border-color: var(--ui-field-ring);", "background-color: var(--ui-bg);", "box-shadow: 0 0 0 calc(var(--ui-ring-width) + 1px) color-mix(in srgb, var(--ui-field-ring) 28%, transparent);"]),
    rule('.ui-input.is-invalid,\n.ui-input[aria-invalid="true"]', ["--ui-field-ring: var(--ui-danger);", "border-color: var(--ui-danger);"]),
    rule(".ui-input:disabled", ["opacity: var(--ui-disabled);", "cursor: not-allowed;"]),
    rule("textarea.ui-input", ["height: auto;", "min-height: calc(var(--ui-h-md) * 2.4);", "padding: .55em .75em;", "resize: vertical;"]),
    rule("select.ui-input", ["padding-right: 2.25em;", `background-image: ${chevron};`, "background-repeat: no-repeat;", "background-position: right .75em center;", "background-size: 1em;"]),
    rule("select.ui-input[multiple],\nselect.ui-input[size]", ["height: auto;", "padding: .5em .75em;", "background-image: none;"]),

    heading("Select menu", '<select data-ui-select class="ui-input"> and the ui.css script: a list with search, colour dots and groups.', "The <select> stays (hidden) for the form; the script draws the rest."),
    rule(".ui-select", ["position: relative;", "display: block;", "width: 100%;"]),
    rule(".ui-select [hidden]", ["display: none !important;"]),
    rule(".ui-select-native", ["position: absolute;", "inset: 0;", "width: 100%;", "height: 100%;", "opacity: 0;", "pointer-events: none;"]),
    rule(".ui-select-button", ["position: relative;", "display: flex;", "align-items: center;", "gap: .5em;", "text-align: left;", "cursor: pointer;", "padding-right: 2.25em;"]),
    // The arrow is its own box, not the button's background, so it can turn.
    rule(".ui-select-button::after", ['content: "";', "position: absolute;", "top: calc(50% - .5em);", "right: .75em;", "width: 1em;", "height: 1em;", `background: ${chevron} center / contain no-repeat;`, T(["transform"], "base")]),
    rule('.ui-select-button[aria-expanded="true"]::after', ["transform: rotate(180deg);"]),
    rule(".ui-select-value", ["flex: 1;", "min-width: 0;", "overflow: hidden;", "text-overflow: ellipsis;", "white-space: nowrap;"]),
    rule(".ui-select-value.is-placeholder", ["color: var(--ui-muted);"]),
    rule(".ui-select-dot", ["width: .625em;", "height: .625em;", "border-radius: 50%;", "flex: none;"]),
    rule(".ui-select-pop", [
      "position: absolute;",
      "z-index: 1050;",
      "top: calc(100% + .375rem);",
      "left: 0;",
      "right: 0;",
      "min-width: 12rem;",
      "padding: .25rem;",
      "font-family: var(--ui-font, inherit);",
      "color: var(--ui-text);",
      "background-color: var(--ui-bg);",
      "border: max(1px, var(--ui-bw)) solid var(--ui-border);",
      "border-radius: var(--ui-radius-card);",
      "box-shadow: var(--ui-shadow-raised);",
      "animation: ui-pop var(--ui-base) var(--ui-ease);",
    ]),
    rule(".ui-select-up .ui-select-pop", ["top: auto;", "bottom: calc(100% + .375rem);"]),
    rule(".ui-select-search", ["margin: -.25rem -.25rem .25rem;", "padding: .25rem;", "border-bottom: 1px solid var(--ui-border);"]),
    rule(".ui-select-search input", ["width: 100%;", "padding: .4em .5em;", "font: inherit;", "color: inherit;", "background: transparent;", "border: 0;", "outline: none;"]),
    rule(".ui-select-list", ["max-height: 16rem;", "overflow-y: auto;", "overscroll-behavior: contain;"]),
    rule(".ui-select-group", ["padding: .5rem .625rem .25rem;", "font-size: .75em;", "font-weight: 600;", "color: var(--ui-muted);"]),
    rule(".ui-select-option", ["display: flex;", "align-items: center;", "gap: .5em;", "padding: .45em .625em;", "border-radius: calc(var(--ui-radius) * .75);", "cursor: pointer;", "user-select: none;"]),
    rule(".ui-select-option.is-active", ["background-color: color-mix(in srgb, var(--ui-primary) 10%, transparent);"]),
    rule('.ui-select-option[aria-selected="true"]', ["font-weight: 500;"]),
    rule('.ui-select-option[aria-disabled="true"]', ["opacity: var(--ui-disabled);", "cursor: not-allowed;"]),
    rule(".ui-select-text", ["min-width: 0;", "overflow: hidden;", "text-overflow: ellipsis;", "white-space: nowrap;"]),
    rule(".ui-select-note", ["margin-left: auto;", "padding-left: .75em;", "font-size: .875em;", "color: var(--ui-muted);", "white-space: nowrap;"]),
    rule(".ui-select-check", ["width: 1em;", "height: 1em;", "margin-left: auto;", "flex: none;", "fill: none;", "stroke: var(--ui-primary-text);", "stroke-width: 2.5;", "stroke-linecap: round;", "stroke-linejoin: round;", "visibility: hidden;"]),
    rule(".ui-select-note + .ui-select-check", ["margin-left: .5em;"]),
    rule('.ui-select-option[aria-selected="true"] .ui-select-check', ["visibility: visible;"]),
    rule(".ui-select-empty", ["padding: .5rem .625rem;", "font-size: .875em;", "color: var(--ui-muted);"]),

    heading("Colour field", '<div class="ui-colour" data-ui-colour>: a swatch (<input type="color">), the code, and optional theme colours.'),
    rule(".ui-colour", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .5rem;"]),
    rule(".ui-colour > .ui-input", ["flex: 1;", "min-width: 7rem;", "max-width: 10rem;", "font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;"]),
    rule(".ui-colour-swatch", [RING, "flex: none;", "width: var(--ui-h-md);", "height: var(--ui-h-md);", "padding: 3px;", "background-color: var(--ui-field);", "border: max(1px, var(--ui-bw)) solid var(--ui-border-strong);", "border-radius: var(--ui-radius);", "cursor: pointer;", "appearance: none;"]),
    rule(".ui-colour-swatch::-webkit-color-swatch-wrapper", ["padding: 0;"]),
    rule(".ui-colour-swatch::-webkit-color-swatch", ["border: 0;", "border-radius: calc(var(--ui-radius) - 3px);"]),
    rule(".ui-colour-swatch::-moz-color-swatch", ["border: 0;", "border-radius: calc(var(--ui-radius) - 3px);"]),
    rule(".ui-colour-swatch:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule(".ui-colour-swatches", ["display: flex;", "flex-basis: 100%;", "flex-wrap: wrap;", "gap: .375rem;"]),
    rule(".ui-colour-option", [RING, "width: 1.5rem;", "height: 1.5rem;", "padding: 0;", "border: 0;", "border-radius: 50%;", "cursor: pointer;", "box-shadow: inset 0 0 0 1px rgb(0 0 0 / .12);"]),
    rule('.ui-colour-option[aria-pressed="true"]', ["box-shadow: 0 0 0 2px var(--ui-bg), 0 0 0 4px var(--ui-text);"]),
    rule(".ui-colour-option:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    heading("Date picker", '<input type="date" data-ui-date class="ui-input">, or two in <div class="ui-date-range" data-ui-date-range>,', "and the ui.css script: a calendar for one day or a range. The inputs stay (hidden) for the form."),
    rule(".ui-date", ["position: relative;", "display: block;", "width: 100%;"]),
    rule(".ui-date [hidden]", ["display: none !important;"]),
    rule(".ui-date .ui-picker-native", ["position: absolute;", "inset: 0;", "width: 100%;", "height: 100%;", "opacity: 0;", "pointer-events: none;"]),
    rule(".ui-date .ui-picker-icon", ["width: 1em;", "height: 1em;", "flex: none;", "fill: none;", "stroke: currentColor;", "stroke-width: 2;", "stroke-linecap: round;", "stroke-linejoin: round;"]),
    // Without the script, a range is two date fields side by side.
    rule(".ui-date-range:not(.ui-date)", ["display: flex;", "align-items: center;", "gap: .5rem;"]),
    rule(".ui-date-range:not(.ui-date) > .ui-input", ["flex: 1;", "min-width: 0;"]),
    rule(".ui-date-button", ["display: flex;", "align-items: center;", "gap: .5em;", "text-align: left;", "cursor: pointer;"]),
    rule(".ui-date-button > .ui-picker-icon", ["color: var(--ui-muted);"]),
    rule(".ui-date.is-open .ui-date-button", ["border-color: var(--ui-field-ring);", "box-shadow: 0 0 0 calc(var(--ui-ring-width) + 1px) color-mix(in srgb, var(--ui-field-ring) 28%, transparent);"]),
    rule(".ui-date-value", ["flex: 1;", "min-width: 0;", "overflow: hidden;", "text-overflow: ellipsis;", "white-space: nowrap;"]),
    rule(".ui-date-value.is-placeholder", ["color: var(--ui-muted);"]),
    rule(".ui-date-count", ["font-size: .875em;", "color: var(--ui-muted);", "white-space: nowrap;"]),
    rule(".ui-date-pop", [
      "position: absolute;",
      "z-index: 1050;",
      "top: calc(100% + .375rem);",
      "left: 0;",
      "width: max-content;",
      "padding: .75rem;",
      "font-family: var(--ui-font, inherit);",
      "color: var(--ui-text);",
      "background-color: var(--ui-bg);",
      "border: max(1px, var(--ui-bw)) solid var(--ui-border);",
      "border-radius: var(--ui-radius-card);",
      "box-shadow: var(--ui-shadow-raised);",
      "animation: ui-pop var(--ui-base) var(--ui-ease);",
    ]),
    rule(".ui-date-up .ui-date-pop", ["top: auto;", "bottom: calc(100% + .375rem);"]),
    rule(".ui-date-end .ui-date-pop", ["left: auto;", "right: 0;"]),
    rule(".ui-date-months", ["display: flex;", "gap: 1.25rem;"]),
    rule(".ui-date-head", ["position: relative;", "display: flex;", "align-items: center;", "justify-content: center;", "height: 2rem;", "margin-bottom: .5rem;"]),
    rule(".ui-date-title", ["font-size: .875em;", "font-weight: 600;"]),
    rule(".ui-date-nav", [RING, "position: absolute;", "top: .125rem;", "display: grid;", "place-items: center;", "width: 1.75rem;", "height: 1.75rem;", "padding: 0;", "color: var(--ui-muted);", "background: transparent;", "border: max(1px, var(--ui-bw)) solid var(--ui-border);", "border-radius: calc(var(--ui-radius) * .75);", "cursor: pointer;"]),
    rule(".ui-date-prev", ["left: 0;"]),
    rule(".ui-date-next", ["right: 0;"]),
    rule(".ui-date-nav:hover", ["color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-date-nav:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule(".ui-date-row", ["display: grid;", "grid-template-columns: repeat(7, 2.5rem);"]),
    rule(".ui-date-weekday", ["display: grid;", "place-items: center;", "height: 1.75rem;", "font-size: .75em;", "color: var(--ui-muted);"]),
    rule(".ui-date-cell", ["display: block;", "height: 2.5rem;", "margin-top: .125rem;"]),
    rule(".ui-date-cell.is-inside", ["background-color: color-mix(in srgb, var(--ui-primary) 12%, transparent);"]),
    rule(".ui-date-cell.is-start", ["background: linear-gradient(90deg, transparent 50%, color-mix(in srgb, var(--ui-primary) 12%, transparent) 50%);"]),
    rule(".ui-date-cell.is-end", ["background: linear-gradient(90deg, color-mix(in srgb, var(--ui-primary) 12%, transparent) 50%, transparent 50%);"]),
    rule(".ui-date-day", [RING, "display: grid;", "place-items: center;", "width: 2.5rem;", "height: 2.5rem;", "padding: 0;", "font: inherit;", "font-size: .875em;", "font-variant-numeric: tabular-nums;", "color: inherit;", "background: transparent;", "border: 0;", "border-radius: calc(var(--ui-radius) * .75);", "cursor: pointer;", T(["background-color", "color"])]),
    rule(".ui-date-day:hover", ["background-color: var(--ui-surface);"]),
    rule(".ui-date-day:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule('.ui-date-day[aria-current="date"]', ["font-weight: 600;", "box-shadow: inset 0 0 0 1px var(--ui-border-strong);"]),
    rule(".ui-date-day.is-outside", ["color: var(--ui-muted);"]),
    rule(".ui-date-day.is-chosen,\n.ui-date-day.is-chosen:hover", ["font-weight: 600;", "color: var(--ui-primary-on);", "background-color: var(--ui-primary);"]),
    rule(".ui-date-day:disabled", ["opacity: var(--ui-disabled);", "background: transparent;", "cursor: not-allowed;"]),
    rule(".ui-date-foot", ["display: flex;", "align-items: center;", "gap: .5rem;", "margin-top: .5rem;", "padding-top: .5rem;", "border-top: 1px solid var(--ui-border);"]),
    rule(".ui-date-note", ["flex: 1;", "min-width: 0;", "font-size: .8125em;", "color: var(--ui-muted);"]),
    rule(".ui-date-action", [RING, "padding: .3em .6em;", "font: inherit;", "font-size: .8125em;", "font-weight: 500;", "color: var(--ui-muted);", "background: transparent;", "border: 0;", "border-radius: calc(var(--ui-radius) * .75);", "cursor: pointer;"]),
    rule(".ui-date-action:hover", ["color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-date-action:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule(".ui-date-action:disabled", ["opacity: var(--ui-disabled);", "cursor: not-allowed;"]),

    heading("Time picker", '<input type="time" data-ui-time class="ui-input"> and the ui.css script: type the hour and minute, or set them', "with counters. The input stays (hidden) for the form."),
    rule(".ui-time", ["position: relative;", "display: block;", "width: 100%;"]),
    rule(".ui-time [hidden]", ["display: none !important;"]),
    rule(".ui-time .ui-picker-native", ["position: absolute;", "inset: 0;", "width: 100%;", "height: 100%;", "opacity: 0;", "pointer-events: none;"]),
    rule(".ui-time .ui-picker-icon", ["width: 1em;", "height: 1em;", "flex: none;", "fill: none;", "stroke: currentColor;", "stroke-width: 2;", "stroke-linecap: round;", "stroke-linejoin: round;"]),
    rule(".ui-time-field", ["display: flex;", "align-items: center;", "gap: .125em;", "padding-right: .25em;", "cursor: text;"]),
    rule(".ui-time-field.is-clickable", ["cursor: pointer;"]),
    rule(".ui-time-field:focus-within,\n.ui-time.is-open .ui-time-field", ["border-color: var(--ui-field-ring);", "box-shadow: 0 0 0 calc(var(--ui-ring-width) + 1px) color-mix(in srgb, var(--ui-field-ring) 28%, transparent);"]),
    rule(".ui-time-field > .ui-picker-icon", ["margin-right: .375em;", "color: var(--ui-muted);"]),
    rule(".ui-time-part", ["box-sizing: content-box;", "width: 2ch;", "height: 1.6em;", "padding: 0 .15em;", "font: inherit;", "font-variant-numeric: tabular-nums;", "text-align: center;", "color: inherit;", "background: transparent;", "border: 0;", "border-radius: calc(var(--ui-radius) * .5);", "caret-color: transparent;", "outline: none;"]),
    rule(".ui-time-part:focus", ["color: var(--ui-primary-on);", "background-color: var(--ui-primary);"]),
    rule(".ui-time-ampm", ["width: auto;", "margin-left: .25em;", "cursor: pointer;"]),
    rule(".ui-time-sep", ["color: var(--ui-muted);"]),
    rule(".ui-time-toggle", [RING, "display: grid;", "place-items: center;", "width: 2em;", "height: 2em;", "margin-left: auto;", "padding: 0;", "color: var(--ui-muted);", "background: transparent;", "border: 0;", "border-radius: calc(var(--ui-radius) * .75);", "cursor: pointer;"]),
    rule(".ui-time-toggle:hover", ["color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-time-toggle:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule(".ui-time-toggle .ui-picker-icon", [T(["transform"], "base")]),
    rule(".ui-time.is-open .ui-time-toggle .ui-picker-icon", ["transform: rotate(180deg);"]),
    rule(".ui-time-field :disabled", ["cursor: not-allowed;"]),
    rule(".ui-time-pop", [
      "position: absolute;",
      "z-index: 1050;",
      "top: calc(100% + .375rem);",
      "left: 0;",
      "width: max-content;",
      "padding: .75rem;",
      "font-family: var(--ui-font, inherit);",
      "color: var(--ui-text);",
      "background-color: var(--ui-bg);",
      "border: max(1px, var(--ui-bw)) solid var(--ui-border);",
      "border-radius: var(--ui-radius-card);",
      "box-shadow: var(--ui-shadow-raised);",
      "animation: ui-pop var(--ui-base) var(--ui-ease);",
    ]),
    rule(".ui-time-up .ui-time-pop", ["top: auto;", "bottom: calc(100% + .375rem);"]),
    rule(".ui-time-end .ui-time-pop", ["left: auto;", "right: 0;"]),
    rule(".ui-time-counters", ["display: flex;", "align-items: center;", "gap: .375rem;"]),
    rule(".ui-time-col", ["display: flex;", "flex-direction: column;", "align-items: center;", "gap: .25rem;"]),
    rule(".ui-time-step", [RING, "display: grid;", "place-items: center;", "width: 3.25rem;", "height: 1.75rem;", "padding: 0;", "color: var(--ui-muted);", "background: transparent;", "border: 0;", "border-radius: var(--ui-radius);", "cursor: pointer;", "touch-action: manipulation;"]),
    rule(".ui-time-step:hover", ["color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-time-step:active", ["transform: scale(.96);"]),
    rule(".ui-time-step:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule(".ui-time-big", ["box-sizing: border-box;", "width: 3.5rem;", "height: 3.25rem;", "padding: 0;", "font: inherit;", "font-size: 1.625em;", "font-weight: 600;", "font-variant-numeric: tabular-nums;", "text-align: center;", "color: var(--ui-text);", "background-color: var(--ui-surface);", "border: max(1px, var(--ui-bw)) solid var(--ui-border);", "border-radius: var(--ui-radius);", "caret-color: transparent;", "outline: none;"]),
    rule(".ui-time-big:focus", ["border-color: var(--ui-field-ring);", "box-shadow: 0 0 0 calc(var(--ui-ring-width) + 1px) color-mix(in srgb, var(--ui-field-ring) 28%, transparent);"]),
    rule(".ui-time-big-sep", ["padding-bottom: .125em;", "font-size: 1.5em;", "font-weight: 600;", "color: var(--ui-muted);"]),
    rule(".ui-time-halves", ["display: flex;", "flex-direction: column;", "gap: .25rem;", "margin-left: .375rem;", "padding: .25rem;", "background-color: var(--ui-surface);", "border-radius: var(--ui-radius);"]),
    rule(".ui-time-half", [RING, "width: 3rem;", "height: 2.25rem;", "padding: 0;", "font: inherit;", "font-size: .875em;", "font-weight: 500;", "color: var(--ui-muted);", "background: transparent;", "border: 0;", "border-radius: calc(var(--ui-radius) * .75);", "cursor: pointer;"]),
    rule('.ui-time-half[aria-checked="true"]', ["color: var(--ui-text);", "background-color: var(--ui-bg);", "box-shadow: 0 0 0 1px var(--ui-border);"]),
    rule(".ui-time-half:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule(".ui-time-chips", ["display: flex;", "flex-wrap: wrap;", "gap: .375rem;", "max-width: 16.5rem;", "margin-top: .625rem;"]),
    rule(".ui-time-chip", [RING, "height: 1.75rem;", "padding: 0 .625em;", "font: inherit;", "font-size: .8125em;", "font-variant-numeric: tabular-nums;", "color: var(--ui-muted);", "background-color: var(--ui-bg);", "border: 1px solid var(--ui-border);", "border-radius: 999px;", "cursor: pointer;"]),
    rule(".ui-time-chip:hover", ["color: var(--ui-text);", "border-color: var(--ui-border-strong);"]),
    rule('.ui-time-chip[aria-pressed="true"]', ["color: var(--ui-primary-on);", "background-color: var(--ui-primary);", "border-color: var(--ui-primary);"]),
    rule(".ui-time-chip:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule(".ui-time-foot", ["display: flex;", "align-items: center;", "justify-content: space-between;", "gap: .5rem;", "margin-top: .625rem;", "padding-top: .5rem;", "border-top: 1px solid var(--ui-border);"]),
    rule(".ui-time-now", [RING, "padding: .3em .6em;", "font: inherit;", "font-size: .8125em;", "font-weight: 500;", "color: var(--ui-muted);", "background: transparent;", "border: 0;", "border-radius: calc(var(--ui-radius) * .75);", "cursor: pointer;"]),
    rule(".ui-time-now:hover", ["color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-time-now:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule(".ui-time-now:disabled", ["opacity: var(--ui-disabled);", "cursor: not-allowed;"]),
    rule(".ui-time-done", [RING, "height: 1.75rem;", "padding: 0 .75em;", "font: inherit;", "font-size: .8125em;", "font-weight: 600;", "color: var(--ui-primary-on);", "background-color: var(--ui-primary);", "border: 0;", "border-radius: calc(var(--ui-radius) * .75);", "cursor: pointer;"]),
    rule(".ui-time-done:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    heading("Input group, field sizes and help text", '<div class="ui-input-group"> with ui-input-addon, ui-input-sm and -lg, and ui-help or ui-error under a field.'),
    rule(".ui-input-group", ["display: flex;", "align-items: stretch;", "width: 100%;"]),
    rule(".ui-input-group > .ui-input", ["flex: 1;", "min-width: 0;"]),
    rule(".ui-input-group > .ui-input:not(:first-child)", ["border-top-left-radius: 0;", "border-bottom-left-radius: 0;"]),
    rule(".ui-input-group > .ui-input:not(:last-child)", ["border-top-right-radius: 0;", "border-bottom-right-radius: 0;"]),
    rule(".ui-input-addon", [
      "box-sizing: border-box;",
      "display: flex;",
      "align-items: center;",
      "padding: 0 .75em;",
      "font-size: calc(var(--ui-text-base) * .9375);",
      "white-space: nowrap;",
      "color: var(--ui-muted);",
      "background-color: var(--ui-surface);",
      "border: max(1px, var(--ui-bw)) solid var(--ui-border);",
    ]),
    rule(".ui-input-addon:first-child", ["border-right: 0;", "border-radius: var(--ui-radius) 0 0 var(--ui-radius);"]),
    rule(".ui-input-addon:last-child", ["border-left: 0;", "border-radius: 0 var(--ui-radius) var(--ui-radius) 0;"]),
    rule(".ui-input-sm", ["height: var(--ui-h-sm);", "font-size: var(--ui-fs-sm);"]),
    rule(".ui-input-lg", ["height: var(--ui-h-lg);", "font-size: var(--ui-fs-lg);"]),
    rule(".ui-help,\n.ui-error", ["margin: 0;", "font-size: calc(var(--ui-text-base) * .8125);", "line-height: 1.45;"]),
    rule(".ui-help", ["color: var(--ui-muted);"]),
    rule(".ui-error", ["font-weight: 500;", "color: var(--ui-danger-text);"]),

    heading("Checkbox, radio and switch", '<label class="ui-check"><input type="checkbox"> Text</label>', '<label class="ui-switch"><input type="checkbox" role="switch"> Text</label>'),
    rule(".ui-check,\n.ui-switch", ["display: inline-flex;", "align-items: flex-start;", "gap: .6em;", "font-size: calc(var(--ui-text-base) * .9375);", "line-height: 1.5;", "color: var(--ui-text);", "cursor: pointer;"]),
    rule(".ui-switch", ["align-items: center;"]),
    rule(".ui-check input,\n.ui-switch input", [RING, "box-sizing: border-box;", "flex: none;", "margin: 0;", "appearance: none;", "cursor: pointer;", T(["background-color", "background-position", "border-color", "box-shadow"])]),
    rule(".ui-check input", [
      "width: 1.125em;",
      "height: 1.125em;",
      "margin-top: .1875em;",
      "background-color: var(--ui-bg);",
      "background-position: center;",
      "background-repeat: no-repeat;",
      "background-size: .875em;",
      "border: max(1px, var(--ui-bw)) solid var(--ui-border-strong);",
      "border-radius: min(var(--ui-radius), .3125em);",
    ]),
    rule('.ui-check input[type="radio"]', ["border-radius: 50%;"]),
    rule(".ui-check input:checked,\n.ui-check input:indeterminate", ["background-color: var(--ui-primary);", "border-color: var(--ui-primary);"]),
    rule('.ui-check input[type="checkbox"]:checked', [`background-image: ${check};`]),
    rule('.ui-check input[type="checkbox"]:indeterminate', [`background-image: ${dash};`]),
    rule('.ui-check input[type="radio"]:checked', ["background-image: radial-gradient(circle, var(--ui-primary-on) 0 30%, transparent 34%);", "background-size: 100%;"]),
    rule(".ui-check input.is-invalid,\n.ui-check input[aria-invalid=\"true\"]", ["border-color: var(--ui-danger);"]),
    rule(".ui-switch input", [
      "width: 2.25em;",
      "height: 1.25em;",
      "border: 0;",
      "border-radius: 999px;",
      "background-color: color-mix(in srgb, var(--ui-text) 20%, transparent);",
      "background-image: radial-gradient(circle closest-side, #fff 78%, transparent 84%);",
      "background-size: 1.25em 1.25em;",
      "background-position: left center;",
      "background-repeat: no-repeat;",
    ]),
    rule(".ui-switch input:checked", ["background-color: var(--ui-primary);", "background-position: right center;"]),
    rule(".ui-check input:focus-visible,\n.ui-switch input:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule(".ui-check input:disabled,\n.ui-switch input:disabled", ["opacity: var(--ui-disabled);", "cursor: not-allowed;"]),

    heading("Progress", '<div class="ui-progress" role="progressbar" aria-valuenow="80" …><div class="ui-progress-bar" style="width: 80%"></div></div>'),
    rule(".ui-progress", [
      "--c: var(--ui-primary);",
      "box-sizing: border-box;",
      "display: block;",
      "width: 100%;",
      "height: .5rem;",
      "overflow: hidden;",
      "background-color: color-mix(in srgb, var(--ui-text) 10%, transparent);",
      "border-radius: 999px;",
    ]),
    rule(".ui-progress-bar", ["display: block;", "height: 100%;", "background-color: var(--c);", "border-radius: inherit;", T(["width"], "slow")]),

    heading("Icon and spinner", 'Inline SVG icons: <svg class="ui-icon" …>. Spinner: <span class="ui-spinner" aria-hidden="true"></span>.'),
    rule(".ui-icon", ["display: inline-block;", "flex: none;", "width: 1.25em;", "height: 1.25em;", "vertical-align: -.25em;"]),
    rule(".ui-spinner", [
      "box-sizing: border-box;",
      "display: inline-block;",
      "flex: none;",
      "width: 1em;",
      "height: 1em;",
      "vertical-align: -.125em;",
      "border: .15em solid currentColor;",
      "border-right-color: transparent;",
      "border-radius: 50%;",
      "animation: ui-spin .7s linear infinite;",
    ]),
    rule(".ui-spinner-lg", ["width: 2rem;", "height: 2rem;", "border-width: .2rem;"]),
  ];
}

/**
 * Layout helpers the Blade components use, so they don't depend on which Bootstrap utilities a
 * project has (or on a template that changed them).
 */
function helpers(): string[] {
  return [
    heading("Layout helpers", "Used inside the x-pt Blade components, so they work with or without Bootstrap."),
    rule(".ui-sr-only", ["position: absolute;", "width: 1px;", "height: 1px;", "padding: 0;", "margin: -1px;", "overflow: hidden;", "clip: rect(0, 0, 0, 0);", "white-space: nowrap;", "border: 0;"]),
    rule(".ui-stack", ["display: grid;", "gap: .5rem;"]),
    rule(".ui-stack-xs", ["display: grid;", "gap: .25rem;"]),
    rule(".ui-stack-lg", ["display: grid;", "gap: 1rem;"]),
    rule(".ui-row", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .5rem;"]),
    rule(".ui-row-lg", ["display: flex;", "flex-wrap: wrap;", "gap: 1rem;"]),
    rule(".ui-spread", ["display: flex;", "justify-content: space-between;", "align-items: baseline;", "gap: .5rem;"]),
    rule(".ui-pager", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "justify-content: space-between;", "gap: .5rem;"]),
    rule(".ui-push", ["margin-left: auto;"]),
    rule(".ui-grow", ["flex: 1 1 0%;", "min-width: 0;"]),
    rule(".ui-fixed", ["flex-shrink: 0;"]),
    rule(".ui-fill", ["height: 100%;"]),
    rule(".ui-flush", ["margin: 0;"]),
    rule(".ui-main", ["box-sizing: border-box;", "display: grid;", "gap: 1rem;", "width: 100%;", "max-width: 80rem;", "margin: 0 auto;", "padding: 1.5rem 1rem;"]),
    rule(".ui-page-label", ["display: none;"]),
  ];
}

/** About how much the charts add to a ui.css (their rules and colours), without making the file twice. */
export function chartsSize(s: UiSettings): number {
  const vars = chartVars("light").join("\n").length;
  // The colours go in light and dark (and once more when dark also follows the device).
  return charts().join("\n\n").length + vars * (s.dark === "off" ? 1 : s.dark === "device" ? 3 : 2);
}

/** Charts: ui.js draws <table data-ui-chart> and data-ui-sparkline; the segmented bar and meters are CSS only. */
function charts(): string[] {
  const nth = (sel: (k: number) => string) => CHART_COLOURS.light.map((_, i) => rule(sel(i + 1), [`--c: var(--ui-chart-${i + 1});`])).join("\n");
  return [
    heading("Charts", '<figure class="ui-chart"> around a <table data-ui-chart="line|column|bar">; ui.js draws the chart above the table.'),
    rule(".ui-chart", ["display: flex;", "flex-direction: column;", "gap: calc(.625rem * var(--ui-space));", "min-width: 0;", "margin: 0;", "color: var(--ui-text);"]),
    rule(".ui-chart-title", ["display: flex;", "flex-direction: column;", "margin: 0;", "font-weight: var(--ui-head-weight);", "line-height: 1.3;", "letter-spacing: var(--ui-tracking);"]),
    rule(".ui-chart-title > small", ["font-size: .8125em;", "font-weight: 400;", "letter-spacing: normal;", "color: var(--ui-muted);"]),
    rule(".ui-chart-view", ["display: flex;", "flex-direction: column;", "gap: .5rem;", "min-width: 0;"]),
    rule(".ui-chart-head", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .5rem 1rem;"]),
    rule(".ui-chart-legend", ["display: flex;", "flex-wrap: wrap;", "gap: .25rem .875rem;", "margin: 0;", "padding: 0;", "list-style: none;", "font-size: .8125rem;", "color: var(--ui-muted);"]),
    rule(".ui-chart-legend > li", ["display: inline-flex;", "align-items: center;", "gap: .375rem;"]),
    rule(".ui-chart-key", ["flex: none;", "width: .625rem;", "height: .625rem;", "border-radius: 2px;", "background: var(--c, var(--ui-chart-1));"]),
    rule(".ui-chart-key-line", ["width: .875rem;", "height: 2px;", "border-radius: 1px;"]),
    nth((k) => `.ui-chart-legend > :nth-child(${k}) > .ui-chart-key,\n.ui-seg-list > :nth-child(${k}) > .ui-chart-key`),
    rule(".ui-chart-toggle", ["margin-left: auto;", "padding: .2rem .55rem;", "font: inherit;", "font-size: .75rem;", "line-height: 1.4;", "color: var(--ui-muted);", "background: none;", "border: 1px solid var(--ui-border);", "border-radius: var(--ui-radius);", "cursor: pointer;", T(["color", "border-color"])]),
    rule(".ui-chart-toggle:hover", ["color: var(--ui-text);", "border-color: var(--ui-border-strong);"]),
    rule(".ui-chart-toggle:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule(".ui-chart-plot", ["position: relative;", "min-width: 0;", "font-family: inherit;"]),
    rule(".ui-chart-legend[hidden],\n.ui-chart-plot[hidden]", ["display: none;"]),
    rule(".ui-chart-plot > svg", ["display: block;", "max-width: none;", "overflow: visible;", "touch-action: pan-y;"]),
    rule(".ui-chart-plot > svg:focus-visible", ["outline: var(--ui-ring-width) solid color-mix(in srgb, var(--ui-ring-color) 60%, transparent);", "outline-offset: 4px;", "border-radius: var(--ui-radius);"]),
    rule(".ui-chart-tip", ["position: absolute;", "z-index: 5;", "min-width: 7.5rem;", "max-width: 16rem;", "padding: .5rem .625rem;", "font-size: .8125rem;", "line-height: 1.35;", "color: var(--ui-text);", "background: var(--ui-bg);", "border: 1px solid var(--ui-border);", "border-radius: var(--ui-radius);", "box-shadow: var(--ui-shadow-raised);", "pointer-events: none;"]),
    rule(".ui-chart-tip[hidden]", ["display: none;"]),
    rule(".ui-chart-tip-head", ["margin-bottom: .25rem;", "color: var(--ui-muted);"]),
    rule(".ui-chart-tip-row", ["display: flex;", "align-items: center;", "gap: .4375rem;", "white-space: nowrap;"]),
    rule(".ui-chart-tip-row > b", ["font-weight: 600;", "font-variant-numeric: tabular-nums;"]),
    rule(".ui-chart-tip-row > span:last-child", ["color: var(--ui-muted);"]),
    rule(".ui-chart-tip-key", ["flex: none;", "width: .75rem;", "height: 2px;", "border-radius: 1px;", "background: var(--c);"]),
    rule(".ui-chart table", ["font-variant-numeric: tabular-nums;"]),
    "/* The table under a drawn chart: out of sight, still read by screen readers. */",
    rule(".ui-chart-sr", ["position: absolute !important;", "width: 1px !important;", "height: 1px !important;", "margin: -1px !important;", "padding: 0 !important;", "overflow: hidden !important;", "clip: rect(0, 0, 0, 0) !important;", "white-space: nowrap !important;", "border: 0 !important;"]),

    "/* Pages under a long chart: rows per page, where you are, and the page buttons. */",
    rule(".ui-chart-pages", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .5rem 1rem;", "font-size: .8125rem;", "color: var(--ui-muted);"]),
    rule(".ui-chart-pages[hidden],\n.ui-chart-pages > [hidden]", ["display: none;"]),
    rule(".ui-chart-per", ["display: flex;", "align-items: center;", "gap: .5rem;"]),
    rule(".ui-chart-per > label", ["margin: 0;", "white-space: nowrap;"]),
    rule(".ui-chart-per > .ui-select,\n.ui-chart-per > select", ["width: 5rem;"]),
    rule(".ui-chart-count", ["font-variant-numeric: tabular-nums;"]),
    rule(".ui-chart-pages > .ui-pagination", ["margin-left: auto;"]),
    rule(":where(.ui-chart-pages) button.ui-page", ["font-family: inherit;", "background-color: transparent;", "border: 0;", "cursor: pointer;"]),

    '/* The pie chart with data-design="list": a doughnut, and the names beside it (under it when narrow). */',
    rule(".ui-chart-split", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: 1.5rem;"]),
    rule(".ui-chart-donut", ["position: relative;", "flex: none;", "width: 190px;", "height: 190px;", "margin: 0 auto;"]),
    rule(".ui-chart-donut > svg", ["display: block;", "border-radius: 50%;", "touch-action: pan-y;"]),
    rule(".ui-chart-donut > svg:focus-visible", ["outline: var(--ui-ring-width) solid color-mix(in srgb, var(--ui-ring-color) 60%, transparent);", "outline-offset: 4px;"]),
    rule(".ui-chart-centre", ["position: absolute;", "inset: 0;", "display: flex;", "flex-direction: column;", "align-items: center;", "justify-content: center;", "line-height: 1.2;", "text-align: center;", "pointer-events: none;"]),
    rule(".ui-chart-centre > b", ["font-size: 1.75rem;", "font-weight: 700;", "font-variant-numeric: tabular-nums;"]),
    rule(".ui-chart-centre > span", ["max-width: 6.5rem;", "font-size: .75rem;", "color: var(--ui-muted);"]),
    rule(".ui-chart-items", ["display: flex;", "flex: 1 1 15rem;", "flex-direction: column;", "gap: .5rem;", "min-width: 0;", "margin: 0;", "padding: 0;", "list-style: none;"]),
    rule(".ui-chart-item", ["display: grid;", "grid-template-columns: auto minmax(0, 1fr) auto;", "align-items: center;", "gap: .25rem .625rem;", "padding: .625rem .875rem;", "font-size: .875rem;", "background: var(--ui-surface);", "border: 1px solid var(--ui-border);", "border-radius: var(--ui-radius);", T(["background-color", "border-color"])]),
    rule(".ui-chart-item > .ui-chart-key", ["border-radius: 50%;"]),
    rule(".ui-chart-item > b", ["font-weight: 600;", "font-variant-numeric: tabular-nums;"]),
    rule(".ui-chart-item > small", ["grid-column: 2 / -1;", "font-size: .8125rem;", "color: var(--ui-muted);"]),
    rule(".ui-chart-item.is-active", ["background: color-mix(in srgb, var(--ui-primary) 9%, var(--ui-bg));", "border-color: color-mix(in srgb, var(--ui-primary) 55%, var(--ui-border));"]),

    heading("Segmented bar", '<div class="ui-seg" role="img" aria-label="…"> with a <span style="--v: 46"><span>46%</span></span> per part.', "Parts get the chart colours in order; a share is hidden when its part is too narrow for it."),
    rule(".ui-seg", ["display: flex;", "gap: 2px;", "height: 1.75rem;"]),
    rule(".ui-seg > *", ["display: flex;", "align-items: center;", "flex: var(--v, 1) 1 0;", "min-width: 0;", "overflow: hidden;", "font-size: .75rem;", "font-weight: 600;", "line-height: 1;", "white-space: nowrap;", "color: var(--ui-chart-ink, #fff);", "background: var(--c);", "border-radius: 4px;", "container-type: inline-size;"]),
    "/* The share sits in its own span, padded there so every part's width stays exactly its share. */",
    rule(".ui-seg > * > *", ["padding: 0 .5rem;"]),
    nth((k) => `.ui-seg > :nth-child(${k})`),
    rule(".ui-seg > :nth-child(4)", ["--ui-chart-ink: #0b0b0b;"]),
    "@container (max-width: 2.75rem) {\n  .ui-seg > * > * {\n    display: none;\n  }\n}",
    rule(".ui-seg-thin", ["height: .5rem;"]),
    rule(".ui-seg-thin > *", ["font-size: 0;", "border-radius: 0;"]),
    rule(".ui-seg-thin > :first-child", ["border-radius: 999px 0 0 999px;"]),
    rule(".ui-seg-thin > :last-child", ["border-radius: 0 999px 999px 0;"]),
    rule(".ui-seg-thin > :only-child", ["border-radius: 999px;"]),
    rule(".ui-seg-list", ["display: flex;", "flex-direction: column;", "margin: 0;", "padding: 0;", "list-style: none;", "font-size: .875rem;"]),
    rule(".ui-seg-list > li", ["display: grid;", "grid-template-columns: auto minmax(0, 1fr) auto 3.5em;", "align-items: center;", "gap: .625rem;", "padding: .45rem 0;", "border-top: 1px solid var(--ui-border);"]),
    rule(".ui-seg-list > li > :nth-child(n + 3)", ["text-align: right;", "font-variant-numeric: tabular-nums;"]),
    rule(".ui-seg-list > li > :nth-child(4)", ["color: var(--ui-muted);"]),

    heading("Meter list", '<ul class="ui-meters"> with a name, a <div class="ui-meter" style="--v: 84%"><span></span></div> and a figure per row.'),
    rule(".ui-meters", ["display: flex;", "flex-direction: column;", "gap: calc(.75rem * var(--ui-space));", "margin: 0;", "padding: 0;", "list-style: none;", "font-size: .875rem;"]),
    rule(".ui-meters > li", ["display: grid;", "grid-template-columns: minmax(5rem, 10rem) minmax(0, 1fr) auto;", "align-items: center;", "gap: .375rem .875rem;"]),
    "@media (max-width: 30rem) {\n  .ui-meters > li {\n    grid-template-columns: minmax(0, 1fr) auto;\n  }\n  .ui-meters > li > .ui-meter {\n    grid-column: 1 / -1;\n    grid-row: 2;\n  }\n}",
    rule(".ui-meter", ["--c: var(--ui-primary);", "height: .5rem;", "overflow: hidden;", "background: color-mix(in srgb, var(--c) 16%, var(--ui-bg));", "border-radius: 999px;"]),
    rule(".ui-meter > span", ["display: block;", "width: var(--v, 0%);", "max-width: 100%;", "height: 100%;", "background: var(--c);", "border-radius: inherit;"]),
    rule(".ui-meter-figure", ["font-size: .8125rem;", "text-align: right;", "white-space: nowrap;", "color: var(--ui-muted);", "font-variant-numeric: tabular-nums;"]),
    rule(".ui-meter-figure > b", ["font-weight: 600;", "color: var(--ui-text);"]),

    heading("Sparkline", '<span class="ui-sparkline" data-ui-sparkline="3,5,4,8" role="img" aria-label="…"></span>; ui.js draws it.'),
    rule(".ui-sparkline", ["display: inline-block;", "flex: none;", "width: 6rem;", "height: 2rem;", "vertical-align: middle;"]),
    rule(".ui-sparkline > svg", ["display: block;"]),
    rule(".ui-sparkline-wide", ["display: block;", "width: 100%;", "height: 2.5rem;"]),
  ];
}

/**
 * The tooltip: the hint is ::after and its arrow ::before, both placed against the trigger. A hidden
 * one is display: none, so it can't make the page scroll; @starting-style gives it its way in.
 */
function tooltip(s: UiSettings): string[] {
  // A colour of your own with one of these names gets no tooltip colour class, so it can't move the tooltip.
  const TOOLTIP_WORDS = ["top", "bottom", "left", "right", "start", "end", "fade", "grow", "open"];
  const both = (selector: string) => `${selector}::before,\n${selector}::after`;
  const shown = [".ui-tooltip:hover", ".ui-tooltip:focus-within", ".ui-tooltip.ui-tooltip-open"].map(both).join(",\n");
  const transition = "opacity var(--ui-base) var(--ui-ease), translate var(--ui-base) var(--ui-ease), scale var(--ui-base) var(--ui-ease)";
  const upright = ":not(.ui-tooltip-left, .ui-tooltip-right)";
  const sideways = ":is(.ui-tooltip-left, .ui-tooltip-right)";
  return [
    heading(
      "Tooltip",
      'No JavaScript: <span class="ui-tooltip" data-tooltip="…">…</span>. Shows on hover and keyboard focus.',
      "Place it with ui-tooltip-bottom, -left or -right, and slide it along that side with -start or -end.",
      "ui-tooltip-md and -lg for bigger text, ui-tooltip-{colour} or -light, ui-tooltip-fade, -grow or -no-transition, -no-arrow, -open to keep it showing.",
      "Your own colours: --ui-tooltip-bg and --ui-tooltip-color. Also --ui-tooltip-width (16rem) and --ui-tooltip-delay (.15s).",
    ),
    rule(".ui-tooltip", ["--ui-tip-from: 0 6px;", "--ui-tip-scale: 1;", "position: relative;", "display: inline-flex;"]),
    rule(both(".ui-tooltip"), [
      "position: absolute;",
      "box-sizing: border-box;",
      "display: none;",
      "background-color: var(--ui-tooltip-bg, var(--ui-text));",
      "opacity: 0;",
      "pointer-events: none;",
      "translate: var(--ui-tip-from);",
      `transition: ${transition};`,
      // A browser that doesn't know allow-discrete keeps the line above.
      `transition: ${transition}, display var(--ui-base) allow-discrete;`,
    ]),
    rule(".ui-tooltip::after", [
      "content: attr(data-tooltip);",
      "z-index: 1070;",
      "bottom: calc(100% + 8px);",
      "left: -100rem;",
      "right: -100rem;",
      "width: max-content;",
      "max-width: var(--ui-tooltip-width, 16rem);",
      "margin-inline: auto;",
      "padding: .3rem .55rem;",
      "font-family: var(--ui-font, inherit);",
      "font-size: .75rem;",
      "font-style: normal;",
      "font-weight: 500;",
      "line-height: 1.35;",
      "letter-spacing: normal;",
      "text-transform: none;",
      "text-align: center;",
      "white-space: normal;",
      "overflow-wrap: break-word;",
      "color: var(--ui-tooltip-color, var(--ui-bg));",
      "border-radius: calc(var(--ui-radius) * .75);",
      "box-shadow: var(--ui-shadow);",
      "scale: var(--ui-tip-scale);",
      "transform-origin: bottom;",
    ]),
    "/* The arrow: a small square on its corner, half under the hint's edge. */",
    rule(".ui-tooltip::before", ['content: "";', "z-index: 1071;", "bottom: calc(100% + 4px);", "left: calc(50% - 4px);", "width: 8px;", "height: 8px;", "transform: rotate(45deg);"]),

    "/* Where it goes */",
    rule(".ui-tooltip-bottom", ["--ui-tip-from: 0 -6px;"]),
    rule(".ui-tooltip-left", ["--ui-tip-from: 6px 0;"]),
    rule(".ui-tooltip-right", ["--ui-tip-from: -6px 0;"]),
    rule(".ui-tooltip-bottom::after", ["top: calc(100% + 8px);", "bottom: auto;", "transform-origin: top;"]),
    rule(".ui-tooltip-bottom::before", ["top: calc(100% + 4px);", "bottom: auto;"]),
    rule(`.ui-tooltip${sideways}::after`, ["top: -100rem;", "bottom: -100rem;", "height: max-content;", "margin: auto 0;"]),
    rule(`.ui-tooltip${sideways}::before`, ["top: calc(50% - 4px);", "bottom: auto;"]),
    rule(".ui-tooltip-left::after", ["right: calc(100% + 8px);", "left: auto;", "transform-origin: right;"]),
    rule(".ui-tooltip-left::before", ["right: calc(100% + 4px);", "left: auto;"]),
    rule(".ui-tooltip-right::after", ["left: calc(100% + 8px);", "right: auto;", "transform-origin: left;"]),
    rule(".ui-tooltip-right::before", ["left: calc(100% + 4px);", "right: auto;"]),
    rule(`.ui-tooltip-start${upright}::after`, ["left: 0;", "right: auto;", "margin-inline: 0;"]),
    rule(`.ui-tooltip-start${upright}::before`, ["left: min(50% - 4px, .75rem);"]),
    rule(`.ui-tooltip-end${upright}::after`, ["left: auto;", "right: 0;", "margin-inline: 0;"]),
    rule(`.ui-tooltip-end${upright}::before`, ["left: auto;", "right: min(50% - 4px, .75rem);"]),
    rule(`.ui-tooltip-start${sideways}::after`, ["top: 0;", "bottom: auto;", "margin-block: 0;"]),
    rule(`.ui-tooltip-start${sideways}::before`, ["top: min(50% - 4px, .5rem);"]),
    rule(`.ui-tooltip-end${sideways}::after`, ["top: auto;", "bottom: 0;", "margin-block: 0;"]),
    rule(`.ui-tooltip-end${sideways}::before`, ["top: auto;", "bottom: min(50% - 4px, .5rem);"]),

    "/* Text size and colour */",
    rule(".ui-tooltip-md::after", ["font-size: .875rem;"]),
    rule(".ui-tooltip-lg::after", ["font-size: 1rem;", "padding: .4rem .7rem;"]),
    ...colorNames(s).filter((c) => !TOOLTIP_WORDS.includes(c)).map((c) => rule(`.ui-tooltip-${c}`, [`--ui-tooltip-bg: var(--ui-${c});`, `--ui-tooltip-color: var(--ui-${c}-on);`])),
    rule(".ui-tooltip-light", ["--ui-tooltip-bg: #fff;", `--ui-tooltip-color: ${DARK_INK};`]),
    rule(both(".ui-tooltip-light"), ["border: 1px solid rgb(0 0 0 / .16);"]),
    rule(".ui-tooltip-light::before", ["border-width: 0 1px 1px 0;"]),
    rule(".ui-tooltip-light.ui-tooltip-bottom::before", ["border-width: 1px 0 0 1px;"]),
    rule(".ui-tooltip-light.ui-tooltip-left::before", ["border-width: 1px 1px 0 0;"]),
    rule(".ui-tooltip-light.ui-tooltip-right::before", ["border-width: 0 0 1px 1px;"]),
    rule(".ui-tooltip-no-arrow::before", ["content: none;"]),

    "/* On a button with only an icon, the button is its own tooltip. A click doesn't leave it behind, and it hides while the button's menu is open. */",
    rule(
      [".ui-btn.ui-tooltip:focus:not(:focus-visible, :hover)", '.ui-btn.ui-tooltip[aria-expanded="true"]', "details[open] > summary.ui-tooltip"].map(both).join(",\n"),
      ["display: none;", "opacity: 0;"],
    ),
    "/* Inside a tooltip of your own, only yours shows. */",
    rule(both(".ui-tooltip > .ui-btn.ui-tooltip"), ["content: none;"]),

    "/* How it arrives: it slides away from the trigger unless you say otherwise. */",
    rule(".ui-tooltip-fade", ["--ui-tip-from: 0 0;"]),
    rule(".ui-tooltip-grow", ["--ui-tip-from: 0 0;", "--ui-tip-scale: .8;"]),
    rule(both(".ui-tooltip-no-transition"), ["transition: none;"]),
    rule(shown, ["display: block;", "opacity: 1;", "translate: 0 0;", "scale: 1;"]),
    "/* Pointing at it waits a moment, so passing over doesn't flash it. The keyboard doesn't wait. */",
    rule(both(".ui-tooltip:hover"), ["transition-delay: var(--ui-tooltip-delay, .15s);"]),
    rule(both(".ui-tooltip:focus-within"), ["transition-delay: 0s;"]),
    `@starting-style {\n${indent(
      [
        rule([".ui-tooltip:hover", ".ui-tooltip:focus-within"].map(both).join(",\n"), ["opacity: 0;", "translate: var(--ui-tip-from);"]),
        rule(".ui-tooltip:hover::after,\n.ui-tooltip:focus-within::after", ["scale: var(--ui-tip-scale);"]),
      ].join("\n"),
    )}\n}`,
  ];
}

/** Components built on Bootstrap's JavaScript keep their classes (.dropdown-menu, .modal …) and get a ui- skin. */
function more(s: UiSettings): string[] {
  const fs = (k: number) => `font-size: calc(var(--ui-text-base) * ${k});`;
  const line = "max(1px, var(--ui-bw))";
  return [
    heading("Button group", '<div class="ui-btn-group" role="group" aria-label="…"> around ui-btn buttons.'),
    rule(".ui-btn-group", ["display: inline-flex;", "vertical-align: middle;"]),
    rule(".ui-btn-group > .ui-btn", ["position: relative;", "border-radius: 0;"]),
    rule(".ui-btn-group > .ui-btn:first-child", ["border-radius: var(--ui-radius) 0 0 var(--ui-radius);"]),
    rule(".ui-btn-group > .ui-btn:last-child", ["border-radius: 0 var(--ui-radius) var(--ui-radius) 0;"]),
    rule(".ui-btn-group > .ui-btn + .ui-btn", [`margin-left: calc(-1 * ${line});`]),
    rule(".ui-btn-group > .ui-btn:hover,\n.ui-btn-group > .ui-btn:focus-visible", ["z-index: 1;"]),
    rule('.ui-btn-group > .ui-btn[aria-pressed="true"]', ["z-index: 1;", "color: var(--c-text);", "background-color: color-mix(in srgb, var(--c) var(--ui-soft-hover), transparent);", "border-color: var(--c);"]),

    heading("Menu", 'Bootstrap dropdowns: add ui-menu to the .dropdown-menu. Items stay .dropdown-item.'),
    rule(".dropdown-menu.ui-menu", [
      "--bs-dropdown-bg: var(--ui-bg);",
      "--bs-dropdown-color: var(--ui-text);",
      "--bs-dropdown-border-color: var(--ui-border);",
      "--bs-dropdown-border-width: var(--ui-bw);",
      "--bs-dropdown-border-radius: var(--ui-radius-card);",
      "--bs-dropdown-padding-x: .375rem;",
      "--bs-dropdown-padding-y: .375rem;",
      "--bs-dropdown-item-padding-x: .625rem;",
      "--bs-dropdown-item-padding-y: .45rem;",
      "--bs-dropdown-link-color: var(--ui-text);",
      "--bs-dropdown-link-hover-color: var(--ui-text);",
      "--bs-dropdown-link-hover-bg: var(--ui-surface);",
      "--bs-dropdown-link-active-color: var(--ui-primary-text);",
      "--bs-dropdown-link-active-bg: color-mix(in srgb, var(--ui-primary) 12%, transparent);",
      "--bs-dropdown-divider-bg: var(--ui-border);",
      "--bs-dropdown-header-color: var(--ui-muted);",
      "min-width: 12rem;",
      fs(0.9375),
      "box-shadow: var(--ui-shadow-raised);",
      "animation: ui-pop var(--ui-base) var(--ui-ease);",
    ]),
    rule(".ui-menu .dropdown-item", ["display: flex;", "align-items: center;", "gap: .55rem;", "border-radius: calc(var(--ui-radius) * .75);", "font-family: var(--ui-font, inherit);"]),
    rule(".ui-menu .dropdown-item > svg", ["width: 1.1em;", "height: 1.1em;", "flex: none;", "color: var(--ui-muted);"]),
    rule(".ui-menu .ui-menu-danger,\n.ui-menu .ui-menu-danger > svg", ["color: var(--ui-danger-text);"]),
    rule(".ui-menu .ui-menu-danger:hover", ["color: var(--ui-danger-text);", "background-color: color-mix(in srgb, var(--ui-danger) 10%, transparent);"]),
    // The button's arrow turns while its menu is open. Bootstrap's JavaScript sets aria-expanded.
    rule(".ui-btn-caret > svg:last-child", [T(["transform"], "base")]),
    rule('.ui-btn-caret[aria-expanded="true"] > svg:last-child', ["transform: rotate(180deg);"]),

    heading("Pop-up and side panel", "Bootstrap modals and offcanvas: add ui-modal or ui-panel next to .modal or .offcanvas."),
    rule(".modal.ui-modal", [
      "--bs-modal-bg: var(--ui-bg);",
      "--bs-modal-color: var(--ui-text);",
      "--bs-modal-border-color: var(--ui-border);",
      "--bs-modal-border-width: var(--ui-bw);",
      "--bs-modal-border-radius: var(--ui-radius-card);",
      "--bs-modal-inner-border-radius: var(--ui-radius-card);",
      "--bs-modal-header-border-width: 0;",
      "--bs-modal-footer-border-width: 0;",
      "--bs-modal-box-shadow: var(--ui-shadow-raised);",
      "--bs-modal-padding: 1.25rem;",
      "--bs-modal-header-padding: 1.25rem 1.25rem 0;",
      "font-family: var(--ui-font, inherit);",
    ]),
    rule(".ui-modal .modal-content", ["box-shadow: var(--ui-shadow-raised);"]),
    rule(".ui-modal .modal-footer", ["gap: .5rem;", "padding-top: 0;"]),
    rule(".ui-modal .modal-footer > *", ["margin: 0;"]),
    rule(".ui-modal-title,\n.ui-panel-title", ["margin: 0;", "font-size: 1.125rem;", "font-weight: var(--ui-head-weight);", "letter-spacing: var(--ui-tracking);"]),
    rule(".offcanvas.ui-panel", ["--bs-offcanvas-bg: var(--ui-bg);", "--bs-offcanvas-color: var(--ui-text);", "--bs-offcanvas-border-color: var(--ui-border);", "--bs-offcanvas-border-width: var(--ui-bw);", "--bs-offcanvas-width: 24rem;", "font-family: var(--ui-font, inherit);"]),
    rule(".ui-panel .offcanvas-header", [`border-bottom: ${line} solid var(--ui-border);`]),

    heading("Toast", 'A small message in the corner: <div class="ui-toasts"><div class="ui-toast" role="status">…</div></div>.'),
    rule(".ui-toasts", ["position: fixed;", "right: 1rem;", "bottom: 1rem;", "z-index: 1090;", "display: flex;", "flex-direction: column;", "gap: .5rem;", "max-width: calc(100vw - 2rem);"]),
    rule(".ui-toast", [
      "--c: var(--ui-primary);",
      "--c-text: var(--ui-primary-text);",
      "box-sizing: border-box;",
      "display: flex;",
      "align-items: flex-start;",
      "gap: .75em;",
      "width: 22rem;",
      "max-width: 100%;",
      "padding: .75rem .75rem .75rem 1rem;",
      fs(0.9375),
      "line-height: 1.45;",
      "color: var(--ui-text);",
      "background-color: var(--ui-bg);",
      "border: var(--ui-bw) solid var(--ui-border);",
      "border-radius: var(--ui-radius-card);",
      "box-shadow: var(--ui-shadow-raised);",
      "animation: ui-enter var(--ui-slow) var(--ui-ease) both;",
      T(["opacity", "transform"], "base"),
    ]),
    rule(".ui-toast > svg", ["flex: none;", "width: 1.25em;", "height: 1.25em;", "margin-top: .1em;", "color: var(--c-text);"]),
    rule(".ui-toast-body", ["flex: 1;", "min-width: 0;", "align-self: center;"]),
    rule(".ui-toast .ui-btn-ghost", ["--c-ghost: var(--ui-muted);"]),
    rule(".ui-toast.is-hiding", ["opacity: 0;", "transform: translateY(var(--ui-enter));"]),

    ...tooltip(s),

    heading("Accordion", "Sections that open and close, with Bootstrap's collapse."),
    rule(".ui-accordion", ["overflow: hidden;", "color: var(--ui-text);", "background-color: var(--ui-bg);", "border: var(--ui-bw) solid var(--ui-border);", "border-radius: var(--ui-radius-card);"]),
    rule(".ui-accordion-flush", ["background-color: transparent;", "border: 0;", "border-radius: 0;"]),
    rule(".ui-accordion-item + .ui-accordion-item", [`border-top: ${line} solid var(--ui-border);`]),
    rule(".ui-accordion-heading", ["margin: 0;", "font-size: 1em;"]),
    rule(".ui-accordion-button", [
      RING,
      "display: flex;",
      "align-items: center;",
      "justify-content: space-between;",
      "gap: 1rem;",
      "width: 100%;",
      "padding: calc(.875rem * var(--ui-space)) 1rem;",
      "font: inherit;",
      "font-weight: 600;",
      "text-align: left;",
      "color: var(--ui-text);",
      "background-color: transparent;",
      "border: 0;",
      "cursor: pointer;",
      T(["background-color"]),
    ]),
    rule(".ui-accordion-button:hover", ["background-color: var(--ui-surface);"]),
    rule(".ui-accordion-button:focus-visible", ["outline: none;", "box-shadow: inset 0 0 0 var(--ui-ring-width) color-mix(in srgb, var(--ui-ring-color) 60%, transparent);"]),
    rule(".ui-accordion-button > svg", ["flex: none;", "width: 1.1em;", "height: 1.1em;", "color: var(--ui-muted);", T(["transform"], "base")]),
    rule('.ui-accordion-button[aria-expanded="true"] > svg', ["transform: rotate(180deg);"]),
    rule(".ui-accordion-body", ["padding: 0 1rem calc(1rem * var(--ui-space));", "color: var(--ui-muted);"]),

    heading("Table", '<div class="ui-table-wrap"><table class="ui-table">…</table></div>. Scrolls sideways on small screens.'),
    rule(".ui-table-wrap", ["overflow-x: auto;", "background-color: var(--ui-bg);", "border: var(--ui-bw) solid var(--ui-border);", "border-radius: var(--ui-radius-card);"]),
    rule(".ui-table", ["width: 100%;", "margin: 0;", "border-collapse: collapse;", fs(0.9375), "color: var(--ui-text);"]),
    rule(".ui-table th", ["padding: .625rem 1rem;", "font-size: .875em;", "font-weight: 500;", "text-align: left;", "white-space: nowrap;", "color: var(--ui-muted);", "background-color: var(--ui-surface);", `border-bottom: ${line} solid var(--ui-border);`]),
    rule(".ui-table td", ["padding: calc(.75rem * var(--ui-space)) 1rem;", "vertical-align: middle;", "border-top: 1px solid var(--ui-border);"]),
    rule(".ui-table tbody tr:first-child td", ["border-top: 0;"]),
    rule(".ui-table-hover tbody tr:hover", ["background-color: color-mix(in srgb, var(--ui-text) 3%, transparent);"]),
    rule(".ui-table-striped tbody tr:nth-child(even)", ["background-color: color-mix(in srgb, var(--ui-text) 2.5%, transparent);"]),
    rule(".ui-table-sort", ["display: inline-flex;", "align-items: center;", "gap: .25rem;", "color: inherit;", "text-decoration: none;"]),
    rule(".ui-table-sort:hover", ["color: var(--ui-text);"]),
    rule(".ui-table-sort > svg", ["width: 1em;", "height: 1em;"]),
    rule(".ui-table-empty", ["padding: 2.5rem 1rem;", "text-align: center;", "color: var(--ui-muted);"]),

    heading("Pagination", "Page links under a list. x-pt.pagination builds them from ->paginate()."),
    rule(".ui-pagination", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .25rem;", "margin: 0;", "padding: 0;", "list-style: none;"]),
    rule(".ui-page", [
      RING,
      "box-sizing: border-box;",
      "display: inline-flex;",
      "align-items: center;",
      "justify-content: center;",
      "gap: .25rem;",
      "min-width: var(--ui-h-sm);",
      "height: var(--ui-h-sm);",
      "padding: 0 .55rem;",
      "font-size: var(--ui-fs-sm);",
      "font-weight: 500;",
      "color: var(--ui-text);",
      "text-decoration: none;",
      "border-radius: var(--ui-radius);",
      T(["color", "background-color"]),
    ]),
    rule(".ui-page:hover", ["color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-page:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule('.ui-page[aria-current="page"]', ["color: var(--ui-primary-on);", "background-color: var(--ui-primary);"]),
    rule('.ui-page[aria-disabled="true"]', ["opacity: var(--ui-disabled);", "pointer-events: none;"]),
    rule(".ui-page > svg", ["width: 1em;", "height: 1em;"]),
    rule(".ui-page-gap", ["color: var(--ui-muted);"]),

    heading("Breadcrumb"),
    rule(".ui-breadcrumb", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .375rem;", "margin: 0;", "padding: 0;", "list-style: none;", fs(0.875), "color: var(--ui-muted);"]),
    rule(".ui-breadcrumb li + li::before", ['content: "/";', "margin-right: .375rem;", "color: var(--ui-border-strong);"]),
    rule(".ui-breadcrumb a", ["color: var(--ui-muted);", "text-decoration: none;"]),
    rule(".ui-breadcrumb a:hover", ["color: var(--ui-text);", "text-decoration: underline;"]),
    rule('.ui-breadcrumb [aria-current="page"]', ["font-weight: 500;", "color: var(--ui-text);"]),

    heading("Tabs", '<nav class="ui-tabs"> with ui-tab links; aria-current="page" marks the open one. ui-tabs-pills for a segmented look.'),
    rule(".ui-tabs", ["display: flex;", "gap: .25rem;", "margin: 0;", "padding: 0;", "overflow-x: auto;", "list-style: none;", `border-bottom: ${line} solid var(--ui-border);`]),
    rule(".ui-tab", [
      RING,
      "display: block;",
      "padding: .55rem .875rem;",
      fs(0.9375),
      "font-weight: 500;",
      "white-space: nowrap;",
      "color: var(--ui-muted);",
      "text-decoration: none;",
      "border-bottom: 2px solid transparent;",
      `margin-bottom: calc(-1 * ${line});`,
      T(["color", "border-color", "background-color"]),
    ]),
    rule(".ui-tab:hover", ["color: var(--ui-text);"]),
    rule(".ui-tab:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);", "border-radius: var(--ui-radius);"]),
    rule('.ui-tab[aria-current="page"]', ["color: var(--ui-primary-text);", "border-bottom-color: var(--ui-primary);"]),
    rule(".ui-tabs-pills", ["display: inline-flex;", "max-width: 100%;", "padding: .25rem;", "background-color: var(--ui-surface);", "border: 0;", "border-radius: calc(var(--ui-radius) + 4px);"]),
    rule(".ui-tabs-pills .ui-tab", ["margin: 0;", "padding: .4rem .8rem;", "border: 0;", "border-radius: var(--ui-radius);"]),
    rule('.ui-tabs-pills .ui-tab[aria-current="page"]', ["color: var(--ui-text);", "background-color: var(--ui-bg);", "box-shadow: var(--ui-shadow-sm);"]),

    heading("Top bar, sidebar and nav links"),
    rule(".navbar.ui-navbar", [
      "--bs-navbar-color: var(--ui-muted);",
      "--bs-navbar-hover-color: var(--ui-text);",
      "--bs-navbar-active-color: var(--ui-text);",
      "--bs-navbar-brand-color: var(--ui-text);",
      "--bs-navbar-brand-hover-color: var(--ui-text);",
      "font-family: var(--ui-font, inherit);",
      "color: var(--ui-text);",
      "background-color: var(--ui-bg);",
      `border-bottom: ${line} solid var(--ui-border);`,
    ]),
    rule(".ui-navbar .navbar-brand", ["font-weight: var(--ui-head-weight);", "letter-spacing: var(--ui-tracking);"]),
    rule(".ui-nav-link", [
      RING,
      "display: flex;",
      "align-items: center;",
      "gap: .55rem;",
      "padding: .45rem .75rem;",
      fs(0.9375),
      "font-weight: 500;",
      "color: var(--ui-muted);",
      "text-decoration: none;",
      "border-radius: var(--ui-radius);",
      T(["color", "background-color"]),
    ]),
    rule(".ui-nav-link:hover", ["color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-nav-link:focus-visible", ["outline: none;", "box-shadow: var(--ui-ring);"]),
    rule('.ui-nav-link[aria-current="page"]', ["color: var(--ui-primary-text);", "background-color: color-mix(in srgb, var(--ui-primary) 10%, transparent);"]),
    rule(".ui-nav-link > svg", ["width: 1.1em;", "height: 1.1em;", "flex: none;"]),
    rule(".ui-sidebar", ["display: flex;", "flex-direction: column;", "gap: .125rem;", "padding: .75rem;", "background-color: var(--ui-bg);", "border: var(--ui-bw) solid var(--ui-border);", "border-radius: var(--ui-radius-card);"]),
    rule(".ui-sidebar-title", ["margin: .5rem .75rem .25rem;", "font-size: .75rem;", "font-weight: 600;", "letter-spacing: .05em;", "text-transform: uppercase;", "color: var(--ui-muted);"]),

    heading("Steps"),
    rule(".ui-steps", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .5rem;", "margin: 0;", "padding: 0;", "list-style: none;", fs(0.9375), "color: var(--ui-muted);"]),
    rule(".ui-step", ["display: flex;", "align-items: center;", "gap: .5rem;"]),
    rule(".ui-step-num", [
      "box-sizing: border-box;",
      "display: grid;",
      "place-items: center;",
      "flex: none;",
      "width: 1.75rem;",
      "height: 1.75rem;",
      "font-size: .8125rem;",
      "font-weight: 600;",
      "background-color: var(--ui-bg);",
      `border: ${line} solid var(--ui-border-strong);`,
      "border-radius: 50%;",
    ]),
    rule('.ui-step.is-done,\n.ui-step[aria-current="step"]', ["color: var(--ui-text);"]),
    rule('.ui-step[aria-current="step"]', ["font-weight: 600;"]),
    rule('.ui-step.is-done .ui-step-num,\n.ui-step[aria-current="step"] .ui-step-num', ["color: var(--ui-primary-on);", "background-color: var(--ui-primary);", "border-color: var(--ui-primary);"]),
    rule(".ui-step-line", ["flex: 1 1 1.5rem;", "min-width: 1rem;", `height: ${line};`, "background-color: var(--ui-border);"]),
    rule(".ui-step-line.is-done", ["background-color: var(--ui-primary);"]),

    heading("Page header, stat, details, list, timeline, empty state"),
    rule(".ui-page-header", ["display: flex;", "flex-wrap: wrap;", "align-items: flex-end;", "justify-content: space-between;", "gap: 1rem;", "margin-bottom: 1.5rem;"]),
    rule(".ui-page-title", ["margin: 0;", "font-size: calc(var(--ui-text-base) * 1.75);", "font-weight: var(--ui-head-weight);", "line-height: 1.2;", "letter-spacing: var(--ui-tracking);", "color: var(--ui-text);"]),
    rule(".ui-page-text", ["margin: .25rem 0 0;", "color: var(--ui-muted);"]),
    rule(".ui-page-actions", ["display: flex;", "flex-wrap: wrap;", "gap: .5rem;"]),
    rule(".ui-stat-label", ["margin: 0;", fs(0.875), "color: var(--ui-muted);"]),
    rule(".ui-stat-value", ["margin: 0;", "font-size: calc(var(--ui-text-base) * 1.75);", "font-weight: var(--ui-head-weight);", "line-height: 1.15;", "letter-spacing: var(--ui-tracking);", "font-variant-numeric: tabular-nums;"]),
    rule(".ui-stat-change", ["display: inline-flex;", "align-items: center;", "gap: .25rem;", fs(0.8125), "font-weight: 600;", "color: var(--ui-success-text);"]),
    rule(".ui-stat-change.ui-stat-down", ["color: var(--ui-danger-text);"]),
    rule(".ui-stat-change > svg", ["width: 1em;", "height: 1em;"]),
    rule(".ui-details", ["margin: 0;", fs(0.9375)]),
    rule(".ui-details-row", ["display: grid;", "gap: .125rem 1.5rem;", "padding: .625rem 0;", "border-top: 1px solid var(--ui-border);"]),
    rule(".ui-details-row:first-child", ["padding-top: 0;", "border-top: 0;"]),
    rule(".ui-details dt", ["font-weight: 400;", "color: var(--ui-muted);"]),
    rule(".ui-details dd", ["margin: 0;", "color: var(--ui-text);"]),
    rule(".ui-list", ["display: flex;", "flex-direction: column;", "margin: 0;", "padding: 0;", "overflow: hidden;", "list-style: none;", "background-color: var(--ui-bg);", "border: var(--ui-bw) solid var(--ui-border);", "border-radius: var(--ui-radius-card);"]),
    rule(".ui-list-flush", ["background-color: transparent;", "border: 0;", "border-radius: 0;"]),
    rule(".ui-list-item", ["display: flex;", "align-items: center;", "gap: .75rem;", "padding: calc(.75rem * var(--ui-space)) 1rem;", "color: var(--ui-text);", "text-decoration: none;", "border-top: 1px solid var(--ui-border);", T(["background-color"])]),
    rule(".ui-list-item:first-child", ["border-top: 0;"]),
    rule("a.ui-list-item:hover", ["color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-list-item[aria-current]", ["font-weight: 500;", "color: var(--ui-primary-text);", "background-color: color-mix(in srgb, var(--ui-primary) 9%, transparent);"]),
    rule(".ui-list-item > svg", ["width: 1.15em;", "height: 1.15em;", "flex: none;", "color: var(--ui-muted);"]),
    rule(".ui-timeline", ["margin: 0;", "padding: 0;", "list-style: none;"]),
    rule(".ui-timeline-item", ["position: relative;", "padding: 0 0 1.25rem 1.75rem;"]),
    rule(".ui-timeline-item::before", ['content: "";', "position: absolute;", "top: 1.35rem;", "bottom: .15rem;", "left: .4375rem;", "width: 2px;", "background-color: var(--ui-border);"]),
    rule(".ui-timeline-item:last-child", ["padding-bottom: 0;"]),
    rule(".ui-timeline-item:last-child::before", ["display: none;"]),
    rule(".ui-timeline-dot", ["--c: var(--ui-primary);", "box-sizing: border-box;", "position: absolute;", "top: .3rem;", "left: 0;", "width: 1rem;", "height: 1rem;", "background-color: var(--ui-bg);", "border: 3px solid var(--c);", "border-radius: 50%;"]),
    rule(".ui-timeline-head", ["display: flex;", "flex-wrap: wrap;", "justify-content: space-between;", "gap: .25rem 1rem;"]),
    rule(".ui-timeline-title", ["font-weight: 600;"]),
    rule(".ui-timeline-time,\n.ui-timeline-text", ["margin: 0;", fs(0.875), "color: var(--ui-muted);"]),
    rule(".ui-empty", ["display: flex;", "flex-direction: column;", "align-items: center;", "gap: .5rem;", "padding: 3rem 1rem;", "text-align: center;", "color: var(--ui-text);", `border: ${line} dashed var(--ui-border-strong);`, "border-radius: var(--ui-radius-card);"]),
    rule(".ui-empty-icon", ["display: grid;", "place-items: center;", "width: 3rem;", "height: 3rem;", "margin-bottom: .25rem;", "color: var(--ui-muted);", "background-color: var(--ui-surface);", "border-radius: 50%;"]),
    rule(".ui-empty-icon > svg", ["width: 1.5rem;", "height: 1.5rem;"]),
    rule(".ui-empty-title", ["margin: 0;", "font-size: 1.0625em;", "font-weight: 600;", "line-height: 1.2;"]),
    rule(".ui-empty-text", ["max-width: 38ch;", "margin: 0 0 .5rem;", "color: var(--ui-muted);"]),

    heading("Avatar", "A picture or initials: <span class=\"ui-avatar\">AR</span> or <img class=\"ui-avatar\" …>."),
    rule(".ui-avatar", [
      "--c: var(--ui-primary);",
      "--c-text: var(--ui-primary-text);",
      "box-sizing: border-box;",
      "display: inline-grid;",
      "place-items: center;",
      "flex: none;",
      "width: 2.5rem;",
      "height: 2.5rem;",
      "overflow: hidden;",
      "font-size: .875rem;",
      "font-weight: 600;",
      "vertical-align: middle;",
      "object-fit: cover;",
      "color: var(--c-text);",
      "background-color: color-mix(in srgb, var(--c) var(--ui-soft-hover), var(--ui-bg));",
      "border-radius: 50%;",
    ]),
    rule(".ui-avatar-sm", ["width: 2rem;", "height: 2rem;", "font-size: .75rem;"]),
    rule(".ui-avatar-lg", ["width: 3.5rem;", "height: 3.5rem;", "font-size: 1.125rem;"]),
    rule(".ui-avatar-group", ["display: inline-flex;"]),
    rule(".ui-avatar-group > .ui-avatar + .ui-avatar", ["margin-left: -.5rem;", "box-shadow: 0 0 0 2px var(--ui-bg);"]),

    heading("Loading placeholder", "Grey bars in the shape of the content that's coming."),
    rule(".ui-skeleton", ["display: block;", "height: .75em;", "background-color: color-mix(in srgb, var(--ui-text) 9%, transparent);", "border-radius: calc(var(--ui-radius) * .5);", "animation: ui-pulse 1.6s ease-in-out infinite;"]),
    rule(".ui-skeleton-circle", ["width: 2.5rem;", "height: 2.5rem;", "border-radius: 50%;"]),

    heading("File, range and search fields"),
    rule('.ui-input[type="file"]', ["height: auto;", "padding: 0;", "line-height: calc(var(--ui-h-md) - 2px);", "cursor: pointer;"]),
    rule('.ui-input[type="file"]::file-selector-button', [
      "height: calc(var(--ui-h-md) - 2px);",
      "margin: 0 .75rem 0 0;",
      "padding: 0 .875rem;",
      "font: inherit;",
      "font-weight: 500;",
      "color: var(--ui-text);",
      "background-color: var(--ui-surface);",
      "border: 0;",
      "border-right: 1px solid var(--ui-border);",
      "cursor: pointer;",
    ]),
    rule(".ui-file-preview", ["width: 6rem;", "height: 6rem;", "object-fit: cover;", "border: 1px solid var(--ui-border);", "border-radius: var(--ui-radius);"]),
    rule(".ui-range", ["display: block;", "width: 100%;", "margin: .5rem 0;", "accent-color: var(--ui-primary);", "cursor: pointer;"]),
    rule(".ui-range:focus-visible", ["outline: var(--ui-ring-width) solid color-mix(in srgb, var(--ui-primary) 60%, transparent);", "outline-offset: 4px;", "border-radius: 999px;"]),
    rule(".ui-search", ["display: flex;", "gap: .5rem;"]),
    rule(".ui-search-field", ["position: relative;", "flex: 1;", "min-width: 0;"]),
    rule(".ui-search-field > svg", ["position: absolute;", "top: 50%;", "left: .75em;", "width: 1.1em;", "height: 1.1em;", "color: var(--ui-muted);", "pointer-events: none;", "transform: translateY(-50%);"]),
    rule(".ui-search-field > .ui-input", ["padding-left: 2.4em;"]),

    heading("Divider and page layouts"),
    rule(".ui-divider", ["display: flex;", "align-items: center;", "gap: .75rem;", "margin: 1.5rem 0;", "font-size: .8125rem;", "color: var(--ui-muted);"]),
    rule(".ui-divider::before,\n.ui-divider::after", ['content: "";', "flex: 1;", `height: ${line};`, "background-color: var(--ui-border);"]),
    rule("hr.ui-divider", ["display: block;", `height: ${line};`, "background-color: var(--ui-border);", "border: 0;", "opacity: 1;"]),
    rule("hr.ui-divider::before,\nhr.ui-divider::after", ["content: none;"]),
    rule(".ui-shell", ["min-height: 100vh;", "font-family: var(--ui-font, inherit);", "color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-auth", ["display: grid;", "place-items: center;", "min-height: 100vh;", "padding: 2rem 1rem;", "font-family: var(--ui-font, inherit);", "color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-auth-box", ["display: grid;", "gap: 1rem;", "width: 100%;", "max-width: 26rem;"]),
    rule(".ui-auth-brand", ["font-size: 1.25rem;", "font-weight: var(--ui-head-weight);", "letter-spacing: var(--ui-tracking);", "text-align: center;", "color: var(--ui-text);", "text-decoration: none;"]),
    rule(".ui-auth-foot", ["margin: 0;", fs(0.875), "text-align: center;", "color: var(--ui-muted);"]),
  ];
}

function tones(s: UiSettings, included: ReadonlySet<string>): string[] {
  const out: string[] = [];
  // Each colour variant is written once for every component that has it. A left-out component's go with it.
  const names = (c: string, only?: string[]) => TONE_PREFIX.filter(([p, id]) => included.has(id) && (!only || only.includes(p))).map(([p]) => `.ui-${p}-${c}`);
  if (names("x").length) out.push(heading("Colours", "ui-btn-success, ui-badge-danger, ui-alert-warning … and any shade: ui-btn-primary-700."));
  for (const c of colorNames(s)) {
    if (names(c).length) out.push(rule(names(c).join(",\n"), [`--c: var(--ui-${c});`, `--c-on: var(--ui-${c}-on);`, `--c-text: var(--ui-${c}-text);`, `--c-ghost: var(--ui-${c}-text);`]));
  }
  for (const c of colorNames(s)) {
    const sc = buildScale(colorHex(s, c));
    for (const sh of SHADES) {
      const list = names(`${c}-${sh}`, ["btn", "badge", "progress"]);
      if (list.length) out.push(rule(list.join(",\n"), [`--c: var(--ui-${c}-${sh});`, `--c-on: ${inkOn(sc.shades[sh])};`, `--c-text: var(--ui-${c}-text);`, `--c-ghost: var(--ui-${c}-text);`]));
    }
  }
  out.push(heading("Text colours"), rule(".ui-text-muted", ["color: var(--ui-muted);"]));
  for (const c of colorNames(s)) out.push(rule(`.ui-text-${c}`, [`color: var(--ui-${c}-text);`]));
  return out;
}

function lookRules(s: UiSettings): string[] {
  const out: string[] = [];
  if (s.look === "bold") {
    out.push(
      heading("Look: Bold", "Thick borders in the text colour and hard offset shadows."),
      rule(".ui-btn:not(.ui-btn-ghost):not(.ui-btn-link),\n.ui-card,\n.ui-input,\n.ui-badge-outline", ["border-color: var(--ui-text);"]),
    );
    if (s.press !== "none" && s.motion !== "off") out.push(rule('.ui-btn:active:not(:disabled):not([aria-disabled="true"])', ["transform: translate(2px, 2px);", "box-shadow: none;"]));
  }
  if (s.look === "soft") {
    out.push(heading("Look: Soft", "Filled fields; the border shows when you type in them."), rule(".ui-input", ["border-color: transparent;"]), rule(".ui-input:focus", ["border-color: var(--ui-field-ring);"]));
  }
  return out;
}

function responsive(s: UiSettings): string[] {
  const out = [
    heading(
      "Screen sizes",
      `sm ${s.breakpoints.sm}px · md ${s.breakpoints.md}px · lg ${s.breakpoints.lg}px · xl ${s.breakpoints.xl}px · xxl ${s.breakpoints.xxl}px.`,
      "md:ui-btn-lg makes a button large from the md width up. Also: -sm, -md, -block and -auto.",
    ),
  ];
  for (const bp of BREAKPOINT_NAMES) {
    const p = `.${bp}\\:ui-btn`;
    const rules = [
      rule(`${p}-sm`, SIZE.sm),
      rule(`${p}-md`, SIZE.md),
      rule(`${p}-lg`, SIZE.lg),
      rule(`${p}-block`, ["display: flex;", "width: 100%;"]),
      rule(`${p}-auto`, ["display: inline-flex;", "width: auto;"]),
    ];
    // Details lists put the label next to the value from the sm width up; page links show their words.
    if (bp === "sm") rules.push(rule(".ui-details-row", ["grid-template-columns: minmax(8rem, 1fr) 2fr;"]), rule(".ui-page-label", ["display: inline;"]));
    out.push(`@media (min-width: ${s.breakpoints[bp]}px) {\n${indent(rules.join("\n"))}\n}`);
  }
  return out;
}

/* ---------- Utilities ---------- */

/** The text size scale, measured from the theme's base size. [name, size × base, line height] */
export const TEXT_SCALE: [string, number, string][] = [
  ["xs", 0.75, "1.333"],
  ["sm", 0.875, "1.43"],
  ["base", 1, "1.5"],
  ["lg", 1.125, "1.556"],
  ["xl", 1.25, "1.4"],
  ["2xl", 1.5, "1.333"],
  ["3xl", 1.875, "1.2"],
  ["4xl", 2.25, "1.111"],
  ["5xl", 3, "1"],
];
export const WEIGHTS: [string, string][] = [
  ["normal", "400"],
  ["medium", "500"],
  ["semibold", "600"],
  ["bold", "700"],
  ["head", "var(--ui-head-weight)"],
];
/** "" is the theme's own corner; card is the theme's card corner. */
export const RADII: [string, string][] = [
  ["none", "0"],
  ["sm", ".25rem"],
  ["", "var(--ui-radius)"],
  ["md", ".375rem"],
  ["lg", ".5rem"],
  ["xl", ".75rem"],
  ["2xl", "1rem"],
  ["3xl", "1.5rem"],
  ["full", "9999px"],
  ["card", "var(--ui-radius-card)"],
];
/** "" is the theme's card shadow; sm and raised are the theme's too. */
export const SHADOWS: [string, string][] = [
  ["none", "none"],
  ["sm", "var(--ui-shadow-sm)"],
  ["", "var(--ui-shadow)"],
  ["md", "0 4px 6px -1px rgb(0 0 0 / .1), 0 2px 4px -2px rgb(0 0 0 / .1)"],
  ["lg", "0 10px 15px -3px rgb(0 0 0 / .1), 0 4px 6px -4px rgb(0 0 0 / .1)"],
  ["xl", "0 20px 25px -5px rgb(0 0 0 / .1), 0 8px 10px -6px rgb(0 0 0 / .1)"],
  ["raised", "var(--ui-shadow-raised)"],
];
const SIDES: [string, string[]][] = [
  ["t", ["border-top-left-radius", "border-top-right-radius"]],
  ["b", ["border-bottom-left-radius", "border-bottom-right-radius"]],
  ["s", ["border-start-start-radius", "border-end-start-radius"]],
  ["e", ["border-start-end-radius", "border-end-end-radius"]],
];
const dash = (n: string) => (n ? `-${n}` : "");

/** Every colour utility as [class, property, value]. */
function colourUtilities(s: UiSettings): [string, string, string][] {
  const out: [string, string, string][] = [
    ["ui-bg-page", "background-color", "var(--ui-bg)"],
    ["ui-bg-surface", "background-color", "var(--ui-surface)"],
    ["ui-bg-field", "background-color", "var(--ui-field)"],
    ["ui-bg-white", "background-color", "#fff"],
    ["ui-bg-black", "background-color", "#000"],
    ["ui-bg-transparent", "background-color", "transparent"],
    ["ui-text-body", "color", "var(--ui-text)"],
    ["ui-text-white", "color", "#fff"],
    ["ui-text-black", "color", "#000"],
    ["ui-border-subtle", "border-color", "var(--ui-border)"],
    ["ui-border-strong", "border-color", "var(--ui-border-strong)"],
    ["ui-border-transparent", "border-color", "transparent"],
  ];
  for (const c of colorNames(s)) {
    out.push([`ui-bg-${c}`, "background-color", `var(--ui-${c})`]);
    for (const sh of SHADES) out.push([`ui-bg-${c}-${sh}`, "background-color", `var(--ui-${c}-${sh})`]);
    out.push([`ui-bg-${c}-soft`, "background-color", `color-mix(in srgb, var(--ui-${c}) var(--ui-soft), transparent)`]);
    for (const sh of SHADES) out.push([`ui-text-${c}-${sh}`, "color", `var(--ui-${c}-${sh})`]);
    out.push([`ui-text-on-${c}`, "color", `var(--ui-${c}-on)`]);
    out.push([`ui-border-${c}`, "border-color", `var(--ui-${c})`]);
    for (const sh of SHADES) out.push([`ui-border-${c}-${sh}`, "border-color", `var(--ui-${c}-${sh})`]);
  }
  return out;
}

/** The size-like utilities, which also get sm: to xxl: versions (except single sides): [class, declarations]. */
function sizeUtilities(s: UiSettings, forScreens = false): [string, string[]][] {
  const out: [string, string[]][] = [];
  if (s.utilities.text) {
    for (const [n, k, lh] of TEXT_SCALE) out.push([`ui-text-${n}`, [`font-size: calc(var(--ui-text-base) * ${k});`, `line-height: ${lh};`]]);
    for (const [n, w] of WEIGHTS) out.push([`ui-font-${n}`, [`font-weight: ${w};`]]);
  }
  if (s.utilities.shape) {
    for (const [n, v] of RADII) out.push([`ui-rounded${dash(n)}`, [`border-radius: ${v};`]]);
    if (!forScreens) for (const [side, props] of SIDES) for (const [n, v] of RADII) out.push([`ui-rounded-${side}${dash(n)}`, props.map((p) => `${p}: ${v};`)]);
    for (const [n, v] of SHADOWS) out.push([`ui-shadow${dash(n)}`, [`box-shadow: ${v};`]]);
    out.push(
      ["ui-border", ["border: max(1px, var(--ui-bw)) solid var(--ui-border);"]],
      ["ui-border-0", ["border-width: 0;"]],
      ["ui-border-2", ["border-width: 2px;", "border-style: solid;"]],
      ["ui-border-4", ["border-width: 4px;", "border-style: solid;"]],
    );
  }
  return out;
}

function utilities(s: UiSettings): string[] {
  const U = s.utilities;
  const out: string[] = [];
  const colours = U.colors ? colourUtilities(s) : [];
  if (colours.length) {
    out.push(heading("Utilities: colours", "ui-bg-indigo-500, ui-text-rose-700, ui-border-primary-300, ui-bg-danger-soft, ui-text-on-primary …"));
    for (const [cls, prop, val] of colours) out.push(rule(`.${cls}`, [`${prop}: ${val};`]));
  }
  const sizes = sizeUtilities(s);
  if (sizes.length) {
    out.push(heading("Utilities: text, corners and shadows", "ui-text-xl, ui-font-semibold, ui-rounded-2xl, ui-rounded-t-none, ui-shadow-lg, ui-border …"));
    for (const [cls, decls] of sizes) out.push(rule(`.${cls}`, decls));
    if (U.screens) {
      out.push(heading("Utilities by screen size", "md:ui-text-2xl applies from the md width up. Widths: the theme's screen sizes."));
      for (const bp of BREAKPOINT_NAMES) {
        out.push(`@media (min-width: ${s.breakpoints[bp]}px) {\n${indent(sizeUtilities(s, true).map(([cls, decls]) => rule(`.${bp}\\:${cls}`, decls)).join("\n"))}\n}`);
      }
    }
  }
  if (U.gradients) {
    out.push(heading("Utilities: gradients", "ui-bg-linear-to-r ui-from-primary ui-via-indigo-400 ui-to-rose-500, ui-bg-radial, ui-from-10% …"), ...gradientUtilities(s, U.screens));
  }
  if (colours.length && U.states) {
    out.push(heading("Utilities on hover and focus", "hover:ui-bg-primary-600, focus:ui-border-primary-500 …"));
    for (const [cls, prop, val] of colours) out.push(rule(`.hover\\:${cls}:hover,\n.focus\\:${cls}:focus`, [`${prop}: ${val};`]));
  }
  return out;
}

const KEYFRAMES = [
  "@keyframes ui-spin {\n  to {\n    transform: rotate(360deg);\n  }\n}",
  "@keyframes ui-enter {\n  from {\n    opacity: 0;\n    transform: translateY(var(--ui-enter));\n  }\n}",
  "@keyframes ui-pop {\n  from {\n    opacity: 0;\n    transform: translateY(-4px) scale(.98);\n  }\n}",
  "@keyframes ui-pulse {\n  50% {\n    opacity: .45;\n  }\n}",
  heading("Less motion", "People who ask their device for less motion get no movement; spinners turn slowly."),
  `@media (prefers-reduced-motion: reduce) {\n${indent(
    [rule(":root", ["--ui-fast: 0ms;", "--ui-base: 0ms;", "--ui-slow: 0ms;", "--ui-press: 1;", "--ui-lift: 0px;", "--ui-enter: 0px;"]), rule(".ui-spinner", ["animation-duration: 1.6s;"]), rule(".ui-skeleton,\n.ui-menu,\n.ui-select-pop", ["animation: none;"])].join("\n"),
  )}\n}`,
];

/** The whole ui.css. */
export function uiCss(input: UiSettings): string {
  const asked = cleanSettings(input);
  // What goes in the file: the components that weren't left out, and what those are built from.
  const included = includedComponents(asked.leaveOut);
  // The chart colours go when no chart is left.
  const s = { ...asked, charts: asked.charts && CHART_COMPONENTS.some((id) => included.has(id)) };
  const scales: Record<string, Scale> = Object.fromEntries(colorNames(s).map((c) => [c, buildScale(colorHex(s, c))]));
  const N = neutrals(s, scales.primary.shades);
  const font = fontImport(s);
  const darkNote =
    s.dark === "off"
      ? "Dark mode is left out: components stay light."
      : s.dark === "device"
        ? 'Dark inside data-bs-theme="dark", and when the device is set to dark (unless data-bs-theme="light").'
        : 'Dark inside data-bs-theme="dark" or data-theme="dark", the same switch Bootstrap uses.';
  const parts: string[] = [
    [
      `/*! ui.css · ${s.name} · version ${UI_RELEASE} · made with LocalTab Theme Builder`,
      " *  Only --ui-* variables and ui- classes, so it never changes your existing Bootstrap styles.",
      s.font === "custom" && s.customFont ? ` *  Your font: save its files in a fonts folder next to this file (${s.customFont.faces.map((f) => `fonts/${f.file}`).join(", ")}).` : "",
      ` *  Components to copy: ${SITE_URL}/components`,
      ` *  To change this theme, open ${SITE_URL}/theme-builder, choose "Open my ui.css" and drop this file in.`,
      ` *  @settings ${settingsLine(asked)}`,
      " */",
    ]
      .filter(Boolean)
      .join("\n"),
    font ? `@import url("${font}");` : "",
    ...(fontFaces(s).length ? [heading("Your font", "Uploaded in Theme Builder. Its files go in a fonts folder next to this file."), ...fontFaces(s)] : []),
    heading("Colours", "Each colour has shades 50 to 950. -on is the text colour on the solid colour."),
    rule(":root", colorVars(s, scales)),
    heading("Light and dark", darkNote),
    rule(LIGHT, modeVars(s, N.light, "light", scales)),
  ];
  if (s.dark !== "off") {
    parts.push(rule(DARK, modeVars(s, N.dark, "dark", scales)));
    if (s.dark === "device") parts.push(`@media (prefers-color-scheme: dark) {\n${indent(rule(DEVICE_DARK, modeVars(s, N.dark, "dark", scales)))}\n}`);
  }
  parts.push(heading("Text, shape, states and motion"), rule(":root", settingVars(s)), GRADIENT_SPACE);
  const pick = (blocks: string[]) => (asked.leaveOut.length ? dropSections(blocks, included) : blocks);
  const components = pick([...buttons(s), ...others(s), ...more(s), ...tableClasses(s), ...dataTableClasses(), ...(s.charts ? charts() : []), heading("Theme gradient", "ui-bg-gradient, ui-text-gradient and ui-bg-gradient-{colour}. Change it in Theme Builder's Colours step."), ...gradientShortcuts(s), ...helpers(), ...tones(s, included), ...lookRules(s), ...responsive(s)]);
  // What tables do on phones, and the DataTables look. Utilities come last, so they win over a
  // component's own look.
  components.push(...pick(tableModes()), ...(s.datatables ? dataTablesSkin() : []), ...utilities(s));
  parts.push(...components);
  parts.push(...KEYFRAMES);
  return `${parts.filter(Boolean).join("\n\n")}\n`;
}

/** The default ui.css that works with no setup. */
export const defaultUiCss = () => uiCss(DEFAULT_UI);
