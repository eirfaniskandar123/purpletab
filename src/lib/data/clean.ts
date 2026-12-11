import type { Table } from "./csv";

export interface CleanOptions {
  trim: boolean;
  dropEmpty: boolean;
  dedupe: boolean;
  /** Keep rows with this text in any shown column, ignoring case. */
  search: string;
  sort: { col: number; dir: 1 | -1 } | null;
  /** Columns to keep, by index. */
  keep: number[];
}

export interface Cleaned extends Table {
  trimmed: number;
  empties: number;
  dupes: number;
  hidden: number;
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** Tidies a table in a fixed order: trim, drop empty rows, drop repeats, search, sort, then pick columns. */
export function cleanTable(t: Table, o: CleanOptions): Cleaned {
  let rows = t.rows;
  let trimmed = 0;
  if (o.trim)
    rows = rows.map((r) =>
      r.map((c) => {
        const s = c.trim().replace(/\s{2,}/g, " ");
        if (s !== c) trimmed++;
        return s;
      }),
    );
  const before = rows.length;
  if (o.dropEmpty) rows = rows.filter((r) => r.some((c) => c.trim() !== ""));
  const empties = before - rows.length;
  let dupes = 0;
  if (o.dedupe) {
    const seen = new Set<string>();
    rows = rows.filter((r) => {
      const key = JSON.stringify(r);
      if (seen.has(key)) return (dupes++, false);
      seen.add(key);
      return true;
    });
  }
  const q = o.search.trim().toLowerCase();
  const beforeSearch = rows.length;
  if (q) rows = rows.filter((r) => o.keep.some((i) => (r[i] ?? "").toLowerCase().includes(q)));
  if (o.sort) {
    const { col, dir } = o.sort;
    rows = [...rows].sort((a, b) => {
      const x = a[col] ?? "";
      const y = b[col] ?? "";
      if (x === "" || y === "") return x === y ? 0 : x === "" ? 1 : -1; // empty cells last either way
      return collator.compare(x, y) * dir;
    });
  }
  return {
    headers: o.keep.map((i) => t.headers[i]),
    rows: rows.map((r) => o.keep.map((i) => r[i] ?? "")),
    trimmed,
    empties,
    dupes,
    hidden: beforeSearch - rows.length,
  };
}
