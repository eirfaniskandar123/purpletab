import { openPdf, stamp } from "./open";

/**
 * Read page ranges such as "1-3, 5, 8-". Each comma-separated part is one group of pages (counted from 1).
 * "8-" runs to the last page, and "5-3" is read as 3 to 5.
 */
export function parseRanges(text: string, total: number): { parts: number[][] } | { error: string } {
  const parts: number[][] = [];
  const bits = text
    .split(/[,;\n]/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (!bits.length) return { error: "Type the pages to keep, like 1-3, 5" };
  for (const bit of bits) {
    const m = bit.match(/^(\d+)?\s*(?:(-|–|to)\s*(\d+)?)?$/i);
    if (!m || (!m[1] && !m[3])) return { error: `"${bit}" isn't a page or a range` };
    let from = m[1] ? Number(m[1]) : 1;
    let to = m[2] ? (m[3] ? Number(m[3]) : total) : from;
    if (from > to) [from, to] = [to, from];
    if (from < 1) return { error: "Pages start at 1" };
    if (to > total) return { error: `This PDF has ${total} ${total === 1 ? "page" : "pages"}, so "${bit}" is too far` };
    parts.push(Array.from({ length: to - from + 1 }, (_, i) => from + i));
  }
  return { parts };
}

/** Pages in groups of n: [1..n], [n+1..2n], … */
export function everyN(total: number, n: number): number[][] {
  const size = Math.max(1, Math.floor(n));
  const parts: number[][] = [];
  for (let p = 1; p <= total; p += size) parts.push(Array.from({ length: Math.min(size, total - p + 1) }, (_, i) => p + i));
  return parts;
}

/** "1-3", "5", or "2, 4-6" for a list of pages. */
export function describePages(pages: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < pages.length; ) {
    let j = i;
    while (j + 1 < pages.length && pages[j + 1] === pages[j] + 1) j++;
    out.push(i === j ? `${pages[i]}` : `${pages[i]}-${pages[j]}`);
    i = j + 1;
  }
  return out.join(", ");
}

/** Make one PDF per group of pages. */
export async function extractParts(input: Uint8Array, parts: number[][], onProgress?: (done: number) => void): Promise<Uint8Array[]> {
  const { PDFDocument } = await import("pdf-lib");
  const src = await openPdf(input);
  const out: Uint8Array[] = [];
  for (const part of parts) {
    const doc = await PDFDocument.create();
    for (const p of await doc.copyPages(src, part.map((n) => n - 1))) doc.addPage(p);
    stamp(doc);
    out.push(await doc.save());
    onProgress?.(out.length);
  }
  return out;
}

/** One page of the new PDF: which page it comes from (counted from 0) and how far to turn it, in degrees. */
export interface PagePlan {
  from: number;
  turn: number;
}

/** Turn an angle into 0, 90, 180 or 270. */
export const normAngle = (deg: number) => (((Math.round(deg / 90) * 90) % 360) + 360) % 360;

/** Build a PDF with the pages in a new order, some turned, some left out. Turning adds to each page's own rotation. */
export async function organisePages(input: Uint8Array, plan: PagePlan[]): Promise<Uint8Array> {
  const { PDFDocument, degrees } = await import("pdf-lib");
  const src = await openPdf(input);
  const doc = await PDFDocument.create();
  const copied = await doc.copyPages(
    src,
    plan.map((p) => p.from),
  );
  copied.forEach((page, i) => {
    const turn = normAngle(plan[i].turn);
    if (turn) page.setRotation(degrees(normAngle(page.getRotation().angle + turn)));
    doc.addPage(page);
  });
  stamp(doc);
  return doc.save();
}
