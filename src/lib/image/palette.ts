/**
 * Extract the main colours of an image.
 * Pixels are grouped with k-means in OKLab, a colour space where equal distances look equally different,
 * so the groups match what people see. Results are sorted by how much of the image they cover.
 */

export interface Swatch {
  hex: string;
  rgb: [number, number, number];
  /** 0–1 share of the (opaque) image. */
  share: number;
}

type Lab = [number, number, number];

const toLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toSrgb = (linear: number) => {
  const v = Math.max(0, linear);
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, c)) * 255);
};

export function rgbToOklab(r: number, g: number, b: number): Lab {
  const R = toLinear(r);
  const G = toLinear(g);
  const B = toLinear(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb([L, a, b]: Lab): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const d2 = (p: Lab, q: Lab) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

export function hex([r, g, b]: [number, number, number]) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** RGBA pixels in, up to k swatches out. Transparent pixels are ignored. */
export function extractPalette(data: Uint8ClampedArray, k: number, maxSamples = 24000): Swatch[] {
  const total = data.length / 4;
  const step = Math.max(1, Math.floor(total / maxSamples));
  const pts: Lab[] = [];
  for (let i = 0; i < total; i += step) {
    const o = i * 4;
    if (data[o + 3] < 128) continue;
    pts.push(rgbToOklab(data[o], data[o + 1], data[o + 2]));
  }
  if (!pts.length) return [];

  // Deterministic start: the point closest to the average, then repeatedly the point farthest from all chosen centres.
  const mean: Lab = [0, 0, 0];
  for (const p of pts) for (let c = 0; c < 3; c++) mean[c] += p[c] / pts.length;
  const centres: Lab[] = [pts.reduce((best, p) => (d2(p, mean) < d2(best, mean) ? p : best), pts[0])];
  const near = pts.map((p) => d2(p, centres[0]));
  while (centres.length < k) {
    let far = -1;
    let idx = 0;
    for (let i = 0; i < pts.length; i++) {
      if (near[i] > far) {
        far = near[i];
        idx = i;
      }
    }
    if (far < 1e-5) break; // fewer distinct colours than k
    centres.push([...pts[idx]] as Lab);
    for (let i = 0; i < pts.length; i++) near[i] = Math.min(near[i], d2(pts[i], pts[idx]));
  }

  const assign = new Int32Array(pts.length);
  for (let iter = 0; iter < 16; iter++) {
    let moved = 0;
    for (let i = 0; i < pts.length; i++) {
      let best = 0;
      let bd = Infinity;
      for (let c = 0; c < centres.length; c++) {
        const d = d2(pts[i], centres[c]);
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
      if (assign[i] !== best) moved++;
      assign[i] = best;
    }
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < pts.length; i++) {
      const s = sums[assign[i]];
      s[0] += pts[i][0];
      s[1] += pts[i][1];
      s[2] += pts[i][2];
      s[3]++;
    }
    sums.forEach((s, c) => {
      if (s[3]) centres[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
    });
    if (iter > 0 && moved === 0) break;
  }

  const counts = new Array(centres.length).fill(0);
  for (let i = 0; i < pts.length; i++) counts[assign[i]]++;
  return centres
    .map((c, i) => {
      const rgb = oklabToRgb(c);
      return { hex: hex(rgb), rgb, share: counts[i] / pts.length };
    })
    .filter((s) => s.share > 0)
    .sort((a, b) => b.share - a.share);
}

export function rgbString([r, g, b]: [number, number, number]) {
  return `rgb(${r} ${g} ${b})`;
}

export function hslString([r, g, b]: [number, number, number]) {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    h *= 60;
  }
  return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}

export type PaletteFormat = "css" | "scss" | "json";

export function exportPalette(swatches: Swatch[], format: PaletteFormat): string {
  const names = swatches.map((_, i) => `color-${i + 1}`);
  switch (format) {
    case "css":
      return `:root {\n${swatches.map((s, i) => `  --${names[i]}: ${s.hex};`).join("\n")}\n}`;
    case "scss":
      return swatches.map((s, i) => `$${names[i]}: ${s.hex};`).join("\n");
    case "json":
      return JSON.stringify(
        swatches.map((s) => ({ hex: s.hex, rgb: s.rgb, share: Math.round(s.share * 1000) / 10 })),
        null,
        2,
      );
  }
}
