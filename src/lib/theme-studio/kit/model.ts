import { FONTS, NEUTRALS, contrast, toHex, type FontId, type NeutralId, type ThemeInput } from "../palette";
import type { TemplateInfo } from "./template";

/** Bootstrap 5.3's own colours. Index 0 (primary) is replaced by the theme's brand colour. */
export const BOOTSTRAP_COLORS: Record<string, string> = {
  primary: "#0d6efd",
  secondary: "#6c757d",
  success: "#198754",
  info: "#0dcaf0",
  warning: "#ffc107",
  danger: "#dc3545",
  light: "#f8f9fa",
  dark: "#212529",
};

/** A template CSS path inside public/: folders and a .css file, no "..", no leading slash. It ends up in zip paths and Blade. */
export const TPL_PATH = /^(?!.*\.\.)[\w.-]+(\/[\w.-]+)*\.css$/i;

export interface PaletteColor {
  name: string;
  hex: string;
  /** The colour to go back to with Reset (Bootstrap's or the template's). null = nothing to reset to. */
  def: string | null;
  /** Added by the user. */
  custom?: boolean;
}

export type Project = "vite" | "cdn" | "html" | "other";
export type Preset = "sharp" | "soft" | "rounded" | "pill" | "custom";
export type ShadowId = "none" | "subtle" | "strong" | "template";
export type DensityId = "compact" | "default" | "comfortable" | "template";
export type FontSource = "builtin" | "upload" | "template";
export type LookId = "classic" | "modern" | "soft" | "bold";
export type MotionId = "off" | "subtle" | "lively";

export interface FontFaceMeta {
  file: string;
  weight: number;
  style: "normal" | "italic";
}
export interface CustomFontMeta {
  family: string;
  faces: FontFaceMeta[];
}

export interface KitSettings {
  /** Plain Bootstrap, or a Bootstrap template whose CSS the user loaded. */
  base: "plain" | "template";
  project: Project;
  /** Every theme colour. Index 0 is primary and always matches ThemeInput.brand. */
  palette: PaletteColor[];
  preset: Preset;
  /** Corner size in px when perPart is off. */
  radius: number;
  perPart: boolean;
  parts: { button: number; input: number; card: number; badge: number };
  pills: { button: boolean; badge: boolean };
  border: number | "template";
  /** null = keep the template's card border. */
  cardOutline: boolean | null;
  shadow: ShadowId;
  density: DensityId;
  fontSource: FontSource;
  customFont: CustomFontMeta | null;
  /** Base text size in px. */
  size: number;
  weight: number;
  fixText: boolean;
  /** How the theme looks beyond colours: borders, shadows, focus, headings. */
  look: LookId;
  /** How much things move: speeds, press, lift, arriving messages. */
  motion: MotionId;
  motionPress: boolean;
  motionLift: boolean;
  motionAnimate: boolean;
  /** The template's CSS file, relative to public/. */
  tplPath: string;
  /** What we read from the template's CSS (the CSS itself is not stored). */
  tpl: TemplateInfo | null;
}

export interface StudioTheme extends ThemeInput {
  kit: KitSettings;
}

export const PRESETS: Record<Exclude<Preset, "custom">, number> = { sharp: 0, soft: 4, rounded: 8, pill: 10 };

export const DENSITY = {
  compact: { by: 4, bx: 10, iy: 4, ix: 10, cy: 12, cx: 14 },
  default: { by: 6, bx: 14, iy: 7, ix: 12, cy: 16, cx: 18 },
  comfortable: { by: 9, bx: 18, iy: 10, ix: 14, cy: 22, cx: 24 },
} as const;

export const SHADOWS = {
  none: ["none", "none"],
  subtle: ["0 1px 2px rgba(16, 24, 40, .06), 0 1px 3px rgba(16, 24, 40, .10)", "0 12px 32px -8px rgba(16, 24, 40, .22)"],
  strong: ["0 10px 24px -8px rgba(16, 24, 40, .20), 0 4px 8px -4px rgba(16, 24, 40, .10)", "0 24px 48px -12px rgba(16, 24, 40, .35)"],
} as const;

export const LOOKS: Record<LookId, { label: string; desc: string }> = {
  classic: { label: "Classic", desc: "Bootstrap as it comes: grey borders, no shadows, flat buttons. Only your colours change." },
  modern: { label: "Modern", desc: "Crisp, like shadcn/ui: faint tinted borders, soft layered shadows, a thin focus ring and tighter headings." },
  soft: { label: "Soft", desc: "Friendly and calm: rounder corners, borderless cards, filled fields and shadows tinted with your colour." },
  bold: { label: "Bold", desc: "Loud and graphic: thick dark borders, hard offset shadows and heavy headings." },
};

export const MOTIONS: Record<MotionId, { label: string; desc: string; fast: number; base: number; slow: number; press: number; lift: number; enter: number; ease: string }> = {
  off: { label: "Off", desc: "No animation at all, not even Bootstrap's own fades.", fast: 0, base: 0, slow: 0, press: 1, lift: 0, enter: 0, ease: "ease" },
  subtle: { label: "Subtle", desc: "Quick and quiet. Best for admin apps people use all day.", fast: 120, base: 180, slow: 240, press: 0.97, lift: 2, enter: 8, ease: "cubic-bezier(.2, .8, .2, 1)" },
  lively: { label: "Lively", desc: "Springier, with a little overshoot. Suits shops and customer-facing pages.", fast: 160, base: 240, slow: 340, press: 0.95, lift: 4, enter: 14, ease: "cubic-bezier(.34, 1.4, .64, 1)" },
};

export const plainPalette = (brand: string): PaletteColor[] =>
  Object.entries(BOOTSTRAP_COLORS).map(([name, hex]) => (name === "primary" ? { name, hex: brand, def: null } : { name, hex, def: hex }));

function presetFor(px: number): Preset {
  const hit = (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).find((k) => k !== "pill" && PRESETS[k] === px);
  return hit ?? "custom";
}

export function defaultKit(brand: string, radiusRem = 0.5): KitSettings {
  const radius = Math.max(0, Math.min(20, Math.round(radiusRem * 16)));
  return {
    base: "plain",
    project: "vite",
    palette: plainPalette(brand),
    preset: presetFor(radius),
    radius,
    perPart: false,
    parts: { button: radius, input: radius, card: Math.round(radius * 1.5), badge: Math.max(0, radius - 2) },
    pills: { button: false, badge: false },
    border: 1,
    cardOutline: true,
    shadow: "subtle",
    density: "default",
    fontSource: "builtin",
    customFont: null,
    size: 15,
    weight: 600,
    fixText: false,
    look: "modern",
    motion: "subtle",
    motionPress: true,
    motionLift: true,
    motionAnimate: true,
    tplPath: "assets/css/styles.css",
    tpl: null,
  };
}

/** Themes saved before the kit existed have no kit settings: build them from the old fields. */
const int = (v: unknown, min: number, max: number, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : fallback);
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
/** A font family or file name that can't break out of a CSS string or comment. */
const SAFE_FAMILY = /^[\w][\w .-]{0,59}$/;
const SAFE_FONT_FILE = /^[\w][\w.\-[\] ]{0,99}\.(woff2?|ttf|otf)$/i;
const SAFE_STACK = /^[\w\s,'".-]{1,200}$/;

/** The template details, cleaned: they come from a file and end up in generated CSS. */
export function cleanTemplate(v: unknown): TemplateInfo | null {
  if (!v || typeof v !== "object") return null;
  const t = v as TemplateInfo;
  if (!Array.isArray(t.colors) || !t.vars || typeof t.vars !== "object") return null;
  const str = (s: unknown, re: RegExp) => (typeof s === "string" && re.test(s) ? s : null);
  const font = t.font && str(t.font.name, SAFE_STACK) && str(t.font.stack, SAFE_STACK) ? { name: t.font.name, stack: t.font.stack, remote: !!t.font.remote } : null;
  return {
    ...t,
    file: str(t.file, /^[\w][\w .()-]{0,119}$/) ?? "styles.css",
    bytes: int(t.bytes, 0, 1e9, 0),
    version: str(t.version, /^[\d.]{1,12}$/),
    colors: t.colors.filter((c) => c && typeof c.name === "string" && /^[a-z][a-z0-9-]*$/.test(c.name) && typeof c.hex === "string" && /^#[0-9a-f]{6}$/i.test(c.hex)),
    notes: Array.isArray(t.notes) ? t.notes.filter((n) => n && typeof n.text === "string").map((n) => ({ level: n.level === "warn" ? "warn" : "info", text: n.text })) : [],
    dark: t.dark && typeof t.dark === "object" ? t.dark : {},
    radius: t.radius && typeof t.radius === "object" ? t.radius : {},
    cardBorder: typeof t.cardBorder === "number" ? int(t.cardBorder, 0, 10, 1) : null,
    font,
    size: typeof t.size === "number" ? int(t.size, 10, 24, 16) : null,
    weight: typeof t.weight === "number" ? int(t.weight, 100, 900, 600) : null,
    colorThemes: Array.isArray(t.colorThemes) ? t.colorThemes.filter((c) => typeof c === "string" && /^[\w-]{1,40}$/.test(c)) : [],
    parts: Array.isArray(t.parts) ? t.parts.filter((p) => typeof p === "string").slice(0, 40) : [],
    bodyFontImportant: !!t.bodyFontImportant,
    complete: !!t.complete,
  };
}

/** Kit settings with every value checked, since saved and imported themes may have been edited by hand. */
function cleanKit(k: KitSettings, base: KitSettings): KitSettings {
  const cf = k.customFont;
  const faces =
    cf && Array.isArray(cf.faces)
      ? cf.faces.filter((f) => f && typeof f.file === "string" && SAFE_FONT_FILE.test(f.file)).map((f) => ({ file: f.file, weight: int(f.weight, 100, 900, 400), style: f.style === "italic" ? ("italic" as const) : ("normal" as const) }))
      : [];
  const customFont = cf && typeof cf.family === "string" && SAFE_FAMILY.test(cf.family) ? { family: cf.family, faces } : null;
  const tpl = cleanTemplate(k.tpl);
  const parts = k.parts && typeof k.parts === "object" ? k.parts : base.parts;
  const fontSource = oneOf(k.fontSource, ["builtin", "upload", "template"] as const, "builtin");
  return {
    ...k,
    base: k.base === "template" ? "template" : "plain",
    project: oneOf(k.project, ["vite", "cdn", "html", "other"] as const, base.project),
    preset: oneOf(k.preset, ["sharp", "soft", "rounded", "pill", "custom"] as const, base.preset),
    radius: int(k.radius, 0, 24, base.radius),
    perPart: !!k.perPart,
    parts: { button: int(parts.button, 0, 24, base.parts.button), input: int(parts.input, 0, 24, base.parts.input), card: int(parts.card, 0, 32, base.parts.card), badge: int(parts.badge, 0, 24, base.parts.badge) },
    pills: { button: !!k.pills?.button, badge: !!k.pills?.badge },
    border: k.border === "template" ? "template" : int(k.border, 0, 4, 1),
    cardOutline: k.cardOutline === null ? null : k.cardOutline !== false,
    shadow: oneOf(k.shadow, ["none", "subtle", "strong", "template"] as const, base.shadow),
    density: oneOf(k.density, ["compact", "default", "comfortable", "template"] as const, base.density),
    fontSource: (fontSource === "upload" && !customFont) || (fontSource === "template" && !tpl?.font) ? "builtin" : fontSource,
    customFont,
    size: int(k.size, 12, 20, base.size),
    weight: int(k.weight, 100, 900, base.weight),
    fixText: !!k.fixText,
    look: oneOf(k.look, ["classic", "modern", "soft", "bold"] as const, base.look),
    motion: oneOf(k.motion, ["off", "subtle", "lively"] as const, base.motion),
    motionPress: k.motionPress !== false,
    motionLift: k.motionLift !== false,
    motionAnimate: k.motionAnimate !== false,
    tpl,
  };
}

export function withKit(t: ThemeInput & { kit?: Partial<KitSettings> }): StudioTheme {
  const brand = toHex(t.brand) ?? "#7c3aed";
  const base = defaultKit(brand, t.radius);
  const kit: KitSettings = cleanKit({ ...base, ...(t.kit ?? {}) }, base);
  // Colour names become CSS class names and hex values go into CSS, so only keep well-formed ones.
  if (Array.isArray(kit.palette)) kit.palette = kit.palette.filter((c) => c && typeof c.name === "string" && /^[a-z][a-z0-9-]*$/.test(c.name) && typeof c.hex === "string" && /^#[0-9a-f]{6}$/i.test(c.hex));
  if (!Array.isArray(kit.palette) || !kit.palette.length || kit.palette[0].name !== "primary") kit.palette = base.palette;
  kit.palette = kit.palette.map((c, i) => (i === 0 ? { ...c, hex: brand } : c));
  if (typeof kit.tplPath !== "string" || !TPL_PATH.test(kit.tplPath)) kit.tplPath = base.tplPath;
  const font = (t.font in FONTS ? t.font : "geist") as FontId;
  const neutral = (t.neutral in NEUTRALS ? t.neutral : "zinc") as NeutralId;
  // The name goes into comments in the generated files: keep it on one line.
  const name = (typeof t.name === "string" ? t.name : "").replace(/[\u0000-\u001f\u007f]+/g, " ").slice(0, 80).trim() || "My theme";
  const radius = typeof t.radius === "number" && Number.isFinite(t.radius) ? t.radius : 0.5;
  return { name, brand, neutral, radius, font, kit };
}

export interface Radii {
  button: number;
  input: number;
  card: number;
  badge: number;
  buttonPill: boolean;
  badgePill: boolean;
}

export function radii(k: KitSettings): Radii {
  if (k.perPart) return { ...k.parts, buttonPill: k.pills.button, badgePill: k.pills.badge };
  const r = k.radius;
  const pill = k.preset === "pill";
  return { button: r, input: r, card: r ? Math.round(r * 1.5) : 0, badge: r ? Math.max(4, r - 2) : 0, buttonPill: pill, badgePill: pill };
}

/** px → rem string like ".5rem" (Bootstrap's own style). */
export function rem(px: number) {
  const v = +(px / 16).toFixed(4);
  return (v === 0 ? "0" : String(v).replace(/^0\./, ".")) + "rem";
}

/** Black or white text, whichever reads better on the colour. */
export const ink = (bg: string) => (contrast(bg, "#ffffff") >= contrast(bg, "#000000") ? "#ffffff" : "#000000");

/** The colour value for a palette name, falling back to Bootstrap's. */
export const colourOf = (k: KitSettings, name: string) => k.palette.find((c) => c.name === name)?.hex ?? BOOTSTRAP_COLORS[name] ?? "#6c757d";

