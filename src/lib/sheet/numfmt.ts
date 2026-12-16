import SSF from "ssf";
import { FORMAT_COLOURS } from "./colour";

/** Split a format into its sections (positive; negative; zero; text), ignoring ; inside quotes and brackets. */
export function sections(fmt: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quote = false;
  let bracket = false;
  for (let i = 0; i < fmt.length; i++) {
    const ch = fmt[i];
    if (ch === "\\" && !quote) {
      cur += ch + (fmt[i + 1] ?? "");
      i++;
      continue;
    }
    if (ch === '"') quote = !quote;
    else if (!quote && ch === "[") bracket = true;
    else if (!quote && ch === "]") bracket = false;
    if (ch === ";" && !quote && !bracket) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** The colour a format gives a value, like [Red] for negatives. */
export function formatColour(fmt: string, v: number | string, indexed?: (i: number) => string | null): string | undefined {
  const s = sections(fmt);
  let part: string;
  if (typeof v === "string") part = s[3] ?? (s.length < 3 && /@/.test(s[s.length - 1]) ? s[s.length - 1] : "");
  else if (v < 0 && s.length > 1) part = s[1];
  else if (v === 0 && s.length > 2) part = s[2];
  else part = s[0];
  const m = /\[(black|white|red|green|blue|yellow|magenta|cyan|colou?r\s*(\d+))\]/i.exec(part ?? "");
  if (!m) return undefined;
  if (m[2]) return indexed?.(Number(m[2]) + 7) ?? undefined;
  return FORMAT_COLOURS[m[1].toLowerCase()];
}

/** The date pattern of a language, such as d/m/yyyy, for Excel's "short date" (format 14). */
export function shortDatePattern(locale?: string): string {
  try {
    const parts = new Intl.DateTimeFormat(locale, { year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(2026, 0, 5));
    return parts
      .map((p) => (p.type === "day" ? (p.value.length === 2 ? "dd" : "d") : p.type === "month" ? (p.value.length === 2 ? "mm" : "m") : p.type === "year" ? "yyyy" : p.type === "literal" ? p.value.replace(/[^\s./-]/g, "") : ""))
      .join("");
  } catch {
    return "m/d/yyyy";
  }
}

const isGeneral = (fmt: string) => !fmt || /^general$/i.test(fmt.trim());

export interface Shown {
  text: string;
  color?: string;
  /** A formatted number or date, shown as #### when it doesn't fit. */
  hashes: boolean;
}

/** Show a number the way the format says. */
export function formatNumber(v: number, fmt: string, o: { date1904?: boolean; indexed?: (i: number) => string | null } = {}): Shown {
  if (isGeneral(fmt)) return { text: general(v), hashes: false };
  try {
    return { text: SSF.format(fmt, v, { date1904: o.date1904 }), color: formatColour(fmt, v, o.indexed), hashes: true };
  } catch {
    return { text: general(v), hashes: false };
  }
}

/** Text in a cell whose format has a text section, like "@" or 0;-0;0;"Name: "@. */
export function formatText(v: string, fmt: string): Shown {
  if (isGeneral(fmt) || fmt === "@" || sections(fmt).length < 4) return { text: v, color: formatColour(fmt, v), hashes: false };
  try {
    return { text: SSF.format(fmt, v), color: formatColour(fmt, v), hashes: false };
  } catch {
    return { text: v, hashes: false };
  }
}

/** Excel's General format: up to 11 characters, switching to 1.23E+12 style for very big or small numbers. */
export function general(v: number): string {
  if (!Number.isFinite(v)) return "#NUM!";
  try {
    return SSF.format("General", v);
  } catch {
    return String(v);
  }
}

export const isDateFormat = (fmt: string) => {
  try {
    return !isGeneral(fmt) && SSF.is_date(fmt);
  } catch {
    return false;
  }
};

/** Excel's built-in formats by number, with 14 as the reader's own short date. */
export function builtInFormat(id: number, locale?: string): string {
  if (id === 14) return shortDatePattern(locale);
  if (id === 0) return "General";
  const table = SSF.get_table() as Record<number, string>;
  return table[id] ?? "General";
}
