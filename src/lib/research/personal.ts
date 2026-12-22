/**
 * Remove personal details: works out what each column of a spreadsheet holds, and writes a new table with names,
 * contacts and ID numbers taken out. It fails closed: a value that can't be read, like a date with a typing
 * mistake, is left blank and counted, never passed on as it was. Nothing here keeps or sends anything.
 */
import type { Row, SheetTable } from "@/lib/match/table";

export type Kind = "name" | "email" | "phone" | "id" | "address" | "online" | "birth" | "age" | "post" | "area" | "sex" | "about" | "date" | "text" | "number" | "other";
export type Act = "code" | "drop" | "mask" | "keep" | "year" | "ten" | "month" | "shift" | "two" | "band" | "cover";
export type DateOrder = "dmy" | "mdy";

export const KINDS: { value: Kind; label: string; risk: string }[] = [
  { value: "name", label: "Names", risk: "Points to one person" },
  { value: "email", label: "Emails", risk: "Points to one person" },
  { value: "phone", label: "Phone numbers", risk: "Points to one person" },
  { value: "id", label: "ID numbers", risk: "Points to one person" },
  { value: "address", label: "Addresses", risk: "Points to one person" },
  { value: "online", label: "Links or accounts", risk: "Points to one person" },
  { value: "birth", label: "Dates of birth", risk: "Narrows it down" },
  { value: "age", label: "Ages", risk: "Narrows it down" },
  { value: "post", label: "Postcodes", risk: "Narrows it down" },
  { value: "area", label: "Places", risk: "Narrows it down" },
  { value: "sex", label: "Sex or gender", risk: "Narrows it down" },
  { value: "about", label: "Other facts about people", risk: "Narrows it down" },
  { value: "date", label: "Dates", risk: "Narrows it down" },
  { value: "text", label: "Comments", risk: "May name someone" },
  { value: "number", label: "Numbers", risk: "Check it yourself" },
  { value: "other", label: "Something else", risk: "Check it yourself" },
];
export const riskOf = (k: Kind) => KINDS.find((x) => x.value === k)!.risk;
/** Kinds that point straight at one person. */
export const DIRECT: Kind[] = ["name", "email", "phone", "id", "address", "online"];
/** Kinds that point at one person only when they're put together. */
const MIX: Kind[] = ["birth", "age", "post", "area", "sex", "about", "date"];

const DROP: [Act, string] = ["drop", "Remove the column"];
const KEEP: [Act, string] = ["keep", "Keep as it is"];
/** What can be done with each kind. The first one is where it starts. */
export const ACTS: Record<Kind, [Act, string][]> = {
  name: [["code", "Swap for a code"], DROP, KEEP],
  email: [DROP, ["mask", "Hide most of it"], ["code", "Swap for a code"], KEEP],
  phone: [DROP, ["mask", "Hide most of it"], KEEP],
  id: [DROP, ["code", "Swap for a code"], KEEP],
  address: [DROP, KEEP],
  online: [DROP, ["code", "Swap for a code"], KEEP],
  birth: [["ten", "Keep the ten years"], ["year", "Keep the year"], DROP, KEEP],
  age: [["band", "Keep the ten years"], DROP, KEEP],
  post: [["two", "Keep two digits"], DROP, KEEP],
  area: [KEEP, DROP],
  sex: [KEEP, DROP],
  about: [KEEP, DROP],
  date: [["shift", "Move by secret days"], ["month", "Keep the month"], ["year", "Keep the year"], DROP, KEEP],
  text: [["cover", "Cover what’s found"], DROP, KEEP],
  number: [KEEP, DROP],
  other: [KEEP, ["code", "Swap for a code"], DROP],
};
export const actLabel = (k: Kind, a: Act) => ACTS[k].find((x) => x[0] === a)![1];

/* ---------- reading values ---------- */

export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’‘`´]/g, "'")
    .toLowerCase();
const alnum = (s: string) => fold(s).replace(/[^\p{L}\p{N}]/gu, "");
const digits = (s: string) => s.replace(/\D/g, "");

const EMAIL = /[\p{L}\p{N}._%+'-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
const LINK = /(?:https?:\/\/|www\.)\S+|(?<![\p{L}\p{N}.@])@[\p{L}\p{N}_.]{2,}/giu;
/** Eight or more digits, with the spaces, dots, dashes and brackets people put between them. */
const LONG_NUMBER = /(?<![\p{L}\p{N}])\+?\(?\d(?:[\s().-]{0,2}\d){7,}(?![\p{L}\p{N}])/gu;
const whole = (re: RegExp, s: string) => {
  re.lastIndex = 0;
  const m = re.exec(s);
  re.lastIndex = 0;
  return !!m && m[0].length === s.length;
};
/** 2026-09-03 has eight digits too, but it's a date. */
const looksLikeDate = (s: string) => /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$|^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}$/.test(s.trim());

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, mac: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, ogo: 8, ogs: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dis: 12 };
const PARTS = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})(?:[ T,]+\d.*)?$/;

export interface Day {
  y: number;
  m: number;
  d: number;
}
const real = (y: number, m: number, d: number): Day | null => {
  if (y < 1800 || y > 2200) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? { y, m, d } : null;
};
const fullYear = (s: string, now: number) => (s.length === 4 ? Number(s) : Number(s) + (Number(s) > now % 100 ? Math.floor(now / 100) * 100 - 100 : Math.floor(now / 100) * 100));

/** Reads a date in the ways people write one. Anything else is null, so it's never guessed. */
export function readDate(text: string, order: DateOrder, now = new Date().getFullYear()): Day | null {
  const s = text.trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T]\d.*)?$/.exec(s);
  if (m) return real(Number(m[1]), Number(m[2]), Number(m[3]));
  m = PARTS.exec(s);
  if (m) return order === "dmy" ? real(fullYear(m[3], now), Number(m[2]), Number(m[1])) : real(fullYear(m[3], now), Number(m[1]), Number(m[2]));
  m = /^(\d{1,2})(?:st|nd|rd|th)?[-/. ]*(\p{L}{3,9})\.?,?[-/. ]*(\d{4}|\d{2})(?:[ T,]+\d.*)?$/u.exec(s);
  if (m && MONTHS[fold(m[2]).slice(0, 3)]) return real(fullYear(m[3], now), MONTHS[fold(m[2]).slice(0, 3)], Number(m[1]));
  m = /^(\p{L}{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})(?:[ T,]+\d.*)?$/u.exec(s);
  if (m && MONTHS[fold(m[1]).slice(0, 3)]) return real(Number(m[3]), MONTHS[fold(m[1]).slice(0, 3)], Number(m[2]));
  return null;
}

/** Which comes first in dates like 03/04/2026. `sure` is false when every date could be read both ways. */
export function dateOrder(values: string[]): { order: DateOrder; sure: boolean; any: boolean } {
  let dmy = 0;
  let mdy = 0;
  let any = false;
  for (const v of values) {
    const m = PARTS.exec(v.trim());
    if (!m) continue;
    any = true;
    if (Number(m[1]) > 12) dmy++;
    else if (Number(m[2]) > 12) mdy++;
  }
  return { order: mdy > dmy ? "mdy" : "dmy", sure: !any || dmy + mdy > 0, any };
}

const two = (n: number) => String(n).padStart(2, "0");
const iso = (d: Day) => `${d.y}-${two(d.m)}-${two(d.d)}`;

/* ---------- what a column holds ---------- */

/** Words in headings, English and Malay. Checked in this order, so "Place of birth" isn't a date of birth. */
const HEADINGS: [Kind, RegExp][] = [
  ["email", /\b(e ?mails?|emel|mel)\b/],
  ["area", /\b(place of birth|birth ?place|tempat lahir)\b/],
  ["birth", /\b(dob|date of birth|birth ?(date|day)?|born|tarikh lahir|tkh lahir|lahir)\b/],
  ["online", /\b(url|website|link|facebook|instagram|twitter|tiktok|telegram|username|user name|handle|ip( address)?|profile)\b/],
  ["address", /\b(address|alamat|street|jalan|home addr)\b/],
  ["post", /\b(post ?codes?|postal( code)?|zip( ?code)?|poskod)\b/],
  ["phone", /\b(phones?|mobile|tel|telephone|telefon|hand ?phone|hp( no)?|cell|contact( no| number)?|whats ?app|fax|faks)\b/],
  ["id", /\b(ic|nric|my ?kad|passport|pasport|kad pengenalan|kp|ssn|national id|matric|matrik|metrik|staff (no|id|number)|no pekerja|student (no|id|number)|employee (no|id|number)|patient (no|id|number)|mrn|rn|account|akaun|licen[cs]e|lesen|plate|policy|member(ship)? (no|id|number)|ic (no|number)|no ic|identity|id( no| number)?)\b/],
  ["age", /\b(age|umur|usia)\b/],
  ["sex", /\b(sex|gender|jantina)\b/],
  ["text", /\b(comments?|remarks?|notes?|feedback|catatan|komen|ulasan|suggestions?|cadangan|reasons?|sebab|explain|describe|description)\b/],
  ["area", /\b(state|negeri|city|town|bandar|district|daerah|region|country|negara|village|kampung|place|location|lokasi|area|kawasan)\b/],
  ["about", /\b(race|bangsa|ethnic\w*|kaum|religion|agama|nationality|warganegara|citizen\w*|marital|marriage|status perkahwinan|occupation|job|pekerjaan|position|jawatan|department|jabatan|school|sekolah|university|universiti|faculty|fakulti|employer|majikan|company|syarikat|education|pendidikan|income|pendapatan|salary|gaji|diagnosis|disability|unit|branch|cawangan)\b/],
  ["name", /\b(names?|nama|respondents?|responden|participants?|peserta|patients?|pesakit|interviewer|supervisor|penyelia|guardian|penjaga|father|mother|bapa|ibu|spouse|teacher|guru|doctor|student|pelajar|staff|kakitangan)\b/],
  ["date", /\b(date|tarikh|tkh|day|time ?stamp|masa|visited|admitted|discharged)\b/],
];
/** A name of a thing, not of a person. */
const THING = /\b(company|school|product|item|file|sheet|course|programme?|project|brand|event|sekolah|syarikat|kursus|projek)\b/;

const headingWords = (h: string) =>
  fold(h.replace(/([\p{Ll}])(\p{Lu})/gu, "$1 $2"))
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const PARTICLES = new Set("bin binti bt bte bnt al ap anak van von der den el dr mr mrs ms miss madam prof sir encik en puan pn cik tuan haji hajah hj hjh dato datuk datin sri tun ir ts ustaz ustazah and dan the".split(" "));
const WORD = /[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu;
const wordsOf = (s: string) => [...s.matchAll(WORD)].map((m) => ({ at: m.index, end: m.index + m[0].length, raw: m[0], key: fold(m[0]).replace(/'s$/, "").replace(/'/g, "") }));

const looksLikeName = (s: string) => {
  if (/[\d@_:;!?]/.test(s) || s.length > 70) return false;
  const w = wordsOf(s);
  return w.length >= 2 && w.length <= 7 && w.every((x) => /^\p{Lu}/u.test(x.raw) || PARTICLES.has(x.key));
};

/** What a column most likely holds, from its values first where they're certain, then its heading, then its values. */
export function guessKind(heading: string, values: string[], now = new Date().getFullYear()): Kind {
  const v = values.map((x) => x.trim()).filter(Boolean);
  const h = headingWords(heading);
  const said = HEADINGS.find(([k, re]) => re.test(h) && !(k === "name" && THING.test(h)))?.[0];
  if (!v.length) return said ?? "other";
  const look = v.length > 2000 ? v.filter((_, i) => i % Math.ceil(v.length / 2000) === 0) : v;
  const share = (f: (s: string) => boolean) => look.filter(f).length / look.length;
  const distinct = new Set(look.map(fold)).size / look.length;

  if (share((s) => whole(EMAIL, s)) > 0.5) return "email";
  if (share((s) => /^\d{6}[- ]?\d{2}[- ]?\d{4}$/.test(s)) > 0.5) return "id";
  const dates = share((s) => !!(readDate(s, "dmy", now) ?? readDate(s, "mdy", now)));
  if (dates > 0.6) return said === "birth" ? "birth" : "date";
  const numbers = share((s) => /^-?[\d,]*\.?\d+%?$/.test(s));
  const long = share((s) => wordsOf(s).length > 5);
  // "Patient" can head a column of numbers, and "Status" one of sentences.
  if (said === "name") {
    if (numbers > 0.6) return "id";
    return long > 0.5 ? "text" : "name";
  }
  if (said === "age" && numbers < 0.5) return "about";
  if (said && said !== "date") return said === "about" && long > 0.3 && distinct > 0.5 ? "text" : said;
  if (share((s) => whole(LONG_NUMBER, s) && /^[+0(]|[\s()-]/.test(s) && digits(s).length <= 15) > 0.6) return "phone";
  if (share((s) => whole(LINK, s)) > 0.5) return "online";
  // A long number that's different on every row is most likely a number that belongs to someone.
  if (look.length > 3 && distinct > 0.9 && share((s) => /^(?=.*\d)[A-Z]{0,4}[-/]?\d{5,}[A-Z]?$/i.test(s)) > 0.8) return "id";
  if (numbers > 0.8) return "number";
  if (long > 0.2) return "text";
  if (look.length > 3 && distinct > 0.6 && share(looksLikeName) > 0.7) return "name";
  // Short free answers can still hold a name.
  if (look.length > 7 && distinct > 0.6 && share((s) => wordsOf(s).length > 2) > 0.4) return "text";
  return said ?? "other";
}

/* ---------- the plan ---------- */

export interface Column {
  c: number;
  name: string;
  kind: Kind;
  act: Act;
  order: DateOrder;
  /** Every date in it could be day or month first. */
  unsure: boolean;
}
export interface Plan {
  cols: Column[];
  /** The column that tells people apart, or null when every row is someone else. */
  who: number | null;
  prefix: string;
}

export const textAt = (r: Row, c: number) => r.cells[c]?.t ?? "";
const valuesOf = (s: SheetTable, c: number) => s.rows.map((r) => textAt(r, c));

export function startPlan(s: SheetTable, now?: number): Plan {
  const cols = s.cols.map(({ c, name }): Column => {
    const v = valuesOf(s, c);
    const kind = guessKind(name, v, now);
    const o = dateOrder(v);
    return { c, name, kind, act: ACTS[kind][0][0], order: o.order, unsure: !o.sure };
  });
  return { cols, who: guessWho(s, cols), prefix: "P" };
}

/** The best column for telling people apart: an ID number, then an email, a phone number and a name. */
export function guessWho(s: SheetTable, cols: Column[]): number | null {
  for (const k of ["id", "email", "phone", "name"] as Kind[])
    for (const x of cols) if (x.kind === k && valuesOf(s, x.c).filter((v) => v.trim()).length >= s.rows.length * 0.9) return x.c;
  return cols.find((x) => x.kind === "name")?.c ?? null;
}

const keyOf = (kind: Kind, v: string) => (kind === "id" ? alnum(v) : kind === "phone" ? digits(v).replace(/^0+/, "").slice(-9) : fold(v).replace(/\s+/g, " ").trim());

/** A number from 0 up to n, not including n, that nobody can predict. */
export function randomBelow(n: number): number {
  const top = Math.floor(0x100000000 / n) * n;
  const b = new Uint32Array(1);
  do crypto.getRandomValues(b);
  while (b[0] >= top);
  return b[0] % n;
}
function shuffled(n: number): number[] {
  const l = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/** Who is on each row, with a random number and a number of days for each person. The numbers never follow the row order. */
export interface People {
  of: number[];
  count: number;
  codes: number[];
  days: number[];
  /** Random orders for columns with codes of their own, kept so a later download has the same codes. */
  mix: Map<number, number[]>;
}
export function groupPeople(s: SheetTable, plan: Plan): People {
  const col = plan.cols.find((x) => x.c === plan.who);
  const seen = new Map<string, number>();
  let count = 0;
  const of = s.rows.map((r) => {
    const k = col ? keyOf(col.kind, textAt(r, col.c)) : "";
    // Rows with nothing in that column can't be joined to anyone.
    if (!k) return count++;
    const had = seen.get(k);
    if (had != null) return had;
    seen.set(k, count);
    return count++;
  });
  return { of, count, codes: shuffled(count), days: Array.from({ length: count }, () => -(30 + randomBelow(336))), mix: new Map() };
}

/* ---------- words to cover ---------- */

/** Names that are everyday words too. They're only covered when they start with a capital letter. */
const EVERYDAY = new Set("an as at be do go he hi ho in is it me my no of oh on or so to up we us la le di da de may will hope grace joy faith long low young rose lily dawn eve mark bill grant frank rich jack page art gene sue june april august summer autumn see say sit ye man chin son sun moon star king day light noor cook baker carter hill wood woods brown white black green gray grey early best good nice bright park ford love chance price field bush lane bay sim pan ban".split(" "));

export interface Finder {
  names: Set<string>;
  /** Emails, phone numbers and ID numbers from their own columns, letters and digits only. */
  values: Set<string>;
  /** Extra words to cover everywhere, chosen by hand. */
  extra: Set<string>;
}
export function makeFinder(s: SheetTable, cols: Column[], extra: string[] = []): Finder {
  const names = new Set<string>();
  const values = new Set<string>();
  for (const x of cols) {
    if (x.kind === "name") for (const r of s.rows) for (const w of wordsOf(textAt(r, x.c))) if (w.key.length > 1 && !PARTICLES.has(w.key)) names.add(w.key);
    if (["email", "phone", "id", "online"].includes(x.kind)) for (const r of s.rows) if (alnum(textAt(r, x.c)).length > 3) values.add(alnum(textAt(r, x.c)));
  }
  return { names, values, extra: new Set(extra) };
}

/** Where a text has emails, links, phone and ID numbers, and names from the name columns. */
export function findPersonal(t: string, f: Finder): [number, number][] {
  const hits: [number, number][] = [];
  for (const re of [EMAIL, LINK, LONG_NUMBER]) for (const m of t.matchAll(re)) if (re !== LONG_NUMBER || !looksLikeDate(m[0])) hits.push([m.index, m.index + m[0].length]);
  for (const w of wordsOf(t)) if (f.extra.has(w.key) || (f.names.has(w.key) && (!EVERYDAY.has(w.key) || /^\p{Lu}/u.test(w.raw)))) hits.push([w.at, w.end]);
  if (f.values.size) for (const m of t.matchAll(/[^\s,;()]+/g)) if (f.values.has(alnum(m[0]))) hits.push([m.index, m.index + m[0].length]);
  return hits;
}
/** The word as it's looked for, for covering it everywhere. */
export const wordKey = (w: string) => wordsOf(w)[0]?.key ?? "";

/** The words of a comment, as they're shown to press. */
export const splitWords = (t: string) => t.split(/\s+/).filter(Boolean);
/** Which of those words are covered. */
export function coveredWords(t: string, f: Finder): number[] {
  const hits = findPersonal(t, f);
  if (!hits.length) return [];
  const out: number[] = [];
  let i = 0;
  for (const m of t.matchAll(/\S+/g)) {
    if (hits.some(([a, b]) => m.index < b && m.index + m[0].length > a)) out.push(i);
    i++;
  }
  return out;
}
export const COVER = "[removed]";
export function coverText(t: string, covered: number[]): string {
  if (!covered.length) return t;
  const on = new Set(covered);
  const w = splitWords(t);
  const out: string[] = [];
  const end = (x: string) => /[.,!?;:]+$/.exec(x)?.[0] ?? "";
  w.forEach((x, i) => {
    if (!on.has(i)) return out.push(x);
    // Words next to each other share one mark, unless a sentence ends between them. The full stop stays.
    const joined = on.has(i - 1) && !end(w[i - 1]);
    if (joined) out[out.length - 1] += end(x);
    else out.push(COVER + end(x));
  });
  return out.join(" ");
}

/* ---------- the new file ---------- */

/** Words covered or shown by hand: "column:row" to the words that are covered. */
export type ByHand = Map<string, number[]>;
export const spot = (c: number, row: number) => `${c}:${row}`;

export interface Maker {
  /** One cell of the new file. `lost` says the value couldn't be read, so it's left blank. */
  cell: (row: number, x: Column, act?: Act) => { t: string; lost: boolean };
  covered: (row: number, x: Column) => number[];
  /** The columns with codes of their own, because their values don't belong to one person each. */
  series: Map<number, { prefix: string; code: Map<string, string> }>;
  personCode: (person: number) => string;
}

export function maker(s: SheetTable, plan: Plan, people: People, f: Finder, byHand: ByHand): Maker {
  const now = new Date().getFullYear();
  const pre = plan.prefix.trim() || "P";
  const wide = Math.max(2, String(people.count).length);
  const personCode = (p: number) => pre + String(people.codes[p]).padStart(wide, "0");

  // An interviewer or a teacher is on the rows of many people, so those get codes for each name instead.
  const series: Maker["series"] = new Map();
  const taken = new Set([fold(pre)]);
  for (const x of plan.cols) {
    if (x.act !== "code" || x.c === plan.who) continue;
    const owners = new Map<string, Set<number>>();
    s.rows.forEach((r, i) => {
      const k = keyOf(x.kind, textAt(r, x.c));
      if (!k) return;
      const l = owners.get(k);
      if (l) l.add(people.of[i]);
      else owners.set(k, new Set([people.of[i]]));
    });
    const shared = [...owners.values()].filter((o) => o.size > 1).length;
    // Two people may have the same name. Many people sharing most values means it isn't about them.
    if (!shared || (x.kind !== "other" && shared <= owners.size * 0.3)) continue;
    const letters = headingWords(x.name).replace(/[^a-z]/g, "").toUpperCase() || "X";
    let prefix = letters[0];
    for (let n = 2; taken.has(fold(prefix)); n++) prefix = n <= letters.length ? letters.slice(0, n) : `${letters[0]}${n}-`;
    taken.add(fold(prefix));
    let nums = people.mix.get(x.c);
    if (nums?.length !== owners.size) people.mix.set(x.c, (nums = shuffled(owners.size)));
    const w = Math.max(2, String(owners.size).length);
    series.set(x.c, { prefix, code: new Map([...owners.keys()].map((k, i) => [k, prefix + String(nums![i]).padStart(w, "0")])) });
  }

  const fivePost = new Map<number, boolean>();
  const covered = (row: number, x: Column) => byHand.get(spot(x.c, row)) ?? coveredWords(textAt(s.rows[row], x.c), f);

  const cell: Maker["cell"] = (row, x, act = x.act) => {
    const v = textAt(s.rows[row], x.c).trim();
    const ok = (t: string) => ({ t, lost: false });
    const lost = { t: "", lost: true };
    if (act === "drop" || !v) return ok("");
    if (act === "keep") return ok(textAt(s.rows[row], x.c));
    if (act === "code") {
      const own = series.get(x.c);
      return ok(own ? own.code.get(keyOf(x.kind, v)) ?? "" : personCode(people.of[row]));
    }
    if (act === "cover") return ok(coverText(v, covered(row, x)));
    if (act === "mask") {
      if (x.kind === "email") {
        const at = v.lastIndexOf("@");
        return at > 0 && whole(EMAIL, v) ? ok(`${[...v][0]}•••${v.slice(at)}`) : lost;
      }
      const d = digits(v);
      return d.length >= 7 ? ok(`${d.slice(0, 3)}-••• ••••`) : lost;
    }
    if (act === "band") {
      const n = /^\d{1,3}(\.\d+)?$/.test(v) ? Math.floor(Number(v)) : NaN;
      // Very old people are few, so they share one group.
      return n >= 90 && n < 130 ? ok("90 or over") : n < 90 ? ok(`${Math.floor(n / 10) * 10}–${Math.floor(n / 10) * 10 + 9}`) : lost;
    }
    if (act === "two") {
      if (!fivePost.has(x.c)) fivePost.set(x.c, s.rows.some((r) => /^\d{5}$/.test(textAt(r, x.c).trim())));
      // Excel drops the zero in front of 05000.
      const p = /^\d{4}$/.test(v) && fivePost.get(x.c) ? `0${v}` : v;
      return /^[\p{L}\p{N}][\p{L}\p{N} -]{2,9}$/u.test(p) ? ok(`${p.slice(0, 2)}•••`) : lost;
    }
    if (x.kind === "birth" && /^(18|19|20)\d\d$/.test(v)) return ok(act === "ten" ? `${v.slice(0, 3)}0–${v.slice(0, 3)}9` : v);
    const d = readDate(v, x.order, now);
    if (!d) return lost;
    if (act === "year") return ok(String(d.y));
    if (act === "ten") return ok(`${Math.floor(d.y / 10)}0–${Math.floor(d.y / 10)}9`);
    if (act === "month") return ok(`${d.y}-${two(d.m)}`);
    if (act === "shift") {
      const t = new Date(Date.UTC(d.y, d.m - 1, d.d + people.days[people.of[row]]));
      return ok(iso({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }));
    }
    return lost;
  };
  return { cell, covered, series, personCode };
}

export interface Made {
  headers: string[];
  rows: string[][];
  /** Values left blank because they couldn't be read, by column. */
  lost: Map<number, number>;
}
export function makeTable(s: SheetTable, plan: Plan, m: Maker): Made {
  const cols = plan.cols.filter((x) => x.act !== "drop");
  const lost = new Map<number, number>();
  const rows = s.rows.map((_, i) =>
    cols.map((x) => {
      const r = m.cell(i, x);
      if (r.lost) lost.set(x.c, (lost.get(x.c) ?? 0) + 1);
      return r.t;
    }),
  );
  return { headers: cols.map((x) => x.name), rows, lost };
}

/* ---------- checks ---------- */

/** How many people have a mix of details nobody else has. `swap` tries another choice for some columns. */
export function standOut(s: SheetTable, plan: Plan, people: People, m: Maker, swap: Map<number, Act> = new Map()): number {
  const cols = mixCols(plan, swap);
  if (!cols.length) return 0;
  // Someone with several rows shows everything that's on them.
  const all: string[][] = Array.from({ length: people.count }, () => []);
  s.rows.forEach((_, i) => {
    const k = cols.map((x) => fold(m.cell(i, x, swap.get(x.c)).t)).join("\u0001");
    const l = all[people.of[i]];
    if (!l.includes(k)) l.push(k);
  });
  const seen = new Map<string, number>();
  const keys = all.map((l) => l.sort().join("\u0002"));
  for (const k of keys) seen.set(k, (seen.get(k) ?? 0) + 1);
  let n = 0;
  for (const c of seen.values()) if (c === 1) n++;
  return n;
}
/** The columns that count for that. A date moved by secret days no longer tells anyone when it was. */
export const mixCols = (plan: Plan, swap: Map<number, Act> = new Map()) =>
  plan.cols.filter((x) => {
    const a = swap.get(x.c) ?? x.act;
    return MIX.includes(x.kind) && a !== "drop" && a !== "shift";
  });

const LESS: Partial<Record<Kind, Act[]>> = { birth: ["year", "ten", "drop"], age: ["band", "drop"], post: ["two", "drop"], area: ["drop"], sex: ["drop"], about: ["drop"], date: ["shift", "month", "year", "drop"] };
export interface Idea {
  col: Column;
  act: Act;
  leaves: number;
}
/** Changes that would leave fewer people standing out, best first. */
export function ideas(s: SheetTable, plan: Plan, people: People, m: Maker, now: number): Idea[] {
  const out: Idea[] = [];
  for (const col of mixCols(plan)) {
    const steps = LESS[col.kind] ?? [];
    for (const act of steps.slice(steps.indexOf(col.act) + 1)) {
      const leaves = standOut(s, plan, people, m, new Map([[col.c, act]]));
      if (leaves < now) out.push({ col, act, leaves });
    }
  }
  return out.sort((a, b) => a.leaves - b.leaves || Number(a.act === "drop") - Number(b.act === "drop")).slice(0, 3);
}

export interface Leak {
  /** Index in the rows of the table. */
  row: number;
  col: string;
  what: "a name" | "an email" | "a phone number" | "an ID number" | "an address" | "an account";
}
const WHAT: Partial<Record<Kind, Leak["what"]>> = { name: "a name", email: "an email", phone: "a phone number", id: "an ID number", address: "an address", online: "an account" };

/**
 * Reads the new table again, looking for the names, emails, numbers and addresses of the original.
 * Columns that are kept on purpose aren't looked for.
 */
export function findLeaks(s: SheetTable, plan: Plan, made: Made, f: Finder, stopAt = 200): Leak[] {
  const values = new Map<string, Leak["what"]>();
  const numbers = new Map<string, Leak["what"]>();
  for (const x of plan.cols) {
    const what = WHAT[x.kind];
    if (!what || x.kind === "name" || x.act === "keep") continue;
    for (const r of s.rows) {
      const v = textAt(r, x.c);
      const k = alnum(v);
      if (k.length < 4) continue;
      values.set(k, what);
      const d = digits(v);
      if (d.length >= 7 && d.length === k.length) numbers.set(d, what);
    }
  }
  const nameCols = plan.cols.filter((x) => x.kind === "name" && x.act !== "keep");
  const names = nameCols.length ? makeFinder(s, nameCols, [...f.extra]) : { names: new Set<string>(), values: new Set<string>(), extra: f.extra };
  const fullNames = new Set(nameCols.flatMap((x) => s.rows.map((r) => alnum(textAt(r, x.c)))).filter((k) => k.length > 1));
  const cols = plan.cols.filter((x) => x.act !== "drop");
  const out: Leak[] = [];
  made.rows.forEach((r, row) =>
    r.forEach((t, i) => {
      const x = cols[i];
      // Codes and shortened values were made here. Kept columns were chosen, so only the others' values are looked for in them.
      if (!t || out.length >= stopAt || x.act === "code") return;
      const say = (what: Leak["what"]) => out.push({ row, col: x.name, what });
      const k = alnum(t);
      if (values.has(k) && !(x.act === "keep" && WHAT[x.kind])) return say(values.get(k)!);
      if (nameCols.length && x.kind !== "name" && fullNames.has(k)) return say("a name");
      if (x.kind !== "text" && x.kind !== "other" && x.kind !== "address") return;
      for (const m of t.matchAll(/[^\s,;]+/g)) {
        const w = values.get(alnum(m[0]));
        if (w) return say(w);
      }
      for (const m of t.matchAll(LONG_NUMBER)) {
        const w = numbers.get(digits(m[0]));
        if (w) return say(w);
      }
      if (x.kind === "text" && x.act === "cover") {
        const hit = findPersonal(t, names)[0];
        if (hit) return say(/@/.test(t.slice(...hit)) ? "an email" : /\d/.test(t.slice(...hit)) ? "a phone number" : "a name");
      } else if (names.names.size) {
        // A comment kept as it is: only whole names count, so everyday words don't raise the alarm.
        const w = wordsOf(t).filter((y) => !PARTICLES.has(y.key));
        for (let a = 0; a < w.length; a++) for (let b = a + 2; b <= Math.min(w.length, a + 6); b++) if (fullNames.has(w.slice(a, b).map((y) => y.key).join(""))) return say("a name");
      }
    }),
  );
  return out;
}

/* ---------- the files that go with it ---------- */

/** Who each code is. This one is private. */
export function keyTable(s: SheetTable, plan: Plan, people: People, m: Maker): { headers: string[]; rows: string[][] } {
  const own = plan.cols.filter((x) => x.act === "code" && m.series.has(x.c));
  const theirs = plan.cols.filter((x) => (x.act === "code" && !m.series.has(x.c)) || x.c === plan.who || (x.kind === "name" && !m.series.has(x.c)));
  const moved = plan.cols.some((x) => x.act === "shift");
  const person = theirs.some((x) => x.act === "code");
  const rows: string[][] = [];
  if (person) {
    const first = new Map<number, number>();
    people.of.forEach((p, i) => first.has(p) || first.set(p, i));
    for (const [p, i] of first) rows.push([m.personCode(p), ...theirs.map((x) => textAt(s.rows[i], x.c)), ...(moved ? [String(people.days[p])] : [])]);
    rows.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }
  const headers = ["Code", ...theirs.map((x) => x.name), ...(moved ? ["Days moved"] : [])];
  for (const x of own) {
    const { code } = m.series.get(x.c)!;
    const at = headers.push(x.name) - 1;
    const seen = new Set<string>();
    for (const r of s.rows) {
      const v = textAt(r, x.c).trim();
      const c = code.get(keyOf(x.kind, v));
      if (!c || seen.has(c)) continue;
      seen.add(c);
      const row: string[] = [];
      row[0] = c;
      row[at] = v;
      rows.push(row);
    }
  }
  return { headers, rows: rows.map((r) => headers.map((_, i) => r[i] ?? "")) };
}

/** What was done to each column, for an ethics form or a readme. It never repeats a value from the file. */
export function changeList(s: SheetTable, plan: Plan, made: Made, people: People, m: Maker, alone: number, today: string): string {
  const n = s.rows.length;
  const did: Record<Act, (x: Column) => string> = {
    drop: () => "Removed",
    keep: () => "Kept as it was",
    code: (x) => (m.series.has(x.c) ? "Swapped for codes, one for each different value" : "Swapped for a code, the same one for each person"),
    mask: () => "Mostly hidden",
    year: () => "Only the year is kept",
    ten: () => "Only the ten years are kept",
    band: () => "Grouped by ten years, with 90 or over together",
    month: () => "Only the month and year are kept",
    shift: () => "Moved back by a secret number of days, the same for all dates of one person",
    two: () => "Only the first two digits are kept",
    cover: (x) => `Covered ${s.rows.reduce((a, _, i) => a + m.covered(i, x).length, 0)} words in ${s.rows.reduce((a, _, i) => a + (m.covered(i, x).length ? 1 : 0), 0)} rows`,
  };
  const lines = plan.cols.map((x) => {
    const gone = made.lost.get(x.c);
    return `- ${x.name}: ${did[x.act](x)}.${gone ? ` ${gone} ${gone === 1 ? "value" : "values"} couldn't be read and ${gone === 1 ? "is" : "are"} blank.` : ""}`;
  });
  const mix = mixCols(plan).map((x) => x.name);
  return [
    `Changes made on ${today}`,
    "",
    `${n} ${n === 1 ? "row" : "rows"}, ${people.count} ${people.count === 1 ? "person" : "people"}.`,
    "",
    ...lines,
    "",
    mix.length ? `People with a mix of ${mix.join(", ")} that nobody else in the file has: ${alone} of ${people.count}.` : "No details that narrow down who someone is were kept.",
    "Someone who knows a person well may still recognise them. Read the new file before you share it.",
    "",
  ].join("\r\n");
}
