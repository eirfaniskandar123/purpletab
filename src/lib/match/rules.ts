/**
 * Deciding which name in a list a typed answer belongs to. Small differences (capitals, spaces,
 * brackets, dashes) are settled at once. Typing mistakes, short forms and missing words become a
 * suggestion that a person says yes to. Opposites ("Member" and "Non-member") never match.
 */

/** Words that turn a name into its opposite, in English and Malay. */
const NOT = new Set(["non", "not", "no", "bukan", "tidak", "tanpa", "without"]);

/** The same text without capitals, accents, spaces and punctuation that don't change what it means. */
export function tidy(text: string): string {
  return String(text)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b([a-z])\.(?=[a-z]\b)/g, "$1")
    .replace(/&/g, " and ")
    .replace(/(\d)[.,](?=\d)/g, "$1point")
    .replace(/\+/g, " plus ")
    .replace(/#/g, " sharp ")
    .replace(/%/g, " percent ")
    .replace(/(^|\s)-(?=\d)|-\s*$/g, " minus ")
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function words(text: string): string[] {
  const out: string[] = [];
  for (const w of tidy(text).split(" ")) {
    if (!w) continue;
    const glued = /^(non|bukan)(\p{L}{3,})$/u.exec(w);
    if (glued) out.push("non", glued[2]);
    else out.push(NOT.has(w) ? "non" : w);
  }
  return out;
}

/** The words run together, so "Data base" and "database" are the same. */
export const squash = (text: string) => words(text).join("");

let before = new Uint16Array(64);
let last = new Uint16Array(64);
let row = new Uint16Array(64);

/** How many letters to change, add, drop or swap to turn one word into the other. */
function distance(a: string, b: string): number {
  const n = b.length;
  if (n + 1 > row.length) {
    before = new Uint16Array(n + 64);
    last = new Uint16Array(n + 64);
    row = new Uint16Array(n + 64);
  }
  for (let j = 0; j <= n; j++) last[j] = j;
  for (let i = 1; i <= a.length; i++) {
    row[0] = i;
    for (let j = 1; j <= n; j++) {
      let d = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row[j] = d;
    }
    const spare = before;
    before = last;
    last = row;
    row = spare;
  }
  return last[n];
}

/** "inactive" and "active": one letter group apart, opposite meaning. */
const opposite = (a: string, b: string) => a.length > b.length && a.endsWith(b) && /^(un|in|im|il|ir|dis|non|tak|fe)$/.test(a.slice(0, a.length - b.length));

/** "mktg" for "marketing": the same first letter, then letters of the word in order. */
function shortForm(a: string, b: string): boolean {
  if (a.length < 3 || a.length > 4 || b.length < 6 || a[0] !== b[0]) return false;
  let i = 0;
  for (const ch of b) if (ch === a[i]) i++;
  return i === a.length;
}

/** How alike two words are, from 0 to 1. */
function near(a: string, b: string): number {
  if (a === b) return 1;
  const long = Math.max(a.length, b.length);
  const less = Math.min(a.length, b.length);
  if (less < 2 || /\d/.test(a) || /\d/.test(b) || opposite(a, b) || opposite(b, a)) return 0;
  if (shortForm(a, b)) return 0.8;
  if (less >= 3 && (a.startsWith(b) || b.startsWith(a))) return 0.88;
  if (less < 3 || long - less > 2) return 0;
  // Two words with few letters in common can't be a typing mistake apart.
  let common = 0;
  for (const ch of a) if (b.includes(ch)) common++;
  if (common < a.length * 0.6) return 0;
  const r = 1 - distance(a, b) / long;
  return r >= 0.72 ? r : 0;
}

interface Option {
  text: string;
  words: string[];
  /** First letters: "hr" for Human Resources. */
  initials: string;
  /** How many letters, for weighing shared ones. */
  size: number;
}

export interface Index {
  list: Option[];
  exact: Map<string, Option>;
  byTidy: Map<string, Option[]>;
  bySquash: Map<string, Option[]>;
  byWords: Map<string, Option[]>;
  /** Every word in the list. */
  known: Set<string>;
  /** Only for long lists: which options have each pair of letters, and each set of first letters. */
  pairs: Map<string, number[]> | null;
  byInitials: Map<string, number[]> | null;
}

/** Lists longer than this are narrowed down by shared letters before the slow comparing. */
const LONG_LIST = 200;
const CLOSEST = 60;

const letterPairs = (ws: string[]) => {
  const out = new Set<string>();
  for (const w of ws) for (let i = 0; i + 2 <= w.length; i++) out.add(w.slice(i, i + 2));
  return out;
};

export function indexOf(options: Iterable<string>): Index {
  const ix: Index = { list: [], exact: new Map(), byTidy: new Map(), bySquash: new Map(), byWords: new Map(), known: new Set(), pairs: null, byInitials: null };
  const add = <T>(m: Map<string, T[]>, k: string, v: T) => {
    const at = m.get(k);
    if (!at) m.set(k, [v]);
    else if (!at.includes(v)) at.push(v);
  };
  for (const text of options) {
    if (ix.exact.has(text)) continue;
    const ws = words(text);
    const o: Option = {
      text,
      words: ws,
      initials: ws
        .filter((x) => !/^(and|of|the|dan)$/.test(x))
        .map((x) => x[0])
        .join(""),
      size: ws.reduce((a, x) => a + x.length, 0),
    };
    ix.exact.set(text, o);
    ix.list.push(o);
    for (const x of ws) ix.known.add(x);
    add(ix.byTidy, tidy(text), o);
    if (!/\d/.test(text)) add(ix.bySquash, ws.join(""), o);
    add(ix.byWords, [...ws].sort().join(" "), o);
  }
  if (ix.list.length > LONG_LIST) {
    ix.pairs = new Map();
    ix.byInitials = new Map();
    const push = (m: Map<string, number[]>, k: string, n: number) => {
      const at = m.get(k);
      if (at) at.push(n);
      else m.set(k, [n]);
    };
    ix.list.forEach((o, n) => {
      for (const p of letterPairs(o.words)) push(ix.pairs!, p, n);
      const some = new Set<string>();
      for (let i = 0; i + 2 <= o.initials.length; i++) for (let k = 2; k <= Math.min(4, o.initials.length - i); k++) some.add(o.initials.slice(i, i + k));
      for (const s of some.add(o.initials)) push(ix.byInitials!, s, n);
    });
  }
  return ix;
}

/** The options worth comparing letter by letter. */
function candidates(ws: string[], letters: string, ix: Index): Option[] {
  if (!ix.pairs || !ix.byInitials) return ix.list;
  const hits = new Uint16Array(ix.list.length);
  for (const p of letterPairs(ws)) {
    const at = ix.pairs.get(p);
    if (at) for (let i = 0; i < at.length; i++) hits[at[i]]++;
  }
  // A short option that shares all its letters beats a long one that shares a few more by chance.
  // Kept in order as they're found: sorting the whole list for every answer is slow.
  const best: number[] = [];
  const scores: number[] = [];
  for (let n = 0; n < hits.length; n++) {
    if (!hits[n]) continue;
    const s = hits[n] / (6 + ix.list[n].size);
    if (best.length === CLOSEST && s <= scores[CLOSEST - 1]) continue;
    let i = best.length;
    while (i > 0 && scores[i - 1] < s) i--;
    best.splice(i, 0, n);
    scores.splice(i, 0, s);
    if (best.length > CLOSEST) {
      best.pop();
      scores.pop();
    }
  }
  const pick = new Set(best);
  for (const n of (ix.byInitials.get(letters) ?? []).slice(0, 20)) pick.add(n);
  return [...pick].map((n) => ix.list[n]);
}

export interface Found {
  /** "same": already in the list. "tidy": only small differences. "check": ask a person. "none": nothing close. */
  how: "same" | "tidy" | "check" | "none";
  /** The name, when there's nothing to ask. */
  to: string | null;
  /** The reason, in a few words. */
  why: string;
  /** The closest names, best first. */
  picks: string[];
  /** One name is clearly the closest. */
  sure: boolean;
  /** Two or more names fit about as well, so none is suggested. */
  tie: boolean;
}

const only = (a: Option[] | undefined) => (a && a.length === 1 ? a[0].text : null);

export function find(typed: string, ix: Index): Found {
  const settled = (how: Found["how"], to: string, why: string): Found => ({ how, to, why, picks: [], sure: false, tie: false });
  const ask = (why: string, picks: string[], sure = false, tie = false): Found => ({ how: picks.length ? "check" : "none", to: null, why, picks, sure, tie });

  if (ix.exact.has(typed)) return settled("same", typed, "Already the same");
  const w = words(typed);
  if (!w.length) return ask("No words to match", []);
  let to = only(ix.byTidy.get(tidy(typed)));
  if (to) return settled("tidy", to, to.toLowerCase() === typed.trim().replace(/\s+/g, " ").toLowerCase() ? "Capitals or spaces" : "Same words");
  if ((to = only(ix.bySquash.get(w.join(""))))) return settled("tidy", to, /\b(bukan|tidak|tanpa)/i.test(typed) ? "“Bukan” means “non”" : "Spaces or dashes");
  if ((to = only(ix.byWords.get([...w].sort().join(" "))))) return ask("Same words, other order", [to], true);

  const letters = w.filter((x) => x !== "and").join("");
  const maybeInitials = letters.length >= 2 && w.every((x) => x === "and" || x.length === 1 || w.length === 1);
  const negative = (x: string[]) => x.includes("non");
  const glued = w.join("");
  const out: { text: string; score: number; short: boolean; extra: string[]; left: string[] }[] = [];

  for (const o of candidates(w, letters, ix)) {
    let sum = 0;
    let left = [...o.words];
    let extra: string[] = [];
    let shortened = false;
    for (const x of w) {
      // "KL" inside a longer name: the first letters of words that follow each other.
      if (x.length >= 2 && x.length <= 4 && !left.includes(x)) {
        const i = left.findIndex((_, k) => k + x.length <= left.length && [...x].every((ch, j) => left[k + j][0] === ch));
        if (i >= 0) {
          sum += (0.9 * (1 + x.length)) / 2;
          left.splice(i, x.length);
          shortened = true;
          continue;
        }
      }
      let at = -1;
      let best = 0;
      left.forEach((y, i) => {
        const s = near(x, y);
        if (s > best) {
          best = s;
          at = i;
        }
      });
      if (at >= 0) {
        sum += best;
        left.splice(at, 1);
      } else extra.push(x);
    }
    let score = (2 * sum) / (w.length + o.words.length);
    let short = false;
    if (maybeInitials && o.initials.endsWith(letters)) {
      score = o.initials === letters ? 0.9 : 0.8;
      short = true;
    }
    // "Data base" against "Main database": the same letters with other spaces.
    if (!short && score < 0.8 && w.length < 4 && letters.length > 4) {
      for (let i = 0; i < o.words.length; i++)
        for (let j = i + 1; j <= o.words.length; j++)
          if (j - i < o.words.length && o.words.slice(i, j).join("") === glued) {
            score = Math.max(score, 0.8);
            extra = [];
            left = o.words.filter((_, k) => k < i || k >= j);
          }
    }
    // "Member" and "Non-member" look alike and mean the opposite.
    if (negative(w) !== negative(o.words)) {
      const rest = (l: string[]) => l.some((x) => x !== "non");
      if (!rest(extra) && !rest(left)) score = 0;
      else if (extra.length) score *= 0.8;
    }
    if (shortened && !extra.length && !left.length) short = true;
    if (score >= 0.45) out.push({ text: o.text, score, short, extra, left });
  }

  // "Penang Shop" is closer to "Penang (Store)" than to "Online Shop": people start with the word that counts.
  const lost = (o: { extra: string[] }) => (o.extra.includes(w[0]) ? 1 : 0);
  out.sort((a, b) => b.score - a.score || lost(a) - lost(b) || a.text.localeCompare(b.text));
  const [a, b] = out;
  if (!a) return ask("Nothing close in your list", []);
  const tie = !!b && !a.short && (a.score - b.score < 0.16 || (!a.extra.length && a.left.length > 0 && !b.extra.length));
  const asTyped = (x: string) => `“${new RegExp(x.replace(/[^\p{L}\p{N}]/gu, ""), "iu").exec(typed)?.[0] || x}”`;
  const unknown = a.extra.filter((x) => !ix.known.has(x) && !out.some((o) => !o.extra.includes(x)));
  const why = a.short
    ? "Looks like a short form"
    : !a.extra.length && !a.left.length
      ? "Looks like a typing mistake"
      : !a.extra.length && tie
        ? "Could be more than one"
        : a.extra.length
          ? unknown.length
            ? `${unknown.slice(0, 2).map(asTyped).join(" and ")} ${unknown.length > 1 ? "aren’t" : "isn’t"} in your list`
            : "No name has all of these words"
          : "Part of the name is missing";
  return ask(
    why,
    out.slice(0, 3).map((o) => o.text),
    !tie && (a.short || (!a.extra.length && a.left.length < 2)),
    tie,
  );
}
