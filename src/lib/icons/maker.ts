/**
 * Icon maker: a Phosphor icon on a background shape (circle, rounded square, squircle, square), in a
 * solid, soft or gradient colour. Everything is one SVG, so it exports as SVG or, drawn on a canvas,
 * as PNG.
 */
import { mixHex } from "@/lib/ui-theme/scale";
import type { PhosphorWeight } from "./phosphor-meta";

export type MakerShape = "none" | "circle" | "rounded" | "squircle" | "square";
export type MakerFill = "solid" | "soft" | "gradient";
export type PresetId = "app" | "feature" | "badge" | "plain";

export interface MakerSettings {
  /** Phosphor's name for the icon, without a weight (rocket). */
  icon: string;
  shape: MakerShape;
  fill: MakerFill;
  bg1: string;
  bg2: string;
  /** Icon colour. null: the background colour (for soft and plain looks). */
  fg: string | null;
  /** Icon size inside the shape, in percent. */
  scale: number;
  /** The weight the icon is drawn in. makerSvg gets the shapes of that weight. */
  weight: PhosphorWeight;
}

export const PRESETS: Record<PresetId, { label: string } & Omit<MakerSettings, "icon" | "bg1" | "bg2">> = {
  app: {
    label: "App icon",
    shape: "squircle",
    fill: "gradient",
    fg: "#ffffff",
    scale: 56,
    weight: "bold",
  },
  feature: {
    label: "Feature",
    shape: "circle",
    fill: "soft",
    fg: null,
    scale: 50,
    weight: "bold",
  },
  badge: {
    label: "Badge",
    shape: "rounded",
    fill: "solid",
    fg: "#ffffff",
    scale: 58,
    weight: "bold",
  },
  plain: {
    label: "Plain",
    shape: "none",
    fill: "solid",
    fg: null,
    scale: 90,
    weight: "bold",
  },
};

export const DEFAULT_MAKER: MakerSettings = {
  icon: "rocket",
  ...pick(PRESETS.app),
  bg1: "#7c3aed",
  bg2: "#db2777",
};
export const EXPORT_SIZES = [32, 64, 128, 256, 512] as const;

function pick(p: (typeof PRESETS)[PresetId]): Omit<MakerSettings, "icon" | "bg1" | "bg2"> {
  return {
    shape: p.shape,
    fill: p.fill,
    fg: p.fg,
    scale: p.scale,
    weight: p.weight,
  };
}
export const applyPreset = (m: MakerSettings, id: PresetId): MakerSettings => ({
  ...m,
  ...pick(PRESETS[id]),
});
/** The preset these settings match, if any. */
export const presetOf = (m: MakerSettings): PresetId | null =>
  (Object.keys(PRESETS) as PresetId[]).find((id) => Object.entries(pick(PRESETS[id])).every(([k, v]) => m[k as keyof MakerSettings] === v)) ?? null;

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** A squircle (superellipse, n = 5) filling a size × size box. */
export function squirclePath(size: number): string {
  const r = size / 2;
  const n = 5;
  const pts: string[] = [];
  for (let i = 0; i < 72; i++) {
    const t = (i / 72) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    pts.push(`${(r + r * Math.sign(c) * Math.abs(c) ** (2 / n)).toFixed(2)} ${(r + r * Math.sign(s) * Math.abs(s) ** (2 / n)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}

let uid = 0;

/**
 * The icon as one SVG, size × size. `inner` is the icon's shapes (from the icon data, never from
 * user input). Colours that aren't #rrggbb fall back, so nothing else gets into the markup.
 */
export function makerSvg(m: MakerSettings, inner: string, size: number, opts: { forFile?: boolean } = {}): string {
  const bg1 = HEX.test(m.bg1) ? m.bg1 : DEFAULT_MAKER.bg1;
  const bg2 = HEX.test(m.bg2) ? m.bg2 : DEFAULT_MAKER.bg2;
  const fg = m.fg && HEX.test(m.fg) ? m.fg : bg1;
  const scale = clamp(m.scale, 20, 100);
  const g = (size * scale) / 100;
  const o = (size - g) / 2;
  const id = `ptg${++uid}`;
  const fill = m.fill === "gradient" ? `url(#${id})` : m.fill === "soft" ? mixHex(bg1, "#ffffff", 0.16) : bg1;
  const shape = {
    none: "",
    circle: `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${fill}"/>`,
    rounded: `<rect width="${size}" height="${size}" rx="${(size * 0.22).toFixed(2)}" fill="${fill}"/>`,
    square: `<rect width="${size}" height="${size}" fill="${fill}"/>`,
    squircle: `<path d="${squirclePath(size)}" fill="${fill}"/>`,
  }[m.shape];
  const defs =
    m.fill === "gradient" && m.shape !== "none"
      ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>`
      : "";
  const r = (n: number) => +n.toFixed(2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"${opts.forFile ? "" : ' aria-hidden="true"'}>${defs}${shape}<svg x="${r(o)}" y="${r(o)}" width="${r(g)}" height="${r(g)}" viewBox="0 0 256 256" fill="${fg}">${inner}</svg></svg>`;
}

/** Draws the SVG on a canvas and returns a PNG. Browser only. */
export async function svgToPng(svg: string, size: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((ok, fail) => {
      img.onload = () => ok();
      img.onerror = () => fail(new Error("Couldn't draw the icon"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't draw the icon");
    ctx.drawImage(img, 0, 0, size, size);
    return await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Couldn't make the PNG"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}
