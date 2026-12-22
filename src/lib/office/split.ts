/** Split a sheet: which rows go together, what each file is called, and the files themselves. */
import { baseName } from "@/lib/data/csv";
import { type Book, colName, type Row, type SheetTable, shown } from "@/lib/match/table";
import { copyCols, Looks, moveDay, type OutRow, type OutSheet, safeFile, sheetNames, unique, writeBook } from "./out";
import { openSource, rowReader, type Source } from "./source";
import { cellDay, type DateOrder, dateOrder } from "./values";

export type How = "col" | "date" | "rows";
export type Part = "month" | "quarter" | "year";
export interface SplitPlan {
  how: How;
  col: number;
  dateCol: number;
  part: Part;
  size: number;
  /** "North", "north" and "North " go together. */
  join: boolean;
  blank: "own" | "out";
  /** What comes first in 3/4/2026, when the column itself doesn't show it. */
  order?: DateOrder;
}
export interface Group {
  id: string;
  name: string;
  /** Places in the sheet's rows. */
  rows: number[];
  /** Other spellings that are in here. */
  also: string[];
  /** The rows without a value. */
  none?: boolean;
}

export const MAX_FILES = 500;
/** Excel copes with more, but nobody can find their way around a file with hundreds of tabs. */
export const MAX_SHEETS = 200;

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
const fold = (s: string) => tidy(s).normalize("NFC").toLowerCase();

/** A row that adds up the ones above it: its first words are "Total", "Grand total" or "Jumlah". */
export function isTotalRow(r: Row): boolean {
  const first = r.cells.find((c) => c?.t.trim());
  if (!first || first.n != null) return false;
  if (!/^((grand|sub|overall)[\s-]*)?totals?(\s*\([^)]*\))?\s*:?$|^jumlah(\s+(besar|kecil|keseluruhan))?(\s*\([^)]*\))?\s*:?$/i.test(first.t.trim())) return false;
  // A product called Total has the rest of its details filled in as text.
  return r.cells.filter((c) => c && c !== first && c.n == null && c.t.trim()).length <= 1;
}

export const different = (s: SheetTable, c: number) => new Set(s.rows.flatMap((r) => (r.cells[c]?.t.trim() ? fold(shown(r.cells[c])) : []))).size;

/** Which order a column's dates are written in. Real dates don't need one. */
export const orderIn = (s: SheetTable, c: number): { order: DateOrder; sure: boolean } => dateOrder(s.rows.flatMap((r) => (r.cells[c] && r.cells[c]!.n == null ? [r.cells[c]!.t] : [])));

export function isDateColumn(s: SheetTable, c: number): boolean {
  const { order } = orderIn(s, c);
  let all = 0;
  let days = 0;
  for (const r of s.rows) {
    if (!r.cells[c]?.t.trim()) continue;
    all++;
    if (cellDay(r.cells[c], order, s.date1904)) days++;
  }
  return all > 0 && days / all >= 0.7;
}

const LIKELY = /branch|cawangan|department|jabatan|region|area|zone|outlet|store|site|location|team|unit|category|kategori|type|group|kumpulan|class|kelas|state|negeri|city|country/i;
const MAYBE = /company|supplier|customer|agent|sales ?person|staff|name/i;

/** The column that would make the most sensible files: text that repeats, but isn't the same on every row. */
export function guessColumn(s: SheetTable): number {
  const rows = s.rows.filter((r) => !isTotalRow(r));
  let best = s.cols[0]?.c ?? 0;
  let top = -1;
  s.cols.forEach(({ c, name }, i) => {
    const cells = rows.flatMap((r) => (r.cells[c]?.t.trim() ? [r.cells[c]!] : []));
    const n = new Set(cells.map((x) => fold(x.t))).size;
    if (n < 2 || n > cells.length * 0.6 || cells.filter((x) => x.n != null).length > cells.length / 2) return;
    const score = (LIKELY.test(name) ? 10 : MAYBE.test(name) ? 4 : 0) + (n <= 30 ? 5 : n <= 100 ? 2 : 0) + cells.length / rows.length - i * 0.01;
    if (score > top) [best, top] = [c, score];
  });
  return best;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function groupRows(s: SheetTable, plan: SplitPlan): { groups: Group[]; blank: number; totals: number } {
  const byId = new Map<string, Group & { spell: Map<string, number>; at: number }>();
  let blank = 0;
  let totals = 0;
  const put = (id: string, i: number, name: string, at = 0) => {
    let g = byId.get(id);
    if (!g) byId.set(id, (g = { id, name, rows: [], also: [], spell: new Map(), at }));
    g.rows.push(i);
    g.spell.set(name, (g.spell.get(name) ?? 0) + 1);
  };
  const known = orderIn(s, plan.dateCol);
  const order = known.sure ? known.order : (plan.order ?? "dmy");
  let n = 0;
  s.rows.forEach((r, i) => {
    if (isTotalRow(r)) {
      totals++;
      return;
    }
    if (plan.how === "rows") {
      const k = Math.floor(n++ / Math.max(1, plan.size));
      put(`p${k}`, i, `Part ${k + 1}`, k);
      return;
    }
    if (plan.how === "date") {
      const d = cellDay(r.cells[plan.dateCol], order, s.date1904);
      if (!d) {
        blank++;
        put("", i, "");
      } else if (plan.part === "month") put(`${d.y}-${d.m}`, i, `${MONTHS[d.m - 1]} ${d.y}`, d.y * 12 + d.m);
      else if (plan.part === "quarter") put(`${d.y}q${Math.ceil(d.m / 3)}`, i, `Quarter ${Math.ceil(d.m / 3)}, ${d.y}`, d.y * 4 + Math.ceil(d.m / 3));
      else put(`${d.y}`, i, `${d.y}`, d.y);
      return;
    }
    const v = shown(r.cells[plan.col]);
    if (!v.trim()) {
      blank++;
      put("", i, "");
    } else put(plan.join ? fold(v) : v, i, v);
  });
  const col = s.cols.find((x) => x.c === (plan.how === "date" ? plan.dateCol : plan.col))?.name ?? "";
  const label = plan.how === "date" ? "No date" : `No ${tidy(col.replace(/\([^)]*\)/g, "")).toLowerCase() || "value"}`;
  const made = [...byId.values()].map(({ id, rows, spell, at }): { at: number; g: Group } => {
    if (!id) return { at, g: { id, rows, name: label, also: [], none: true } };
    // The spelling used most is the name. A tidy one wins when two are used as often.
    const best = [...spell].sort((a, b) => b[1] - a[1] || Number(tidy(b[0]) === b[0]) - Number(tidy(a[0]) === a[0]))[0][0];
    return { at, g: { id, rows, name: tidy(best), also: plan.how === "col" ? [...spell.keys()].filter((v) => v !== tidy(best)) : [] } };
  });
  made.sort((a, b) => Number(!!a.g.none) - Number(!!b.g.none) || a.at - b.at || (plan.how === "col" ? a.g.name.localeCompare(b.g.name, undefined, { numeric: true }) : 0));
  return { groups: made.map((x) => x.g).filter((g) => !g.none || plan.blank === "own"), blank, totals };
}

export type Naming = "both" | "flip" | "one";
/** The files' names, or the tabs' names when they all go in one file. Each one is different. */
export function outNames(book: string, groups: Group[], naming: Naming, tabs: boolean): string[] {
  if (tabs) return sheetNames(groups.map((g) => g.name));
  const stem = baseName(book);
  return unique(groups.map((g) => safeFile(naming === "one" ? g.name : naming === "flip" ? `${g.name} ${stem}` : `${stem} ${g.name}`)), 150).map((n) => `${n}.xlsx`);
}

/** The heading row and some of the rows, as a new sheet. */
export function rowsSheet(name: string, src: Source, s: SheetTable, rows: Row[], looks: Looks, to1904 = src.date1904): OutSheet {
  const read = rowReader(src, s.head.r);
  const make = (from: number, r: number): OutRow => {
    const { row, cells } = read(from);
    return { r, ht: row?.ht, ...(row?.s != null && { s: looks.from(src, row.s) }), cells: cells.map((x) => ({ c: x.c, s: looks.from(src, x.s), v: moveDay(x.v, src.look(x.s), src.date1904, to1904) })) };
  };
  const last = rows.length + 1;
  return {
    name,
    rows: [make(s.head.r, 1), ...rows.map((r, i) => make(r.r, i + 2))],
    cols: copyCols(src, looks),
    merges: src.merges.filter((m) => m.r1 === s.head.r && m.r2 === s.head.r).map((m) => ({ ...m, r1: 1, r2: 1 })),
    freeze: 1,
    fit: src.fit,
    page: src.page,
    defaults: src.defaults,
    tables: src.tables.filter((t) => t.area.r1 === s.head.r).map((t) => ({ ...t, area: { ...t.area, r1: 1, r2: last } })),
  };
}

export async function makeSplit(book: Book, s: SheetTable, groups: Group[], names: string[], tabs: boolean, onDone: (done: number) => void = () => {}): Promise<{ name: string; bytes: Uint8Array }[]> {
  const src = await (await openSource(book))(s);
  const rowsOf = (g: Group) => g.rows.map((i) => s.rows[i]);
  const o = { date1904: src.date1904, theme: src.theme };
  if (tabs) {
    const looks = new Looks(src.look(0));
    return [{ name: `${safeFile(`${baseName(book.name)}-split`)}.xlsx`, bytes: await writeBook(groups.map((g, i) => rowsSheet(names[i], src, s, rowsOf(g), looks)), looks, o) }];
  }
  const out: { name: string; bytes: Uint8Array }[] = [];
  for (const [i, g] of groups.entries()) {
    // Each file gets its own list of looks, so even the formats of the other rows don't come along.
    const looks = new Looks(src.look(0));
    out.push({ name: names[i], bytes: await writeBook([rowsSheet(g.name, src, s, rowsOf(g), looks)], looks, o) });
    onDone(i + 1);
    if (i % 5 === 4) await new Promise((ok) => setTimeout(ok));
  }
  return out;
}

export const hiddenLine = (s: SheetTable): string => {
  const rows = s.rows.filter((r) => s.hiddenRows?.has(r.r)).length;
  const cols = s.cols.filter((c) => s.hiddenCols?.has(c.c));
  const parts = [rows ? `${rows.toLocaleString("en-GB")} hidden ${rows === 1 ? "row" : "rows"}` : "", cols.length ? `${cols.length} hidden ${cols.length === 1 ? "column" : "columns"} (${cols.slice(0, 3).map((c) => c.name || colName(c.c)).join(", ")}${cols.length > 3 ? "…" : ""})` : ""].filter(Boolean);
  return parts.join(" and ");
};
