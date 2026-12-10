/**
 * Settings for ui.css: the one theme file behind the `ui-` component layer.
 *
 * ui.css only defines `--ui-*` variables and `ui-` classes, so adding it to a Bootstrap page changes
 * nothing that is already there. The settings are saved inside the file (see readSettings in css.ts),
 * so a ui.css can be opened again in Theme Builder.
 */
import { COMPONENT_IDS, isComponentId } from "./parts";

export const UI_COLORS = ["primary", "secondary", "success", "danger", "warning", "info"] as const;
export type UiColor = (typeof UI_COLORS)[number];

export const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

/** Your own extra colours, on top of the built-in ones: { name: "accent", hex: "#db2777" }. */
export interface ExtraColor {
  name: string;
  hex: string;
}
export const MAX_EXTRA_COLORS = 11;

/**
 * Words ui.css already uses after --ui-, --color-ui- and the ui- colour classes (ui-btn-…, ui-text-…).
 * A colour whose name starts with one of them would clash (a test checks the list stays complete).
 */
export const RESERVED_COLOR_WORDS = [
  "auto", "b", "badge", "bar", "base", "bg", "black", "block", "body", "border", "btn", "bw", "card", "caret", "chart","check", "clip", "conic", "chevron", "close", "current",
  "dark", "dash", "default", "disabled", "dot", "ease", "edge", "enter", "fast", "field", "font", "fs", "gap", "ghost", "gradient", "group", "h", "head", "page",
  "hover", "icon", "inherit", "item", "l", "label", "lg", "lift", "light", "line", "linear", "link", "md", "min", "mix", "muted", "on", "outline", "pad",
  "press", "pressed", "pulse", "radial", "radius", "raised", "ring", "shadow", "slow", "sm", "soft", "solid", "space", "status", "strong", "subtle", "surface", "t", "text", "tint",
  "tip", "title", "tooltip", "tracking", "transparent", "version", "wash", "white", "xl", "xs", "xxl",
];
/** Endings that would clash with what every colour gets: --ui-accent-on, --ui-accent-text, --color-ui-accent-soft … */
const RESERVED_ENDINGS = ["on", "text", "hover", "soft", "line", "tint", "wash", "edge"];

/** Why a colour name can't be used, or null when it can. `others` are the names of your other extra colours. */
export function colorNameProblem(name: string, others: string[] = []): string | null {
  if (!name) return "Give the colour a name.";
  if (name.length > 20) return "Keep the name to 20 characters or fewer.";
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) return "Use lower-case letters, numbers and dashes, starting with a letter.";
  const parts = name.split("-");
  if ((UI_COLORS as readonly string[]).includes(parts[0]) || RESERVED_COLOR_WORDS.includes(parts[0])) return `“${parts[0]}” is already used by the theme. Try another name.`;
  const last = parts[parts.length - 1];
  if (parts.length > 1 && (RESERVED_ENDINGS.includes(last) || (SHADES as readonly number[]).includes(Number(last)))) return `Don't end the name with -${last}: the theme uses that for shades and text colours.`;
  if (others.includes(name)) return `You already have a colour called “${name}”.`;
  return null;
}

/** Every colour name in the theme: the built-in ones, then yours. */
export const colorNames = (s: { extraColors: ExtraColor[] }): string[] => [...UI_COLORS, ...s.extraColors.map((c) => c.name)];

/** A colour's hex by name (built-in or yours). */
export function colorHex(s: { colors: Record<UiColor, string>; extraColors: ExtraColor[] }, name: string): string {
  return (UI_COLORS as readonly string[]).includes(name) ? s.colors[name as UiColor] : (s.extraColors.find((c) => c.name === name)?.hex ?? s.colors.primary);
}

/** The settings change that gives a colour (built-in or yours) a new hex. */
export function withColor(s: { colors: Record<UiColor, string>; extraColors: ExtraColor[] }, name: string, hex: string): { colors: Record<UiColor, string>; extraColors: ExtraColor[] } {
  if ((UI_COLORS as readonly string[]).includes(name)) return { colors: { ...s.colors, [name]: hex }, extraColors: s.extraColors };
  return { colors: s.colors, extraColors: s.extraColors.map((c) => (c.name === name ? { ...c, hex } : c)) };
}
export type Shade = (typeof SHADES)[number];

/**
 * Fonts ui.css can use. `inherit` keeps the page's own font and loads nothing.
 * `google` is the Google Fonts family name; `max` is its heaviest weight there.
 */
export const UI_FONTS = {
  inherit: { label: "Your page's font", stack: null, google: null, max: 900 },
  system: { label: "System font", stack: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', google: null, max: 900 },
  geist: { label: "Geist", stack: '"Geist", ui-sans-serif, system-ui, sans-serif', google: "Geist", max: 900 },
  inter: { label: "Inter", stack: '"Inter", ui-sans-serif, system-ui, sans-serif', google: "Inter", max: 900 },
  "dm-sans": { label: "DM Sans", stack: '"DM Sans", ui-sans-serif, system-ui, sans-serif', google: "DM Sans", max: 900 },
  "plus-jakarta-sans": { label: "Plus Jakarta Sans", stack: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif', google: "Plus Jakarta Sans", max: 800 },
  "ibm-plex-sans": { label: "IBM Plex Sans", stack: '"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif', google: "IBM Plex Sans", max: 700 },
  nunito: { label: "Nunito", stack: '"Nunito", ui-sans-serif, system-ui, sans-serif', google: "Nunito", max: 900 },
  figtree: { label: "Figtree", stack: '"Figtree", ui-sans-serif, system-ui, sans-serif', google: "Figtree", max: 900 },
  /** Font files the user uploads: `customFont` says which. The stack comes from `fontStack`. */
  custom: { label: "Your own font", stack: null, google: null, max: 900 },
} as const;
export type UiFontId = keyof typeof UI_FONTS;

/** One uploaded font file. ui.css loads it from fonts/<file>, next to ui.css. */
export interface CustomFontFace {
  file: string;
  weight: number;
  style: "normal" | "italic";
  /** A variable font covers every weight (100 to 900) in one file. */
  variable: boolean;
}
export interface CustomFont {
  /** The font's own name, like "Satoshi". In CSS it's called "ui-Satoshi" (see `customFamily`). */
  family: string;
  faces: CustomFontFace[];
}

/** Font names and file names end up in CSS, so only plain characters are allowed. */
export const SAFE_FONT_FAMILY = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,59}$/;
export const SAFE_FONT_FILE = /^[A-Za-z0-9][\w.\-[\] ]{0,99}\.(woff2|woff|ttf|otf)$/i;
export const MAX_FONT_FILES = 8;

/**
 * The CSS name of an uploaded font. The ui- prefix keeps it apart from fonts the page already
 * loads: an uploaded "Inter" never replaces the page's own Inter.
 */
export const customFamily = (f: CustomFont) => `ui-${f.family}`;

/** The font stack for --ui-font, or null when components use the page's font. */
export function fontStack(s: UiSettings): string | null {
  if (s.font === "custom") return s.customFont ? `"${customFamily(s.customFont)}", ui-sans-serif, system-ui, sans-serif` : null;
  return UI_FONTS[s.font].stack;
}

/** The font's name for people: the uploaded font's own name, or the label. */
export const fontLabel = (s: UiSettings) => (s.font === "custom" && s.customFont ? s.customFont.family : UI_FONTS[s.font].label);

export type NeutralId = "gray" | "cool" | "warm" | "brand";
/**
 * When components turn dark.
 * attribute = only inside data-bs-theme="dark" or data-theme="dark" (Bootstrap's own switch), so a page
 *             that is light stays light even on a computer set to dark mode.
 * device    = also when the device is set to dark mode, unless the page says data-bs-theme="light".
 * off       = always light.
 */
export type DarkMode = "attribute" | "device" | "off";
export type LookId = "classic" | "modern" | "soft" | "bold";
export type ShadowId = "none" | "subtle" | "raised" | "offset";
export type DensityId = "compact" | "comfy" | "roomy";
export type HoverId = "subtle" | "medium" | "strong";
export type PressId = "none" | "slight" | "deep";
export type MotionId = "off" | "subtle" | "lively";
export type RingColor = "brand" | "match" | "text";
export type BreakpointPreset = "bootstrap" | "custom";

export const BREAKPOINT_NAMES = ["sm", "md", "lg", "xl", "xxl"] as const;
export type BreakpointName = (typeof BREAKPOINT_NAMES)[number];
export type Breakpoints = Record<BreakpointName, number>;

export const BREAKPOINTS: Record<Exclude<BreakpointPreset, "custom">, Breakpoints> = {
  bootstrap: { sm: 576, md: 768, lg: 992, xl: 1200, xxl: 1400 },
};

/** Tailwind's widths: files made before Tailwind was dropped (December 2026) could choose them. */
const OLD_TAILWIND: Breakpoints = { sm: 640, md: 768, lg: 1024, xl: 1280, xxl: 1536 };

export interface UiSettings {
  v: 1;
  name: string;
  colors: Record<UiColor, string>;
  /** Your own colours, up to MAX_EXTRA_COLORS. Each gets everything a built-in colour gets. */
  extraColors: ExtraColor[];
  neutral: NeutralId;
  dark: DarkMode;
  font: UiFontId;
  /** The uploaded font, when `font` is "custom". Only names: the files stay in the browser. */
  customFont: CustomFont | null;
  /** Base text size in px. */
  base: number;
  headWeight: number;
  look: LookId;
  /** Corner size of buttons and fields in px. Cards get 1.5×. */
  radius: number;
  /** Border width in px. */
  border: number;
  shadow: ShadowId;
  density: DensityId;
  breakpointPreset: BreakpointPreset;
  breakpoints: Breakpoints;
  hover: HoverId;
  ring: { width: number; color: RingColor; gap: number };
  press: PressId;
  /** Opacity of disabled controls, in %. */
  disabled: number;
  motion: MotionId;
  /** Which utility groups go in ui.css. */
  utilities: UtilityGroups;
  /** The chart styles and the chart colours. Off leaves them out to keep the file small. */
  charts: boolean;
  /** DataTables (the jQuery plugin) in the theme's look, inside .ui-datatables. */
  datatables: boolean;
  /** Components left out of the file (their ids, see parts.ts). Anything they are built from stays. */
  leaveOut: string[];
  /** The theme gradient (ui-bg-gradient, ui-text-gradient): colours by name, like "primary" or "primary-800". */
  gradient: GradientSetting;
}

export interface GradientSetting {
  from: string;
  /** A colour in the middle, or "" for none. */
  via: string;
  to: string;
  /** Degrees: 0 goes up, 90 to the right, 135 to the bottom right. */
  angle: number;
}
export const GRADIENT_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;
export const DEFAULT_GRADIENT: GradientSetting = { from: "primary", via: "", to: "primary-800", angle: 135 };

/** "primary", "primary-800" or "accent-300": a theme colour, optionally with a shade. */
export function isColourRef(ref: string, s: { extraColors: ExtraColor[] }): boolean {
  const m = /^([a-z][a-z0-9-]*?)(?:-(\d{2,3}))?$/.exec(ref);
  return !!m && colorNames(s).includes(m[1]) && (!m[2] || (SHADES as readonly number[]).includes(Number(m[2])));
}

function cleanGradient(v: unknown, s: { extraColors: ExtraColor[] }): GradientSetting {
  const o = obj(v);
  const d = DEFAULT_GRADIENT;
  const ref = (x: unknown, fallback: string) => (typeof x === "string" && isColourRef(x, s) ? x : fallback);
  return {
    from: ref(o.from, d.from),
    via: o.via === "" || o.via === undefined ? "" : ref(o.via, ""),
    to: ref(o.to, d.to),
    angle: (GRADIENT_ANGLES as readonly number[]).includes(o.angle as number) ? (o.angle as number) : d.angle,
  };
}

/** The utility classes, by group (see utilities.ts). */
export const UTILITY_GROUPS = ["colors", "text", "shape", "screens", "states", "gradients"] as const;
export type UtilityGroup = (typeof UTILITY_GROUPS)[number];
export type UtilityGroups = Record<UtilityGroup, boolean>;
export const ALL_UTILITIES: UtilityGroups = { colors: true, text: true, shape: true, screens: true, states: true, gradients: true };

/** The corner, border, shadow, spacing and heading settings each look starts from. */
export const LOOKS: Record<LookId, { label: string; radius: number; border: number; shadow: ShadowId; density: DensityId; headWeight: number }> = {
  classic: { label: "Classic", radius: 6, border: 1, shadow: "none", density: "comfy", headWeight: 600 },
  modern: { label: "Modern", radius: 8, border: 1, shadow: "subtle", density: "comfy", headWeight: 600 },
  soft: { label: "Soft", radius: 14, border: 0, shadow: "raised", density: "roomy", headWeight: 600 },
  bold: { label: "Bold", radius: 4, border: 2, shadow: "offset", density: "comfy", headWeight: 800 },
};

/** The default ui.css: what people get without opening Theme Builder. It loads no font. */
export const DEFAULT_UI: UiSettings = {
  v: 1,
  name: "Default",
  colors: { primary: "#4f46e5", secondary: "#64748b", success: "#16a34a", danger: "#dc2626", warning: "#d97706", info: "#0891b2" },
  extraColors: [],
  neutral: "gray",
  dark: "attribute",
  font: "inherit",
  customFont: null,
  base: 16,
  headWeight: 600,
  look: "modern",
  radius: 8,
  border: 1,
  shadow: "subtle",
  density: "comfy",
  breakpointPreset: "bootstrap",
  breakpoints: { ...BREAKPOINTS.bootstrap },
  hover: "medium",
  ring: { width: 2, color: "brand", gap: 2 },
  press: "slight",
  disabled: 55,
  motion: "subtle",
  utilities: { ...ALL_UTILITIES },
  charts: true,
  datatables: true,
  leaveOut: [],
  gradient: { ...DEFAULT_GRADIENT },
};

const HEX = /^#[0-9a-f]{6}$/i;
const int = (v: unknown, min: number, max: number, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : fallback);
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : fallback);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** A theme name that is safe inside a CSS comment: one line, no comment end, at most 60 characters. */
export function cleanName(v: unknown): string {
  if (typeof v !== "string") return "My theme";
  let s = v.replace(/[\u0000-\u001f\u007f]+/g, " ");
  // Repeat: removing one "*/" can join "*" and "/" around it into a new one ("**//").
  while (s.includes("*/")) s = s.replace(/\*\//g, "");
  s = s.replace(/\s+/g, " ").trim().slice(0, 60).trim();
  return s || "My theme";
}

/** Custom breakpoints must be whole pixels, between 200 and 4000, each wider than the last. */
function cleanBreakpoints(v: unknown, fallback: Breakpoints): Breakpoints {
  const o = obj(v);
  const out = {} as Breakpoints;
  let last = 0;
  for (const k of BREAKPOINT_NAMES) {
    const n = o[k];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 200 || n > 4000 || n <= last) return { ...fallback };
    out[k] = n;
    last = n;
  }
  return out;
}

/** An uploaded font's names, checked; null when anything is off. */
export function cleanCustomFont(input: unknown): CustomFont | null {
  const o = obj(input);
  if (typeof o.family !== "string" || !SAFE_FONT_FAMILY.test(o.family.trim())) return null;
  const faces: CustomFontFace[] = [];
  for (const raw of Array.isArray(o.faces) ? o.faces.slice(0, 50) : []) {
    if (faces.length >= MAX_FONT_FILES) break;
    const f = obj(raw);
    if (typeof f.file !== "string" || !SAFE_FONT_FILE.test(f.file) || faces.some((x) => x.file === f.file)) continue;
    faces.push({ file: f.file, weight: Math.round(int(f.weight, 100, 900, 400) / 100) * 100, style: f.style === "italic" ? "italic" : "normal", variable: f.variable === true });
  }
  return faces.length ? { family: o.family.trim(), faces } : null;
}

function cleanFont(font: unknown, custom: unknown, fallback: UiFontId): { font: UiFontId; customFont: CustomFont | null } {
  const customFont = cleanCustomFont(custom);
  const id = oneOf(font, Object.keys(UI_FONTS) as UiFontId[], fallback);
  // "Your own font" without its names falls back; the names are kept for later otherwise.
  return { font: id === "custom" && !customFont ? fallback : id, customFont };
}

function cleanExtraColors(list: unknown): ExtraColor[] {
  if (!Array.isArray(list)) return [];
  const out: ExtraColor[] = [];
  for (const item of list) {
    if (out.length >= MAX_EXTRA_COLORS) break;
    const o = obj(item);
    const name = typeof o.name === "string" ? o.name.trim().toLowerCase() : "";
    if (typeof o.hex !== "string" || !HEX.test(o.hex)) continue;
    if (colorNameProblem(name, out.map((c) => c.name))) continue;
    out.push({ name, hex: o.hex.toLowerCase() });
  }
  return out;
}

/**
 * Settings with every value checked. Saved and opened files can be edited by hand, and every
 * value ends up in CSS, so anything unexpected falls back to the default.
 */
/** A file made before utilities (or with a missing group) gets them: updating a ui.css adds the new things. */
function cleanUtilities(v: unknown): UtilityGroups {
  const o = obj(v);
  return Object.fromEntries(UTILITY_GROUPS.map((k) => [k, o[k] !== false])) as UtilityGroups;
}

/** Only known component ids, once each, in the library's order. */
function cleanLeaveOut(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const left = new Set(v.filter(isComponentId));
  return COMPONENT_IDS.filter((id) => left.has(id));
}

export function cleanSettings(input: unknown): UiSettings {
  const o = obj(input);
  const d = DEFAULT_UI;
  const c = obj(o.colors);
  const colors = {} as Record<UiColor, string>;
  for (const k of UI_COLORS) colors[k] = typeof c[k] === "string" && HEX.test(c[k] as string) ? (c[k] as string).toLowerCase() : d.colors[k];
  // An old "Match Tailwind" file keeps its widths, as custom ones.
  const oldTailwind = o.breakpointPreset === "tailwind";
  const breakpointPreset = oldTailwind ? "custom" : oneOf(o.breakpointPreset, ["bootstrap", "custom"] as const, d.breakpointPreset);
  const breakpoints = oldTailwind ? { ...OLD_TAILWIND } : breakpointPreset === "custom" ? cleanBreakpoints(o.breakpoints, BREAKPOINTS.bootstrap) : { ...BREAKPOINTS.bootstrap };
  const ring = obj(o.ring);
  return {
    v: 1,
    name: cleanName(o.name ?? d.name),
    colors,
    extraColors: cleanExtraColors(o.extraColors),
    neutral: oneOf(o.neutral, ["gray", "cool", "warm", "brand"] as const, d.neutral),
    dark: oneOf(o.dark, ["attribute", "device", "off"] as const, d.dark),
    ...cleanFont(o.font, o.customFont, d.font),
    base: int(o.base, 12, 20, d.base),
    headWeight: int(o.headWeight, 400, 900, d.headWeight),
    look: oneOf(o.look, ["classic", "modern", "soft", "bold"] as const, d.look),
    radius: int(o.radius, 0, 24, d.radius),
    border: int(o.border, 0, 3, d.border),
    shadow: oneOf(o.shadow, ["none", "subtle", "raised", "offset"] as const, d.shadow),
    density: oneOf(o.density, ["compact", "comfy", "roomy"] as const, d.density),
    breakpointPreset,
    breakpoints,
    hover: oneOf(o.hover, ["subtle", "medium", "strong"] as const, d.hover),
    ring: { width: int(ring.width, 1, 4, d.ring.width), color: oneOf(ring.color, ["brand", "match", "text"] as const, d.ring.color), gap: int(ring.gap, 0, 4, d.ring.gap) },
    press: oneOf(o.press, ["none", "slight", "deep"] as const, d.press),
    disabled: int(o.disabled, 30, 80, d.disabled),
    motion: oneOf(o.motion, ["off", "subtle", "lively"] as const, d.motion),
    utilities: cleanUtilities(o.utilities),
    // Files from before charts get them, like the utilities.
    charts: o.charts !== false,
    datatables: o.datatables !== false,
    leaveOut: cleanLeaveOut(o.leaveOut),
    gradient: cleanGradient(o.gradient, { extraColors: cleanExtraColors(o.extraColors) }),
  };
}

/** Apply a look: its corners, borders, shadows, spacing and heading weight. */
export function withLook(s: UiSettings, look: LookId): UiSettings {
  const L = LOOKS[look];
  return { ...s, look, radius: L.radius, border: L.border, shadow: L.shadow, density: L.density, headWeight: L.headWeight };
}
