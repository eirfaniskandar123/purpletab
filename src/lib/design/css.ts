import { converter, formatHex, parse, wcagContrast } from "culori";

const toOklch = converter("oklch");

// ---------- Contrast ----------

export interface ContrastCheck {
  id: "aa" | "aa-large" | "aaa" | "aaa-large" | "ui";
  label: string;
  need: number;
  pass: boolean;
}

/**
 * WCAG 2 contrast ratio, cut (not rounded) to 2 decimals. WCAG says a ratio of 4.499 fails 4.5,
 * so showing it as 4.50 would mislead.
 */
export function contrastRatio(fg: string, bg: string): number {
  return Math.floor(wcagContrast(fg, bg) * 100) / 100;
}

export function contrastChecks(fg: string, bg: string): ContrastCheck[] {
  const r = wcagContrast(fg, bg);
  const rows: Omit<ContrastCheck, "pass">[] = [
    { id: "aa", label: "Normal text, AA", need: 4.5 },
    { id: "aa-large", label: "Large text, AA", need: 3 },
    { id: "aaa", label: "Normal text, AAA", need: 7 },
    { id: "aaa-large", label: "Large text, AAA", need: 4.5 },
    { id: "ui", label: "Buttons, icons and borders", need: 3 },
  ];
  return rows.map((c) => ({ ...c, pass: r >= c.need }));
}

/**
 * The colour closest to `fg` (same hue and similar chroma, only lightness changes) that reaches
 * `need` against `bg`. Tries darker and lighter and returns the smaller change, or null if
 * neither direction gets there.
 */
export function fixContrast(fg: string, bg: string, need: number): string | null {
  if (wcagContrast(fg, bg) >= need) return formatHex(parse(fg)!);
  const base = toOklch(parse(fg)!)!;
  const at = (l: number) => formatHex({ mode: "oklch", l, c: base.c ?? 0, h: base.h ?? 0 });
  const search = (to: number) => {
    if (wcagContrast(at(to), bg) < need) return null;
    // Binary search between the start lightness (fails) and the end (passes).
    let lo = base.l;
    let hi = to;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (wcagContrast(at(mid), bg) >= need) hi = mid;
      else lo = mid;
    }
    // Rounding to hex can land a hair under the line, so step on until it passes.
    let l = hi;
    const step = to > base.l ? 0.002 : -0.002;
    while (wcagContrast(at(l), bg) < need && l >= 0 && l <= 1) l += step;
    return { hex: at(Math.min(1, Math.max(0, l))), moved: Math.abs(l - base.l) };
  };
  const options = [search(0), search(1)].filter((o): o is { hex: string; moved: number } => !!o);
  if (!options.length) return null;
  return options.sort((a, b) => a.moved - b.moved)[0].hex;
}

// ---------- Gradient ----------

export type GradientKind = "linear" | "radial" | "conic";

export interface GradientStop {
  id: number;
  colour: string;
  /** Position, 0 to 100 (%). */
  at: number;
}

export interface Gradient {
  kind: GradientKind;
  /** Direction in degrees, for linear and conic. */
  angle: number;
  shape: "circle" | "ellipse";
  stops: GradientStop[];
  /** Blend in OKLab, which avoids the grey middle you get between some colours. */
  smooth: boolean;
}

/** The CSS gradient value, with stops in order of position. */
export function gradientValue(g: Gradient, smooth = g.smooth): string {
  const stops = [...g.stops]
    .sort((a, b) => a.at - b.at)
    .map((s) => `${s.colour} ${Math.round(s.at)}%`)
    .join(", ");
  const space = smooth ? "in oklab" : "";
  const head =
    g.kind === "linear"
      ? [space, `${g.angle}deg`]
      : g.kind === "radial"
        ? [g.shape, space]
        : [`from ${g.angle}deg`, space];
  return `${g.kind}-gradient(${head.filter(Boolean).join(" ")}, ${stops})`;
}

/** CSS to copy. With smooth blending, a plain gradient comes first for browsers that don't know OKLab. */
export function gradientCss(g: Gradient): string {
  const lines = [`background: ${gradientValue(g, false)};`];
  if (g.smooth) lines.push(`background: ${gradientValue(g, true)};`);
  return lines.join("\n");
}

// ---------- Shadow ----------

export interface ShadowLayer {
  id: number;
  x: number;
  y: number;
  blur: number;
  spread: number;
  colour: string;
  /** 0 to 100 (%). */
  opacity: number;
  inset: boolean;
}

const px = (n: number) => (n === 0 ? "0" : `${n}px`);

export function rgba(hex: string, opacity: number): string {
  const c = parse(hex);
  if (!c) return hex;
  const rgb = converter("rgb")(c);
  const v = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 255);
  return `rgb(${v(rgb.r)} ${v(rgb.g)} ${v(rgb.b)} / ${Math.round(opacity) / 100})`;
}

export function shadowValue(layers: ShadowLayer[]): string {
  if (!layers.length) return "none";
  return layers
    .map((l) => [l.inset ? "inset" : "", px(l.x), px(l.y), px(l.blur), px(l.spread), rgba(l.colour, l.opacity)].filter(Boolean).join(" "))
    .join(",\n    ");
}

export function shadowCss(layers: ShadowLayer[]): string {
  return `box-shadow: ${shadowValue(layers)};`;
}
