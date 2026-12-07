import { clampChroma, converter, formatHex, interpolate, parse, wcagContrast } from "culori";
import { SHADES, type Shade } from "./settings";

const toOklch = converter("oklch");

/** Lightness of each shade in OKLCH, and how much of the colour's chroma it keeps. */
const L: Record<Shade, number> = { 50: 0.975, 100: 0.945, 200: 0.89, 300: 0.81, 400: 0.71, 500: 0.62, 600: 0.54, 700: 0.47, 800: 0.4, 900: 0.34, 950: 0.26 };
const C: Record<Shade, number> = { 50: 0.12, 100: 0.25, 200: 0.45, 300: 0.7, 400: 0.9, 500: 1, 600: 1, 700: 0.92, 800: 0.8, 900: 0.68, 950: 0.55 };

export type ColorScale = Record<Shade, string>;

export interface Scale {
  shades: ColorScale;
  /** The shade that holds the exact colour that was picked. */
  anchor: Shade;
}

/**
 * An 11-shade scale (50 to 950) for a colour. The colour itself is kept exactly, at the shade
 * whose lightness is closest, so a dark brand colour sits at 700 and a light one at 300.
 */
export function buildScale(hex: string): Scale {
  const base = toOklch(parse(hex)!)!;
  const l = base.l;
  const c = base.c ?? 0;
  const h = base.h ?? 0;
  let anchor: Shade = 500;
  let best = Infinity;
  for (const s of SHADES) {
    const d = Math.abs(L[s] - l);
    if (d < best) {
      best = d;
      anchor = s;
    }
  }
  const shades = {} as ColorScale;
  for (const s of SHADES) shades[s] = s === anchor ? formatHex(base) : formatHex(clampChroma({ mode: "oklch", l: L[s], c: c * C[s], h }, "oklch"));
  return { shades, anchor };
}

export const contrast = (a: string, b: string) => wcagContrast(a, b);

/** Text colour for a filled background: white, or near-black when white is harder to read. */
export const DARK_INK = "#111827";
export function inkOn(bg: string): string {
  return contrast(bg, "#ffffff") >= contrast(bg, DARK_INK) ? "#ffffff" : DARK_INK;
}

/** Mix two colours in OKLab. t = how much of `a` (1 = all a). */
export function mixHex(a: string, b: string, t: number): string {
  return formatHex(interpolate([b, a], "oklab")(t));
}
