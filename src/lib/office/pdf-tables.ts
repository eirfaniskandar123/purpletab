/**
 * Finding tables on a PDF page. Tables with drawn lines are read from the lines. Others are found from the empty
 * strips that run down between the words. Both give column lines that people can move, and `recut` puts the words
 * back into cells afterwards. All measures are in points, from the top left of the page.
 */
import type { PDFPageProxy } from "pdfjs-dist";
import { formatNumber } from "@/lib/sheet/numfmt";
import { Looks, type OutCell, type OutRow, type OutSheet, writeBook } from "./out";
import { BOLD_FONT, fitCols, PLAIN } from "./source";
import { isCode, type NumberStyle, readNumber } from "./values";

export interface Word {
  s: string;
  /** The left end, and the line the letters stand on. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** For a scan, how sure the reader is, from 0 to 1. */
  sure?: number;
}
export interface TextLine {
  y: number;
  h: number;
  i: Word[];
}
interface Across {
  y: number;
  a: number;
  b: number;
}
interface Down {
  x: number;
  a: number;
  b: number;
}
export interface Ruling {
  H: Across[];
  V: Down[];
}
export interface TableRow {
  cells: string[];
  /** The least sure word in each cell, for a scan. */
  sure: number[];
  top: number;
  bottom: number;
}
export interface Found {
  how: "lines" | "space";
  name: string;
  /** Where the columns start and end. */
  x: number[];
  top: number;
  bottom: number;
  rows: TableRow[];
  /** It may be text that happens to line up, so it starts unticked. */
  weak: boolean;
  words: TextLine[];
  /** Which drawn row a place is in. */
  band?: (x: number, y: number) => number;
}

type Matrix = number[];
const mul = (m: Matrix, n: Matrix): Matrix => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const middle = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0;

/* ---------- reading a page ---------- */

/** A page with more lines than this is a drawing or a map. */
const MAX_LINES = 3000;

/** Straight lines drawn on the page: thin boxes, and the sides of drawn ones. */
export async function readRuling(page: PDFPageProxy, OPS: Record<string, number>): Promise<Ruling> {
  const list = await page.getOperatorList();
  let m: Matrix = page.getViewport({ scale: 1 }).transform;
  const stack: Matrix[] = [];
  const H: Across[] = [];
  const V: Down[] = [];
  const seg = (a: number[], b: number[]) => {
    if (Math.abs(a[1] - b[1]) < 1 && Math.abs(a[0] - b[0]) > 4) H.push({ y: (a[1] + b[1]) / 2, a: Math.min(a[0], b[0]), b: Math.max(a[0], b[0]) });
    else if (Math.abs(a[0] - b[0]) < 1 && Math.abs(a[1] - b[1]) > 4) V.push({ x: (a[0] + b[0]) / 2, a: Math.min(a[1], b[1]), b: Math.max(a[1], b[1]) });
  };
  const STROKE = new Set([OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
  const FILL = new Set([OPS.fill, OPS.eoFill]);
  for (let i = 0; i < list.fnArray.length; i++) {
    const [f, g] = [list.fnArray[i], list.argsArray[i]];
    if (f === OPS.save) stack.push(m);
    else if (f === OPS.restore) m = stack.pop() ?? m;
    else if (f === OPS.transform) m = mul(m, g);
    else if (f === OPS.paintFormXObjectBegin) {
      stack.push(m);
      if (g[0]) m = mul(m, g[0]);
    } else if (f === OPS.paintFormXObjectEnd) m = stack.pop() ?? m;
    else if (f === OPS.constructPath) {
      const [op, data] = g as [number, [ArrayLike<number> | null]];
      const d = data?.[0];
      const stroke = STROKE.has(op);
      if (!d || (!stroke && !FILL.has(op))) continue;
      for (const s of subpaths(d, m)) {
        const [xs, ys] = [s.map((p) => p[0]), s.map((p) => p[1])];
        const [x, y] = [Math.min(...xs), Math.min(...ys)];
        const [w, h] = [Math.max(...xs) - x, Math.max(...ys) - y];
        if (h < 3 && w > 4) seg([x, y + h / 2], [x + w, y + h / 2]);
        else if (w < 3 && h > 4) seg([x + w / 2, y], [x + w / 2, y + h]);
        else if (stroke) for (let j = 1; j < s.length; j++) seg(s[j - 1], s[j]);
      }
      if (H.length + V.length > MAX_LINES * 4) return { H: [], V: [] };
    }
  }
  const out = { H: joined(H, "y"), V: joined(V, "x") };
  return out.H.length + out.V.length > MAX_LINES ? { H: [], V: [] } : out;
}
/** PDF.js packs a path as numbers: 0 moves, 1 draws a line, 2 and 3 are curves, 4 goes back to the start. */
function subpaths(d: ArrayLike<number>, m: Matrix): number[][][] {
  const at = (x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const out: number[][][] = [];
  let points: number[][] = [];
  let first: number[] = [];
  let curved = false;
  const end = () => {
    if (points.length > 1 && !curved) out.push(points);
    [points, curved] = [[], false];
  };
  for (let k = 0; k < d.length; ) {
    const c = d[k++];
    if (c === 0) {
      end();
      points = [(first = at(d[k], d[k + 1]))];
      k += 2;
    } else if (c === 1) {
      points.push(at(d[k], d[k + 1]));
      k += 2;
    } else if (c === 2 || c === 3) {
      k += c === 2 ? 6 : 4;
      curved = true;
    } else if (c === 4) {
      if (points.length) points.push(first);
    } else break;
  }
  end();
  return out;
}
/** Joins pieces that lie along one line. Cell borders are often drawn cell by cell. */
function joined<T extends { a: number; b: number }>(l: T[], k: keyof T): T[] {
  const v = (s: T) => s[k] as number;
  l.sort((p, q) => v(p) - v(q) || p.a - q.a);
  const out: T[] = [];
  for (const s of l) {
    let t: T | undefined;
    for (let i = out.length - 1; i >= 0 && v(s) - v(out[i]) < 4; i--)
      if (Math.abs(v(out[i]) - v(s)) < 2 && s.a <= out[i].b + 3 && s.b >= out[i].a - 3) {
        t = out[i];
        break;
      }
    if (t) [t.a, t.b] = [Math.min(t.a, s.a), Math.max(t.b, s.b)];
    else out.push({ ...s });
  }
  return out;
}

/** The page's words. Letters that run up the page, such as a watermark, are left out. */
export async function readWords(page: PDFPageProxy): Promise<Word[]> {
  const { transform } = page.getViewport({ scale: 1 });
  const out: Word[] = [];
  for (const t of (await page.getTextContent()).items) {
    if (!("str" in t) || !t.str.trim()) continue;
    const m = mul(transform, t.transform);
    if (Math.abs(m[1]) > Math.abs(m[0])) continue;
    const h = Math.hypot(m[2], m[3]) || 8;
    // Two spaces in a row are often a gap between columns.
    for (const p of t.str.matchAll(/\S+(?: \S+)*/g)) out.push({ s: p[0], x: m[4] + (t.width * p.index) / t.str.length, w: (t.width * p[0].length) / t.str.length, y: m[5], h });
  }
  return out;
}
/** Words on the same line, from top to bottom and left to right. */
export function linesFrom(words: Word[]): TextLine[] {
  const lines: TextLine[] = [];
  for (const i of [...words].sort((a, b) => a.y - b.y || a.x - b.x)) {
    let l: TextLine | undefined;
    for (let k = lines.length - 1; k >= 0 && k > lines.length - 40; k--)
      if (Math.abs(lines[k].y - i.y) < Math.min(lines[k].h, i.h) * 0.4) {
        l = lines[k];
        break;
      }
    if (l) l.i.push(i);
    else lines.push({ y: i.y, h: i.h, i: [i] });
  }
  for (const l of lines) l.i.sort((a, b) => a.x - b.x);
  return lines.sort((a, b) => a.y - b.y);
}

/** Words read from a scan, as if they were typed on the page. `tilt` is how far the paper leaned. */
export function scanWords(words: { text: string; sure: number; x: number; y: number; w: number; h: number; t: number }[], scale: number): { words: Word[]; tilt: number } {
  const long = words.filter((w) => w.w > w.h * 2);
  const tilt = middle((long.length ? long : words).map((w) => w.t));
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  return {
    tilt,
    words: words.map((w) => {
      // The reader gives the middle of a word, and its box is a little taller than the letters.
      const h = (w.h * 0.8) / scale;
      return { s: w.text, x: (w.x * c + w.y * s - w.w / 2) / scale, y: (w.y * c - w.x * s) / scale + h * 0.35, w: w.w / scale, h, sure: w.sure };
    }),
  };
}

/* ---------- finding tables ---------- */

const sureOf = (a: number | undefined, b: number | undefined) => Math.min(a ?? 1, b ?? 1);
/** Puts words that sit close together into one piece. */
function glue(l: Word[], k = 0.55): Word[] {
  const out: Word[] = [];
  for (const i of l) {
    const p = out.at(-1);
    const gap = p ? i.x - (p.x + p.w) : 0;
    if (p && gap < i.h * k) {
      p.s += (gap > i.h * 0.12 || (p.sure != null && gap > 0) ? " " : "") + i.s;
      p.w = i.x + i.w - p.x;
      p.sure = sureOf(p.sure, i.sure);
    } else out.push({ ...i });
  }
  return out;
}
const blankRow = (n: number, top: number, bottom: number): TableRow => ({ cells: Array<string>(n).fill(""), sure: Array<number>(n).fill(1), top, bottom });
const put = (r: TableRow, c: number, s: string, sure: number | undefined) => {
  r.cells[c] += (r.cells[c] ? " " : "") + s;
  r.sure[c] = sureOf(r.sure[c], sure);
};
const uniq = (l: number[]) => l.sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 3);

export function findTables(lines: TextLine[], { H, V }: Ruling): Found[] {
  const out: Found[] = [];
  const used = new Set<Word>();

  // Lines that touch belong to one table.
  const parent = Array.from({ length: H.length + V.length }, (_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  H.forEach((h, i) => V.forEach((v, j) => {
    if (v.x > h.a - 3 && v.x < h.b + 3 && h.y > v.a - 3 && h.y < v.b + 3) parent[root(i)] = root(H.length + j);
  }));
  const groups = new Map<number, { hs: Across[]; vs: Down[] }>();
  parent.forEach((_, i) => {
    const g = groups.get(root(i)) ?? { hs: [], vs: [] };
    groups.set(root(i), g);
    if (i < H.length) g.hs.push(H[i]);
    else g.vs.push(V[i - H.length]);
  });
  for (const { hs, vs } of groups.values()) {
    const [xs, ys] = [uniq(vs.map((v) => v.x)), uniq(hs.map((h) => h.y))];
    if (xs.length < 3 || ys.length < 3) continue;
    const [R, C] = [ys.length - 1, xs.length - 1];
    const downAt = (c: number, r: number) => vs.some((v) => Math.abs(v.x - xs[c]) < 3 && v.a < (ys[r] + ys[r + 1]) / 2 && v.b > (ys[r] + ys[r + 1]) / 2);
    const acrossAt = (r: number, x: number) => hs.some((h) => Math.abs(h.y - ys[r]) < 3 && h.a < x && h.b > x);
    const band = (x: number, y: number) => {
      let r = Math.min(R - 1, Math.max(0, ys.findLastIndex((v) => v <= y)));
      const c = Math.min(C - 1, Math.max(0, xs.findLastIndex((v) => v <= x)));
      // A cell merged downwards has no line above its lower part.
      while (r > 0 && !acrossAt(r, (xs[c] + xs[c + 1]) / 2)) r--;
      return r;
    };
    // Some tables draw the column lines for the headings only. A row without any still follows them when its words fit.
    const open = Array.from({ length: R }, (_, r) => {
      if (xs.slice(1, -1).some((_, c) => downAt(c + 1, r))) return false;
      const own = lines.map((l) => glue(l.i.filter((i) => i.x > xs[0] - 3 && i.x < xs[C] && i.y - i.h * 0.3 > ys[r] && i.y - i.h * 0.3 < ys[r + 1]))).filter((l) => l.length);
      return own.some((l) => l.length > 1) && own.every((l) => l.every((p) => clampAt(xs, p.x + 2) === clampAt(xs, p.x + p.w - 2)));
    });
    const cells: Word[][][][] = Array.from({ length: R }, () => Array.from({ length: C }, () => []));
    const words: TextLine[] = [];
    for (const l of lines) {
      const mine: Word[] = [];
      const at = new Map<string, Word[]>();
      for (const i of l.i) {
        const [cx, cy] = [i.x + i.w / 2, i.y - i.h * 0.3];
        if (cx < xs[0] || cx > xs[C] || cy < ys[0] || cy > ys[R]) continue;
        const r = band(cx, cy);
        let c = Math.min(C - 1, xs.findLastIndex((x) => x <= cx));
        while (c > 0 && !open[r] && !downAt(c, r)) c--;
        used.add(i);
        mine.push(i);
        const k = `${r},${c}`;
        const w = at.get(k);
        if (w) w.push(i);
        else {
          const made = [i];
          at.set(k, made);
          cells[r][c].push(made);
        }
      }
      if (mine.length) words.push({ ...l, i: mine });
    }
    if (!words.length) continue;
    const rows = cells.map((r, y) => {
      const row = blankRow(C, ys[y], ys[y + 1]);
      r.forEach((ls, c) => ls.forEach((l) => glue(l, 50).forEach((x) => put(row, c, x.s, x.sure))));
      return row;
    });
    const t = tidy({ how: "lines", name: "", x: xs, top: ys[0], bottom: ys[R], rows, weak: false, words, band });
    if (t) out.push(t);
  }

  // Everything that isn't in a drawn table is looked at line by line.
  const rest = lines.map((l) => ({ y: l.y, h: l.h, i: l.i.filter((i) => !used.has(i)) })).filter((l) => l.i.length).map((l) => ({ ...l, c: glue(l.i) }));
  let block: typeof rest = [];
  const flush = () => {
    const many = (l: (typeof rest)[number]) => l.c.length > 1;
    // One piece at the end stays only when it carries on the cell above it.
    const carries = () => {
      const [p, l] = [block.at(-2), block.at(-1)!];
      return !!p && many(p) && l.y - p.y < l.h * 1.6 && p.c.slice(1).some((c) => Math.abs(c.x - l.c[0].x) < 3);
    };
    while (block.length && !many(block.at(-1)!) && !carries()) block.pop();
    while (block.length && !many(block[0])) block.shift();
    const b = block;
    block = [];
    const multi = b.filter(many);
    if (multi.length < 3) return;
    const x0 = Math.min(...b.flatMap((l) => l.c.map((c) => c.x)));
    const x1 = Math.max(...b.flatMap((l) => l.c.map((c) => c.x + c.w)));
    const cuts: number[] = [];
    let from: number | null = null;
    const allow = Math.floor(multi.length * 0.08);
    for (let x = x0; x <= x1; x++) {
      const hit = multi.filter((l) => l.c.some((c) => c.x - 0.5 < x && c.x + c.w + 0.5 > x)).length;
      if (hit <= allow) from ??= x;
      else if (from !== null) {
        if (x - from >= 3 && from > x0) cuts.push((from + x) / 2);
        from = null;
      }
    }
    if (!cuts.length) return;
    const x = [x0 - 1, ...cuts, x1 + 1];
    const n = x.length - 1;
    const rows = carryOn(
      b.map((l) => {
        const r = blankRow(n, l.y - l.h, l.y + l.h * 0.3);
        for (const c of l.c) put(r, clampAt(x, c.w > 60 && l.c.length === 1 ? c.x + 1 : c.x + c.w / 2), c.s, c.sure);
        return r;
      }),
    );
    const cells = rows.flatMap((r) => r.cells.filter(Boolean));
    const long = cells.filter((c) => c.length > 45).length / cells.length;
    const full = cells.length / (rows.length * n);
    if (rows.length < 3 || long > 0.35 || full < 0.35) return;
    const t = tidy({ how: "space", name: "", x, top: b[0].y - b[0].h, bottom: b.at(-1)!.y + 4, rows, weak: full < 0.55 || (n < 3 && !rows.slice(1).some((r) => /\d/.test(r.cells[1]))), words: b.map(({ y, h, i }) => ({ y, h, i })) });
    if (t) out.push(t);
  };
  for (const l of rest) {
    const p = block.at(-1);
    if (p && l.y - p.y > Math.max(p.h, l.h) * 2.6) flush();
    if (l.c.length < 2 && block.slice(-2).filter((x) => x.c.length < 2).length >= 2) {
      flush();
      continue;
    }
    block.push(l);
  }
  flush();

  out.sort((a, b) => a.top - b.top || a.x[0] - b.x[0]);
  for (const t of out) t.name = titleFor(t, lines, out);
  return out;
}
const clampAt = (x: number[], v: number) => Math.min(x.length - 2, Math.max(0, x.findLastIndex((e) => e <= v)));

/** A line with nothing in the first column, close under the one above, goes on with that row's cells. */
function carryOn(rows: TableRow[], before: TableRow[] = []): TableRow[] {
  const gap = middle(rows.slice(1).map((r, i) => r.bottom - rows[i].bottom));
  const out: TableRow[] = [];
  // Lines that made one row before stay together, whatever happens to the columns.
  const rowOf = (r: TableRow) => before.findIndex((b) => b.bottom >= r.bottom - 0.01);
  let last = -1;
  for (const r of rows) {
    const p = out.at(-1);
    const own = rowOf(r);
    const same = own >= 0 && own === last;
    last = own;
    const full = r.cells.filter(Boolean).length;
    if (p && (same || (!r.cells[0] && full <= Math.max(1, r.cells.length / 3) && r.bottom - p.bottom < gap * 0.95 && r.cells.every((v, i) => !v || p.cells[i])))) {
      r.cells.forEach((v, i) => v && put(p, i, v, r.sure[i]));
      p.bottom = r.bottom;
    } else out.push(r);
  }
  return out;
}
/** Takes out empty rows, and columns with nothing in them. */
function tidy(t: Found): Found | null {
  const rows = t.rows.filter((r) => r.cells.some(Boolean));
  const n = t.x.length - 1;
  const keep = Array.from({ length: n }, (_, c) => rows.some((r) => r.cells[c]));
  if (rows.length < 2 || keep.filter(Boolean).length < 2) return null;
  const x = [...t.x];
  for (let c = n - 1; c >= 0; c--) if (!keep[c]) x.splice(c === n - 1 || !keep.slice(c + 1).some(Boolean) ? c + 1 : c, 1);
  return { ...t, x, rows: rows.map((r) => ({ ...r, cells: r.cells.filter((_, c) => keep[c]), sure: r.sure.filter((_, c) => keep[c]) })) };
}
/** The short line above a table is often its name. When that's a sentence, a larger heading just above it is. */
function titleFor(t: Found, lines: TextLine[], all: Found[]): string {
  const above = lines.filter((x) => x.y < t.top + 2 && !all.some((o) => o !== t && x.y > o.top && x.y - x.h * 0.5 < o.bottom)).slice(-2).reverse();
  for (const [i, l] of above.entries()) {
    if (t.top - l.y > Math.max(40, l.h * 3) || (i && l.h < above[0].h * 1.2)) return "";
    const p = glue(l.i, 1.5);
    const s = p[0].s.replace(/[\s:]+$/, "");
    if (p.length === 1 && s.length <= 60 && !/[.;,]$/.test(s)) return s;
  }
  return "";
}

/** Puts the words into cells again after a column line has been moved, added or taken out. */
export function recut(t: Found, x: number[]): TableRow[] {
  if (x.length === t.x.length && x.every((v, i) => v === t.x[i])) return t.rows;
  const n = x.length - 1;
  const fits = (r: TableRow, p: Word) => {
    const c = clampAt(x, p.x + p.w / 2);
    const ok = Math.min(p.x + p.w, x[c + 1]) - Math.max(p.x, x[c]) >= p.w * 0.85;
    if (ok) put(r, c, p.s, p.sure);
    return ok;
  };
  const lay = (r: TableRow, words: Word[]) => {
    for (const p of glue(words)) {
      if (fits(r, p)) continue;
      // A piece that crosses a line is shared out word by word. Letters that touch, such as the parts of one number, stay together.
      const own = words.filter((w) => w.x >= p.x - 0.01 && w.x + w.w <= p.x + p.w + 0.01);
      for (const q of glue(own, 0.12)) {
        if (fits(r, q)) continue;
        for (const m of q.s.matchAll(/\S+/g)) put(r, clampAt(x, q.x + (q.w * (m.index + m[0].length / 2)) / q.s.length), m[0], q.sure);
      }
    }
  };
  if (t.band) {
    const rows = new Map<number, TableRow>();
    for (const l of t.words) {
      // On one line of text, words can sit in different rows, next to a cell merged downwards.
      const at = new Map<number, Word[]>();
      for (const w of l.i) {
        const b = t.band(w.x + w.w / 2, w.y - w.h * 0.3);
        at.set(b, [...(at.get(b) ?? []), w]);
      }
      for (const [b, words] of at) {
        const r = rows.get(b) ?? blankRow(n, l.y - l.h, l.y + 2);
        rows.set(b, r);
        r.bottom = Math.max(r.bottom, l.y + 2);
        lay(r, words);
      }
    }
    return [...rows].sort((a, b) => a[0] - b[0]).map((r) => r[1]);
  }
  return carryOn(
    t.words.map((l) => {
      const r = blankRow(n, l.y - l.h, l.y + l.h * 0.3);
      lay(r, l.i);
      return r;
    }),
    t.rows,
  );
}

/* ---------- from tables to sheets ---------- */

/** One table as people have set it up. */
export interface Piece {
  id: string;
  page: number;
  name: string;
  x: number[];
  rows: TableRow[];
  /** It's the first or the last table on its page. */
  first: boolean;
  last: boolean;
}
export interface Joined {
  name: string;
  /** The headings come first. */
  rows: { cells: string[]; from: string; at: number }[];
  pages: number[];
}
/** Whether a table goes on from the last one on the page before. */
export const goesOn = (a: Piece, b: Piece) => b.page === a.page + 1 && a.last && b.first && a.x.length === b.x.length && a.x.every((v, i) => Math.abs(v - b.x[i]) < 40);

/** Another table's headings: words where the table above has numbers. */
const startsNew = (above: { cells: string[] }[], row: { cells: string[] }) => {
  const [style, kinds] = [styleOf(above), kindsOf(above, true)];
  const seen = row.cells.filter((v, c) => v && kinds[c] === "Number");
  return seen.length > 0 && !seen.some((v) => readNumber(v, style));
};
export function joinPieces(pieces: Piece[], join: boolean): Joined[] {
  const out: Joined[] = [];
  let before: Piece | null = null;
  for (const p of pieces) {
    const rows = p.rows.map((r, at) => ({ cells: r.cells, from: p.id, at }));
    const a = out.at(-1);
    const same = !!a && rows[0].cells.join("\u0001").toLowerCase() === a.rows[0].cells.join("\u0001").toLowerCase();
    if (join && before && a && goesOn(before, p) && (same || !startsNew(a.rows, rows[0]))) {
      a.rows.push(...rows.slice(same ? 1 : 0));
      a.pages.push(p.page);
    } else out.push({ name: p.name, rows, pages: [p.page] });
    before = p;
  }
  return out;
}

export type ColKind = "Number" | "Mixed" | "Text";
/** 1.215,00 anywhere, and 1,215.00 nowhere, means the comma is for decimals. */
export function styleOf(rows: { cells: string[] }[]): NumberStyle {
  let [en, eu] = [0, 0];
  for (const r of rows)
    for (const v of r.cells) {
      if (/^\D*\d{1,3}(,\d{3})+(\.\d+)?\D*$|^\D*\d+\.(\d{1,2}|\d{4,})\D*$/.test(v)) en++;
      else if (/^\D*\d{1,3}(\.\d{3})+(,\d+)?\D*$|^\D*\d+,(\d{1,2}|\d{4,})\D*$/.test(v)) eu++;
    }
  return eu > en ? "eu" : "en";
}
/** What each column holds. One code such as 00417 makes the whole column text. */
export function kindsOf(rows: { cells: string[] }[], numbers: boolean, style = styleOf(rows)): ColKind[] {
  const n = rows[0]?.cells.length ?? 0;
  return Array.from({ length: n }, (_, c) => {
    const l = rows.slice(1).map((r) => r.cells[c]?.trim() ?? "").filter(Boolean);
    if (!numbers || !l.length || l.some(isCode)) return "Text";
    const ok = l.filter((v) => readNumber(v, style)).length;
    return ok === l.length ? "Number" : ok ? "Mixed" : "Text";
  });
}

export async function tablesFile(tables: Joined[], names: string[], o: { numbers: boolean; one: boolean }): Promise<Uint8Array> {
  const looks = new Looks();
  const bold = looks.add({ ...PLAIN, font: BOLD_FONT });
  const lay = (t: Joined, from: number): OutRow[] => {
    const style = styleOf(t.rows);
    const kinds = kindsOf(t.rows, o.numbers, style);
    return t.rows.map((r, i) => ({
      r: from + i,
      cells: r.cells.flatMap((v, c): OutCell[] => {
        if (!v) return [];
        const n = i && kinds[c] !== "Text" ? readNumber(v, style) : null;
        return [n ? { c, s: n.fmt ? looks.add({ ...PLAIN, fmt: n.fmt }) : 0, v: { n: n.n } } : { c, s: i ? 0 : bold, v: { t: v } }];
      }),
    }));
  };
  const widths = (t: Joined[]) => fitCols(t.flatMap((x) => x.rows.map((r) => r.cells)));
  let sheets: OutSheet[];
  if (o.one) {
    let at = 1;
    const rows = tables.flatMap((t) => {
      const l = lay(t, at);
      at += t.rows.length + 1;
      return l;
    });
    sheets = [{ name: names[0], rows, cols: widths(tables) }];
  } else sheets = tables.map((t, i) => ({ name: names[i], rows: lay(t, 1), cols: widths([t]), freeze: 1 }));
  return writeBook(sheets, looks);
}
/** A number as it will look in Excel. */
export const asExcel = (v: string, style: NumberStyle) => {
  const n = readNumber(v, style);
  return n ? formatNumber(n.n, n.fmt).text : v;
};

/* ---------- checking and copying ---------- */

/** Text typed over a cell. It's used only while the cell still holds what it held then. */
export interface Fix {
  was: string;
  now: string;
}
/** For a scan, the cells in each row to compare with the page: words the reader wasn't sure of, and gaps in full columns. */
export function doubts(rows: TableRow[], unsure: number): number[][] {
  const n = rows[0]?.cells.length ?? 0;
  const full = Array.from({ length: n }, (_, c) => rows.filter((r) => r.cells[c]).length >= rows.length * 0.75);
  return rows.map((r) => r.cells.flatMap((v, c) => ((v ? r.sure[c] < unsure : full[c]) ? [c] : [])));
}
export const withFixes = (rows: TableRow[], fixes: Record<string, Fix>): TableRow[] =>
  rows.map((r, i) => ({ ...r, cells: r.cells.map((v, c) => (fixes[`${i},${c}`]?.was === v ? fixes[`${i},${c}`].now.trim() : v)) }));

/** For pasting into a spreadsheet. Text such as 00417 is marked as text, or Excel would drop the zeros. */
export function copyTables(tables: Joined[], numbers: boolean): { text: string; html: string } {
  const h = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const n = Math.max(...tables.map((t) => t.rows[0].cells.length));
  const rows = tables.flatMap((t, k) => {
    const style = styleOf(t.rows);
    const kinds = kindsOf(t.rows, numbers, style);
    return [
      ...(k ? [Array<[string, boolean]>(n).fill(["", false])] : []),
      ...t.rows.map((r, i) => r.cells.map((v, c): [string, boolean] => {
        const x = i && kinds[c] !== "Text" ? readNumber(v, style) : null;
        // A plain number, so it pastes the same whatever the computer's own number style is.
        return [x ? formatNumber(x.n, x.fmt).text : v, !x && !!v];
      })),
    ];
  });
  return {
    text: rows.map((r) => r.map((c) => c[0]).join("\t")).join("\r\n"),
    html: `<table>${rows.map((r) => `<tr>${r.map(([v, t]) => `<td${t ? ` style='mso-number-format:"\\@"'` : ""}>${h(v)}</td>`).join("")}</tr>`).join("")}</table>`,
  };
}
