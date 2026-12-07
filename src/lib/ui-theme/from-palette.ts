/**
 * A theme's colours from a palette (Color palette → "Open all in Theme Builder"): the main colour
 * becomes primary, every other colour becomes one of your own colours, named after its hue.
 */
import { rgbToOklab } from "@/lib/image/palette";
import { DEFAULT_UI, MAX_EXTRA_COLORS, colorNameProblem, type ExtraColor, type UiSettings } from "./settings";

export interface PaletteColour {
  hex: string;
  /** 0–1 share of the image. */
  share: number;
}

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function lch(hex: string) {
  const [L, a, b] = rgbToOklab(...rgb(hex));
  return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/** OKLCH hues of common colour names, so names match what people expect ("teal", "rose"…). */
const HUES: [string, number][] = [
  ["red", 25],
  ["orange", 48],
  ["amber", 70],
  ["yellow", 95],
  ["lime", 131],
  ["green", 150],
  ["emerald", 163],
  ["teal", 183],
  ["cyan", 215],
  ["sky", 237],
  ["blue", 260],
  ["indigo", 277],
  ["violet", 293],
  ["purple", 304],
  ["fuchsia", 322],
  ["pink", 354],
  ["rose", 12],
];

/** A plain name for a colour: its hue ("blue"), or gray, paper (near white) and ink (near black). */
export function hueName(hex: string): string {
  const { L, C, h } = lch(hex);
  if (C < 0.035) return L > 0.9 ? "paper" : L < 0.25 ? "ink" : "gray";
  const gap = (x: number) => Math.min(Math.abs(x - h), 360 - Math.abs(x - h));
  return HUES.reduce((best, cur) => (gap(cur[1]) < gap(best[1]) ? cur : best))[0];
}

/** `base`, or base-2, base-3 … when that's taken. */
export function freeName(base: string, taken: string[]): string {
  if (!colorNameProblem(base, taken)) return base;
  for (let i = 2; i < 100; i++) if (!colorNameProblem(`${base}-${i}`, taken)) return `${base}-${i}`;
  return `colour-${taken.length + 1}`;
}

/** Is `name` the name hueName gave this colour (blue, blue-2 …), so it can follow the colour? */
export const isHueName = (name: string, hex: string) => new RegExp(`^${hueName(hex)}(-\\d+)?$`).test(name);

/**
 * The main colour: the biggest share among clearly coloured ones (not a white or grey background,
 * not near black); the most colourful when none is.
 */
export function mainIndex(list: PaletteColour[]): number {
  let best = -1;
  list.forEach((c, i) => {
    const { L, C } = lch(c.hex);
    if (C >= 0.06 && L >= 0.3 && L <= 0.88 && (best < 0 || c.share > list[best].share)) best = i;
  });
  if (best >= 0) return best;
  return list.reduce((b, c, i) => (lch(c.hex).C > lch(list[b].hex).C ? i : b), 0);
}

/** The colours part of a theme made from a palette. */
export function themeFromPalette(list: PaletteColour[]): Pick<UiSettings, "colors" | "extraColors"> {
  const clean = list.filter((c) => /^#[0-9a-f]{6}$/i.test(c.hex)).map((c) => ({ ...c, hex: c.hex.toLowerCase() }));
  if (!clean.length) return { colors: DEFAULT_UI.colors, extraColors: [] };
  const main = mainIndex(clean);
  const extraColors: ExtraColor[] = [];
  for (const c of clean.filter((_, i) => i !== main).slice(0, MAX_EXTRA_COLORS)) {
    extraColors.push({ name: freeName(hueName(c.hex), extraColors.map((x) => x.name)), hex: c.hex });
  }
  return { colors: { ...DEFAULT_UI.colors, primary: clean[main].hex }, extraColors };
}
