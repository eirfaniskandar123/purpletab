import { rgbToOklab } from "@/lib/image/palette";

/**
 * How colours look with colour blindness. The three common kinds use the matrices of Machado, Oliveira and
 * Fernandes (2009) on linear light. "No colour" keeps only the brightness.
 */

export type VisionId = "deutan" | "protan" | "tritan" | "mono";
type Matrix = number[];

export const VISION: { id: VisionId; name: string; line: string }[] = [
  { id: "deutan", name: "Green-weak", line: "The most common kind. Greens look closer to red and brown." },
  { id: "protan", name: "Red-weak", line: "Reds look darker, and closer to green and brown." },
  { id: "tritan", name: "Blue-weak", line: "Rare. Blues look greener, and yellows look pink or grey." },
  { id: "mono", name: "No colour", line: "Very rare. It also shows how a black and white print will look." },
];

const FULL: Record<VisionId, Matrix> = {
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  mono: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
};

/** A kind at a strength: 0 changes nothing, 1 is the full effect. */
export const visionMatrix = (id: VisionId, strength: number): Matrix => FULL[id].map((v, i) => v * strength + (i % 4 === 0 ? 1 - strength : 0));

/** sRGB bytes to linear light and back, as tables: a photo has millions of pixels. */
const LINEAR = new Float32Array(256).map((_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const STEPS = 4096;
const GAMMA = new Uint8Array(STEPS + 1).map((_, i) => {
  const v = i / STEPS;
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
});
const byte = (v: number) => GAMMA[v <= 0 ? 0 : v >= 1 ? STEPS : Math.round(v * STEPS)];

/** Changes RGBA pixels in place. */
export function simulate(d: Uint8ClampedArray, m: Matrix) {
  for (let i = 0; i < d.length; i += 4) {
    const r = LINEAR[d[i]];
    const g = LINEAR[d[i + 1]];
    const b = LINEAR[d[i + 2]];
    d[i] = byte(m[0] * r + m[1] * g + m[2] * b);
    d[i + 1] = byte(m[3] * r + m[4] * g + m[5] * b);
    d[i + 2] = byte(m[6] * r + m[7] * g + m[8] * b);
  }
}

type Rgb = [number, number, number];
export const rgbOf = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
export const hexOf = (c: number[]) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;

export function simulateHex(hex: string, m: Matrix): string {
  const d = new Uint8ClampedArray([...rgbOf(hex), 255]);
  simulate(d, m);
  return hexOf([d[0], d[1], d[2]]);
}

/** How different two colours look: 0 is the same, 100 is black against white. */
export function gap(a: string, b: string): number {
  const x = rgbToOklab(...rgbOf(a));
  const y = rgbToOklab(...rgbOf(b));
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/** Looked at side by side, colours closer than this are easy to mix up. */
const EASY = 11;
/** Colours this close already look alike to everyone, so they aren't a colour blindness problem. */
const ALIKE = 12;

export interface Mixed {
  i: number;
  j: number;
  a: string;
  b: string;
  /** How far apart they look with this kind of colour blindness. */
  left: number;
}

/** Pairs that are easy to tell apart normally, but not with this kind of colour blindness. Worst first. */
export function mixedUp(colours: string[], m: Matrix): Mixed[] {
  const out: Mixed[] = [];
  const seen = colours.map((c) => simulateHex(c, m));
  for (let i = 0; i < colours.length; i++)
    for (let j = i + 1; j < colours.length; j++) {
      const left = gap(seen[i], seen[j]);
      if (left < EASY && gap(colours[i], colours[j]) > ALIKE) out.push({ i, j, a: colours[i], b: colours[j], left });
    }
  return out.sort((a, b) => a.left - b.left);
}

/** The second colour of a pair made lighter or darker, just enough to stand out from all the others. */
export function standOut(colours: string[], j: number, m: Matrix): { hex: string; darker: boolean } | null {
  const others = colours.filter((_, i) => i !== j);
  const seen = others.map((c) => simulateHex(c, m));
  const from = rgbOf(colours[j]);
  for (let k = 1; k < 30; k++)
    for (const darker of [false, true]) {
      const hex = hexOf(from.map((v) => (darker ? v * (1 - k * 0.03) : v + (255 - v) * k * 0.03)));
      const now = simulateHex(hex, m);
      if (others.every((c, i) => gap(seen[i], now) > EASY + 2 && gap(c, hex) > ALIKE)) return { hex, darker };
    }
  return null;
}

/** An everyday name for a colour. */
export function colourName(hex: string): string {
  const [L, a, b] = rgbToOklab(...rgbOf(hex));
  if (Math.hypot(a, b) < 0.04) return L > 0.93 ? "White" : L < 0.3 ? "Black" : "Grey";
  const h = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  if (h >= 42 && h < 95 && L < 0.55) return "Brown";
  const names: [number, string][] = [[12, "Pink"], [42, "Red"], [68, "Orange"], [115, "Yellow"], [165, "Green"], [220, "Teal"], [278, "Blue"], [315, "Purple"], [361, "Pink"]];
  return names.find(([to]) => h < to)![1];
}

/** The colours that cover most of a picture, up to `max`, leaving out ones that look alike. Takes small RGBA pixels. */
export function mainColours(d: Uint8ClampedArray, max = 8): string[] {
  const bins = new Map<number, [number, number, number, number]>();
  let seen = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    seen++;
    const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
    const e = bins.get(key) ?? [0, 0, 0, 0];
    e[0] += d[i];
    e[1] += d[i + 1];
    e[2] += d[i + 2];
    e[3]++;
    bins.set(key, e);
  }
  const out: string[] = [];
  for (const [r, g, b, n] of [...bins.values()].sort((a, b) => b[3] - a[3])) {
    if (n < seen * 0.004 || out.length >= max) break;
    const hex = hexOf([r / n, g / n, b / n]);
    if (out.every((c) => gap(c, hex) > 9)) out.push(hex);
  }
  return out;
}
