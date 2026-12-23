import type { PDFArray, PDFDict, PDFDocument } from "pdf-lib";
import { frameOf, seenSize } from "./marks";
import { openPdf, stamp } from "./open";

/** A box on a page as you see it, in points from the top-left corner. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A run of text on a page as you see it: where its line starts, which way it runs, and how big it is. */
export interface Run {
  str: string;
  /** Start of the line the letters sit on. */
  x: number;
  y: number;
  /** Direction of the text (unit vector) and "up" for its letters (unit vector), on screen. */
  ux: number;
  uy: number;
  nx: number;
  ny: number;
  /** Length along the line, and font size. */
  w: number;
  h: number;
}

/** Two PDF matrices combined: first `n`, then `m`. */
export function multiply(m: number[], n: number[]): number[] {
  return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
}

/** The text runs of one PDF.js page, at scale 1. */
export async function readRuns(page: import("pdfjs-dist").PDFPageProxy): Promise<Run[]> {
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const runs: Run[] = [];
  for (const it of content.items) {
    if (!("str" in it) || !it.str) continue;
    const [a, b, c, d, e, f] = multiply(viewport.transform, it.transform as number[]);
    const lu = Math.hypot(a, b) || 1;
    const ln = Math.hypot(c, d) || 1;
    runs.push({ str: it.str, x: e, y: f, ux: a / lu, uy: b / lu, nx: c / ln, ny: d / ln, w: it.width, h: ln });
  }
  return runs;
}

/** Widths of the letters space to ~ in Helvetica, in thousandths of the font size. */
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667,
  778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

/** A letter's rough width: Helvetica's for plain letters, wide for Chinese, Japanese and Korean, average for the rest. */
function letterWidth(ch: string): number {
  const c = ch.codePointAt(0) ?? 32;
  if (c >= 32 && c <= 126) return HELVETICA[c - 32];
  if ((c >= 0x1100 && c <= 0x11ff) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xff00 && c <= 0xff60)) return 1000;
  return 556;
}

/** Where letter `i` of a run starts, along the line: letter widths, stretched to the run's real length. */
export function letterOffsets(str: string, total: number): number[] {
  const ws = [...str].map(letterWidth);
  const sum = ws.reduce((a, b) => a + b, 0) || 1;
  const out = [0];
  for (const w of ws) out.push(out[out.length - 1] + (w / sum) * total);
  return out;
}

/** The box around letters `from` to `to` of a run, a little bigger than the letters. */
export function boxOf(r: Run, from: number, to: number): Box {
  const at = letterOffsets(r.str, r.w);
  const a = at[Math.min(from, at.length - 1)];
  const b = at[Math.min(to, at.length - 1)];
  const up = r.h * 0.95;
  const down = r.h * 0.28;
  const pts = [
    [a, -down],
    [b, -down],
    [a, up],
    [b, up],
  ].map(([s, t]) => [r.x + r.ux * s + r.nx * t, r.y + r.uy * s + r.ny * t]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const pad = r.h * 0.1;
  const x = Math.min(...xs) - pad;
  const y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) - x + pad, h: Math.max(...ys) - y + pad };
}

/**
 * All the text of a page in reading order, with each letter pointing back to its run.
 * With `columns`, a wide gap on a line becomes a tab, so words in two columns stay apart.
 */
export function pageString(runs: Run[], columns = false): { text: string; at: ({ run: number; i: number } | null)[] } {
  let text = "";
  const at: ({ run: number; i: number } | null)[] = [];
  runs.forEach((r, k) => {
    const prev = runs[k - 1];
    if (prev) {
      // Same line if the next run starts about where the last one ended.
      const ex = prev.x + prev.ux * prev.w;
      const ey = prev.y + prev.uy * prev.w;
      const along = (r.x - ex) * prev.ux + (r.y - ey) * prev.uy;
      const across = Math.abs((r.x - ex) * prev.nx + (r.y - ey) * prev.ny);
      const sep = across > prev.h * 0.5 ? "\n" : columns && along > prev.h * 1.5 ? "\t" : along > prev.h * 0.15 && !/\s$/.test(prev.str) && !/^\s/.test(r.str) ? " " : "";
      for (const ch of sep) {
        text += ch;
        at.push(null);
      }
    }
    for (let i = 0; i < r.str.length; i++) {
      // The gap itself can arrive as one wide space.
      text += columns && prev && !r.str.trim() && r.w > prev.h * 1.5 ? "\t" : r.str[i];
      at.push({ run: k, i });
    }
  });
  return { text, at };
}

export interface Found {
  text: string;
  boxes: Box[];
}

/** Every match of a pattern on a page, with boxes over its letters (one box per run it covers). */
export function findIn(runs: Run[], re: RegExp, columns = false): Found[] {
  const { text, at } = pageString(runs, columns);
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  const out: Found[] = [];
  for (const m of text.matchAll(g)) {
    if (!m[0]) continue;
    const start = m.index ?? 0;
    const spans = new Map<number, [number, number]>();
    for (let c = start; c < start + m[0].length; c++) {
      const p = at[c];
      if (!p) continue;
      const s = spans.get(p.run);
      spans.set(p.run, s ? [Math.min(s[0], p.i), Math.max(s[1], p.i + 1)] : [p.i, p.i + 1]);
    }
    const boxes = [...spans].map(([k, [a, b]]) => boxOf(runs[k], a, b));
    if (boxes.length) out.push({ text: m[0].replace(/\s+/g, " "), boxes });
  }
  return out;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A search for typed words: any case, any spacing between words. */
export function wordsPattern(q: string): RegExp | null {
  const parts = q.trim().split(/\s+/).filter(Boolean);
  return parts.length ? new RegExp(parts.map(escape).join("\\s*"), "giu") : null;
}

export type Quick = "emails" | "phones" | "numbers";

/**
 * Phone numbers, as they're written in most places: with a + or a 0 first, or as (212) 555-0123, 212-555-0123 and 555-0123.
 * A piece in the middle of a longer number, such as a card number, isn't one.
 */
const PHONES = new RegExp(
  [
    String.raw`\+ ?\(?\d[\d ().-]{5,}\d`,
    String.raw`(?<!\d)\(0[\d ().-]{5,}\d`,
    String.raw`(?<!\d[ ().-]{0,2})0[\d ().-]{5,}\d`,
    String.raw`(?<![\d./-])(?:1[-. ]?)?\(\d{3}\) ?\d{3}[-. ]?\d{4}(?![-./]?\d)`,
    String.raw`(?<![\d./-])(?:1-)?(?:\d{3}-)?\d{3}-\d{4}(?![-./]?\d)`,
    String.raw`(?<!\d[ ./-]?)(?:1[. ])?\d{3}([-. ])\d{3}[-. ]\d{4}(?![-. /]?\d)`,
  ].join("|"),
  "g",
);

/** Long numbers, with the two letters an IBAN starts with (MY12 3456 …). */
const NUMBERS = /(?:\b[A-Z]{2}(?=\d\d))?\d[\d .-]{8,}\d/g;

const digits = (s: string) => s.replace(/\D/g, "").length;

/** Emails, phone numbers, and card or bank numbers. */
export function quickFind(runs: Run[], kind: Quick): Found[] {
  if (kind === "emails") return findIn(runs, /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu);
  const find = (re: RegExp, from: number, to: number, columns = false) =>
    findIn(runs, re, columns)
      .map((f) => ({ ...f, text: f.text.trim() }))
      // Dates and times have their own shapes; leave them alone.
      .filter((f) => digits(f.text) >= from && digits(f.text) <= to && !/^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}$/.test(f.text));
  if (kind === "numbers") return find(NUMBERS, 12, 34);
  // One number can be spread out with wide gaps, as on a form. Two numbers side by side only show up column by column.
  const spread = find(PHONES, 7, 15);
  const covered = (f: Found) => f.boxes.every((b) => spread.some((g) => g.boxes.some((c) => b.x >= c.x - 0.5 && b.y >= c.y - 0.5 && b.x + b.w <= c.x + c.w + 0.5 && b.y + b.h <= c.y + c.h + 0.5)));
  return [...spread, ...find(PHONES, 7, 15, true).filter((f) => !covered(f))];
}

/** A marked page drawn as a picture, with the boxes already painted on it. */
export interface DrawnPage {
  /** Counted from 1. */
  page: number;
  bytes: Uint8Array;
  type: "jpg" | "png";
}

export interface RedactOptions {
  /** Box colour. */
  colour: "black" | "white";
  /** Leave out the title, author, comments, form data, bookmarks and attachments. */
  removeHidden: boolean;
}

/**
 * Build the redacted PDF. Marked pages become their pictures, so the text under the boxes is gone;
 * the boxes are drawn on top again as solid shapes. Other pages are copied as they are.
 * The result is a new document, so bookmarks, attachments, scripts and form data are never carried over.
 */
export async function buildRedacted(bytes: Uint8Array, drawn: DrawnPage[], boxes: Map<number, Box[]>, o: RedactOptions): Promise<Uint8Array> {
  const lib = await import("pdf-lib");
  const src = await openPdf(bytes);
  const out = await lib.PDFDocument.create({ updateMetadata: false });
  const byPage = new Map(drawn.map((d) => [d.page, d]));
  const total = src.getPageCount();
  const copied = await out.copyPages(
    src,
    Array.from({ length: total }, (_, i) => i).filter((i) => !byPage.has(i + 1)),
  );
  let next = 0;
  const fill = o.colour === "black" ? lib.rgb(0, 0, 0) : lib.rgb(1, 1, 1);
  for (let i = 0; i < total; i++) {
    const d = byPage.get(i + 1);
    if (!d) {
      const p = out.addPage(copied[next++]);
      if (o.removeHidden) keepOnlyLinks(lib, out, p.node);
      continue;
    }
    const { w, h } = seenSize(frameOf(src.getPage(i)));
    const img = d.type === "png" ? await out.embedPng(d.bytes) : await out.embedJpg(d.bytes);
    const page = out.addPage([w, h]);
    page.drawImage(img, { x: 0, y: 0, width: w, height: h });
    for (const b of boxes.get(i + 1) ?? []) page.drawRectangle({ x: b.x, y: h - b.y - b.h, width: b.w, height: b.h, color: fill });
  }
  if (!o.removeHidden) copyInfo(src, out);
  stamp(out);
  return out.save();
}

function copyInfo(src: PDFDocument, out: PDFDocument) {
  const title = src.getTitle();
  const author = src.getAuthor();
  const subject = src.getSubject();
  const keywords = src.getKeywords();
  const creator = src.getCreator();
  const made = src.getCreationDate();
  if (title) out.setTitle(title);
  if (author) out.setAuthor(author);
  if (subject) out.setSubject(subject);
  if (keywords) out.setKeywords(keywords.split(/[;,]\s*/));
  if (creator) out.setCreator(creator);
  if (made) out.setCreationDate(made);
}

/** Remove comments, form fields and other notes from a page, keeping links. */
function keepOnlyLinks(lib: typeof import("pdf-lib"), doc: PDFDocument, node: PDFDict) {
  const { PDFName, PDFArray } = lib;
  const annots = node.lookupMaybe(PDFName.of("Annots"), PDFArray) as PDFArray | undefined;
  if (!annots) return;
  const keep = annots.asArray().filter((ref) => {
    const a = doc.context.lookup(ref) as PDFDict | undefined;
    return a?.get(PDFName.of("Subtype"))?.toString() === "/Link";
  });
  if (keep.length) node.set(PDFName.of("Annots"), doc.context.obj(keep));
  else node.delete(PDFName.of("Annots"));
}
