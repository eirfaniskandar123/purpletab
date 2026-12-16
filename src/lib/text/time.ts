/** Time converter: Unix timestamps, dates in any time zone, and the usual formats. */

/** Old names some browsers still list, and the names people search for today. */
const RENAMED: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Europe/Kiev": "Europe/Kyiv",
  "America/Godthab": "America/Nuuk",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "Pacific/Truk": "Pacific/Chuuk",
  "Pacific/Ponape": "Pacific/Pohnpei",
  "Pacific/Enderbury": "Pacific/Kanton",
};

/** The current name, if the browser can use it. */
export function modernZone(tz: string): string {
  const next = RENAMED[tz];
  if (!next) return tz;
  try {
    new Intl.DateTimeFormat("en", { timeZone: next });
    return next;
  } catch {
    return tz;
  }
}

export const localZone = () => modernZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");

/** Every zone the browser knows, with UTC first. */
export function allZones(): string[] {
  const list = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  const base = list.length ? list : ["Europe/London", "America/New_York", "Asia/Tokyo", "Asia/Kuala_Lumpur", "Australia/Sydney", "America/Los_Angeles", "Europe/Berlin", "Asia/Dubai", "Asia/Singapore"];
  return ["UTC", ...new Set(base.filter((z) => z !== "UTC").map(modernZone))];
}

/** "Asia/Kuala_Lumpur" → "Kuala Lumpur". */
export const cityOf = (tz: string) => (tz === "UTC" ? "UTC" : (tz.split("/").pop() ?? tz).replace(/_/g, " "));

export interface Parts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();

export function partsIn(ms: number, tz: string): Parts {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    fmtCache.set(tz, f);
  }
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
  return { year: +p.year, month: +p.month, day: +p.day, hour: +p.hour % 24, minute: +p.minute, second: +p.second };
}

/** Minutes ahead of UTC in that zone at that moment. */
export function offsetMinutes(ms: number, tz: string): number {
  const p = partsIn(ms, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

/** The moment when the clock in `tz` shows these parts. */
export function fromParts(p: Parts, tz: string): number {
  const guess = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  let ms = guess - offsetMinutes(guess, tz) * 60000;
  ms = guess - offsetMinutes(ms, tz) * 60000;
  return ms;
}

const pad = (n: number, w = 2) => String(Math.abs(n)).padStart(w, "0");

export const offsetText = (m: number, sep = ":") => `${m < 0 ? "-" : "+"}${pad(Math.floor(Math.abs(m) / 60))}${sep}${pad(Math.abs(m) % 60)}`;
export const offsetLabel = (m: number) => (m === 0 ? "UTC" : `UTC${offsetText(m).replace("-", "−")}`);

export type Unit = "seconds" | "milliseconds" | "microseconds" | "nanoseconds";

/** Read a timestamp; the number of digits says the unit (10 = seconds, 13 = ms, 16 = µs, 19 = ns). */
export function parseTimestamp(input: string): { ms: number; unit: Unit } | null {
  const t = input.trim().replace(/[,_\s]/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  const digits = t.replace(/^-/, "").split(".")[0].length;
  const unit: Unit = digits > 17 ? "nanoseconds" : digits > 14 ? "microseconds" : digits > 11 ? "milliseconds" : "seconds";
  const ms = unit === "seconds" ? n * 1000 : unit === "milliseconds" ? n : unit === "microseconds" ? n / 1000 : n / 1e6;
  if (!Number.isFinite(ms) || Math.abs(ms) > 8.64e15) return null;
  return { ms: Math.round(ms), unit };
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export function dayOfYear(p: Parts) {
  return (Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(p.year, 0, 1)) / 864e5 + 1;
}

/** ISO week number and its year. */
export function isoWeek(p: Parts): { week: number; year: number } {
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const dow = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dow);
  const y = d.getUTCFullYear();
  return { week: Math.ceil(((d.getTime() - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7), year: y };
}

export function relativeTime(ms: number, now = Date.now()): string {
  const s = (ms - now) / 1000;
  const a = Math.abs(s);
  if (a < 5) return "now";
  const [n, unit] =
    a < 90
      ? [Math.round(a), "second"]
      : a < 2700
        ? [Math.round(a / 60), "minute"]
        : a < 129600
          ? [Math.round(a / 3600), "hour"]
          : a < 86400 * 60
            ? [Math.round(a / 86400), "day"]
            : a < 86400 * 730
              ? [Math.round(a / 86400 / 30.44), "month"]
              : [Math.round(a / 86400 / 365.25), "year"];
  const w = `${n} ${unit}${n === 1 ? "" : "s"}`;
  return s > 0 ? `in ${w}` : `${w} ago`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Every format, for the output list. */
export function formats(ms: number, tz: string, now = Date.now()): [label: string, value: string][] {
  const p = partsIn(ms, tz);
  const off = offsetMinutes(ms, tz);
  const date = `${p.year}-${pad(p.month)}-${pad(p.day)}`;
  const time = `${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
  const dow = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
  const w = isoWeek(p);
  return [
    ["Seconds", String(Math.floor(ms / 1000))],
    ["Milliseconds", String(ms)],
    ["ISO 8601 (UTC)", new Date(ms).toISOString()],
    ["ISO 8601, this zone", `${date}T${time}${off === 0 ? "Z" : offsetText(off)}`],
    ["RFC 2822", `${DAYS[dow]}, ${pad(p.day)} ${MONTHS[p.month - 1]} ${p.year} ${time} ${offsetText(off, "")}`],
    ["SQL", `${date} ${time}`],
    ["Readable", new Date(ms).toLocaleString(undefined, { timeZone: tz, dateStyle: "full", timeStyle: "long" })],
    ["Relative", relativeTime(ms, now)],
    ["Day of the year", `${dayOfYear(p)} of ${isLeap(p.year) ? 366 : 365}`],
    ["Week", `Week ${w.week} of ${w.year} (ISO)`],
  ];
}
