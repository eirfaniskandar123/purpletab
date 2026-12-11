/**
 * CSV reading and writing for the data tools. Follows RFC 4180 (quoted fields may hold the separator,
 * line breaks and doubled quotes) and copes with what real files do: a BOM, CRLF or CR line ends,
 * semicolons from European Excel, tabs from a pasted spreadsheet, and rows of uneven length.
 */

export type Delimiter = "," | ";" | "\t" | "|";
export const DELIMITERS: Delimiter[] = [",", ";", "\t", "|"];

export interface Table {
  headers: string[];
  rows: string[][];
}

export interface ParsedCsv extends Table {
  delimiter: Delimiter;
  /** Rows that had fewer or more cells than the header. Short rows are padded with empty cells. */
  uneven: number;
  /** Headers that were empty or repeated and got a new name. */
  renamed: number;
}

/** Splits CSV text into rows of cells. A line break at the very end doesn't add an empty row. */
export function parseRows(text: string, delimiter: Delimiter): string[][] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let i = 0;
  const n = text.length;
  const endRow = () => {
    row.push(cell);
    cell = "";
    // Skip lines with nothing on them, which spreadsheets often leave at the end.
    if (!(row.length === 1 && row[0] === "")) rows.push(row);
    row = [];
  };
  while (i < n) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      cell += c;
      i++;
      continue;
    }
    if (c === '"' && cell === "") {
      quoted = true;
      i++;
    } else if (c === delimiter) {
      row.push(cell);
      cell = "";
      i++;
    } else if (c === "\r" || c === "\n") {
      endRow();
      i += c === "\r" && text[i + 1] === "\n" ? 2 : 1;
    } else {
      cell += c;
      i++;
    }
  }
  if (cell !== "" || row.length) endRow();
  return rows;
}

/** Guesses the separator from the first lines: the one that splits them into the same number of cells. */
export function detectDelimiter(text: string): Delimiter {
  const sample = text.slice(0, 64 * 1024);
  let best: Delimiter = ",";
  let bestScore = 0;
  for (const d of DELIMITERS) {
    const rows = parseRows(sample, d).slice(0, 30);
    if (sample.length === 64 * 1024) rows.pop(); // the last line may be cut in half
    if (!rows.length) continue;
    const counts = new Map<number, number>();
    for (const r of rows) counts.set(r.length, (counts.get(r.length) ?? 0) + 1);
    const [cells, times] = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    if (cells < 2) continue;
    const score = (times / rows.length) * 100 + Math.min(cells, 50) / 100;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

/** Gives empty headers a name and repeated headers a number, so every column can be told apart. */
export function cleanHeaders(raw: string[]): { headers: string[]; renamed: number } {
  const seen = new Set<string>();
  let renamed = 0;
  const headers = raw.map((h, i) => {
    let name = h.trim() || `column_${i + 1}`;
    if (name !== h.trim()) renamed++;
    if (seen.has(name)) {
      let k = 2;
      while (seen.has(`${name}_${k}`)) k++;
      name = `${name}_${k}`;
      renamed++;
    }
    seen.add(name);
    return name;
  });
  return { headers, renamed };
}

export function parseCsv(text: string, opts: { delimiter?: Delimiter; header?: boolean } = {}): ParsedCsv {
  const delimiter = opts.delimiter ?? detectDelimiter(text);
  const all = parseRows(text, delimiter);
  const header = opts.header ?? true;
  // A loop, not Math.max(...rows): spreading hundreds of thousands of rows overflows the stack.
  let width = 0;
  for (const r of all) if (r.length > width) width = r.length;
  const first = header ? (all[0] ?? []) : [];
  const body = header ? all.slice(1) : all;
  const { headers, renamed } = cleanHeaders(Array.from({ length: width }, (_, i) => first[i] ?? ""));
  let uneven = 0;
  const rows = body.map((r) => {
    if (r.length === width) return r;
    uneven++;
    return [...r, ...Array<string>(width - r.length).fill("")];
  });
  return { headers, rows, delimiter, uneven, renamed: header ? renamed : 0 };
}

const needsQuotes = (cell: string, d: string) => cell.includes(d) || cell.includes('"') || cell.includes("\n") || cell.includes("\r");

/** Writes a table as CSV. `bom` adds the mark Excel needs to show accented letters correctly. */
export function writeCsv(t: Table, opts: { delimiter?: Delimiter; bom?: boolean; eol?: "\r\n" | "\n" } = {}): string {
  const d = opts.delimiter ?? ",";
  const eol = opts.eol ?? "\r\n";
  const line = (r: string[]) => r.map((c) => (needsQuotes(c, d) ? `"${c.replace(/"/g, '""')}"` : c)).join(d);
  return (opts.bom ? "﻿" : "") + [t.headers, ...t.rows].map(line).join(eol) + eol;
}

/**
 * Reads a file's text. Most CSVs are UTF-8, but Excel's plain "CSV" on Windows is Windows-1252,
 * so a file that isn't valid UTF-8 is read that way instead of showing broken letters.
 */
export function decodeText(buf: ArrayBuffer | Uint8Array): { text: string; encoding: "UTF-8" | "UTF-16" | "Windows-1252" } {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  // Excel’s "Unicode Text" export is UTF-16 with a byte order mark.
  if (b[0] === 0xff && b[1] === 0xfe) return { text: new TextDecoder("utf-16le").decode(b), encoding: "UTF-16" };
  if (b[0] === 0xfe && b[1] === 0xff) return { text: new TextDecoder("utf-16be").decode(b), encoding: "UTF-16" };
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(buf), encoding: "UTF-8" };
  } catch {
    return { text: new TextDecoder("windows-1252").decode(buf), encoding: "Windows-1252" };
  }
}

/** A JSON number as written: no leading zeros (so 007 and ZIP codes stay text) and no + sign. */
export const JSON_NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;
const INTEGER = /^-?(0|[1-9]\d*)$/;

/** True when a cell can become a JSON number without losing anything. */
export function isSafeNumber(cell: string): boolean {
  if (!JSON_NUMBER.test(cell)) return false;
  if (INTEGER.test(cell)) return Math.abs(Number(cell)) <= Number.MAX_SAFE_INTEGER;
  return true;
}

export const DELIMITER_NAMES: Record<Delimiter, string> = { ",": "Comma", ";": "Semicolon", "\t": "Tab", "|": "Pipe" };

/** File name without its extension, for naming downloads. */
export const baseName = (name: string) => name.replace(/\.[^.]+$/, "") || "data";
