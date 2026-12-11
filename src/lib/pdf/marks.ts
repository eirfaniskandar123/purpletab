import type { PDFFont, PDFPage } from "pdf-lib";
import { normAngle } from "./pages";
import { openPdf, stamp } from "./open";

/** The visible area of a page and how it is turned on screen. */
export interface PageFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: 0 | 90 | 180 | 270;
}

export function frameOf(page: PDFPage): PageFrame {
  const { x, y, width, height } = page.getCropBox();
  return { x, y, w: width, h: height, rotate: normAngle(page.getRotation().angle) as PageFrame["rotate"] };
}

/** Width and height of the page as you see it (turned pages swap them). */
export const seenSize = (f: PageFrame) => (f.rotate % 180 ? { w: f.h, h: f.w } : { w: f.w, h: f.h });

/**
 * Turn a point on the page as you see it (from its bottom-left corner, in points)
 * into the page's own coordinates, allowing for the crop box and the page's rotation.
 */
export function toPage(f: PageFrame, sx: number, sy: number): { x: number; y: number } {
  let u: number;
  let v: number;
  if (f.rotate === 90) [u, v] = [f.w - sy, sx];
  else if (f.rotate === 180) [u, v] = [f.w - sx, f.h - sy];
  else if (f.rotate === 270) [u, v] = [sy, f.h - sx];
  else [u, v] = [sx, sy];
  return { x: f.x + u, y: f.y + v };
}

/** Draw text that looks upright on screen, starting at a point as you see the page, turned by `angle` (anticlockwise). */
type Lib = typeof import("pdf-lib");

function drawSeen({ degrees, rgb }: Lib, page: PDFPage, text: string, o: { sx: number; sy: number; angle?: number; size: number; font: PDFFont; color: [number, number, number]; opacity?: number }) {
  const f = frameOf(page);
  const at = toPage(f, o.sx, o.sy);
  page.drawText(text, { x: at.x, y: at.y, size: o.size, font: o.font, color: rgb(...o.color), opacity: o.opacity, rotate: degrees((o.angle ?? 0) + f.rotate) });
}

/** Plain-language error when the built-in font can't show some letters. */
export class FontError extends Error {}

function checkText(font: PDFFont, text: string) {
  try {
    font.encodeText(text);
  } catch {
    throw new FontError("Some letters can't be shown with the PDF font yet. Use Latin letters, numbers and common symbols.");
  }
}

export type Corner = "bottom-center" | "bottom-right" | "bottom-left" | "top-center" | "top-right" | "top-left";
export type NumberFormat = "n" | "page-n" | "page-n-of" | "n-of";

export function numberText(format: NumberFormat, n: number, total: number) {
  if (format === "page-n") return `Page ${n}`;
  if (format === "page-n-of") return `Page ${n} of ${total}`;
  if (format === "n-of") return `${n} / ${total}`;
  return String(n);
}

export interface NumberOptions {
  position: Corner;
  format: NumberFormat;
  /** The number on the first numbered page. */
  start: number;
  /** Leave the first page (a cover) without a number. */
  skipFirst: boolean;
  size: number;
  color: [number, number, number];
  /** The last number, for "of N". Worked out from the file when left out (previews of one page set it). */
  total?: number;
}

/** Add page numbers. Margins are measured from the page as you see it, so turned and cropped pages get them in the right place. */
export async function addPageNumbers(input: Uint8Array, o: NumberOptions): Promise<Uint8Array> {
  const lib = await import("pdf-lib");
  const doc = await openPdf(input);
  const font = await doc.embedFont(lib.StandardFonts.Helvetica);
  const pages = doc.getPages();
  const numbered = o.skipFirst ? pages.length - 1 : pages.length;
  const margin = Math.max(18, o.size * 2.2);
  pages.forEach((page, i) => {
    if (o.skipFirst && i === 0) return;
    const n = o.start + i - (o.skipFirst ? 1 : 0);
    const text = numberText(o.format, n, o.total ?? o.start + numbered - 1);
    const tw = font.widthOfTextAtSize(text, o.size);
    const { w, h } = seenSize(frameOf(page));
    const [v, hz] = o.position.split("-");
    const sx = hz === "left" ? margin : hz === "right" ? w - margin - tw : (w - tw) / 2;
    const sy = v === "bottom" ? margin : h - margin - o.size * 0.72;
    drawSeen(lib, page, text, { sx, sy, size: o.size, font, color: o.color });
  });
  stamp(doc);
  return doc.save();
}

export type WatermarkLayout = "diagonal" | "straight" | "tiled";

export interface WatermarkOptions {
  text: string;
  layout: WatermarkLayout;
  /** Text width as a share of the page (diagonal or straight), 0 to 1. */
  scale: number;
  opacity: number;
  color: [number, number, number];
}

/** Add a text watermark to every page, centred and upright as you see each page. */
export async function addWatermark(input: Uint8Array, o: WatermarkOptions): Promise<Uint8Array> {
  const lib = await import("pdf-lib");
  const doc = await openPdf(input);
  const font = await doc.embedFont(lib.StandardFonts.HelveticaBold);
  const text = o.text.trim();
  checkText(font, text);
  for (const page of doc.getPages()) {
    const { w, h } = seenSize(frameOf(page));
    const diagonal = o.layout !== "straight";
    const angle = diagonal ? (Math.atan2(h, w) * 180) / Math.PI : 0;
    const span = diagonal ? Math.hypot(w, h) : w;
    const unit = font.widthOfTextAtSize(text, 1) || 1;
    const size = Math.max(6, Math.min((span * (o.layout === "tiled" ? o.scale * 0.35 : o.scale)) / unit, 400));
    const tw = unit * size;
    const ch = size * 0.7;
    const a = (angle * Math.PI) / 180;
    // Start point so the text's middle sits on (cx, cy) after turning.
    const startAt = (cx: number, cy: number) => ({ sx: cx - (Math.cos(a) * tw) / 2 + (Math.sin(a) * ch) / 2, sy: cy - (Math.sin(a) * tw) / 2 - (Math.cos(a) * ch) / 2 });
    const centres: [number, number][] = [];
    if (o.layout === "tiled") {
      const stepX = tw * 0.9 + size * 2;
      const stepY = size * 5;
      for (let cy = stepY / 2; cy < h; cy += stepY) for (let cx = (Math.round(cy / stepY) % 2 ? stepX / 2 : 0) + stepX / 4; cx < w + stepX / 2; cx += stepX) centres.push([cx, cy]);
    } else centres.push([w / 2, h / 2]);
    for (const [cx, cy] of centres) drawSeen(lib, page, text, { ...startAt(cx, cy), angle, size, font, color: o.color, opacity: o.opacity });
  }
  stamp(doc);
  return doc.save();
}

/** "#336699" → [0.2, 0.4, 0.6] */
export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1], 16) : 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** A box on the page as you see it, as shares of its width and height, measured from the top-left corner. */
export interface SeenBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where to draw an image so it fills a seen box upright: its bottom-left corner, size and turn (pdf-lib's drawImage options). */
export function boxToPage(f: PageFrame, b: SeenBox) {
  const { w, h } = seenSize(f);
  const at = toPage(f, b.left * w, (1 - b.top - b.height) * h);
  return { x: at.x, y: at.y, width: b.width * w, height: b.height * h, rotate: f.rotate };
}

/** Put a PNG (a signature) on one page (counted from 0), filling a box as you see that page. */
export async function addImage(input: Uint8Array, png: Uint8Array, pageIndex: number, box: SeenBox): Promise<Uint8Array> {
  const { degrees } = await import("pdf-lib");
  const doc = await openPdf(input);
  const page = doc.getPage(pageIndex);
  const img = await doc.embedPng(png);
  const at = boxToPage(frameOf(page), box);
  page.drawImage(img, { x: at.x, y: at.y, width: at.width, height: at.height, rotate: degrees(at.rotate) });
  stamp(doc);
  return doc.save();
}
