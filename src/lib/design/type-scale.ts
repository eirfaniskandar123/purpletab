/** Text sizes that belong together: each one is the size before it times the step. */

export interface ScaleSettings {
  /** Sizes grow with the screen, or stay the same everywhere. */
  fluid: boolean;
  /** Screen widths the growing starts and ends at, in px. */
  from: number;
  to: number;
  /** Body text on a phone and on a desktop, in px. */
  small: { base: number; ratio: number };
  large: { base: number; ratio: number };
  /** How many sizes above and below body text. */
  up: number;
  down: number;
}

export interface Size {
  name: string;
  /** The size on the narrow and the wide screen, in px. */
  min: number;
  max: number;
  css: string;
}

export const RATIOS = [
  { value: "1.067", label: "1.067, very close" },
  { value: "1.125", label: "1.125, close" },
  { value: "1.2", label: "1.2, calm" },
  { value: "1.25", label: "1.25, balanced" },
  { value: "1.333", label: "1.333, clear" },
  { value: "1.414", label: "1.414, strong" },
  { value: "1.5", label: "1.5, bold" },
  { value: "1.618", label: "1.618, golden" },
];

/** xs, sm, base, lg, xl, 2xl… as Tailwind names them. */
export const sizeName = (i: number) => (i < 0 ? (["sm", "xs", "2xs"][-i - 1] ?? `${-i - 1}xs`) : (["base", "lg", "xl"][i] ?? `${i - 1}xl`));

const n3 = (v: number) => String(+v.toFixed(3));

/** One size that grows in a straight line between two screen widths. */
export function fluidSize(min: number, max: number, from: number, to: number): string {
  if (Math.abs(min - max) < 0.05 || to <= from) return `${n3(min / 16)}rem`;
  const slope = (max - min) / (to - from);
  const start = min - slope * from;
  // Part of it is in rem, so it still grows when someone sets larger text in their browser.
  return `clamp(${n3(Math.min(min, max) / 16)}rem, ${n3(start / 16)}rem + ${n3(slope * 100)}vw, ${n3(Math.max(min, max) / 16)}rem)`;
}

/** Every size, smallest first. */
export function typeScale(s: ScaleSettings): Size[] {
  const out: Size[] = [];
  for (let i = -s.down; i <= s.up; i++) {
    const min = s.small.base * s.small.ratio ** i;
    const max = s.fluid ? s.large.base * s.large.ratio ** i : min;
    out.push({ name: sizeName(i), min, max, css: fluidSize(min, max, s.from, s.to) });
  }
  return out;
}

/** A size's px at a screen width. */
export function sizeAt(z: Size, width: number, s: ScaleSettings): number {
  const k = Math.max(0, Math.min(1, (width - s.from) / Math.max(1, s.to - s.from)));
  return z.min + (z.max - z.min) * k;
}

export type ScaleFormat = "css" | "tailwind" | "sass";
export function scaleCode(sizes: Size[], format: ScaleFormat): string {
  if (format === "sass") return sizes.map((z) => `$text-${z.name}: ${z.css};`).join("\n");
  return `${format === "css" ? ":root" : "@theme"} {\n${sizes.map((z) => `  --text-${z.name}: ${z.css};`).join("\n")}\n}`;
}

/** Things to know about the sizes before using them. */
export function scaleNotes(sizes: Size[]): string[] {
  const out: string[] = [];
  const least = Math.min(sizes[0].min, sizes[0].max);
  if (least < 11) out.push(`The smallest size is ${+least.toFixed(1)}px, which is hard to read. Use fewer smaller sizes.`);
  if (sizes.some((z) => Math.max(z.min, z.max) > Math.min(z.min, z.max) * 2.5)) out.push("The largest sizes grow so much that zooming in may not make them bigger. Bring the two steps closer.");
  return out;
}
