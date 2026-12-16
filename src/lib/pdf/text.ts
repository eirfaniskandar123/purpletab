/**
 * PDF to text. The page reading uses PDF.js; everything after that works on plain lists of text pieces,
 * so it can be tested without drawing anything.
 */

/** One piece of text on a page, as you see it: x from the left, y from the top, in points. */
export interface Piece {
  str: string;
  x: number;
  y: number;
  w: number;
  /** The font size, roughly. */
  h: number;
}

export interface Line {
  text: string;
  pieces: Piece[];
  y: number;
  h: number;
}

export interface PageText {
  lines: Line[];
  width: number;
  height: number;
}

/** Group pieces into lines: pieces whose middles sit at about the same height, left to right. */
export function toLines(pieces: Piece[]): Line[] {
  const items = pieces.filter((p) => p.str.length > 0).sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: { pieces: Piece[]; y: number; h: number }[] = [];
  for (const p of items) {
    const mid = p.y + p.h / 2;
    const line = lines.find((l) => Math.abs(l.y + l.h / 2 - mid) < Math.max(2, Math.min(l.h, p.h) * 0.5));
    if (line) {
      line.pieces.push(p);
      line.h = Math.max(line.h, p.h);
    } else lines.push({ pieces: [p], y: p.y, h: p.h });
  }
  return lines
    .map((l) => {
      const ps = l.pieces.sort((a, b) => a.x - b.x);
      return { pieces: ps, y: l.y, h: l.h, text: joinPieces(ps) };
    })
    .filter((l) => l.text.trim().length > 0)
    .sort((a, b) => a.y - b.y);
}

/** Join pieces on one line, adding a space where there is a visible gap and no space already. */
function joinPieces(ps: Piece[]): string {
  let out = "";
  let end = -Infinity;
  for (const p of ps) {
    const gap = p.x - end;
    if (out && gap > p.h * 0.2 && !/\s$/.test(out) && !/^\s/.test(p.str)) out += " ";
    out += p.str;
    end = p.x + p.w;
  }
  return out.replace(/\s+$/, "");
}

/** A line with its numbers swapped for #, so "Page 3 of 9" and "Page 4 of 9" match. */
const shape = (s: string) => s.trim().replace(/\d+/g, "#").replace(/\s+/g, " ").toLowerCase();

/** A line that is only a page number: "3", "- 3 -", "Page 3", "3 of 9", "Page 3 of 9". */
const PAGE_NO = /^[-–—\s]*(page\s*)?\d+(\s*(of|\/)\s*\d+)?[-–—\s]*$/i;

/**
 * The lines at the top or bottom of pages that are headers, footers or page numbers:
 * the same words (numbers aside) near the edge of most pages, or a lone page number.
 * Returns, per page, the indexes of the lines to leave out.
 */
export function repeatedEdges(pages: PageText[], edge = 2): Set<number>[] {
  const counts = new Map<string, number>();
  const edges = pages.map((p) => {
    const n = p.lines.length;
    const idx = [...new Set([...Array(Math.min(edge, n)).keys(), ...Array.from({ length: Math.min(edge, n) }, (_, i) => n - 1 - i)])];
    return idx;
  });
  pages.forEach((p, i) => {
    const seen = new Set<string>();
    for (const j of edges[i]) seen.add(shape(p.lines[j].text));
    for (const s of seen) counts.set(s, (counts.get(s) ?? 0) + 1);
  });
  const need = pages.length >= 3 ? Math.ceil(pages.length * 0.6) : 2;
  return pages.map((p, i) => {
    const out = new Set<number>();
    for (const j of edges[i]) {
      const t = p.lines[j].text;
      if (PAGE_NO.test(t) || (pages.length >= 2 && (counts.get(shape(t)) ?? 0) >= need)) out.add(j);
    }
    return out;
  });
}

export interface TextOptions {
  mode: "flow" | "layout";
  /** Join "invest-" + "ment" into "investment". */
  joinHyphens: boolean;
  /** Leave out headers, footers and page numbers. */
  dropEdges: boolean;
  /** Put "--- Page 3 ---" before each page. */
  markPages: boolean;
}

/** Ends with a letter and a hyphen, and the next line starts with a small letter. */
const splitWord = (a: string, b: string) => /\p{L}-$/u.test(a) && /^\p{Ll}/u.test(b);

/** One page as paragraphs: lines close together are joined with spaces, bigger gaps start a new paragraph. */
export function flowPage(lines: Line[], joinHyphens: boolean): string {
  if (!lines.length) return "";
  const gaps = lines.slice(1).map((l, i) => l.y - lines[i].y);
  const usual = median(gaps.filter((g) => g > 0)) || lines[0].h * 1.2;
  const width = (l: Line) => {
    const last = l.pieces[l.pieces.length - 1];
    return last.x + last.w - l.pieces[0].x;
  };
  const widest = Math.max(...lines.map(width));
  const paras: string[] = [];
  let cur = lines[0].text.trim();
  for (let i = 1; i < lines.length; i++) {
    const prev = lines[i - 1];
    const l = lines[i];
    const t = l.text.trim();
    const gap = l.y - prev.y;
    const newPara = gap > usual * 1.45 || l.h > prev.h * 1.25 || prev.h > l.h * 1.25;
    if (newPara) {
      paras.push(cur);
      cur = t;
    } else if (joinHyphens && splitWord(cur, t)) cur = cur.slice(0, -1) + t;
    // A line that stops well short of the others ends there, as in a list or an address.
    else if (width(prev) < widest * 0.65) cur += "\n" + t;
    else cur += " " + t;
  }
  paras.push(cur);
  return paras.join("\n\n");
}

/** One page with its layout: each piece placed by its distance from the left, so columns line up. */
export function layoutPage(lines: Line[], joinHyphens: boolean): string {
  const all = lines.flatMap((l) => l.pieces).filter((p) => p.str.trim());
  if (!all.length) return "";
  const charW = median(all.map((p) => p.w / Math.max(1, p.str.length))) || 5;
  const left = Math.min(...all.map((p) => p.x));
  const usual = median(lines.slice(1).map((l, i) => l.y - lines[i].y).filter((g) => g > 0)) || lines[0].h * 1.2;
  const rows: string[] = [];
  lines.forEach((l, i) => {
    if (i > 0 && l.y - lines[i - 1].y > usual * 1.6) rows.push("");
    let row = "";
    l.pieces.forEach((p, k) => {
      const col = Math.round((p.x - left) / charW);
      const prev = l.pieces[k - 1];
      if (row.length < col) row += " ".repeat(col - row.length);
      else if (prev && !/\s$/.test(row) && !/^\s/.test(p.str) && p.x - (prev.x + prev.w) > p.h * 0.2) row += " ";
      row += p.str;
    });
    rows.push(row.replace(/\s+$/, ""));
  });
  if (joinHyphens) {
    for (let i = 0; i < rows.length - 1; i++) {
      const next = rows[i + 1].trimStart();
      if (splitWord(rows[i], next)) {
        const word = next.match(/^\S+/)?.[0] ?? "";
        rows[i] = rows[i].slice(0, -1) + word;
        rows[i + 1] = rows[i + 1].replace(/^(\s*)\S+\s?/, "$1");
      }
    }
  }
  return rows.join("\n").replace(/\n{3,}/g, "\n\n");
}

/** The whole text, from the pages you kept (counted from 1). */
export function assemble(pages: PageText[], keep: number[], o: TextOptions): string {
  const drop = o.dropEdges ? repeatedEdges(pages) : pages.map(() => new Set<number>());
  const parts: string[] = [];
  for (const n of keep) {
    const p = pages[n - 1];
    if (!p) continue;
    const lines = p.lines.filter((_, j) => !drop[n - 1].has(j));
    const body = o.mode === "flow" ? flowPage(lines, o.joinHyphens) : layoutPage(lines, o.joinHyphens);
    if (o.markPages) parts.push(`--- Page ${n} ---\n\n${body}`.trimEnd());
    else if (body) parts.push(body);
  }
  return parts.join("\n\n");
}

/** Words and characters in a text. */
export function countText(text: string) {
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
  return { words, chars: [...text].length };
}

function median(xs: number[]) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  // The lower middle, so a few big gaps between paragraphs don't count as the usual line gap.
  return s[Math.floor((s.length - 1) / 2)];
}

/** The text pieces of one PDF.js page, as you see it. */
export async function readPage(page: import("pdfjs-dist").PDFPageProxy): Promise<PageText> {
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const pieces: Piece[] = [];
  for (const it of content.items) {
    if (!("str" in it) || !it.str) continue;
    const [a, b, c, d, e, f] = it.transform as number[];
    const [x, y] = viewport.convertToViewportPoint(e, f);
    const h = Math.hypot(c, d) || Math.hypot(a, b) || it.height;
    // Width along the line as you see it, and y measured to the top of the letters.
    pieces.push({ str: it.str, x, y: y - h, w: it.width, h });
  }
  return { lines: toLines(pieces), width: viewport.width, height: viewport.height };
}
