import { type El, kid, kids, num } from "./xml";

/** Excel's 64 numbered colours, used by older files. */
const INDEXED = (
  "000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF " +
  "000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 " +
  "9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF " +
  "00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 " +
  "003366 339966 003300 333300 993300 993366 333399 333333"
).split(" ");

/** Office's own theme, for files that don't include one. */
export const OFFICE_THEME = ["FFFFFF", "000000", "E7E6E6", "44546A", "4472C4", "ED7D31", "A5A5A5", "FFC000", "5B9BD5", "70AD47", "0563C1", "954F72"];

/** The theme's colours in the order cells refer to them: light 1, dark 1, light 2, dark 2, accents 1–6, links. */
export function themeColours(theme: El | undefined): string[] {
  const scheme = theme && findScheme(theme);
  if (!scheme) return OFFICE_THEME;
  const hex = (name: string) => {
    const el = kid(scheme, name);
    const c = el && kids(el)[0];
    return (c?.a.val && c.n === "srgbClr" ? c.a.val : c?.a.lastClr) ?? "";
  };
  const order = ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"];
  return order.map((n, i) => hex(n) || OFFICE_THEME[i]);
}

function findScheme(el: El): El | undefined {
  if (el.n === "clrScheme") return el;
  for (const k of kids(el)) {
    const f = findScheme(k);
    if (f) return f;
  }
  return undefined;
}

/** A colour element (fgColor, color …) as "#rrggbb", or null for automatic or none. */
export function colourOf(el: El | undefined, theme: string[], custom: string[] | null, auto: string | null = null): string | null {
  if (!el) return auto;
  let hex: string | null = null;
  if (el.a.rgb) hex = el.a.rgb.slice(-6);
  else if (el.a.theme !== undefined) hex = theme[num(el.a.theme, 1)] ?? null;
  else if (el.a.indexed !== undefined) {
    const i = num(el.a.indexed, 64);
    if (i === 64) return auto ?? "#000000";
    if (i === 65) return auto ?? "#FFFFFF";
    hex = (custom ?? INDEXED)[i] ?? INDEXED[i] ?? null;
  } else if (el.a.auto === "1") return auto;
  if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return auto;
  const tint = num(el.a.tint, 0);
  return "#" + (tint ? applyTint(hex, tint) : hex).toUpperCase();
}

/** Lighten (tint > 0) or darken (tint < 0) a colour the way Excel does, in HSL lightness. */
export function applyTint(hex: string, tint: number): string {
  const [h, s, l] = toHsl(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
  const nl = tint < 0 ? l * (1 + tint) : l * (1 - tint) + tint;
  return fromHsl(h, s, Math.max(0, Math.min(1, nl)))
    .map((v) => Math.round(v * 255).toString(16).padStart(2, "0"))
    .join("");
}

function toHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}

/** Named colours in number formats, like [Red]. */
export const FORMAT_COLOURS: Record<string, string> = {
  black: "#000000",
  white: "#FFFFFF",
  red: "#FF0000",
  green: "#00FF00",
  blue: "#0000FF",
  yellow: "#FFFF00",
  magenta: "#FF00FF",
  cyan: "#00FFFF",
};

/** "#rrggbb" → [r, g, b] from 0 to 1. */
export const rgbOf = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
