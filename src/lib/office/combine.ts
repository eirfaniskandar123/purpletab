/** Combine Excel files: which column goes where, which rows go in, and the new file. */
import { baseName } from "@/lib/data/csv";
import { type Book, colName, type Row, type SheetTable, shown } from "@/lib/match/table";
import { Looks, MAX_ROWS, moveDay, type OutCell, type OutRow, safeFile, wholeSheet, writeBook } from "./out";
import { bolder, fitCols, openSource, PLAIN, rowReader, type Source } from "./source";
import { isTotalRow } from "./split";
import { readDay, readNumber } from "./values";

/** One sheet of one file. */
export interface Piece {
  id: string;
  book: Book;
  sheet: SheetTable;
}
export interface OutCol {
  id: number;
  name: string;
  /** Which column of each piece goes here. */
  at: Record<string, number>;
  /** Matched to a different name, so it's worth a look. */
  guess: Record<string, boolean>;
}
export const MAX_PIECES = 50;

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const norm = (s: string) => fold(s).replace(/[^\p{L}\p{N}]/gu, "");
const SAME: Record<string, string> = {
  qty: "quantity", quantities: "quantity", kuantiti: "quantity", amt: "amount", amaun: "amount", jumlah: "amount", no: "number", nos: "number", num: "number", nombor: "number",
  tel: "phone", telephone: "phone", telefon: "phone", mobile: "phone", handphone: "phone", hp: "phone", contact: "phone", client: "customer", cust: "customer", buyer: "customer", pelanggan: "customer",
  tarikh: "date", dated: "date", day: "date", nama: "name", harga: "price", cost: "price", rate: "price", desc: "description", details: "description", product: "item", barang: "item",
  note: "notes", remark: "notes", remarks: "notes", comment: "notes", comments: "notes", catatan: "notes", mail: "email", emel: "email", addr: "address", alamat: "address", dept: "department", jabatan: "department", cawangan: "branch", outlet: "branch",
};
const words = (s: string) =>
  new Set(
    fold(s)
      .replace(/\([^)]*\)/g, " ")
      .replace(/e-mail/g, "email")
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
      .map((w) => SAME[w] ?? w),
  );
/** Words that hardly say anything on their own: "Customer name" is "Customer". */
const WEAK = new Set(["name", "number", "the", "of", "id"]);

/** How alike two headings are, from 0 to 1. */
export function alike(a: string, b: string): number {
  if (norm(a) === norm(b)) return 1;
  const [x, y] = [words(a), words(b)];
  if (!x.size || !y.size) return 0;
  const both = [...x].filter((w) => y.has(w));
  if (both.length === x.size && both.length === y.size) return 0.95;
  const strong = both.filter((w) => !WEAK.has(w));
  if (!strong.length) return 0;
  // "Date" is inside "Order date".
  const inside = both.length === Math.min(x.size, y.size);
  return both.length / (x.size + y.size - both.length) + (inside ? 0.3 : 0);
}

type Kind = "date" | "number" | "text" | "empty";
export function kindOf(s: SheetTable, c: number): Kind {
  const n = { date: 0, number: 0, text: 0 };
  for (const r of s.rows.slice(0, 500)) {
    const x = r.cells[c];
    if (!x?.t.trim()) continue;
    n[x.n == null ? "text" : /^\d{4}-\d\d-\d\d/.test(x.t) ? "date" : "number"]++;
  }
  const best = (Object.keys(n) as (keyof typeof n)[]).sort((a, b) => n[b] - n[a])[0];
  return n[best] ? best : "empty";
}
const fits = (a: Kind, b: Kind) => a === b || a === "empty" || b === "empty";

let ids = 0;
/** Adds a piece to the columns so far. The same name goes together, then names that are alike, and the rest are new columns. */
export function addPiece(cols: OutCol[], pieces: Piece[], p: Piece): OutCol[] {
  const out = cols.map((c) => ({ ...c, at: { ...c.at }, guess: { ...c.guess } }));
  const left = new Set(p.sheet.cols.map((c) => c.c));
  const free = new Set(out);
  const name = (c: number) => p.sheet.cols.find((x) => x.c === c)!.name;
  const kinds = new Map<OutCol, Kind>();
  const kind = (o: OutCol) => {
    if (!kinds.has(o)) kinds.set(o, pieces.map((q) => (o.at[q.id] == null ? "empty" : kindOf(q.sheet, o.at[q.id]))).find((k) => k !== "empty") ?? "empty");
    return kinds.get(o)!;
  };
  const pairs = p.sheet.cols.flatMap((c) => {
    const own = kindOf(p.sheet, c.c);
    // A column can go by any of the names it had in the files so far.
    return out.flatMap((o) => {
      const known = [o.name, ...pieces.flatMap((q) => (o.at[q.id] == null ? [] : (q.sheet.cols.find((x) => x.c === o.at[q.id])?.name ?? [])))];
      const score = Math.max(...known.map((k) => alike(k, c.name)));
      return score >= 0.45 && (score === 1 || fits(own, kind(o))) ? [{ c: c.c, o, score }] : [];
    });
  });
  for (const { c, o } of pairs.sort((a, b) => b.score - a.score)) {
    if (!left.has(c) || !free.has(o)) continue;
    o.at[p.id] = c;
    if (norm(name(c)) !== norm(o.name)) o.guess[p.id] = true;
    left.delete(c);
    free.delete(o);
  }
  for (const c of p.sheet.cols) if (left.has(c.c)) out.push({ id: ++ids, name: c.name, at: { [p.id]: c.c }, guess: {} });
  return out;
}
/** Takes a piece away, and the columns only it had. */
export const dropPiece = (cols: OutCol[], id: string): OutCol[] =>
  cols.flatMap((c) => {
    const at = Object.fromEntries(Object.entries(c.at).filter(([k]) => k !== id));
    const guess = Object.fromEntries(Object.entries(c.guess).filter(([k]) => k !== id));
    return Object.keys(at).length ? [{ ...c, at, guess }] : [];
  });
/** Puts one of a piece's columns somewhere else, or nowhere. A column goes to one place only. */
export function setColumn(cols: OutCol[], id: number, piece: string, c: number | null): OutCol[] {
  const next = cols.map((o) => {
    const at = { ...o.at };
    const guess = { ...o.guess };
    if (o.id === id || (c != null && at[piece] === c)) {
      delete at[piece];
      delete guess[piece];
    }
    if (o.id === id && c != null) at[piece] = c;
    return { ...o, at, guess };
  });
  return next.filter((o) => o.id === id || Object.keys(o.at).length);
}
export const ownColumn = (cols: OutCol[], p: Piece, c: number): OutCol[] => [...cols, { id: ++ids, name: p.sheet.cols.find((x) => x.c === c)?.name ?? colName(c), at: { [p.id]: c }, guess: {} }];

/** Columns that aren't used, so nothing is dropped without a word. */
export const unused = (cols: OutCol[], pieces: Piece[]) =>
  pieces.flatMap((p) => {
    const used = new Set(cols.flatMap((o) => (o.at[p.id] == null ? [] : [o.at[p.id]])));
    return p.sheet.cols.filter((c) => !used.has(c.c)).map((c) => ({ piece: p, c: c.c, name: c.name }));
  });

/** Columns that hold real dates or numbers in some files, and text that looks like one in another. */
export function mixed(cols: OutCol[], pieces: Piece[]): { name: string; file: string; kind: "date" | "number" }[] {
  return cols.flatMap((o) => {
    const has = pieces.filter((p) => o.at[p.id] != null).map((p) => ({ p, kind: kindOf(p.sheet, o.at[p.id]) }));
    const main = has.find((x) => x.kind === "date" || x.kind === "number")?.kind;
    if (main !== "date" && main !== "number") return [];
    return has.flatMap(({ p, kind }) => {
      if (kind !== "text") return [];
      const texts = p.sheet.rows.slice(0, 200).flatMap((r) => (r.cells[o.at[p.id]]?.t.trim() ? [r.cells[o.at[p.id]]!.t] : []));
      const like = texts.filter((t) => (main === "date" ? readDay(t, "dmy") || readDay(t, "mdy") : readNumber(t))).length;
      return like > texts.length / 2 ? [{ name: o.name, file: p.book.name, kind: main }] : [];
    });
  });
}

/** What the "From file" column says: the file, and the sheet too when the file is used more than once. */
export const labels = (pieces: Piece[]): string[] => pieces.map((p) => (pieces.filter((q) => q.book.id === p.book.id).length > 1 ? `${p.book.name}, ${p.sheet.name}` : p.book.name));

export interface Line {
  p: number;
  row: Row;
}
export function lines(pieces: Piece[], o: { totals: boolean; repeats: boolean }): { lines: Line[]; totals: number; repeats: number } {
  const out: Line[] = [];
  let totals = 0;
  let repeats = 0;
  pieces.forEach((p, i) => {
    const seen = new Set<string>();
    for (const row of p.sheet.rows) {
      if (isTotalRow(row)) {
        totals++;
        if (o.totals) continue;
      }
      const key = p.sheet.cols.map((c) => row.cells[c.c]?.t ?? "").join("\u0001");
      if (seen.has(key)) {
        repeats++;
        if (o.repeats) continue;
      }
      seen.add(key);
      out.push({ p: i, row });
    }
  });
  return { lines: out, totals, repeats };
}
export const tooLong = (n: number) => n + 1 > MAX_ROWS;

const FROM = "From file";
const files = (pieces: Piece[]) => {
  const open = new Map<string, ReturnType<typeof openSource>>();
  return Promise.all(
    pieces.map(async (p): Promise<Source> => {
      if (!open.has(p.book.id)) open.set(p.book.id, openSource(p.book));
      return (await open.get(p.book.id)!)(p.sheet);
    }),
  );
};

/** One long sheet, with each row's own look. */
export async function makeLong(pieces: Piece[], cols: OutCol[], rows: Line[], from: boolean): Promise<Uint8Array> {
  const srcs = await files(pieces);
  const to1904 = srcs[0].date1904;
  const looks = new Looks(srcs[0].look(0));
  const label = labels(pieces);
  const shift = from ? 1 : 0;
  const readers = srcs.map((s, i) => rowReader(s, pieces[i].sheet.head.r));
  /** Where each column of a piece goes. */
  const to = pieces.map((p) => new Map(cols.flatMap((o, i) => (o.at[p.id] == null ? [] : [[o.at[p.id], i + shift] as const]))));

  const plain = looks.add({ ...PLAIN, font: bolder(srcs[0].look(0).font) });
  const headCells = readers[0](pieces[0].sheet.head.r).cells;
  // The headings look like the first file's.
  const headLook = (() => {
    const first = headCells.find((x) => x.v);
    const l = first && srcs[0].look(first.s);
    return l && (l.fill || l.font.includes("<b/>")) ? looks.add(l) : plain;
  })();
  const head: OutRow = { r: 1, cells: [...(from ? [FROM] : []), ...cols.map((c) => c.name)].map((t, c) => ({ c, s: headLook, v: { t } })) };

  const body = rows.map(({ p, row }, i): OutRow => {
    const src = srcs[p];
    const cells: OutCell[] = from ? [{ c: 0, v: { t: label[p] } }] : [];
    for (const x of readers[p](row.r).cells) {
      const c = to[p].get(x.c);
      if (c != null) cells.push({ c, s: looks.from(src, x.s), v: moveDay(x.v, src.look(x.s), src.date1904, to1904) });
    }
    return { r: i + 2, cells: cells.sort((a, b) => a.c - b.c) };
  });
  const sample = [head.cells.map((c) => (c.v as { t: string }).t), ...rows.slice(0, 500).map(({ p, row }) => [...(from ? [label[p]] : []), ...cols.map((o) => (o.at[pieces[p].id] == null ? "" : shown(row.cells[o.at[pieces[p].id]])))])];
  const widths = fitCols(sample).map((w) => {
    const own = pieces.flatMap((p, i) => {
      const c = cols[w.from - shift]?.at[p.id];
      const found = c == null ? undefined : srcs[i].cols.find((x) => x.from <= c && x.to >= c)?.width;
      return found ? [found] : [];
    });
    return own.length ? { ...w, width: Math.max(...own) } : w;
  });
  return writeBook([{ name: "Combined", rows: [head, ...body], cols: widths, freeze: 1 }], looks, { date1904: to1904, theme: srcs[0].theme });
}

/** The names of the sheets when each file gets its own. */
export const tabNames = (pieces: Piece[]) => pieces.map((p) => (pieces.filter((q) => q.book.id === p.book.id).length > 1 ? p.sheet.name : baseName(p.book.name)));

export async function makeTabs(pieces: Piece[]): Promise<Uint8Array> {
  const srcs = await files(pieces);
  const to1904 = srcs[0].date1904;
  const looks = new Looks(srcs[0].look(0));
  const names = tabNames(pieces);
  return writeBook(srcs.map((s, i) => wholeSheet(names[i], s, looks, to1904)), looks, { date1904: to1904, theme: srcs[0].theme });
}

/** "orders-north.xlsx" and "orders-south.xlsx" make "orders-combined.xlsx". */
export function combinedName(pieces: Piece[]): string {
  const names = pieces.map((p) => baseName(p.book.name));
  let same = names[0] ?? "";
  for (const n of names) while (!n.toLowerCase().startsWith(same.toLowerCase())) same = same.slice(0, -1);
  // Not halfway through a word.
  if (names.some((n) => n.length > same.length && /[\p{L}\p{N}]$/u.test(same) && /^[\p{L}\p{N}]/u.test(n.slice(same.length)))) same = same.replace(/[\p{L}\p{N}]+$/u, "");
  same = same.replace(/[\s_.,-]+$/, "");
  return `${safeFile(same.length > 2 ? `${same}-combined` : "combined")}.xlsx`;
}
