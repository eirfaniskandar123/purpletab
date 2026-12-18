/** Small pieces behind editing in the page: what's picked, undo history, and rows and columns. */
import type { Tool, Width } from "@/lib/annot/annot";
import { detectDelimiter, parseRows, writeCsv } from "@/lib/data/csv";
import { type Doc, isText, plain } from "./model";

/** What's picked inside the current screenshot or flowchart, and the tool in hand. */
export interface Fig {
  tool: Tool;
  colour: string;
  width: Width;
  /** The picked mark on a screenshot, or -1. */
  mark: number;
  /** The picked mark is a text label being typed. */
  typing: boolean;
  /** The note to put the caret in, or 0. */
  note: number;
  /** The picked flowchart box. */
  box: string | null;
  /** The picked flowchart arrow, or -1. */
  arrow: number;
  /** Drawing an arrow from this box: the next box clicked is where it goes. */
  link: string | null;
  /** The flowchart is also shown as text. */
  text: boolean;
}

export const PICKED_NOTHING = { mark: -1, typing: false, note: 0, box: null, arrow: -1, link: null } satisfies Partial<Fig>;
export const newFig = (): Fig => ({ tool: "select", colour: "#f25a18", width: "mid", text: false, ...PICKED_NOTHING });

/* ---------- undo ---------- */

/** Where two versions of a document differ: the page, and the block with the place to put the caret. */
export function whereChanged(from: Doc, to: Doc): { pi: number; id: string | null; at: number | null } | null {
  const i = to.pages.findIndex((p, k) => p !== from.pages[k]);
  if (i < 0) return from.pages.length > to.pages.length ? { pi: to.pages.length - 1, id: null, at: null } : null;
  const was = from.pages[i];
  const now = to.pages[i];
  if (!was || was.id !== now.id) return { pi: i, id: null, at: null };
  const j = now.blocks.findIndex((b, k) => b !== was.blocks[k] && JSON.stringify(b) !== JSON.stringify(was.blocks[k]));
  if (j < 0) {
    const last = now.blocks[now.blocks.length - 1];
    return { pi: i, id: was.blocks.length > now.blocks.length ? (last?.id ?? null) : null, at: null };
  }
  const b = now.blocks[j];
  if (!isText(b)) return { pi: i, id: b.id, at: null };
  const old = was.blocks.find((x) => x.id === b.id);
  const a = plain(b.text);
  const z = old && isText(old) ? plain(old.text) : "";
  const short = Math.min(a.length, z.length);
  let same = 0;
  while (same < short && a[same] === z[same]) same++;
  let end = 0;
  while (end < short - same && a[a.length - 1 - end] === z[z.length - 1 - end]) end++;
  return { pi: i, id: b.id, at: a.length - end };
}

const STEPS = 100;

/** Undo and redo for a whole document. Quick changes in a row make one step, so undo doesn't go letter by letter. */
export class History<T> {
  private past: T[] = [];
  private future: T[] = [];
  private last = 0;
  private start = 0;
  private open = false;
  private held: "no" | "waiting" | "in" = "no";

  /** Call before a change, with the version it changes. */
  push(was: T, now = Date.now()) {
    const joins = this.held === "in" || (this.held === "no" && this.open && now - this.last < 450 && now - this.start < 5000);
    if (!joins) {
      this.past.push(was);
      if (this.past.length > STEPS) this.past.shift();
      this.start = now;
    }
    if (this.held === "waiting") this.held = "in";
    this.open = true;
    this.last = now;
    this.future = [];
  }
  /** The next change starts a new step. */
  seal() {
    this.open = false;
  }
  /** While held (a drag), every change goes into one step. */
  hold(on: boolean) {
    this.held = on ? "waiting" : "no";
    this.open = false;
  }
  undo(now: T): T | null {
    return this.step(this.past, this.future, now);
  }
  redo(now: T): T | null {
    return this.step(this.future, this.past, now);
  }
  private step(from: T[], to: T[], now: T): T | null {
    const v = from.pop();
    if (v === undefined) return null;
    to.push(now);
    this.hold(false);
    return v;
  }
  clear() {
    this.past = [];
    this.future = [];
    this.hold(false);
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
}

/* ---------- rows and columns ---------- */

export const MAX_COLS = 30;
export const MAX_ROWS = 500;

/** A chart's numbers as even rows of cells, names in the first row. */
export function gridOf(csv: string): string[][] {
  const rows = parseRows(csv, detectDelimiter(csv));
  const w = Math.max(2, ...rows.map((r) => r.length));
  const out = rows.map((r) => [...r, ...Array<string>(w - r.length).fill("")]);
  while (out.length < 2) out.push(Array<string>(w).fill(""));
  return out;
}
export const csvOf = (g: string[][]) => writeCsv({ headers: g[0], rows: g.slice(1) }, { eol: "\n" });

export type GridAct = "row" | "col" | "unrow" | "uncol";

/** Adds or takes away a row or column at the cell you're in, or at the end. The first row stays. */
export function changeGrid<C>(rows: C[][], act: GridAct, at: [number, number] | null, blank: () => C, min: { rows: number; cols: number } = { rows: 1, cols: 1 }): C[][] {
  const h = rows.length;
  const w = rows[0].length;
  if (act === "row") {
    if (h >= MAX_ROWS) return rows;
    const i = at ? at[0] + 1 : h;
    return [...rows.slice(0, i), Array.from({ length: w }, blank), ...rows.slice(i)];
  }
  if (act === "col") {
    if (w >= MAX_COLS) return rows;
    const j = at ? at[1] + 1 : w;
    return rows.map((r) => [...r.slice(0, j), blank(), ...r.slice(j)]);
  }
  if (act === "unrow") {
    if (h <= min.rows) return rows;
    const i = at ? at[0] : h - 1;
    return rows.filter((_, k) => k !== i);
  }
  if (w <= min.cols) return rows;
  const j = at ? at[1] : w - 1;
  return rows.map((r) => r.filter((_, k) => k !== j));
}

/** Puts copied spreadsheet cells in from one cell on, making room for them. */
export function pasteGrid<C>(rows: C[][], text: string, [r0, c0]: [number, number], cell: (s: string) => C, blank: () => C): C[][] {
  const add = text
    .replace(/\r?\n$/, "")
    .split(/\r?\n/)
    .slice(0, MAX_ROWS - r0)
    .map((l) => l.split("\t").slice(0, MAX_COLS - c0));
  const out = rows.map((r) => [...r]);
  const w = Math.max(out[0].length, c0 + Math.max(...add.map((a) => a.length)));
  while (out.length < r0 + add.length) out.push([]);
  for (const r of out) while (r.length < w) r.push(blank());
  add.forEach((a, i) => a.forEach((v, j) => (out[r0 + i][c0 + j] = cell(v.trim()))));
  return out;
}
