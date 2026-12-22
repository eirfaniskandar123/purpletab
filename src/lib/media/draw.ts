/**
 * What gets drawn on a video: a logo, subtitles, or the video itself in another shape.
 * The preview and the saved file use the same functions, so they always look alike.
 */
import { breakLines } from "@/lib/design/og-card";
import { contrastRatio } from "@/lib/design/css";
import { siteFont } from "@/lib/design/samples";

type Ctx = CanvasRenderingContext2D;
export type Size = { w: number; h: number };
export type Rect = Size & { x: number; y: number };

/** One picture of a video, wherever it comes from. Draws the part `s` of it into `d`. */
export interface Frame extends Size {
  draw(x: Ctx, s: Rect, d: Rect): void;
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Which way a text runs, from its first letter. A canvas doesn't work it out, and puts the full stop on the wrong side. */
export function textDirection(text: string): "rtl" | "ltr" {
  return /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]|[\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u.test(text.match(/\p{L}/u)?.[0] ?? "") ? "rtl" : "ltr";
}

function newCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext("2d")!];
}

/* ---------------- Logo ---------------- */

export interface LogoSpec {
  /** Where it sits inside the gap, from 0 (left or top) to 1 (right or bottom). The same spot works for any video. */
  x: number;
  y: number;
  /** Width as a share of the picture, in percent. */
  size: number;
  /** Space to the edge, in percent of the picture's width. */
  gap: number;
  strength: number;
  tile: boolean;
  /** The part of the video it shows in, or null for all of it. */
  part: [number, number] | null;
  fade: boolean;
}
const FADE = 0.5;

/** The logo's place on a picture. A tall logo gets smaller when it wouldn't fit. */
export function logoBox({ x, y, size, gap }: Pick<LogoSpec, "x" | "y" | "size" | "gap">, frame: Size, logo: Size): Rect {
  const g = Math.min((frame.w * gap) / 100, frame.w * 0.4, frame.h * 0.4);
  const k = Math.min((frame.w * size) / 100 / logo.w, (frame.h - 2 * g) / logo.h, (frame.w - 2 * g) / logo.w);
  const w = logo.w * k;
  const h = logo.h * k;
  return { x: g + x * (frame.w - w - 2 * g), y: g + y * (frame.h - h - 2 * g), w, h };
}

/** Turns a dragged corner back into a spot, and snaps to the edges and the middle when it's close. */
export function logoSpot(spec: Pick<LogoSpec, "size" | "gap">, frame: Size, logo: Size, left: number, top: number): { x: number; y: number } {
  const near = logoBox({ ...spec, x: 0, y: 0 }, frame, logo);
  const far = logoBox({ ...spec, x: 1, y: 1 }, frame, logo);
  const spot = (v: number, a: number, b: number) => {
    const room = b - a;
    if (room < 1e-6) return 0.5;
    const n = clamp((v - a) / room, 0, 1);
    return [0, 0.5, 1].find((s) => Math.abs(n - s) * room < frame.w * 0.012) ?? n;
  };
  return { x: spot(left, near.x, far.x), y: spot(top, near.y, far.y) };
}

/** How strong the logo is at a moment, from 0 to 1. */
export function logoAlpha({ part, fade, strength }: Pick<LogoSpec, "part" | "fade" | "strength">, t: number): number {
  const full = strength / 100;
  if (!part) return full;
  const [a, b] = part;
  if (t < a || t > b) return 0;
  // A very short part still gets to full strength in its middle.
  const ramp = Math.min(FADE, (b - a) / 2);
  return fade && ramp > 0 ? full * clamp(Math.min(t - a, b - t) / ramp, 0, 1) : full;
}

export function drawLogo(x: Ctx, frame: Size, logo: HTMLCanvasElement, spec: LogoSpec, t: number) {
  const alpha = logoAlpha(spec, t);
  if (alpha <= 0) return;
  const at = logoBox(spec, frame, { w: logo.width, h: logo.height });
  x.save();
  x.globalAlpha = alpha;
  x.imageSmoothingQuality = "high";
  if (spec.tile) {
    x.translate(frame.w / 2, frame.h / 2);
    x.rotate(-0.42);
    const reach = Math.hypot(frame.w, frame.h) / 2 + Math.max(at.w, at.h);
    const across = at.w * 1.35;
    const down = Math.max(at.h * 2.4, at.w * 0.5);
    for (let j = -Math.ceil(reach / down); j * down <= reach; j++)
      for (let i = -Math.ceil(reach / across) - 1; i * across <= reach; i++) x.drawImage(logo, i * across + (j % 2 ? across / 2 : 0) - at.w / 2, j * down - at.h / 2, at.w, at.h);
  } else x.drawImage(logo, at.x, at.y, at.w, at.h);
  x.restore();
}

export type Behind = "none" | "shadow" | "box";
/** Words as a logo, on a canvas with nothing behind them. */
export function wordsLogo(words: string, ink: string, behind: Behind): HTMLCanvasElement {
  const text = words.trim() || " ";
  const px = 120;
  const [m, y] = newCanvas(1, 1);
  y.font = siteFont(700, px);
  const wide = y.measureText(text).width;
  // Very long text is drawn smaller, so the canvas stays a size every browser can make.
  const k = Math.min(1, 7000 / wide);
  const pad = behind === "box" ? 48 : 20;
  const H = 176 * k;
  [m.width, m.height] = [Math.ceil((wide + pad * 2) * k), Math.ceil(H)];
  if (behind === "box") {
    y.fillStyle = contrastRatio(ink, "#0f1115") >= 4.5 ? "#0f1115" : "#ffffff";
    y.beginPath();
    y.roundRect(0, 0, m.width, m.height, 36 * k);
    y.fill();
  }
  y.font = siteFont(700, px * k);
  y.fillStyle = ink;
  y.direction = textDirection(text);
  y.textAlign = "center";
  y.textBaseline = "middle";
  if (behind === "shadow") [y.shadowColor, y.shadowBlur, y.shadowOffsetY] = ["rgba(0,0,0,.75)", 18 * k, 4 * k];
  y.fillText(text, m.width / 2, H * 0.53);
  return m;
}

/* ---------------- Subtitles ---------------- */

export type CaptionStyle = "box" | "shadow" | "outline" | "yellow";
export type CaptionPlace = "top" | "middle" | "bottom";
export interface CaptionLook {
  style: CaptionStyle;
  place: CaptionPlace;
  /** Letter height, in percent of the picture's shorter side. */
  size: number;
  ink: string;
  box: string;
}

export function drawCaption(x: Ctx, frame: Size, text: string, look: CaptionLook) {
  if (!text.trim()) return;
  const px = (Math.min(frame.w, frame.h) * look.size) / 100;
  const lead = px * 1.28;
  x.save();
  x.font = siteFont(600, px);
  const rows = text.split("\n").flatMap((p) => breakLines(p, frame.w * 0.84, (t) => x.measureText(t).width).map((row) => ({ row, way: textDirection(p) })));
  const height = rows.length * lead;
  const edge = frame.h * 0.07;
  const top = look.place === "top" ? edge : look.place === "middle" ? (frame.h - height) / 2 : frame.h - edge - height;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.lineJoin = "round";
  rows.forEach(({ row, way }, i) => {
    x.direction = way;
    const mid = top + (i + 0.5) * lead;
    if (look.style === "box") {
      const w = x.measureText(row).width + px * 0.9;
      x.fillStyle = look.box;
      x.globalAlpha = 0.86;
      x.beginPath();
      x.roundRect((frame.w - w) / 2, mid - lead / 2, w, lead + 0.5, px * 0.16);
      x.fill();
      x.globalAlpha = 1;
    }
    const y = mid + px * 0.03;
    if (look.style === "outline" || look.style === "yellow") {
      x.strokeStyle = "#000000";
      x.lineWidth = px * 0.2;
      x.strokeText(row, frame.w / 2, y);
    }
    if (look.style === "shadow") [x.shadowColor, x.shadowBlur, x.shadowOffsetY] = ["rgba(0,0,0,.85)", px * 0.28, px * 0.05];
    x.fillStyle = look.style === "yellow" ? "#ffe14d" : look.ink;
    x.fillText(row, frame.w / 2, y);
    if (look.style === "shadow") x.fillText(row, frame.w / 2, y); // twice, for a shadow that holds up on a white wall
  });
  x.restore();
}

/* ---------------- Vertical video ---------------- */

export const SHAPES = { "9:16": [1080, 1920], "4:5": [1080, 1350], "1:1": [1080, 1080] } as const;
export type Shape = keyof typeof SHAPES;
export interface ShapeSpec {
  shape: Shape;
  /** Fill the frame and lose the sides, or show the whole picture. */
  way: "fill" | "fit";
  zoom: number;
  x: number;
  y: number;
  back: "blur" | "colour";
  blur: number;
  colour: string;
  /** Height of the whole picture on the screen, from 0 (top) to 100 (bottom). */
  height: number;
}

/** The part of the video that fills the new shape, in the video's own pixels. */
export function cropRect({ shape, zoom, x, y }: Pick<ShapeSpec, "shape" | "zoom" | "x" | "y">, v: Size): Rect {
  const [rw, rh] = SHAPES[shape];
  const k = Math.min(v.w / rw, v.h / rh) / Math.max(1, zoom / 100);
  const w = rw * k;
  const h = rh * k;
  return { x: x * (v.w - w), y: y * (v.h - h), w, h };
}

/** Where the whole picture sits when nothing is cut off. */
export function fitRect({ height }: Pick<ShapeSpec, "height">, v: Size, out: Size): Rect {
  const k = Math.min(out.w / v.w, out.h / v.h);
  const w = v.w * k;
  const h = v.h * k;
  return { x: (out.w - w) / 2, y: ((out.h - h) * height) / 100, w, h };
}

let tiny: [HTMLCanvasElement, Ctx] | null = null;
/** A soft copy that fills the picture. It's drawn tiny and stretched, because Safari can't blur on a canvas. */
function drawSoft(x: Ctx, frame: Frame, out: Size, blur: number) {
  tiny ??= newCanvas(1, 1);
  const [c, y] = tiny;
  const long = Math.round(56 - blur * 0.46);
  const k = long / Math.max(out.w, out.h);
  [c.width, c.height] = [Math.max(3, Math.round(out.w * k)), Math.max(3, Math.round(out.h * k))];
  const s = Math.max(out.w / frame.w, out.h / frame.h);
  const part = { w: out.w / s, h: out.h / s };
  y.imageSmoothingQuality = "high";
  frame.draw(y, { x: (frame.w - part.w) / 2, y: (frame.h - part.h) / 2, ...part }, { x: 0, y: 0, w: c.width, h: c.height });
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = "high";
  // A little too large, so the edges of the stretched copy stay out of sight.
  x.drawImage(c, -out.w * 0.04, -out.h * 0.04, out.w * 1.08, out.h * 1.08);
}

export function drawShape(x: Ctx, out: Size, frame: Frame, spec: ShapeSpec) {
  const all = { x: 0, y: 0, ...out };
  if (spec.way === "fill") return frame.draw(x, cropRect(spec, frame), all);
  if (spec.back === "blur") drawSoft(x, frame, out, spec.blur);
  else {
    x.fillStyle = spec.colour;
    x.fillRect(0, 0, out.w, out.h);
  }
  frame.draw(x, { x: 0, y: 0, w: frame.w, h: frame.h }, fitRect(spec, frame, out));
}
