/**
 * Photo filters as plain pixel maths on RGBA data. No ctx.filter, so the result is the same in
 * every browser and in the worker (OffscreenCanvas), and it can be tested without a canvas.
 */

export type FilterPreset = "none" | "vivid" | "warm" | "cool" | "mono" | "noir" | "sepia" | "fade" | "vintage";

/** Each adjustment runs from -100 to 100, with 0 meaning no change. */
export interface PhotoFilter {
  preset: FilterPreset;
  brightness: number;
  contrast: number;
  saturation: number;
  /** Positive is warmer (more orange), negative is cooler (more blue). */
  warmth: number;
  /** 0 to 100: how dark the corners get. */
  vignette: number;
}

export const NO_FILTER: PhotoFilter = { preset: "none", brightness: 0, contrast: 0, saturation: 0, warmth: 0, vignette: 0 };

export const PRESETS: { id: FilterPreset; label: string }[] = [
  { id: "none", label: "Original" },
  { id: "vivid", label: "Vivid" },
  { id: "warm", label: "Warm" },
  { id: "cool", label: "Cool" },
  { id: "mono", label: "Black & white" },
  { id: "noir", label: "Noir" },
  { id: "sepia", label: "Sepia" },
  { id: "fade", label: "Faded" },
  { id: "vintage", label: "Vintage" },
];

/** What each preset adds on top of the sliders. */
const LOOK: Record<FilterPreset, { b?: number; c?: number; s?: number; w?: number; tone?: "mono" | "sepia"; lift?: number }> = {
  none: {},
  vivid: { c: 15, s: 35 },
  warm: { w: 30, s: 8 },
  cool: { w: -30 },
  mono: { tone: "mono" },
  noir: { tone: "mono", c: 40, b: -8 },
  sepia: { tone: "sepia" },
  fade: { c: -25, s: -25, lift: 28 },
  vintage: { tone: "sepia", c: -12, lift: 20, w: 10 },
};

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

export function isNoFilter(f: PhotoFilter): boolean {
  return f.preset === "none" && !f.brightness && !f.contrast && !f.saturation && !f.warmth && !f.vignette;
}

/** Change the pixels in place. `data` is RGBA, `width` × `height`. */
export function applyFilter(data: Uint8ClampedArray, width: number, height: number, f: PhotoFilter): void {
  if (isNoFilter(f)) return;
  const look = LOOK[f.preset];
  const bright = ((f.brightness + (look.b ?? 0)) / 100) * 64;
  const con = Math.max(-100, Math.min(100, f.contrast + (look.c ?? 0)));
  const cf = con >= 0 ? 1 + con / 50 : 1 + con / 125; // 0 → 1, 100 → 3, -100 → 0.2
  const sat = Math.max(-100, Math.min(100, f.saturation + (look.s ?? 0)));
  const sf = 1 + sat / 100; // -100 → grey, 100 → double
  const warm = ((f.warmth + (look.w ?? 0)) / 100) * 30;
  const lift = look.lift ?? 0;
  const vig = f.vignette / 100;
  const cx = width / 2;
  const cy = height / 2;
  const maxD = Math.hypot(cx, cy) || 1;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (look.tone) {
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (look.tone === "mono") r = g = b = y;
      else {
        r = y * 1.07 + 18;
        g = y * 0.95 + 8;
        b = y * 0.78;
      }
    }
    if (sf !== 1) {
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = y + (r - y) * sf;
      g = y + (g - y) * sf;
      b = y + (b - y) * sf;
    }
    if (warm) {
      r += warm;
      b -= warm;
    }
    if (cf !== 1) {
      r = (r - 128) * cf + 128;
      g = (g - 128) * cf + 128;
      b = (b - 128) * cf + 128;
    }
    r += bright;
    g += bright;
    b += bright;
    if (lift) {
      // Raise the blacks for a faded print look.
      const k = 1 - lift / 255;
      r = r * k + lift;
      g = g * k + lift;
      b = b * k + lift;
    }
    if (vig) {
      const x = p % width;
      const yy = (p - x) / width;
      const d = Math.hypot(x + 0.5 - cx, yy + 0.5 - cy) / maxD;
      const k = 1 - vig * 0.85 * Math.max(0, (d - 0.35) / 0.65) ** 2;
      r *= k;
      g *= k;
      b *= k;
    }
    data[i] = clamp(r);
    data[i + 1] = clamp(g);
    data[i + 2] = clamp(b);
  }
}
