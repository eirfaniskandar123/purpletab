/**
 * Spreadsheets for Match data: sheets read from an Excel file, a CSV or pasted cells, with the row
 * numbers Excel shows, and new columns written back into the same file. Writing changes only the
 * cells that change. The rest of the sheet's XML is left as it was, so colours, widths, formulas
 * and the other sheets stay the same.
 */
import { decodeText, type Delimiter, detectDelimiter, parseRows } from "@/lib/data/csv";
import { builtInFormat, formatNumber, isDateFormat } from "@/lib/sheet/numfmt";
import { colIndex, colName } from "@/lib/sheet/types";
import { SheetError } from "@/lib/sheet/xlsx";
import { decode, type El, kid, kids, parseXml, textOf } from "@/lib/sheet/xml";

export interface Cell {
  /** The value as text: what is matched, and what is shown unless `show` is set. */
  t: string;
  /** The number, for number and date cells. */
  n: number | null;
  /** How the cell looks in Excel, when its format changes it. */
  show?: string;
  /** Its number format, such as d/m/yyyy. */
  fmt?: string;
  /** It's worked out by a formula. */
  f?: true;
  /** A formula with no result stored in the file, so there's nothing to show. */
  bare?: true;
  /** TRUE or FALSE, or an error such as #N/A. Neither is text. */
  k?: "b" | "e";
}
/** Cells from one corner to the other. Rows as Excel counts them, columns from 0. */
export interface Area {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}
export interface Row {
  /** The row number in Excel. */
  r: number;
  cells: (Cell | undefined)[];
}
export interface Col {
  c: number;
  name: string;
}
export interface SheetTable {
  id: string;
  bookId: string;
  bookName: string;
  name: string;
  /** Where the sheet is inside the file, or null when the file is made here. */
  path: string | null;
  head: Row;
  rows: Row[];
  cols: Col[];
  /** The first free column after the data. */
  width: number;
  /** Every row with something in it, for choosing another heading row. */
  all: Row[];
  /** Which of `all` has the headings. */
  hi: number;
  date1904: boolean;
  merges?: Area[];
  hiddenRows?: Set<number>;
  hiddenCols?: Set<number>;
  /** The sheet itself is hidden in Excel. */
  hidden?: boolean;
}
export interface Book {
  id: string;
  name: string;
  bytes: Uint8Array | null;
  sheets: SheetTable[];
  /** What separates the values, for a CSV. */
  sep?: Delimiter;
}

export const MAX_BOOK_BYTES = 50 * 1024 * 1024;
export const shown = (c: Cell | undefined) => c?.show ?? c?.t ?? "";
export { colName };

let ids = 0;
const newId = (p: string) => `${p}${++ids}`;
const filled = (r: Row) => r.cells.reduce((n, c) => n + (c && c.t.trim() ? 1 : 0), 0);

/** The heading row is the first one with two or more names, so a title line above the table is skipped. */
function headRow(all: Row[]): number {
  const at = all.findIndex((r, i) => filled(r) > 0 && filled(r) >= Math.min(2, Math.max(...all.slice(i, i + 5).map(filled))));
  return Math.max(0, at);
}

function table(base: Pick<SheetTable, "id" | "bookId" | "bookName" | "name" | "path" | "date1904" | "merges" | "hiddenRows" | "hiddenCols" | "hidden">, all: Row[], hi = headRow(all)): SheetTable | null {
  const head = all[hi];
  if (!head || !filled(head)) return null;
  const rows = all.slice(hi + 1).filter(filled);
  let width = 0;
  const used = new Set<number>();
  for (const r of all) width = Math.max(width, r.cells.length);
  for (const r of rows) r.cells.forEach((c, i) => c?.t && used.add(i));
  const cols: Col[] = [];
  for (let c = 0; c < width; c++) {
    const t = (head.cells[c]?.t ?? "").trim().replace(/\s+/g, " ");
    if (t || used.has(c)) cols.push({ c, name: t || `Column ${colName(c)}` });
  }
  return { ...base, head, rows, cols, width, all, hi };
}

/** The same sheet with its headings on another row, or null when there are no rows under it. */
export function withHeadRow(s: SheetTable, hi: number): SheetTable | null {
  const t = table(s, s.all, hi);
  return t?.rows.length ? t : null;
}

/* ---------- reading ---------- */

export const attr = (s: string, name: string) => {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(s);
  return m ? (m[1] ?? m[2]) : undefined;
};

/** Where the rows are in a sheet's XML, and the prefix its tags use ("x:" in some files). */
export function sheetData(xml: string): { from: number; to: number; p: string } | null {
  const open = /<((?:[\w.-]+:)?)sheetData\b[^>]*?(\/?)>/.exec(xml);
  if (!open || open[2]) return null;
  const from = open.index + open[0].length;
  const to = xml.indexOf(`</${open[1]}sheetData>`, from);
  return to < 0 ? null : { from, to, p: open[1] };
}
export const tagRe = (p: string, name: string) => new RegExp(`<${p}${name}(?=[\\s/>])([^>]*?)(?:/>|>([\\s\\S]*?)</${p}${name}>)`, "g");

/** Text in a string item: plain, or pieces with their own looks. Phonetic guides are left out. */
const itemText = (si: El) => {
  const t = kid(si, "t");
  if (t) return textOf(t);
  return kids(si, "r")
    .map((r) => textOf(kid(r, "t")))
    .join("");
};

export function join(dir: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const out: string[] = [];
  for (const p of (dir + target).split("/")) {
    if (p === "..") out.pop();
    else if (p && p !== ".") out.push(p);
  }
  return out.join("/");
}

export async function unzip(bytes: Uint8Array) {
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new SheetError("it’s an older .xls file, or it’s locked with a password. Open it in Excel and save it as .xlsx without a password first");
  const { default: Zip } = await import("jszip");
  try {
    return await Zip.loadAsync(bytes);
  } catch {
    throw new SheetError("it doesn’t open as a spreadsheet");
  }
}

/** "B3:D7" as an area. */
export function areaOf(ref: string): Area | null {
  const m = /^\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?$/i.exec(ref.trim());
  if (!m) return null;
  const [c1, r1] = [colIndex(m[1]), Number(m[2])];
  const [c2, r2] = m[3] ? [colIndex(m[3]), Number(m[4])] : [c1, r1];
  return { r1: Math.min(r1, r2), c1: Math.min(c1, c2), r2: Math.max(r1, r2), c2: Math.max(c1, c2) };
}
export const isOn = (v: string | undefined) => v === "1" || v === "true";

/** Open an .xlsx or .xlsm file. */
export async function readExcel(bytes: Uint8Array, name: string, locale?: string): Promise<Book> {
  const zip = await unzip(bytes);
  const text = async (p: string) => (await zip.file(p)?.async("string")) ?? null;
  const xml = async (p: string) => {
    const s = await text(p);
    return s == null ? undefined : parseXml(s);
  };
  const wb = await xml("xl/workbook.xml");
  if (!wb) throw new SheetError("it doesn’t open as a spreadsheet");
  const rels = new Map(kids(await xml("xl/_rels/workbook.xml.rels"), "Relationship").map((r) => [r.a.Id, r.a]));
  const byType = (t: string) => [...rels.values()].find((r) => r.Type?.endsWith(`/${t}`))?.Target;
  const strings = kids(await xml(join("xl/", byType("sharedStrings") ?? "sharedStrings.xml")), "si").map(itemText);
  const flag = kid(wb, "workbookPr")?.a.date1904;
  const date1904 = flag === "1" || flag === "true";

  const st = await xml(join("xl/", byType("styles") ?? "styles.xml"));
  const custom = new Map(kids(kid(st, "numFmts"), "numFmt").map((f) => [f.a.numFmtId, f.a.formatCode]));
  const formats = kids(kid(st, "cellXfs"), "xf").map((x) => {
    const fmt = custom.get(x.a.numFmtId) ?? builtInFormat(Number(x.a.numFmtId ?? 0), locale);
    return { fmt, date: isDateFormat(fmt), plain: !fmt || /^general$/i.test(fmt), zeros: /^0{2,}$/.test(fmt) };
  });

  /** Numbers are read as they are stored. Dates get one spelling, so the same day matches in any format. */
  const number = (v: string, s: number): Cell => {
    const n = Number(v);
    if (!Number.isFinite(n)) return { t: v, n: null };
    const f = formats[s];
    const plain = String(Number(n.toPrecision(15)));
    if (!f || f.plain) return { t: plain, n };
    const show = formatNumber(n, f.fmt, { date1904 }).text;
    if (f.date) return { t: formatNumber(n, n % 1 ? (n < 1 ? "hh:mm" : "yyyy-mm-dd hh:mm") : "yyyy-mm-dd", { date1904 }).text, n, show, fmt: f.fmt };
    // 007 kept by its format is a code, not a seven.
    return f.zeros ? { t: show, n, fmt: f.fmt } : { t: plain, n, show, fmt: f.fmt };
  };

  const book: Book = { id: newId("b"), name, bytes, sheets: [] };
  for (const s of kids(kid(wb, "sheets"), "sheet")) {
    const rel = rels.get(s.a.id);
    if (!rel?.Type?.endsWith("/worksheet")) continue;
    const path = join("xl/", rel.Target);
    const body = await text(path);
    const at = body && sheetData(body);
    if (!body || !at) continue;
    const all: Row[] = [];
    const inner = body.slice(at.from, at.to);
    const rowRe = tagRe(at.p, "row");
    const cellRe = tagRe(at.p, "c");
    const value = new RegExp(`<${at.p}v(?:\\s[^>]*)?>([\\s\\S]*?)</${at.p}v>`);
    const formula = `<${at.p}f`;
    const hiddenRows = new Set<number>();
    const hiddenCols = new Set<number>();
    for (const m of body.slice(0, at.from).matchAll(tagRe(at.p, "col"))) {
      if (!isOn(attr(m[1], "hidden"))) continue;
      const to = Number(attr(m[1], "max"));
      for (let c = Number(attr(m[1], "min")); c <= to && hiddenCols.size < 500; c++) hiddenCols.add(c - 1);
    }
    const merges = [...body.slice(at.to).matchAll(tagRe(at.p, "mergeCell"))].flatMap((m) => areaOf(attr(m[1], "ref") ?? "") ?? []);
    let r = 0;
    for (let m = rowRe.exec(inner); m; m = rowRe.exec(inner)) {
      r = Number(attr(m[1], "r")) || r + 1;
      if (isOn(attr(m[1], "hidden"))) hiddenRows.add(r);
      if (!m[2]) continue;
      const cells: Row["cells"] = [];
      let c = -1;
      cellRe.lastIndex = 0;
      for (let x = cellRe.exec(m[2]); x; x = cellRe.exec(m[2])) {
        const ref = attr(x[1], "r");
        c = ref ? colIndex(ref.replace(/\d+$/, "")) : c + 1;
        if (!x[2]) continue;
        const type = attr(x[1], "t");
        const v = decode(value.exec(x[2])?.[1] ?? "");
        let cell: Cell;
        if (type === "s") cell = { t: strings[Number(v)] ?? "", n: null };
        else if (type === "inlineStr") cell = { t: kids(parseXml(`<c>${x[2]}</c>`), "is").map(itemText).join(""), n: null };
        else if (type === "b") cell = { t: v === "1" ? "TRUE" : "FALSE", n: null, k: "b" };
        else if (type === "e") cell = { t: v, n: null, k: "e" };
        else if (type === "str" || type === "d") cell = { t: v, n: null };
        else cell = v === "" ? { t: "", n: null } : number(v, Number(attr(x[1], "s") ?? 0));
        // An empty cell with only a colour is free. One with a formula isn't.
        const made = x[2].includes(formula);
        if (made) {
          cell.f = true;
          if (!v && type !== "str") cell.bare = true;
        }
        if (cell.t || made) cells[c] = cell;
      }
      if (cells.length) all.push({ r, cells });
    }
    const t = table({ id: newId("s"), bookId: book.id, bookName: name, name: s.a.name ?? "Sheet", path, date1904, merges, hiddenRows, hiddenCols, hidden: /hidden/i.test(s.a.state ?? "") }, all);
    if (t) book.sheets.push(t);
  }
  if (!book.sheets.length) throw new SheetError("it has no sheets with data");
  return book;
}

/** A book made from plain tables: a CSV, pasted cells or the sample. */
export function fromTables(name: string, tables: [name: string, rows: (string | number)[][]][]): Book {
  const book: Book = { id: newId("b"), name, bytes: null, sheets: [] };
  for (const [sheet, rows] of tables) {
    const all = rows.map((r, i) => ({
      r: i + 1,
      cells: r.map((v): Cell | undefined => {
        const t = String(v ?? "");
        return t ? { t, n: /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(t) ? Number(t) : null } : undefined;
      }),
    }));
    const t = table({ id: newId("s"), bookId: book.id, bookName: name, name: sheet, path: `xl/worksheets/sheet${book.sheets.length + 1}.xml`, date1904: false }, all);
    if (t) book.sheets.push(t);
  }
  return book;
}

/** A sheet name Excel allows. */
export const sheetName = (s: string) => s.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Data";

/** Rows from CSV text or cells copied from a spreadsheet. */
export const textRows = (text: string) => parseRows(text, separator(text));
const separator = (text: string): Delimiter => (text.split("\n", 1)[0].includes("\t") ? "\t" : detectDelimiter(text));

/** Open a spreadsheet file, or say in plain words why not. */
export async function readBook(file: File, locale?: string): Promise<Book> {
  if (file.size > MAX_BOOK_BYTES) throw new SheetError("it’s larger than 50 MB");
  const buf = await file.arrayBuffer();
  if (/\.(csv|tsv|txt)$/i.test(file.name)) {
    const { text } = decodeText(buf);
    const book: Book = { ...fromTables(file.name, [[sheetName(file.name.replace(/\.\w+$/, "")), textRows(text)]]), sep: separator(text) };
    if (!book.sheets.length) throw new SheetError("it has no rows");
    return book;
  }
  if (/\.(ods|numbers|xlsb|xltx|xltm)$/i.test(file.name)) throw new SheetError("this tool opens .xlsx and .csv files. Save it as .xlsx first");
  return readExcel(new Uint8Array(buf), file.name, locale);
}

/* ---------- writing ---------- */

export interface Put {
  r: number;
  c: number;
  cell: Cell;
  /** An Excel formula, without its =. The cell keeps its value too, so it shows before Excel works it out again. */
  f?: string;
}

export const esc = (s: string) =>
  s
    // Characters XML can't hold.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** One cell as XML. */
function cellXml(p: string, put: Put, s: string | number | null | undefined): string {
  const open = `<${p}c r="${colName(put.c)}${put.r}"${s != null ? ` s="${s}"` : ""}`;
  const { t, n } = put.cell;
  if (put.f != null) return `${open}${n == null ? ' t="str"' : ""}><${p}f>${esc(put.f)}</${p}f><${p}v>${n ?? esc(t)}</${p}v></${p}c>`;
  if (!t && n == null) return `${open}/>`;
  if (n != null) return `${open}><${p}v>${n}</${p}v></${p}c>`;
  return `${open} t="inlineStr"><${p}is><${p}t xml:space="preserve">${esc(t)}</${p}t></${p}is></${p}c>`;
}

/** Put cells into a sheet's XML. `style` gives a cell style with a number format, based on the one the cell has. */
export function patchSheet(xml: string, puts: Put[], o: { headRow: number; widths: { c: number; w: number }[]; style: (base: string | undefined, fmt: string) => string | null }): string {
  const at = sheetData(xml);
  if (!at) return xml;
  const { p } = at;
  const byRow = new Map<number, Put[]>();
  for (const x of puts) {
    const l = byRow.get(x.r);
    if (l) l.push(x);
    else byRow.set(x.r, [x]);
  }
  const inner = xml.slice(at.from, at.to);

  const cellsOf = (body: string) => {
    const out: { c: number; attrs: string; xml: string }[] = [];
    let c = -1;
    for (const m of body.matchAll(tagRe(p, "c"))) {
      const ref = attr(m[1], "r");
      c = ref ? colIndex(ref.replace(/\d+$/, "")) : c + 1;
      out.push({ c, attrs: m[1], xml: m[0] });
    }
    return out;
  };

  // A formula filled down is stored once, in its first cell. If that cell is replaced, the others keep their values.
  const lost = new Set<string>();
  const shared = new RegExp(`<${p}f(\\s[^>]*t="shared"[^>]*)>[\\s\\S]*?</${p}f>`);
  let r = 0;
  if (inner.includes('t="shared"'))
    for (const m of inner.matchAll(tagRe(p, "row"))) {
      r = Number(attr(m[1], "r")) || r + 1;
      const here = byRow.get(r);
      if (!here || !m[2]) continue;
      for (const c of cellsOf(m[2])) {
        const f = here.some((x) => x.c === c.c) && shared.exec(c.xml);
        if (f) lost.add(attr(f[1], "si") ?? "");
      }
    }
  const unshare = (s: string) => {
    if (!lost.size) return s;
    return s.replace(new RegExp(`<${p}f(\\s[^>]*t="shared"[^>]*?)(?:/>|>[\\s\\S]*?</${p}f>)`, "g"), (f, a: string) => (lost.has(attr(a, "si") ?? "") ? "" : f));
  };

  r = 0;
  const body = inner.replace(tagRe(p, "row"), (whole, attrs: string, cells: string | undefined) => {
    r = Number(attr(attrs, "r")) || r + 1;
    const here = byRow.get(r);
    if (!here) return unshare(whole);
    const now = cellsOf(unshare(cells ?? ""));
    const headStyle = r === o.headRow ? now.filter((c) => c.xml.includes(`</${p}c>`)).pop()?.attrs : undefined;
    for (const x of here) {
      const i = now.findIndex((c) => c.c >= x.c);
      const was = i >= 0 && now[i].c === x.c ? now[i] : null;
      const base = was ? attr(was.attrs, "s") : headStyle && attr(headStyle, "s");
      const made = { c: x.c, attrs: "", xml: cellXml(p, x, (x.cell.fmt && o.style(base, x.cell.fmt)) || base) };
      if (was) now[i] = made;
      else if (i >= 0) now.splice(i, 0, made);
      else now.push(made);
    }
    return `<${p}row${attrs.replace(/\sspans="[^"]*"/, "").replace(/\s+$/, "")}>${now.map((c) => c.xml).join("")}</${p}row>`;
  });

  let top = xml.slice(0, at.from);
  // The size note is worked out again by Excel.
  top = top.replace(new RegExp(`<${p}dimension\\b[^>]*?(?:/>|></${p}dimension>)`), "");
  const add = (from: number) =>
    o.widths
      .filter((w) => w.c >= from)
      .sort((a, b) => a.c - b.c)
      .map((w) => `<${p}col min="${w.c + 1}" max="${w.c + 1}" width="${w.w}" customWidth="1"/>`)
      .join("");
  const cols = new RegExp(`<${p}cols>([\\s\\S]*?)</${p}cols>`).exec(top);
  if (cols) {
    const end = Math.max(0, ...[...cols[1].matchAll(/\smax="(\d+)"/g)].map((m) => Number(m[1])));
    top = top.replace(cols[0], () => `<${p}cols>${cols[1]}${add(end)}</${p}cols>`);
  } else if (o.widths.length) {
    const open = top.lastIndexOf(`<${p}sheetData`);
    top = `${top.slice(0, open)}<${p}cols>${add(0)}</${p}cols>${top.slice(open)}`;
  }
  return top + body + xml.slice(at.to);
}

/** Adds number formats to a file's styles, reusing the ones it has. */
export function stylesPatcher(xml: string) {
  const p = /<((?:[\w.-]+:)?)styleSheet\b/.exec(xml)?.[1] ?? "";
  const xfs = new RegExp(`(<${p}cellXfs\\b[^>]*>)([\\s\\S]*?)(</${p}cellXfs>)`);
  const list = [...(xfs.exec(xml)?.[2] ?? "").matchAll(tagRe(p, "xf"))].map((m) => m[0]);
  const had = list.length;
  const codes = new Map([...xml.matchAll(new RegExp(`<${p}numFmt\\s([^>]*?)/?>`, "g"))].map((m) => [decode(attr(m[1], "formatCode") ?? ""), Number(attr(m[1], "numFmtId"))]));
  const added: string[] = [];
  const made = new Map<string, string>();
  const idOf = (fmt: string, locale?: string) => {
    const known = codes.get(fmt);
    if (known != null) return known;
    if (fmt === "General") return 0;
    for (let i = 1; i < 50; i++) if (builtInFormat(i, locale) === fmt) return i;
    const id = Math.max(163, ...codes.values()) + 1;
    codes.set(fmt, id);
    added.push(`<${p}numFmt numFmtId="${id}" formatCode="${esc(fmt)}"/>`);
    return id;
  };
  return {
    style(base: string | undefined, fmt: string, locale?: string): string | null {
      if (!had) return null;
      const key = `${base ?? ""}|${fmt}`;
      const old = made.get(key);
      if (old) return old;
      const id = idOf(fmt, locale);
      const from = list[Number(base ?? 0)] ?? list[0];
      list.push(
        from.replace(/^<([^\s/>]+)([^>]*?)(\/?)>/, (_, tag: string, attrs: string, end: string) => {
          const rest = attrs.replace(/\s(?:numFmtId|applyNumberFormat|quotePrefix)="[^"]*"/g, "");
          return `<${tag} numFmtId="${id}"${rest} applyNumberFormat="1"${end}>`;
        }),
      );
      made.set(key, String(list.length - 1));
      return String(list.length - 1);
    },
    xml(): string {
      if (list.length === had) return xml;
      let out = xml.replace(xfs, (_, open: string, __: string, close: string) => open.replace(/count="\d+"/, `count="${list.length}"`) + list.join("") + close);
      if (added.length) {
        const all = new RegExp(`<${p}numFmts\\b[^>]*>([\\s\\S]*?)</${p}numFmts>`).exec(out);
        const count = all ? (all[1].match(/<(?:[\w.-]+:)?numFmt\s/g)?.length ?? 0) + added.length : added.length;
        const block = `<${p}numFmts count="${count}">${all?.[1] ?? ""}${added.join("")}</${p}numFmts>`;
        out = all ? out.replace(all[0], () => block) : out.replace(new RegExp(`<${p}styleSheet\\b[^>]*>`), (s) => s + block);
      }
      return out;
    },
  };
}

const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006";
const CT = "application/vnd.openxmlformats-officedocument.spreadsheetml";

/** The parts of a plain workbook, for a CSV, pasted cells or the sample. */
function freshParts(book: Book): [string, string][] {
  const doc = (s: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${s}`;
  const n = (f: (i: number, s: SheetTable) => string) => book.sheets.map((s, i) => f(i + 1, s)).join("");
  const parts: [string, string][] = [
    [
      "[Content_Types].xml",
      `<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}.styles+xml"/>${n((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="${CT}.worksheet+xml"/>`)}</Types>`,
    ],
    ["_rels/.rels", `<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${n((i, s) => `<sheet name="${esc(s.name)}" sheetId="${i}" r:id="rId${i}"/>`)}</sheets></workbook>`],
    [
      "xl/_rels/workbook.xml.rels",
      `<Relationships xmlns="${PKG}/relationships">${n((i) => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`)}<Relationship Id="rId${book.sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    ],
    [
      "xl/styles.xml",
      `<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`,
    ],
  ];
  for (const s of book.sheets) {
    const rows = s.all.map((r) => `<row r="${r.r}">${r.cells.map((cell, c) => (cell ? cellXml("", { r: r.r, c, cell }, r === s.head ? 1 : null) : "")).join("")}</row>`).join("");
    const sample = [s.head, ...s.rows.slice(0, 2000)];
    const wide = Array.from({ length: s.width }, (_, c) => Math.min(40, 3 + sample.reduce((a, r) => Math.max(a, r.cells[c]?.t.length ?? 0), 0)));
    parts.push([s.path!, `<worksheet xmlns="${NS}"><cols>${wide.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData></worksheet>`]);
  }
  return parts.map(([p, s]) => [p, doc(s)]);
}

export const XLSX_MIME = `${CT}.sheet`;

/** The file with these cells put into one of its sheets. */
export async function saveBook(book: Book, sheet: SheetTable, puts: Put[], widths: { c: number; w: number }[], locale?: string): Promise<Uint8Array> {
  const { default: Zip } = await import("jszip");
  // Read again from the original each time, so one download never ends up in the next.
  const zip = book.bytes ? await Zip.loadAsync(book.bytes) : new Zip();
  if (!book.bytes) for (const [p, s] of freshParts(book)) zip.file(p, s);
  const read = async (p: string) => (await zip.file(p)?.async("string")) ?? "";

  const rels = await read("xl/_rels/workbook.xml.rels");
  const target = kids(parseXml(rels), "Relationship").find((x) => x.a.Type?.endsWith("/styles"))?.a.Target;
  const stylePath = join("xl/", target ?? "styles.xml");
  const styles = stylesPatcher(await read(stylePath));
  zip.file(sheet.path!, patchSheet(await read(sheet.path!), puts, { headRow: sheet.head.r, widths, style: (base, fmt) => styles.style(base, fmt, locale) }));
  if (zip.file(stylePath)) zip.file(stylePath, styles.xml());

  // Excel's list of formulas to work out is made again when the file opens.
  if (zip.file("xl/calcChain.xml")) {
    zip.remove("xl/calcChain.xml");
    zip.file("xl/_rels/workbook.xml.rels", rels.replace(/<Relationship\s[^>]*calcChain[^>]*\/>/g, ""));
    zip.file("[Content_Types].xml", (await read("[Content_Types].xml")).replace(/<Override\s[^>]*calcChain[^>]*\/>/g, ""));
  }
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
