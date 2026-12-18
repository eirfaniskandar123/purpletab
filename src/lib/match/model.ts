/**
 * What Match data works out, apart from the screen. Two jobs on one sheet of data:
 * mapping (what people typed becomes a name from a list) and matching (columns from another sheet
 * are brought in, row by row). Nothing here changes what it's given, so undo is keeping the old copy.
 */
import { find, type Found, type Index, indexOf, squash, tidy } from "./rules";
import { type Cell, colName, type Put, type Row, type SheetTable, shown } from "./table";

export const raw = (r: Row, c: number) => (r.cells[c]?.t ?? "").trim();
export const nameOf = (s: SheetTable, c: number) => s.cols.find((x) => x.c === c)?.name ?? "";
const low = (t: string | undefined) => (t ?? "").trim().toLowerCase();

/* ---------- which columns belong together ---------- */

export interface Pair {
  dc: number;
  o: SheetTable;
  oc: number;
}

interface Facts {
  c: number;
  name: string;
  values: string[];
  keys: Set<string>;
  /** How different its values are: 1 when every row has its own. */
  unique: number;
  words: boolean;
}

const known = new WeakMap<SheetTable, Facts[]>();

function facts(s: SheetTable): Facts[] {
  const old = known.get(s);
  if (old) return old;
  const made = s.cols.map(({ c, name }) => {
    const set = new Set<string>();
    for (const r of s.rows) {
      const v = raw(r, c);
      if (v) set.add(v);
    }
    const values = [...set];
    return { c, name: tidy(name), values, keys: new Set(values.slice(0, 5000).map(squash)), unique: values.length / Math.max(1, s.rows.length), words: values.some((v) => /\p{L}{3}/u.test(v)) };
  });
  known.set(s, made);
  return made;
}

interface Scored extends Pair {
  score: number;
}

/** Every column of the data against every column of the other sheets, best first. */
export function scorePairs(data: SheetTable, others: SheetTable[]): Scored[] {
  const mine = facts(data);
  const out: Scored[] = [];
  for (const o of others) {
    const theirs = facts(o);
    for (const a of mine) {
      const some = a.values.slice(0, 600);
      if (!some.length) continue;
      const keys = some.map(squash);
      for (const b of theirs) {
        if (b.values.length < 2) continue;
        const hit = keys.reduce((n, k) => n + (k && b.keys.has(k) ? 1 : 0), 0);
        if (!hit) continue;
        // 1, 2 and 3 turn up in any two columns of numbers, so numbers must nearly all be found.
        // Short ones always are, so those need the same heading too.
        if (some.every((v) => /^[\d.,-]+$/.test(v)) && (hit < some.length * 0.8 || (a.name !== b.name && some.every((v) => v.length < 4)))) continue;
        const score = (hit / some.length) * (0.4 + 0.6 * b.unique) * (b.words ? 1 : 0.7) * Math.min(1, 0.5 + hit / 8) * (a.name === b.name ? 1.15 : 1);
        out.push({ score, dc: a.c, o, oc: b.c });
      }
    }
  }
  return out.sort((x, y) => y.score - x.score);
}

/**
 * The sheet with the data: the one whose columns find the most in the others. The list it's looked up in has
 * each name once, or nearly, and is usually the shorter of the two. Inside one file that's nearly
 * always so. Between two files a longer list is common, and when they come out close the first one opened is the data.
 */
export function guessData(sheets: SheetTable[]): SheetTable {
  const longest = [...sheets].sort((a, b) => b.rows.length - a.rows.length)[0];
  let best = longest;
  let top = 0.05;
  const files = new Set(sheets.map((s) => s.bookId)).size;
  for (const s of sheets) {
    let score = 0;
    for (const p of scorePairs(
      s,
      sheets.filter((x) => x !== s),
    )) {
      const once = facts(p.o).find((f) => f.c === p.oc)!.unique;
      const longer = p.o.rows.length > s.rows.length;
      const first = files > 1 && s.bookId === sheets[0].bookId;
      score = Math.max(score, p.score * once * once * (longer ? (files > 1 ? 0.8 : 0.5) : 1) * (first ? 1.1 : 1));
    }
    if (score > top) {
      top = score;
      best = s;
    }
  }
  return best;
}

/** Up to four good pairs, each with another column of the data, in column order. */
export function guessPairs(data: SheetTable, others: SheetTable[]): Pair[] {
  const out: Pair[] = [];
  for (const p of scorePairs(data, others)) {
    if (out.length === 4 || p.score <= (out.length ? 0.25 : 0.12)) break;
    if (!out.some((x) => x.dc === p.dc)) out.push({ dc: p.dc, o: p.o, oc: p.oc });
  }
  return out.sort((a, b) => a.dc - b.dc);
}

/** The best partner for one column, if there is a good one. */
export const partnerOf = (data: SheetTable, others: SheetTable[], dc: number): Pair | null => {
  const p = scorePairs(data, others).find((x) => x.dc === dc);
  return p && p.score > 0.12 ? { dc, o: p.o, oc: p.oc } : null;
};

/* ---------- mapping ---------- */

interface Answer {
  /** What people typed, without spaces around it. */
  k: string;
  rows: number[];
  found: Found;
}

export interface MapJob extends Pair {
  /** Each name in the list, and its first row there. */
  options: Map<string, Row>;
  /** Names that are in the list more than once. */
  twice: string[];
  answers: Map<string, Answer>;
  /** Chosen for an answer, everywhere. null is "leave as typed". */
  own: Map<string, string | null>;
  /** Chosen for one row. */
  rowOwn: Map<number, string | null>;
}

/** More different answers than this aren't compared one by one: only the plain differences are settled. */
export const MAX_ASK = 4000;

const plainOnly = (k: string, ix: Index): Found => {
  const one = ix.exact.has(k) ? k : (ix.byTidy.get(tidy(k)) ?? []).length === 1 ? ix.byTidy.get(tidy(k))![0].text : null;
  return { how: one === k ? "same" : one ? "tidy" : "none", to: one, why: one === k ? "Already the same" : one ? "Same words" : "Too many different answers to compare", picks: [], sure: false, tie: false };
};

export function makeMap(data: SheetTable, { dc, o, oc }: Pair): MapJob {
  const options = new Map<string, Row>();
  const twice = new Set<string>();
  for (const r of o.rows) {
    const t = r.cells[oc]?.t;
    if (!t?.trim()) continue;
    if (options.has(t)) twice.add(t);
    else options.set(t, r);
  }
  const ix = indexOf(options.keys());
  const rows = new Map<string, number[]>();
  for (const r of data.rows) {
    const k = raw(r, dc);
    if (!k) continue;
    const at = rows.get(k);
    if (at) at.push(r.r);
    else rows.set(k, [r.r]);
  }
  const answers = new Map<string, Answer>();
  const many = rows.size > MAX_ASK;
  for (const [k, list] of rows) answers.set(k, { k, rows: list, found: many ? plainOnly(k, ix) : find(k, ix) });
  return { dc, o, oc, options, twice: [...twice], answers, own: new Map(), rowOwn: new Map() };
}

/** Choices from earlier files: the tidied answer, then the names chosen for it, newest first. */
export type Memory = Map<string, string[]>;

export const remember = (m: Memory, typed: string, to: string): Memory => {
  const k = tidy(typed);
  return k ? new Map(m).set(k, [to, ...(m.get(k) ?? []).filter((x) => x !== to)].slice(0, 6)) : m;
};

export interface AnswerView extends Answer {
  why: string;
  picks: string[];
  sure: boolean;
  suggest: string | null;
}
/** An answer, and the rows that have it. */
export type Spellings = Map<string, number[]>;

export interface MapState {
  job: MapJob;
  views: Map<string, AnswerView>;
  /** The name each row has, or null when it has none. Rows with an empty cell aren't here. */
  byRow: Map<number, string | null>;
  /** Still to check. */
  look: Spellings;
  names: Map<string, Spellings>;
  /** Left as typed. */
  left: Spellings;
  empty: number;
  fromMemory: number;
  nLook: number;
  nLeft: number;
  nDone: number;
}

const count = (s: Spellings) => {
  let n = 0;
  for (const r of s.values()) n += r.length;
  return n;
};

export function settle(data: SheetTable, job: MapJob, memory: Memory): MapState {
  const s: MapState = { job, views: new Map(), byRow: new Map(), look: new Map(), names: new Map(), left: new Map(), empty: 0, fromMemory: 0, nLook: 0, nLeft: 0, nDone: 0 };
  const to = new Map<string, string | null>();
  for (const a of job.answers.values()) {
    const f = a.found;
    const v: AnswerView = { ...a, why: f.why, picks: f.picks, sure: f.sure, suggest: f.tie ? null : (f.picks[0] ?? null) };
    const old = memory.get(tidy(a.k))?.find((t) => job.options.has(t));
    if (job.own.has(a.k)) {
      to.set(a.k, job.own.get(a.k)!);
      v.why = "You chose this";
    } else if (f.to) to.set(a.k, f.to);
    else if (old && f.tie) {
      // An unclear answer is asked again: last month's may not mean the same this month.
      v.why = "Could be more than one. This is what you chose last time.";
      v.suggest = old;
      v.picks = [old, ...f.picks.filter((p) => p !== old)];
    } else if (old) {
      to.set(a.k, old);
      v.why = "You chose this last time";
      s.fromMemory++;
    }
    s.views.set(a.k, v);
  }
  const add = (m: Spellings, k: string, r: number) => {
    const at = m.get(k);
    if (at) at.push(r);
    else m.set(k, [r]);
  };
  for (const r of data.rows) {
    const k = raw(r, job.dc);
    if (!k) {
      s.empty++;
      continue;
    }
    const one = job.rowOwn.has(r.r);
    const name = (one ? job.rowOwn.get(r.r) : to.get(k)) ?? null;
    s.byRow.set(r.r, name);
    if (name != null) {
      let g = s.names.get(name);
      if (!g) s.names.set(name, (g = new Map()));
      add(g, k, r.r);
    } else add(one || job.own.has(k) ? s.left : s.look, k, r.r);
  }
  s.nLook = count(s.look);
  s.nLeft = count(s.left);
  s.nDone = s.byRow.size - s.nLook - s.nLeft;
  return s;
}

export const total = count;

/** Where an answer sits on the screen: "?" to check, "-" left as typed, "=Name" under that name. */
export type Place = "?" | "-" | `=${string}`;
export const rowsAt = (s: MapState, k: string, at: Place): number[] => (at === "?" ? s.look : at === "-" ? s.left : s.names.get(at.slice(1)))?.get(k) ?? [];

/** Give rows with one answer a name: for the answer everywhere, or only those rows when there are others. */
export function assign(job: MapJob, k: string, rows: number[], to: string | null): { job: MapJob; everywhere: boolean } {
  const a = job.answers.get(k)!;
  const rowOwn = new Map(job.rowOwn);
  const rest = a.rows.filter((r) => !rowOwn.has(r));
  const everywhere = rows.length === a.rows.length || (rows.length === rest.length && rows.every((r) => !rowOwn.has(r)));
  if (!everywhere) {
    for (const r of rows) rowOwn.set(r, to);
    return { job: { ...job, rowOwn }, everywhere };
  }
  for (const r of rows) rowOwn.delete(r);
  return { job: { ...job, rowOwn, own: new Map(job.own).set(k, to) }, everywhere };
}

/* ---------- matching ---------- */

export interface LinkJob extends Pair {
  /** Columns to bring, by their place in the other sheet. */
  bring: Set<number>;
  rows: Map<string, Row>;
  /** Rows there that repeat an earlier value. The first one is used. */
  twice: number;
}

export function makeLink({ dc, o, oc }: Pair): LinkJob {
  const rows = new Map<string, Row>();
  let twice = 0;
  for (const r of o.rows) {
    const t = low(r.cells[oc]?.t);
    if (!t) continue;
    if (rows.has(t)) twice++;
    else rows.set(t, r);
  }
  const bring = o.cols
    .filter((c) => c.c !== oc)
    .slice(0, 6)
    .map((c) => c.c);
  return { dc, o, oc, bring: new Set(bring), rows, twice };
}

/** The mapping for the same column, if it's being mapped. */
export const mapFor = (l: LinkJob, maps: MapState[]) => maps.find((m) => m.job.dc === l.dc);

/** The row to bring from. A mapped column is looked up by its mapped name, never by what was typed. */
export function hit(l: LinkJob, r: Row, map?: MapState): Row | undefined {
  if (!map) return l.rows.get(low(r.cells[l.dc]?.t));
  const to = map.byRow.get(r.r);
  if (to == null) return undefined;
  return map.job.o === l.o && map.job.oc === l.oc ? map.job.options.get(to) : l.rows.get(low(to));
}

/* ---------- the new columns ---------- */

export interface SaveOptions {
  /** Mapped names in a new column, or over what people typed. */
  put: "new" | "over";
  as: "values" | "formulas";
  miss: "empty" | "text";
}
export const NO_MATCH = "No match";

export interface NewColumn {
  name: string;
  /** Where it goes. */
  c: number;
  /** The column of the data it goes by. */
  dc: number;
  over: boolean;
  map?: MapState;
  link?: LinkJob;
  cell: (r: Row) => Cell | undefined;
  /** The row has a value to go by, but nothing was found for it. */
  missing: (r: Row) => boolean;
  /** For a matched column: the one it's brought from, and the one holding what is looked up. */
  from?: number;
  key?: number;
}

export function plan(data: SheetTable, maps: MapState[], links: LinkJob[], put: SaveOptions["put"]): NewColumn[] {
  const out: NewColumn[] = [];
  const used = new Set(data.cols.map((c) => c.name.toLowerCase()));
  const at = new Map<MapState, number>();
  let c = data.width;
  const fresh = (t: string) => {
    let name = t;
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${t} ${i}`;
    used.add(name.toLowerCase());
    return name;
  };
  for (const m of maps) {
    const { dc, oc, options } = m.job;
    const over = put === "over";
    const place = over ? dc : c++;
    at.set(m, place);
    out.push({
      map: m,
      dc,
      c: place,
      over,
      name: over ? nameOf(data, dc) : fresh(`${nameOf(data, dc)} (mapped)`),
      cell: (r) => {
        const to = m.byRow.get(r.r);
        return to == null ? undefined : options.get(to)?.cells[oc];
      },
      missing: (r) => !!raw(r, dc) && m.byRow.get(r.r) == null,
    });
  }
  for (const l of links) {
    const m = mapFor(l, maps);
    for (const b of l.o.cols)
      if (l.bring.has(b.c))
        out.push({
          link: l,
          map: m,
          dc: l.dc,
          c: c++,
          over: false,
          name: fresh(b.name),
          from: b.c,
          key: m ? at.get(m) : l.dc,
          cell: (r) => hit(l, r, m)?.cells[b.c],
          missing: (r) => !!raw(r, l.dc) && !hit(l, r, m),
        });
  }
  return out;
}

/** A formula can only look inside the same file. */
export const canUseFormulas = (data: SheetTable, links: LinkJob[]) => links.length > 0 && links.every((l) => l.o.bookId === data.bookId);

/**
 * The lookup as an Excel formula, or null when Excel would answer differently: MATCH is strict, so a stray
 * space, a number kept as text or a * would miss. Those rows get the plain value.
 */
export function formulaFor(x: NewColumn, r: Row, o: SaveOptions): string | null {
  const l = x.link!;
  const name = x.map?.byRow.get(r.r);
  const key: Cell = (x.map ? (name == null ? (o.put === "over" ? r.cells[x.dc] : undefined) : x.map.job.options.get(name)?.cells[x.map.job.oc]) : r.cells[x.dc]) ?? { t: "", n: null };
  const to = hit(l, r, x.map)?.cells[l.oc];
  if (/[*?~]/.test(key.t) || key.t.length > 250) return null;
  if (to && (key.t.toLowerCase() !== to.t.toLowerCase() || (key.n == null) !== (to.n == null))) return null;
  const s = l.o;
  const sheet = `'${s.name.replace(/'/g, "''")}'!`;
  const range = (c: number) => `${sheet}$${colName(c)}$${s.rows[0].r}:$${colName(c)}$${s.rows[s.rows.length - 1].r}`;
  const none = o.miss === "text" ? NO_MATCH : "";
  const at = `$${colName(x.key!)}${r.r}`;
  return `IF(${at}="","${raw(r, x.dc) ? none : ""}",IFERROR(INDEX(${range(x.from!)},MATCH(${at},${range(l.oc)},0)),"${none}"))`;
}

/** Days between the two date systems Excel files can use. */
const moveDate = (c: Cell, from: SheetTable, to: SheetTable): Cell => (c.n == null || !c.fmt || c.t === String(c.n) || from.date1904 === to.date1904 || !/^\d{4}-\d\d-\d\d/.test(c.t) ? c : { ...c, n: c.n + (from.date1904 ? 1462 : -1462) });

/** Every cell that changes, and how wide the new columns are. */
export function changes(data: SheetTable, cols: NewColumn[], o: SaveOptions): { puts: Put[]; widths: { c: number; w: number }[] } {
  const puts: Put[] = [];
  const widths: { c: number; w: number }[] = [];
  const formulas =
    o.as === "formulas" &&
    canUseFormulas(
      data,
      cols.flatMap((x) => x.link ?? []),
    );
  const none = o.miss === "text" ? NO_MATCH : "";
  for (const x of cols) {
    const from = (x.link ?? x.map!.job).o;
    let long = x.name.length;
    if (!x.over) puts.push({ r: data.head.r, c: x.c, cell: { t: x.name, n: null } });
    for (const r of data.rows) {
      const c = x.cell(r);
      if (x.over) {
        if (c && c.t !== r.cells[x.c]?.t) puts.push({ r: r.r, c: x.c, cell: c });
        continue;
      }
      if (c) long = Math.max(long, shown(c).length);
      const gap = x.missing(r) ? none : "";
      const f = formulas && x.link ? formulaFor(x, r, o) : null;
      if (f) puts.push({ r: r.r, c: x.c, cell: c ? moveDate(c, from, data) : { t: gap, n: null }, f });
      else if (c?.t) puts.push({ r: r.r, c: x.c, cell: moveDate(c, from, data) });
      else if (gap) puts.push({ r: r.r, c: x.c, cell: { t: gap, n: null } });
    }
    if (!x.over) widths.push({ c: x.c, w: Math.min(40, Math.max(10, long + 3)) });
  }
  return { puts, widths };
}

/** The new columns for the clipboard, one line per sheet row, so they paste next to the data. */
export function copyColumns(data: SheetTable, cols: NewColumn[], miss: SaveOptions["miss"]): { text: string; html: string } {
  const by = new Map(data.rows.map((r) => [r.r, r]));
  const add = cols.filter((x) => !x.over);
  const q = (t: string) => (/["\n\t]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
  const h = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // Text is marked as text, so Excel keeps 007 as 007.
  const td = (t: string, text: boolean) => `<td${text && t ? ` style='mso-number-format:"\\@"'` : ""}>${h(t)}</td>`;
  const text = [add.map((x) => q(x.name)).join("\t")];
  const html = [`<tr>${add.map((x) => td(x.name, true)).join("")}</tr>`];
  for (let n = data.head.r + 1; n <= data.rows[data.rows.length - 1].r; n++) {
    const r = by.get(n);
    const cells = add.map((x) => {
      const c = r && x.cell(r);
      if (c?.t) return { t: c.n == null ? c.t : /^\d{4}-\d\d-\d\d/.test(c.t) ? shown(c) : c.t, text: c.n == null };
      return { t: r && miss === "text" && x.missing(r) ? NO_MATCH : "", text: true };
    });
    text.push(cells.map((c) => q(c.t)).join("\t"));
    html.push(`<tr>${cells.map((c) => td(c.t, c.text)).join("")}</tr>`);
  }
  return { text: text.join("\n"), html: `<table>${html.join("")}</table>` };
}

/** "Rows 4, 9 and 12", or the first four "and 20 more". */
export function rowsText(rows: number[]): string {
  if (rows.length === 1) return `Row ${rows[0]}`;
  if (rows.length <= 5) return `Rows ${rows.slice(0, -1).join(", ")} and ${rows[rows.length - 1]}`;
  return `Rows ${rows.slice(0, 4).join(", ")} and ${(rows.length - 4).toLocaleString("en-GB")} more`;
}
