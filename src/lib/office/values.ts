/**
 * Reading what people type into cells: numbers with commas or a currency, and dates in different spellings.
 * A whole column is looked at before anything is turned into a number or a date, because "1.215" or "3/4/2026"
 * can't be read safely on its own.
 */
import { type Cell, type Row, type SheetTable } from "@/lib/match/table";
import { type DateOrder, dateOrder, type Day, readDate } from "@/lib/research/personal";

export type { DateOrder, Day };

/** "1,215.00" or "1.215,00". */
export type NumberStyle = "en" | "eu";

const MONEY = "RM|MYR|USD|SGD|EUR|GBP|IDR|THB|INR|AUD|JPY|CNY|Rp|US\\$|S\\$|A\\$|\\$|€|£|¥|₹|฿";
const BEFORE = new RegExp(`^(${MONEY})\\.?\\s*`, "i");
const AFTER = new RegExp(`\\s*(${MONEY})$`, "i");
const EN = /^(?:(\d{1,3}(?:,\d{2,3})*,\d{3})|(\d+))(?:\.(\d+))?$/;
const EU = /^(?:(\d{1,3}(?:\.\d{3})+)|(\d+))(?:,(\d+))?$/;

export interface Num {
  n: number;
  /** An Excel format that shows it the way it was typed, or "" for a plain whole number. */
  fmt: string;
  /** The currency typed with it. */
  money: string;
}

/** Reads a number the way people write one, or null. Codes such as 00417 and long IDs aren't numbers. */
export function readNumber(text: string, style: NumberStyle = "en"): Num | null {
  let s = text.replace(/[\s\u00a0\u202f]+/g, " ").trim();
  let minus = false;
  const paren = /^\((.+)\)$/.exec(s);
  if (paren) [s, minus] = [paren[1].trim(), true];
  const sign = () => {
    const m = /^([-−+])\s*/.exec(s);
    if (!m) return;
    if (m[1] !== "+") minus = true;
    s = s.slice(m[0].length);
  };
  sign();
  const money = (BEFORE.exec(s) ?? AFTER.exec(s))?.[1] ?? "";
  s = s.replace(BEFORE, "").replace(AFTER, "");
  sign();
  if (/\d-$/.test(s)) [s, minus] = [s.slice(0, -1), true];
  const percent = /\s*%$/.test(s);
  if (percent) s = s.replace(/\s*%$/, "");
  const m = (style === "en" ? EN : EU).exec(s);
  if (!m) return null;
  const whole = (m[1] ?? m[2]).replace(/\D/g, "");
  if (/^0\d/.test(whole) || whole.length > (m[1] || m[3] ? 15 : 11)) return null;
  const n = Number(`${whole}${m[3] ? `.${m[3]}` : ""}`) * (minus ? -1 : 1);
  const digits = (m[1] ? "#,##0" : "0") + (m[3] ? `.${"0".repeat(Math.min(m[3].length, 10))}` : "");
  const plain = !m[1] && !m[3] && !money && !percent;
  return { n: percent ? Number((n / 100).toPrecision(15)) : n || 0, fmt: plain ? "" : money ? `"${money} "${digits}` : percent ? `${digits}%` : digits, money };
}

/** How the numbers in a column are written, or null when some of it isn't a number. */
export function numberStyle(values: string[]): NumberStyle | null {
  if (!values.length) return null;
  const bare = values.map((v) => v.replace(/[^\d.,]/g, ""));
  // A comma with one, two or four digits after it can only be a decimal comma.
  const eu = bare.some((v) => /^\d{1,3}(\.\d{3})+,\d+$|^\d+,(\d{1,2}|\d{4,})$/.test(v));
  const style: NumberStyle = eu ? "eu" : "en";
  return values.every((v) => readNumber(v, style)) ? style : null;
}

export const isCode = (v: string) => /^0\d+$/.test(v.trim()) || /^\d{12,}$/.test(v.trim());
/** Headings of columns that hold codes and phone numbers, which aren't for adding up. */
export const CODE_HEADING = /\b(code|kod|id|ic|nric|passport|phone|tel|telefon|mobile|hp|fax|zip|postcode|poskod|account|akaun|sku|barcode|serial|ref|reference)\b|\b(no|num|number)\.?$/i;

/* ---------- dates ---------- */

export const serialOf = (d: Day, date1904 = false): number | null => {
  const n = Date.UTC(d.y, d.m - 1, d.d) / 86_400_000 + 25_569;
  // Excel counts a day in 1900 that never was, so dates before March 1900 are left alone.
  return n < 61 ? null : n - (date1904 ? 1462 : 0);
};
export const dayOf = (serial: number, date1904 = false): Day => {
  const t = new Date((Math.floor(serial) + (date1904 ? 1462 : 0) - 25_569) * 86_400_000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
const two = (n: number) => String(n).padStart(2, "0");
export const isoDay = (d: Day) => `${d.y}-${two(d.m)}-${two(d.d)}`;
/** Whether text has a time after the date. Those stay as they are, so the time isn't lost. */
const hasTime = (v: string) => /\d[ T,]+\d{1,2}[:.]\d\d/.test(v);
export const readDay = (v: string, order: DateOrder): Day | null => (hasTime(v) ? null : readDate(v, order));
/** Text such as 3/4/2026, which can be read two ways. */
export const twoWays = (v: string) => {
  const m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ]\d{2,4}$/.exec(v.trim());
  return !!m && Number(m[1]) < 13 && Number(m[2]) < 13 && Number(m[1]) !== Number(m[2]);
};
export { dateOrder };

/** The day in a cell: a real date, or text that reads as one. */
export function cellDay(c: Cell | undefined, order: DateOrder, date1904: boolean): Day | null {
  if (!c || c.k) return null;
  if (c.n != null) return /^\d{4}-\d\d-\d\d/.test(c.t) && c.n >= 1 ? dayOf(c.n, date1904) : null;
  return readDay(c.t, order);
}

/* ---------- a CSV's columns ---------- */

/**
 * A CSV holds only text. This gives its numbers and dates back their types, a column at a time, and only when every
 * value in the column agrees. `unsure` names the date columns that could be read two ways: those stay as text.
 */
export function typeTable(s: SheetTable): { sheet: SheetTable; unsure: string[] } {
  const unsure: string[] = [];
  const jobs: ((c: Cell) => Cell)[] = [];
  for (const { c, name } of s.cols) {
    const cells = s.rows.flatMap((r) => (r.cells[c]?.t.trim() && !r.cells[c]!.fmt ? r.cells[c]! : []));
    const values = cells.map((x) => x.t.trim());
    if (!values.length) continue;
    // One 00417 makes the whole column codes, so 10418 stays text beside it.
    if (values.some(isCode)) {
      jobs[c] = (x) => ({ t: x.t, n: null });
      continue;
    }
    // A total row's label or a stray note may sit in the column, so a few odd ones out are left as they are.
    const most = (ok: (v: string) => boolean) => values.filter(ok).length >= Math.max(1, values.length * 0.9);
    const style = numberStyle(values.filter((v) => /\d/.test(v)));
    if (style && most((v) => !!readNumber(v, style))) {
      jobs[c] = (x) => {
        const n = readNumber(x.t, style);
        return n ? { t: String(n.n), n: n.n, ...(n.fmt && { fmt: n.fmt, show: x.t.trim() }) } : x;
      };
      continue;
    }
    if (!most((v) => !!readDay(v, "dmy") || !!readDay(v, "mdy"))) continue;
    const { order, sure } = dateOrder(values);
    if (!sure) {
      unsure.push(name);
      continue;
    }
    const fmt = order === "mdy" ? "mm/dd/yyyy" : values.every((v) => /^\d{4}/.test(v)) ? "yyyy-mm-dd" : "dd/mm/yyyy";
    jobs[c] = (x) => {
      const d = readDay(x.t, order);
      const n = d && serialOf(d);
      return d && n ? { t: isoDay(d), n, fmt, show: fmt === "yyyy-mm-dd" ? isoDay(d) : order === "mdy" ? `${two(d.m)}/${two(d.d)}/${d.y}` : `${two(d.d)}/${two(d.m)}/${d.y}` } : x;
    };
  }
  if (!jobs.length) return { sheet: s, unsure };
  const make = (r: Row): Row => ({ r: r.r, cells: r.cells.map((x, c) => (x && !x.fmt && jobs[c] ? jobs[c](x) : x)) });
  const all = s.all.map((r, i) => (i > s.hi ? make(r) : r));
  const byRow = new Map(all.map((r) => [r.r, r]));
  return { sheet: { ...s, all, rows: s.rows.map((r) => byRow.get(r.r)!) }, unsure };
}

/** A copy of the sheet where merged cells going down are split, and every row has the value. */
export function unmerge(s: SheetTable): SheetTable {
  const down = (s.merges ?? []).filter((m) => m.r2 > m.r1 && m.r2 > s.head.r);
  if (!down.length) return s;
  const fill = new Map<number, [number, Cell][]>();
  const at = new Map(s.all.map((r) => [r.r, r]));
  for (const m of down) {
    const v = at.get(m.r1)?.cells[m.c1];
    if (!v?.t || m.r1 <= s.head.r) continue;
    for (let r = m.r1 + 1; r <= m.r2; r++) fill.set(r, [...(fill.get(r) ?? []), [m.c1, v]]);
  }
  const make = (r: Row): Row => {
    const f = fill.get(r.r);
    if (!f) return r;
    const cells = [...r.cells];
    for (const [c, v] of f) cells[c] ??= v;
    return { r: r.r, cells };
  };
  const all = s.all.map(make);
  const byRow = new Map(all.map((r) => [r.r, r]));
  return { ...s, all, rows: s.rows.map((r) => byRow.get(r.r)!) };
}

/** Formulas with no stored result. Files made by scripts have them until Excel opens and saves the file. */
export const bareCells = (s: SheetTable) => s.all.reduce((a, r) => a + r.cells.reduce((n, c) => n + (c?.bare ? 1 : 0), 0), 0);
