/**
 * Cleaning up a sheet. `study` looks at what each column holds, once. `clean` then works out every fix, with the cell
 * before and after, so people see each change before they save. Formulas, TRUE/FALSE and errors are never touched.
 * The saved file is the person's own, with only the changed cells replaced.
 */
import { baseName, writeCsv } from "@/lib/data/csv";
import { type Book, type Cell, colName, type Put, type Row, saveBook, type SheetTable, shown } from "@/lib/match/table";
import { guessKind } from "@/lib/research/personal";
import { formatNumber, isDateFormat } from "@/lib/sheet/numfmt";
import { Looks, type OutRow, safeFile, wholeSheet, writeBook } from "./out";
import { type Guard, type Removed, removeRows } from "./rows";
import { BOLD_FONT, fitCols, PLAIN, plainSource, type Val } from "./source";
import { isTotalRow } from "./split";
import { cellDay, CODE_HEADING, dateOrder, type DateOrder, dayOf, isCode, isoDay, type NumberStyle, numberStyle, readDay, readNumber, serialOf, twoWays, typeTable } from "./values";

export type FixId = "sp" | "nt" | "dt" | "cp" | "ph" | "rp" | "em" | "fl";
export const FIXES: { id: FixId; name: string; hint: string; on: boolean }[] = [
  { id: "sp", name: "Extra spaces", hint: "Before, after and doubled between words", on: true },
  { id: "nt", name: "Numbers saved as text", hint: "Excel can’t add these up. Codes and phone numbers are left as text", on: true },
  { id: "dt", name: "Dates written in different ways", hint: "All turned into real dates, so sorting works", on: true },
  { id: "cp", name: "Names in capitals", hint: "Check short names such as ABC afterwards", on: false },
  { id: "ph", name: "Phone numbers written in different ways", hint: "Malaysian numbers, all written like 012-555 0117", on: false },
  { id: "rp", name: "Repeated rows", hint: "The same in every column. The first one stays", on: true },
  { id: "em", name: "Empty rows", hint: "Rows with nothing in them", on: true },
  { id: "fl", name: "Empty cells under a heading", hint: "Copies the value above down to the empty rows below it", on: false },
];
export type On = Record<FixId, boolean>;
export const startOn = () => Object.fromEntries(FIXES.map((f) => [f.id, f.on])) as On;

/** Spaces at the ends and doubled ones, a line at a time. Line breaks inside a cell stay. */
export function tidySpaces(t: string): string {
  return t
    .replace(/[\u200b\ufeff]/g, "")
    .split(/\r?\n/)
    .map((l) => l.replace(/[ \t\u00a0\u2000-\u200a\u202f]+/g, " ").trim())
    .join("\n")
    .trim();
}

/* ---------- names ---------- */

const SMALL = new Set(["bin", "binti", "bt", "a/l", "a/p", "van", "von", "de", "der", "of", "and", "dan", "the"]);
/** "MAPLE STATIONERY" as "Maple Stationery". */
export function titleCase(t: string): string {
  let first = true;
  return t.replace(/\S+/gu, (w) => {
    const low = w.toLocaleLowerCase();
    if (!first && SMALL.has(low)) return low;
    first = false;
    // O'BRIEN keeps two capitals, and HARBOUR'S only one.
    return low.replace(/(^|[^\p{L}\p{M}'’])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase()).replace(/(^|[^\p{L}])(\p{L}['’])(\p{L})(?=\p{L})/gu, (_, a: string, b: string, c: string) => a + b + c.toLocaleUpperCase());
  });
}
const inCapitals = (t: string) => !/\p{Ll}/u.test(t) && (t.match(/\p{Lu}/gu)?.length ?? 0) >= 4 && !/\d/.test(t);
const NAMES = /\b(names?|nama|customer|client|supplier|vendor|company|business|shop|pelanggan|syarikat|pembekal|staff|contact|item|product|produk)\b/i;

/* ---------- phone numbers ---------- */

/** A Malaysian number as 012-555 0117, or null for any other. */
export function phone(t: string): string | null {
  if (/[^\d+()\-. /]/.test(t.trim())) return null;
  let d = t.replace(/\D/g, "");
  if (/^\s*\+/.test(t) && !d.startsWith("60")) return null;
  if (/^60\d{8,10}$/.test(d)) d = d.slice(1);
  if (/^011\d{8}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3, 7)} ${d.slice(7)}`;
  if (/^01[02-9]\d{7}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3, 6)} ${d.slice(6)}`;
  if (/^03\d{8}$/.test(d)) return `03-${d.slice(2, 6)} ${d.slice(6)}`;
  if (/^0[4-79]\d{7}$/.test(d)) return `${d.slice(0, 2)}-${d.slice(2, 5)} ${d.slice(5)}`;
  if (/^08\d{7}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return null;
}

/* ---------- what each column holds ---------- */

const MONEY: Record<string, string> = { rm: "myr", $: "usd", us$: "usd", "€": "eur", "£": "gbp", rp: "idr", s$: "sgd", a$: "aud", "₹": "inr", "¥": "jpy", "฿": "thb" };
const unit = (m: string) => MONEY[m.toLowerCase()] ?? m.toLowerCase();

interface NumberCol {
  style: NumberStyle;
  /** How the real numbers in the column are shown, or null when there are none. */
  fmt: string | null;
  /** The currency in the heading or the column's format. */
  money: string;
}
interface DateCol {
  order: DateOrder;
  sure: boolean;
  /** How the real dates are shown, the commonest first. */
  fmts: string[];
  /** Dates that could be read two ways. */
  either: string[];
}
export interface Study {
  csv: boolean;
  numbers: Map<number, NumberCol>;
  dates: Map<number, DateCol>;
  names: Set<number>;
  phones: Set<number>;
  /** Columns where a value may stand for the empty cells below it. The likeliest is first. */
  fills: number[];
}

const usual = (l: string[]): string[] => {
  const n = new Map<string, number>();
  for (const x of l) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
};
const GROUPS = /\b(branch|department|dept|region|area|category|group|section|team|state|zone|cawangan|jabatan|kategori|kumpulan|negeri|kawasan|bahagian)\b/i;
export const isCsv = (b: Pick<Book, "name">) => /\.(csv|tsv|txt)$/i.test(b.name);
const text = (c: Cell | undefined): c is Cell => !!c && !c.f && !c.k && !!c.t.trim();

export function study(book: Pick<Book, "name">, s: SheetTable): Study {
  const csv = isCsv(book);
  const out: Study = { csv, numbers: new Map(), dates: new Map(), names: new Set(), phones: new Set(), fills: [] };
  const rows = s.rows.filter((r) => !isTotalRow(r));
  const fills: [number, number][] = [];
  s.cols.forEach(({ c, name }, at) => {
    const all = rows.map((r) => r.cells[c]);
    const full = all.filter((x): x is Cell => !!x?.t.trim());
    if (!full.length) return;
    const nums = csv ? [] : full.filter((x) => x.n != null && !x.k);
    const texts = full.filter((x) => (csv || x.n == null) && text(x)).map((x) => tidySpaces(x.t));
    const kind = guessKind(name, texts.slice(0, 400));

    const calls = kind === "phone" || (texts.length > 1 && texts.filter(phone).length >= texts.length * 0.7);
    if (calls) {
      const masks = new Set(texts.flatMap((t) => (phone(t) ? t.replace(/\d/g, "9") : [])));
      const best = new Set(texts.flatMap((t) => phone(t)?.replace(/\d/g, "9") ?? []));
      if (texts.some((t) => phone(t) && phone(t) !== t) && masks.size > best.size) out.phones.add(c);
      return;
    }

    // Dates
    const real = nums.filter((x) => cellDay(x, "dmy", s.date1904) && (!x.fmt || isDateFormat(x.fmt)));
    const days = texts.filter((t) => readDay(t, "dmy") || readDay(t, "mdy"));
    if (days.length + real.length >= full.length * 0.7) {
      const fmts = usual(real.filter((x) => !x.f && x.n! % 1 === 0).map((x) => x.fmt ?? "dd/mm/yyyy"));
      const read = dateOrder(texts);
      const like = /^\W*(d|m)/i.exec(fmts.find((f) => /^\W*[dm]{1,2}[^\w]+[dm]{1,2}\W/i.test(f)) ?? "")?.[1].toLowerCase();
      const clear = texts.some((t) => /^\d{1,2}[-/. ]\d{1,2}[-/. ]\d/.test(t) && !twoWays(t) && !(readDay(t, "dmy") && readDay(t, "mdy")));
      const order: DateOrder = clear ? read.order : like === "m" ? "mdy" : "dmy";
      if (days.length || fmts.length > 1) out.dates.set(c, { order, sure: clear || !!like, fmts, either: [...new Set(texts.filter(twoWays))] });
      return;
    }

    // Numbers
    if (!csv && texts.length && !CODE_HEADING.test(name) && !texts.some(isCode)) {
      const ok = texts.filter((t) => readNumber(t, "en") || readNumber(t, "eu"));
      let style = numberStyle(ok);
      if (style === "en") {
        // 1.215 alone may be a decimal or one thousand two hundred and fifteen.
        const dotted = ok.filter((t) => /^\D*\d{1,3}\.\d{3}\D*$/.test(t));
        const clear = ok.some((t) => /,\d{3}|\.(\d{1,2}|\d{4,})\D*$/.test(t));
        if (dotted.length && !clear) style = dotted.every((t) => /rp|idr|€|eur/i.test(t)) ? "eu" : null;
      }
      const plain = nums.filter((x) => !real.includes(x));
      if (style && ok.length && ok.length + plain.length >= full.length * 0.8) {
        const fmt = plain.length ? usual(plain.map((x) => x.fmt ?? "General"))[0] : null;
        const heading = /\b(RM|MYR|USD|SGD|EUR|GBP|IDR|THB|INR|AUD|JPY|CNY|Rp)\b|US\$|S\$|A\$|[$€£¥₹฿]/i.exec(`${name} ${fmt ?? ""}`)?.[0] ?? "";
        const kinds = new Set([...ok.map((t) => readNumber(t, style)?.money ?? "").filter(Boolean), ...(heading ? [heading] : [])].map(unit));
        // With several currencies in a column, taking the letters away would lose which is which.
        if (kinds.size < 2) out.numbers.set(c, { style, fmt, money: heading });
        return;
      }
    }

    if ((kind === "name" || NAMES.test(name)) && texts.some(inCapitals)) out.names.add(c);

    const gaps = all.length - full.length;
    if (gaps >= 2 && all[0]?.t.trim() && nums.length <= full.length / 2 && gaps >= all.length * 0.15 && (GROUPS.test(name) || at < 2)) fills.push([c, (GROUPS.test(name) ? 0 : 100) + at]);
  });
  out.fills = fills.sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  return out;
}

/* ---------- the fixes ---------- */

export type DateLook = "same" | "slash" | "word" | "iso";
export interface Options {
  on: On;
  /** Which comes first in 03/04/2026. Null uses what the column shows. "" leaves those dates alone. */
  order: DateOrder | "" | null;
  look: DateLook | null;
  /** The column whose values are copied down. */
  fill: number | null;
}
const LOOKS: Record<Exclude<DateLook, "same">, (o: DateOrder) => string> = { slash: (o) => (o === "mdy" ? "mm/dd/yyyy" : "dd/mm/yyyy"), word: () => "d mmm yyyy", iso: () => "yyyy-mm-dd" };
export const orderFor = (d: DateCol, o: Options): DateOrder | "" => o.order ?? (d.sure || !d.either.length ? d.order : "");
export const lookFor = (d: DateCol, o: Options): DateLook => {
  if (o.look && (o.look !== "same" || d.fmts.length)) return o.look;
  if (!d.fmts.length) return "slash";
  return (Object.keys(LOOKS) as (keyof typeof LOOKS)[]).find((k) => LOOKS[k](d.order) === d.fmts[0]) ?? "same";
};
export const formatFor = (d: DateCol, look: DateLook, order: DateOrder | "") => (look === "same" ? d.fmts[0] : LOOKS[look](order || d.order));

export interface Change {
  r: number;
  /** The column, or -1 for a whole row. */
  c: number;
  before?: Cell;
  after?: Cell;
  /** For a repeated row, the row it's the same as. */
  same?: number;
}
export interface Line {
  r: number;
  cells: (Cell | undefined)[];
  /** What the changed cells had before. */
  was: Map<number, Cell | undefined>;
  gone?: "rp" | "em";
  same?: number;
}
export interface Cleaned {
  by: Record<FixId, Change[]>;
  /** The heading row first, then every row under it, empty ones too. */
  head: Line;
  lines: Line[];
  cells: number;
  gone: number[];
}

/** Gaps longer than this are the end of the data, with something else far below it. */
const LONG_GAP = 5000;
const number = (n: number, fmt: string, date1904: boolean): Cell => {
  const show = formatNumber(n, fmt, { date1904 }).text;
  return { t: String(n), n, fmt, ...(show !== String(n) && { show }) };
};
const shows = (c: Cell | undefined) => shown(c);

export function clean(s: SheetTable, st: Study, guard: Guard, o: Options): Cleaned {
  const by = Object.fromEntries(FIXES.map((f) => [f.id, [] as Change[]])) as Record<FixId, Change[]>;
  const under = (s.merges ?? []).filter((m) => m.r2 > m.r1 || m.c2 > m.c1);
  const hides = (r: number, c: number) => under.some((m) => r >= m.r1 && r <= m.r2 && c >= m.c1 && c <= m.c2 && (r !== m.r1 || c !== m.c1));
  // A table's headings and total row are also named inside the file, and Excel wants both to agree.
  const fixed = (r: number, c: number) => guard.tables.some((t) => (r === t.head || r === t.total) && c >= t.c1 && c <= t.c2);

  const dateCols = new Map([...st.dates].map(([c, d]) => {
    const order = orderFor(d, o);
    return [c, { d, order, fmt: formatFor(d, lookFor(d, o), order) }] as const;
  }));

  const line = (row: Row, head: boolean): Line => {
    const l: Line = { r: row.r, cells: [...row.cells], was: new Map() };
    const total = !head && isTotalRow(row);
    const put = (id: FixId, c: number, after: Cell) => {
      by[id].push({ r: row.r, c, before: l.cells[c], after });
      if (!o.on[id]) return;
      if (!l.was.has(c)) l.was.set(c, l.cells[c]);
      l.cells[c] = after;
    };
    row.cells.forEach((cell, c) => {
      if (!cell || cell.f || cell.k || fixed(row.r, c)) return;
      if (cell.n == null || st.csv) {
        const t = tidySpaces(cell.t);
        if (t !== cell.t) put("sp", c, { t, n: null });
      }
      if (head) return;
      const now = l.cells[c]!;
      const trimmed = tidySpaces(now.t);
      const isText = (now.n == null || st.csv) && !!trimmed;
      const nums = st.numbers.get(c);
      if (nums && isText) {
        const n = readNumber(trimmed, nums.style);
        if (n) {
          const decimals = n.n % 1 !== 0 && !/%$/.test(n.fmt);
          const fits = nums.fmt && !(n.money && !nums.money) && /%/.test(nums.fmt) === /%/.test(n.fmt) && !(decimals && /^[#,0]+$/.test(nums.fmt));
          const own = nums.money ? n.fmt.replace(/^"[^"]*"/, "") : n.fmt;
          put("nt", c, number(n.n, fits ? nums.fmt! : own || "General", s.date1904));
        }
      }
      const dates = dateCols.get(c);
      if (dates) {
        if (isText) {
          const read = dates.order || (twoWays(trimmed) ? null : dates.d.order);
          const day = read && readDay(trimmed, read);
          const n = day && serialOf(day, s.date1904);
          if (day && n != null) {
            const after = { ...number(n, dates.fmt, s.date1904), t: isoDay(day) };
            after.show = formatNumber(n, dates.fmt, { date1904: s.date1904 }).text;
            // In a CSV there's nothing behind the text, so one that looks right is right.
            if (!st.csv || after.show !== now.t) put("dt", c, after);
          }
        } else if (now.n != null && now.n % 1 === 0 && now.fmt && now.fmt !== dates.fmt && cellDay(now, "dmy", s.date1904)) {
          put("dt", c, { ...number(now.n, dates.fmt, s.date1904), t: isoDay(dayOf(now.n, s.date1904)), show: formatNumber(now.n, dates.fmt, { date1904: s.date1904 }).text });
        }
      }
      if (st.names.has(c) && isText && !total && inCapitals(trimmed)) put("cp", c, { t: titleCase(now.t), n: null });
      if (st.phones.has(c) && isText) {
        const p = phone(trimmed);
        if (p && p !== now.t) put("ph", c, { t: p, n: null });
      }
    });
    return l;
  };

  const head = line(s.head, true);
  const lines: Line[] = [];
  let last = s.head.r;
  for (const row of s.all.slice(s.hi + 1)) {
    if (row.r - last <= LONG_GAP) for (let r = last + 1; r < row.r; r++) lines.push({ r, cells: [], was: new Map() });
    lines.push(line(row, false));
    last = row.r;
  }
  const empty = (l: Line) => !l.cells.some((x) => x && (x.f || x.t.trim()));
  while (lines.length && empty(lines.at(-1)!)) lines.pop();

  const fill = o.fill ?? st.fills[0];
  if (fill != null && st.fills.length) {
    let above: Cell | undefined;
    for (const l of lines) {
      if (empty(l) || isTotalRow({ r: l.r, cells: l.cells })) continue;
      const x = l.cells[fill];
      if (x?.f || x?.t.trim()) above = x.f || x.k ? undefined : x;
      else if (above && !hides(l.r, fill) && !fixed(l.r, fill)) {
        by.fl.push({ r: l.r, c: fill, before: x, after: above });
        if (o.on.fl) {
          l.was.set(fill, x);
          l.cells[fill] = above;
        }
      }
    }
  }

  if (!guard.why) {
    const down = under.filter((m) => m.r2 > m.r1);
    const byRow = new Map(lines.map((l) => [l.r, l]));
    const covers = (r: number) => down.filter((m) => r >= m.r1 && r <= m.r2);
    // A table must keep one of its rows.
    const left = guard.tables.map((t) => t.last - t.first + 1);
    const take = (l: Line, id: "rp" | "em", same?: number) => {
      if (guard.tables.some((t) => l.r === t.head || l.r === t.total)) return;
      const inside = guard.tables.findIndex((t) => l.r >= t.first && l.r <= t.last);
      if (inside >= 0 && left[inside] <= 1) return;
      by[id].push({ r: l.r, c: -1, same });
      if (!o.on[id]) return;
      if (inside >= 0) left[inside]--;
      Object.assign(l, { gone: id, same });
    };
    const seen = new Map<string, number>();
    for (const l of lines) {
      const over = covers(l.r);
      if (empty(l)) {
        if (!over.length) take(l, "em");
        continue;
      }
      if (l.cells.some((x) => x?.bare) || isTotalRow({ r: l.r, cells: l.cells })) continue;
      const cells = [...l.cells];
      for (const m of over) cells[m.c1] ??= byRow.get(m.r1)?.cells[m.c1];
      const key = cells.map((x) => (!x?.t.trim() ? "" : x.n != null && !st.csv ? `n${x.n}` : `t${x.t}`));
      while (key.length && !key.at(-1)) key.pop();
      // One word on its own may be a heading that comes back.
      if (key.filter(Boolean).length < Math.min(2, s.cols.length)) continue;
      const k = key.join("\u0001");
      const was = seen.get(k);
      if (was == null) seen.set(k, l.r);
      else take(l, "rp", was);
    }
  }
  const gone = lines.flatMap((l) => (l.gone ? [l.r] : []));
  return { by, head, lines, gone, cells: head.was.size + lines.reduce((a, l) => a + (l.gone ? 0 : l.was.size), 0) };
}

/* ---------- saving ---------- */

export interface Saved extends Pick<Removed, "lost" | "loose"> {
  bytes: Uint8Array;
}
/** The person's own file with the changes in it. A CSV becomes a new Excel file. */
export async function cleanExcel(book: Book, s: SheetTable, x: Cleaned, locale?: string): Promise<Saved> {
  if (!book.bytes) {
    const sheets = book.sheets.map((y) => (y.id === s.id ? cleanTable(s, x) : y)).map((y) => (isCsv(book) ? typeTable(y).sheet : y));
    const looks = new Looks();
    return { bytes: await writeBook(sheets.map((y) => ({ ...wholeSheet(y.name, plainSource(y), looks, false) })), looks), lost: 0, loose: 0 };
  }
  const puts: Put[] = [x.head, ...x.lines].flatMap((l) => [...l.was.keys()].map((c) => ({ r: l.r, c, cell: l.cells[c]! })));
  const patched = await saveBook(book, s, puts, [], locale);
  // Always, because totals have to be worked out again even when no row goes.
  const { bytes, lost, loose } = await removeRows(patched, s, x.gone);
  return { bytes, lost, loose: x.gone.length ? loose : 0 };
}
function cleanTable(s: SheetTable, x: Cleaned): SheetTable {
  const up = s.all.slice(0, s.hi);
  let r = s.head.r;
  const kept = x.lines.filter((l) => !l.gone).map((l) => ({ r: ++r, cells: l.cells }));
  const rows = kept.filter((k) => k.cells.some((c) => c?.t));
  return { ...s, head: { r: x.head.r, cells: x.head.cells }, all: [...up, { r: x.head.r, cells: x.head.cells }, ...rows], rows };
}
/** The cleaned rows as CSV text, with the separator the file had. */
export function cleanCsv(book: Book, s: SheetTable, x: Cleaned): string {
  const t = cleanTable(s, x);
  const rows: string[][] = [];
  for (const r of t.all) {
    while (rows.length < r.r - 1) rows.push([]);
    rows.push(Array.from({ length: t.width }, (_, c) => shown(r.cells[c])));
  }
  const [headers, ...rest] = rows;
  return writeCsv({ headers, rows: rest }, { delimiter: book.sep ?? (/\.tsv$/i.test(book.name) ? "\t" : ","), bom: true });
}

const val = (c: Cell | undefined): Val => (!c?.t ? null : c.n != null && c.fmt ? { n: c.n } : { t: c.t });
/** Every change that's switched on, a row each, for someone to look through. */
export async function changeList(s: SheetTable, x: Cleaned, on: On): Promise<Uint8Array> {
  const looks = new Looks();
  const bold = looks.add({ ...PLAIN, font: BOLD_FONT });
  const name = (c: number) => s.cols.find((y) => y.c === c)?.name ?? colName(c);
  const gone = new Set(x.gone);
  const heads = ["Row", "Column", "What", "Before", "After"];
  const list = FIXES.flatMap((f) => (on[f.id] ? x.by[f.id].filter((y) => y.c < 0 || !gone.has(y.r)).map((y) => ({ ...y, what: f.name })) : [])).sort((a, b) => a.r - b.r || a.c - b.c);
  const style = (c: Cell | undefined) => (c?.n != null && c.fmt && c.fmt !== "General" ? looks.add({ ...PLAIN, fmt: c.fmt }) : 0);
  const rows: OutRow[] = [
    { r: 1, cells: heads.map((t, c) => ({ c, s: bold, v: { t } })) },
    ...list.map((y, i) => {
      const [before, after]: [Val, Val] = y.c < 0 ? [y.same ? { t: `Same as row ${y.same}` } : { t: "Empty row" }, { t: "Removed" }] : [val(y.before), val(y.after)];
      const cells: [Val, number][] = [[{ n: y.r }, 0], [y.c < 0 ? null : { t: name(y.c) }, 0], [{ t: y.what }, 0], [before, y.c < 0 ? 0 : style(y.before)], [after, y.c < 0 ? 0 : style(y.after)]];
      return { r: i + 2, cells: cells.map(([v, st], c) => ({ c, s: st, v })) };
    }),
  ];
  const cols = fitCols([heads, ...list.slice(0, 2000).map((y) => [String(y.r), y.c < 0 ? "" : name(y.c), y.what, y.c < 0 ? "Same as row 000" : shows(y.before), shows(y.after)])]);
  return writeBook([{ name: "Changes", rows, cols, freeze: 1 }], looks, { date1904: s.date1904 });
}
export const cleanName = (book: string, csv: boolean) => {
  const ext = /\.[^.]+$/.exec(book)?.[0].toLowerCase() ?? ".xlsx";
  return `${safeFile(`${baseName(book)}-clean`)}${csv || ext === ".xlsm" ? ext : ".xlsx"}`;
};
export const changesName = (book: string) => `${safeFile(`${baseName(book)}-changes`)}.xlsx`;
