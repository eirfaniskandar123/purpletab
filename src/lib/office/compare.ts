/** Compare two sheets: which rows belong together, what changed in them, and the files that show it. */
import { baseName } from "@/lib/data/csv";
import { type Book, type Cell, type Row, type SheetTable, shown } from "@/lib/match/table";
import { Looks, type OutRow, type OutSheet, safeFile, wholeSheet, writeBook } from "./out";
import { BOLD_FONT, type Look, openSource, PLAIN, solid, type Val } from "./source";
import { rowsSheet } from "./split";
import { CODE_HEADING, isCode, readNumber } from "./values";

/** A column in the older sheet, the newer one, or both. */
export interface Both {
  name: string;
  a: number | null;
  b: number | null;
}
export interface Rules {
  /** The column that tells rows apart, as a place in the list of columns, or -1 to go by row number. */
  key: number;
  /** Columns that don't count. */
  off: Set<number>;
  /** Capitals and spaces don't count. */
  caps: boolean;
  /** 27.5 and 27.50 are the same. */
  nums: boolean;
}
export type State = "changed" | "new" | "gone" | "same";
export interface Pairing {
  t: State;
  a?: Row;
  b?: Row;
  /** The columns that changed. */
  d: number[];
}
export interface Twice {
  value: string;
  rows: number[];
  side: "older" | "newer";
}

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Columns go together by name, wherever they are. */
export function pairColumns(a: SheetTable, b: SheetTable): Both[] {
  const left = [...a.cols];
  const out: Both[] = b.cols.map((c) => {
    let i = left.findIndex((x) => tidy(x.name) === tidy(c.name));
    if (i < 0) i = left.findIndex((x) => norm(x.name) && norm(x.name) === norm(c.name));
    const was = i < 0 ? null : left.splice(i, 1)[0];
    return { name: c.name, a: was?.c ?? null, b: c.c };
  });
  // A column that's gone is shown where it was.
  for (const c of left) {
    const before = a.cols.slice(0, a.cols.indexOf(c)).reverse();
    const at = before.map((x) => out.findIndex((o) => o.a === x.c)).find((i) => i >= 0) ?? -1;
    out.splice(at + 1, 0, { name: c.name, a: c.c, b: null });
  }
  return out;
}

const idOf = (c: Cell | undefined, caps: boolean) => (caps ? tidy(c?.t ?? "").toLowerCase() : (c?.t ?? ""));

/** The column that tells rows apart best: every row has its own value, and both sheets share most of them. */
export function guessKey(a: SheetTable, b: SheetTable, cols: Both[]): { key: number; unique: boolean } {
  let best = { key: -1, unique: false };
  let top = 0;
  cols.forEach((o, i) => {
    if (o.a == null || o.b == null) return;
    const values = [a, b].map((s, k) => s.rows.flatMap((r) => idOf(r.cells[k ? o.b! : o.a!], true) || []));
    const [x, y] = values.map((v) => new Set(v));
    if (!x.size || !y.size) return;
    const own = Math.min(x.size / a.rows.length, y.size / b.rows.length);
    const shared = [...x].filter((v) => y.has(v)).length / Math.min(x.size, y.size);
    if (own < 0.8 || shared < 0.3) return;
    const unique = x.size === values[0].length && y.size === values[1].length;
    const score = own + shared + (unique ? 1 : 0) + (CODE_HEADING.test(o.name) ? 0.5 : 0) - i * 0.02;
    if (score > top) [best, top] = [{ key: i, unique }, score];
  });
  return best;
}

export function sameValue(a: Cell | undefined, b: Cell | undefined, o: Pick<Rules, "caps" | "nums">): boolean {
  const [x, y] = [a?.t ?? "", b?.t ?? ""];
  if (o.nums) {
    if (x === y) return true;
    if (a?.n != null && b?.n != null) return !/^\d{4}-\d\d-\d\d/.test(x) && Number(a.n.toPrecision(12)) === Number(b.n.toPrecision(12));
    const num = (c: Cell | undefined) => (!c || c.k ? null : c.n != null ? c.n : isCode(c.t) ? null : (readNumber(c.t)?.n ?? null));
    const [m, n] = [num(a), num(b)];
    if (m != null && n != null && m === n) return true;
  } else if (a?.n != null || b?.n != null) return shown(a) === shown(b);
  return o.caps ? tidy(x).toLowerCase() === tidy(y).toLowerCase() : x === y;
}

export function compare(a: SheetTable, b: SheetTable, cols: Both[], o: Rules): { rows: Pairing[]; twice: Twice[] } {
  const key = cols[o.key];
  const byRow = !key || key.a == null || key.b == null;
  const idA = (r: Row, i: number) => (byRow ? String(i) : idOf(r.cells[key.a!], o.caps));
  const idB = (r: Row, i: number) => (byRow ? String(i) : idOf(r.cells[key.b!], o.caps));
  const left = new Map<string, number[]>();
  a.rows.forEach((r, i) => {
    const id = idA(r, i);
    const l = left.get(id);
    if (l) l.push(i);
    else left.set(id, [i]);
  });
  const twice: Twice[] = [];
  if (!byRow)
    for (const [s, id, c, side] of [
      [b, idB, key.b!, "newer"],
      [a, idA, key.a!, "older"],
    ] as const) {
      const seen = new Map<string, Row[]>();
      s.rows.forEach((r, i) => {
        const k = id(r, i);
        if (k) seen.set(k, [...(seen.get(k) ?? []), r]);
      });
      for (const l of seen.values()) if (l.length > 1) twice.push({ value: tidy(shown(l[0].cells[c])), rows: l.map((r) => r.r), side });
    }

  const out: { x: Pairing; at: number }[] = [];
  const partner = new Map<number, number>();
  b.rows.forEach((r, i) => {
    const j = left.get(idB(r, i))?.shift();
    if (j === undefined) {
      out.push({ x: { t: "new", b: r, d: [] }, at: i });
      return;
    }
    partner.set(j, i);
    const was = a.rows[j];
    const d = cols.flatMap((c, k) => (c.a == null || c.b == null || k === o.key || o.off.has(k) || sameValue(was.cells[c.a], r.cells[c.b], o) ? [] : [k]));
    out.push({ x: { t: d.length ? "changed" : "same", a: was, b: r, d }, at: i });
  });
  // A row that's gone is shown after the row it used to follow.
  let last = -1;
  a.rows.forEach((r, i) => {
    const p = partner.get(i);
    if (p != null) last = p;
    else out.push({ x: { t: "gone", a: r, d: [] }, at: last + 0.5 });
  });
  return { rows: out.sort((x, y) => x.at - y.at).map((x) => x.x), twice };
}

export const count = (rows: Pairing[]) => {
  const n: Record<State, number> = { changed: 0, new: 0, gone: 0, same: 0 };
  for (const r of rows) n[r.t]++;
  return n;
};

/* ---------- the list ---------- */

export interface Change {
  id: Cell | undefined;
  row: number;
  what: string;
  before: Cell | undefined;
  after: Cell | undefined;
}
export function listOfChanges(rows: Pairing[], cols: Both[], key: number): Change[] {
  // Rows that are new or gone say what they are, with the first column of words that isn't the code.
  const both = cols.flatMap((c, i) => (i !== key && c.a != null && c.b != null ? [i] : []));
  const wordy = (i: number) => rows.slice(0, 50).filter((r) => { const x = r.b?.cells[cols[i].b!]; return !!x?.t && x.n == null; }).length > Math.min(50, rows.length) / 3;
  const name = both.find(wordy) ?? both[0] ?? -1;
  return rows.flatMap((r): Change[] => {
    const at = (k: number, side: "a" | "b") => (cols[k]?.[side] == null ? undefined : r[side]?.cells[cols[k][side]!]);
    const id = at(key, "b") ?? at(key, "a");
    const row = (r.b ?? r.a)!.r;
    if (r.t === "new") return [{ id, row, what: "New row", before: undefined, after: at(name, "b") }];
    if (r.t === "gone") return [{ id, row, what: "Row gone", before: at(name, "a"), after: undefined }];
    return r.d.map((k) => ({ id, row, what: cols[k].name, before: at(k, "a"), after: at(k, "b") }));
  });
}
const idName = (cols: Both[], key: number) => cols[key]?.name ?? "";
export function listText(list: Change[], cols: Both[], key: number): string {
  const clean = (s: string) => s.replace(/[\t\r\n]+/g, " ");
  const first = idName(cols, key);
  return [["Row", ...(first ? [first] : []), "What", "Before", "After"], ...list.map((c) => [String(c.row), ...(first ? [shown(c.id)] : []), c.what, shown(c.before), shown(c.after)])].map((r) => r.map(clean).join("\t")).join("\n");
}

const val = (c: Cell | undefined): Val => (!c?.t ? null : c.n != null ? { n: c.n } : c.k === "b" ? { b: c.t === "TRUE" } : c.k === "e" ? { e: c.t } : { t: c.t });

export async function listFile(list: Change[], cols: Both[], key: number): Promise<Uint8Array> {
  const looks = new Looks();
  const head = looks.add({ ...PLAIN, font: BOLD_FONT });
  const s = (c: Cell | undefined) => (c?.fmt && c.n != null ? looks.add({ ...PLAIN, fmt: c.fmt }) : 0);
  const first = idName(cols, key);
  const heads = ["Row", ...(first ? [first] : []), "What", "Before", "After"];
  const rows: OutRow[] = [
    { r: 1, cells: heads.map((t, c) => ({ c, s: head, v: { t } })) },
    ...list.map((x, i) => ({ r: i + 2, cells: [{ v: { n: x.row } as Val, s: 0 }, ...(first ? [{ v: val(x.id), s: s(x.id) }] : []), { v: { t: x.what } as Val, s: 0 }, { v: val(x.before), s: s(x.before) }, { v: val(x.after), s: s(x.after) }].map((y, c) => ({ c, ...y })) })),
  ];
  const width = (l: string[]) => Math.min(48, Math.max(8, 3 + l.reduce((a, t) => Math.max(a, t.length), 0)));
  const texts = [["Row"], ...(first ? [[first, ...list.map((x) => shown(x.id))]] : []), ["What", ...list.map((x) => x.what)], ["Before", ...list.map((x) => shown(x.before))], ["After", ...list.map((x) => shown(x.after))]];
  return writeBook([{ name: "Changes", rows, cols: texts.map((t, c) => ({ from: c, to: c, width: width(t) })), freeze: 1 }], looks);
}

/* ---------- the marked copy ---------- */

const CHANGED = solid("FFE699");
const NEW = solid("C6E0B4");
/** Excel gets slow with more notes than this. Past it, cells are only coloured. */
export const MAX_NOTES = 5000;
/** Dark text on the marker colour, whatever the cell had. */
const mark = (l: Look, fill: string): Look => ({ ...l, fill, font: l.font.replace(/<color [^>]*\/>/, "") });

/** The newer sheet with its changes coloured, the old values in notes, and the rows that are gone on a second sheet. */
export async function markedFile(a: { book: Book; sheet: SheetTable }, b: { book: Book; sheet: SheetTable }, cols: Both[], rows: Pairing[]): Promise<Uint8Array> {
  const openB = await openSource(b.book);
  const src = await openB(b.sheet);
  const old = await (a.book === b.book ? openB : await openSource(a.book))(a.sheet);
  const looks = new Looks(src.look(0));
  const sheet = wholeSheet(b.sheet.name, src, looks, src.date1904);
  const at = new Map(src.rows.map((r) => [r.r, r]));
  const outAt = new Map(sheet.rows.map((r) => [r.r, r]));
  const notes: NonNullable<OutSheet["notes"]> = [];
  const paint = (r: number, c: number, fill: string) => {
    const row = outAt.get(r);
    if (!row) return;
    const s = looks.add(mark(src.look(at.get(r)?.cells.find((x) => x.c === c)?.s), fill));
    const cell = row.cells.find((x) => x.c === c);
    if (cell) cell.s = s;
    else {
      row.cells.push({ c, s, v: null });
      row.cells.sort((x, y) => x.c - y.c);
    }
  };
  for (const x of rows) {
    if (x.t === "new") for (const o of cols) if (o.b != null) paint(x.b!.r, o.b, NEW);
    if (x.t !== "changed") continue;
    for (const k of x.d) {
      const o = cols[k];
      paint(x.b!.r, o.b!, CHANGED);
      const was = shown(x.a!.cells[o.a!]);
      if (notes.length < MAX_NOTES) notes.push({ r: x.b!.r, c: o.b!, text: was.trim() ? `Was: ${was.slice(0, 500)}` : "Was empty" });
    }
  }
  sheet.notes = notes;
  const gone = rows.filter((r) => r.t === "gone").map((r) => r.a!);
  const sheets = [sheet];
  if (gone.length) sheets.push(rowsSheet("Missing rows", old, a.sheet, gone, looks, src.date1904));
  return writeBook(sheets, looks, { date1904: src.date1904, theme: src.theme });
}

export const markedName = (book: string) => `${safeFile(`${baseName(book)}-marked`)}.xlsx`;
export const listName = (book: string) => `${safeFile(`${baseName(book)}-changes`)}.xlsx`;
