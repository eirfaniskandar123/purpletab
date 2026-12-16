import type { PDFArray, PDFDict, PDFPage } from "pdf-lib";
import { frameOf, seenSize, toPage } from "./marks";
import { openPdf, stamp } from "./open";

/** Millimetres to PDF points. */
export const MM = 72 / 25.4;

/** How much to cut off each edge of a page as you see it, in points. */
export interface Edges {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export const NO_EDGES: Edges = { top: 0, bottom: 0, left: 0, right: 0 };

/** Keep at least this much of a page, in points, so a crop can't make it vanish. */
const MIN_SIDE = 36;

/** Make edges fit a page: never negative, and always leaving some of the page. */
export function clampEdges(e: Edges, w: number, h: number): Edges {
  const c = (v: number) => Math.max(0, Number.isFinite(v) ? v : 0);
  let { top, bottom, left, right } = { top: c(e.top), bottom: c(e.bottom), left: c(e.left), right: c(e.right) };
  if (left + right > w - MIN_SIDE) {
    const k = (w - MIN_SIDE) / (left + right);
    left *= k;
    right *= k;
  }
  if (top + bottom > h - MIN_SIDE) {
    const k = (h - MIN_SIDE) / (top + bottom);
    top *= k;
    bottom *= k;
  }
  return { top, bottom, left, right };
}

/** Pages to change, counted from 1. */
export type Which = "all" | "odd" | "even" | number;

export const pickPages = (which: Which, total: number): number[] =>
  Array.from({ length: total }, (_, i) => i + 1).filter((n) => (which === "all" ? true : which === "odd" ? n % 2 === 1 : which === "even" ? n % 2 === 0 : n === which));

/** Set a page's crop box so only the part inside the edges shows. The rest stays in the file. */
export function cropPage(page: PDFPage, edges: Edges) {
  const f = frameOf(page);
  const { w, h } = seenSize(f);
  const e = clampEdges(edges, w, h);
  const a = toPage(f, e.left, e.bottom);
  const b = toPage(f, w - e.right, h - e.top);
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  page.setCropBox(x, y, Math.abs(b.x - a.x), Math.abs(b.y - a.y));
}

/** Crop pages of a PDF. `edges` is per page, counted from 1; pages not listed stay as they are. */
export async function cropPdf(bytes: Uint8Array, edges: Map<number, Edges>): Promise<Uint8Array> {
  const doc = await openPdf(bytes);
  doc.getPages().forEach((p, i) => {
    const e = edges.get(i + 1);
    if (e) cropPage(p, e);
  });
  stamp(doc);
  return doc.save();
}

/**
 * Find the edges of the content on a drawn page: rows and columns with ink in them.
 * Light specks (under 0.5% of a row or column) are ignored, so scanner dust doesn't count.
 * Returns how much of each side is blank, as fractions of the page.
 */
export function blankEdges(data: Uint8ClampedArray, w: number, h: number, light = 235): { top: number; bottom: number; left: number; right: number } | null {
  const rows = new Uint32Array(h);
  const cols = new Uint32Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] > 0 && (data[i] < light || data[i + 1] < light || data[i + 2] < light)) {
        rows[y]++;
        cols[x]++;
      }
    }
  }
  const rowMin = Math.max(2, Math.round(w * 0.005));
  const colMin = Math.max(2, Math.round(h * 0.005));
  let top = 0;
  while (top < h && rows[top] < rowMin) top++;
  if (top === h) return null;
  let bottom = h - 1;
  while (bottom > top && rows[bottom] < rowMin) bottom--;
  let left = 0;
  while (left < w && cols[left] < colMin) left++;
  let right = w - 1;
  while (right > left && cols[right] < colMin) right--;
  return { top: top / h, bottom: (h - 1 - bottom) / h, left: left / w, right: (w - 1 - right) / w };
}

export const PAPER: Record<string, [number, number]> = {
  A4: [595.28, 841.89],
  Letter: [612, 792],
  Legal: [612, 1008],
  A3: [841.89, 1190.55],
  A5: [419.53, 595.28],
};

export interface ResizeOptions {
  /** Width and height of the paper, upright, in points. */
  paper: [number, number];
  /** Scale each page to fill the paper, or keep its size and centre it. */
  fit: "scale" | "keep";
  orientation: "same" | "portrait" | "landscape";
}

/** The paper a page goes on, as you see it, and how much the page is scaled. */
export function resizePlan(seen: { w: number; h: number }, o: ResizeOptions) {
  const [pw, ph] = o.paper;
  const landscape = o.orientation === "landscape" || (o.orientation === "same" && seen.w > seen.h);
  const tw = landscape ? Math.max(pw, ph) : Math.min(pw, ph);
  const th = landscape ? Math.min(pw, ph) : Math.max(pw, ph);
  const scale = o.fit === "scale" ? Math.min(tw / seen.w, th / seen.h) : 1;
  /** How much is cut off each side when the page is bigger than the paper, in points. */
  const cut = { x: Math.max(0, (seen.w * scale - tw) / 2), y: Math.max(0, (seen.h * scale - th) / 2) };
  return { w: tw, h: th, scale, cut };
}

/**
 * Put a page on new paper. The page's own drawing is scaled and moved, not redrawn,
 * so its text, links and form fields keep working.
 */
export function resizePage(lib: typeof import("pdf-lib"), page: PDFPage, o: ResizeOptions) {
  const f = frameOf(page);
  const plan = resizePlan(seenSize(f), o);
  // In the page's own (unturned) space, the paper's sides swap when the page is turned.
  const [W, H] = f.rotate % 180 ? [plan.h, plan.w] : [plan.w, plan.h];
  const s = plan.scale;
  const tx = (W - f.w * s) / 2 - s * f.x;
  const ty = (H - f.h * s) / 2 - s * f.y;
  const { context } = page.doc;
  const { PDFName, PDFNumber, PDFArray } = lib;
  page.node.normalize();
  const start = context.register(context.stream(`q ${num(s)} 0 0 ${num(s)} ${num(tx)} ${num(ty)} cm\n`));
  const end = context.register(context.stream("\nQ\n"));
  page.node.wrapContentStreams(start, end);
  page.setMediaBox(0, 0, W, H);
  page.setCropBox(0, 0, W, H);
  for (const box of ["TrimBox", "BleedBox", "ArtBox"]) page.node.delete(PDFName.of(box));
  // Move links and form fields with the drawing.
  const annots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray) as PDFArray | undefined;
  annots?.asArray().forEach((ref) => {
    const a = context.lookup(ref) as PDFDict | undefined;
    if (!a || typeof a.lookupMaybe !== "function") return;
    for (const key of ["Rect", "QuadPoints"]) {
      const arr = a.lookupMaybe(PDFName.of(key), PDFArray) as PDFArray | undefined;
      if (!arr) continue;
      const vals = arr.asArray().map((v) => (v instanceof PDFNumber ? v.asNumber() : 0));
      a.set(PDFName.of(key), context.obj(vals.map((v, i) => (i % 2 === 0 ? v * s + tx : v * s + ty))));
    }
  });
}

const num = (n: number) => (Math.round(n * 10000) / 10000).toString();

/** Put every page (or the chosen ones, counted from 1) on new paper. */
export async function resizePdf(bytes: Uint8Array, o: ResizeOptions, pages?: number[]): Promise<Uint8Array> {
  const lib = await import("pdf-lib");
  const doc = await openPdf(bytes);
  const only = pages && new Set(pages);
  doc.getPages().forEach((p, i) => {
    if (!only || only.has(i + 1)) resizePage(lib, p, o);
  });
  stamp(doc);
  return doc.save();
}
