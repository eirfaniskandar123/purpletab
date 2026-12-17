/**
 * References for the Citation generator and the BibTeX & RIS converter: one model, and readers and
 * writers for BibTeX, RIS and CSL JSON. Everything runs on the device.
 */

export type RefType = "article" | "book" | "chapter" | "conference" | "web" | "report" | "thesis" | "misc";

/** A person (family and given names) or an organisation. */
export interface Name {
  family?: string;
  given?: string;
  org?: string;
}

export interface Ref {
  type: RefType;
  key: string;
  authors: Name[];
  editors: Name[];
  title: string;
  /** Journal, book title, proceedings or website name. */
  container: string;
  year: string;
  /** Month and day as typed, like "5 March". */
  date: string;
  volume: string;
  issue: string;
  /** Report number. */
  number: string;
  pages: string;
  doi: string;
  url: string;
  /** Publisher, organisation (reports) or university (theses). */
  publisher: string;
  edition: string;
  /** "PhD" or "Master's". */
  degree: string;
  accessed: string;
  month?: string;
  /** Fields we don't use but keep when converting, like isbn, abstract and keywords. */
  extra: Record<string, string>;
  /** Words a BibTeX file wrapped in braces to keep their capitals. */
  prot?: string[];
}

export interface ReadRef extends Ref {
  /** The entry type in the file, like "inproceedings" or "JOUR". */
  srcType: string;
  /** How many empty fields the entry had. */
  empty: number;
  known: boolean;
}

export type RefFormat = "bib" | "ris" | "csl";

const C = (n: number) => String.fromCharCode(n);
const MARK_RANGE = `${C(0x300)}-${C(0x36f)}`;
const stripBom = (s: string) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s);

export const blankRef = (type: RefType = "article"): Ref => ({
  type,
  key: "",
  authors: [],
  editors: [],
  title: "",
  container: "",
  year: "",
  date: "",
  volume: "",
  issue: "",
  number: "",
  pages: "",
  doi: "",
  url: "",
  publisher: "",
  edition: "",
  degree: "",
  accessed: "",
  extra: {},
});

/** Small words that stay lower case in titles. */
export const SMALL = new Set("a an and as at but by for from in into nor of on or over per the to up via with vs".split(" "));

/** "https://doi.org/10.1/ABC" and "doi:10.1/ABC" become "10.1/ABC". */
export const normDoi = (d: string | undefined) =>
  String(d ?? "")
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");

/** Finds a DOI in pasted text, such as a link or a reference. */
export function findDoi(text: string): string {
  const m = /10\.\d{4,9}\/[^\s"<>]+/i.exec(decodeURIComponent(String(text).replace(/%(?![0-9a-f]{2})/gi, "%25")));
  return m ? m[0].replace(/[.,;)\]]+$/, "") : "";
}

/** "45-67", "45--67" and "45 — 67" become "45–67". */
export const dash = (p: string) => String(p ?? "").replace(/\s*(--|[-–—])\s*/g, "–");

/** Letters without accents, for keys and sorting. */
export const ascii = (s: string) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(new RegExp(`[${MARK_RANGE}]`, "g"), "")
    .replace(/ß/g, "ss")
    .replace(/[øØ]/g, "o")
    .replace(/ł/g, "l")
    .replace(/æ/g, "ae");

/** "Tan, Wei Ling and Lim, Siti" or "Wei Ling Tan; Siti Lim" as names. */
export function parseNames(s: string): Name[] {
  return String(s ?? "")
    .split(/\s+and\s+|\s*&\s*|;\s*/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      if (/^\{.*\}$/.test(x)) return { org: x.slice(1, -1) };
      if (x.includes(",")) {
        const [f, ...g] = x.split(/,\s*/);
        return { family: f.trim(), given: g.join(" ").trim() };
      }
      const p = x.split(/\s+/);
      return p.length === 1 ? { family: p[0], given: "" } : { family: p[p.length - 1], given: p.slice(0, -1).join(" ") };
    });
}

export const nameOf = (n: Name) => n.org ?? n.family ?? "";
export const leadName = (r: Pick<Ref, "authors" | "title">) => (r.authors[0] ? nameOf(r.authors[0]) : r.title);

/* ---------- LaTeX accents ---------- */

const ACC: Record<string, number> = { '"': 0x308, "'": 0x301, "`": 0x300, "^": 0x302, "~": 0x303, "=": 0x304, ".": 0x307, c: 0x327, u: 0x306, v: 0x30c, H: 0x30b, r: 0x30a, k: 0x328 };
const TEXACC: Record<string, string> = Object.fromEntries(Object.entries(ACC).map(([k, v]) => [C(v), k]));
const LETTERS: [string, string][] = [
  ["ss", "ß"],
  ["o", "ø"],
  ["O", "Ø"],
  ["aa", "å"],
  ["AA", "Å"],
  ["ae", "æ"],
  ["AE", "Æ"],
  ["oe", "œ"],
  ["OE", "Œ"],
  ["l", "ł"],
  ["L", "Ł"],
];
const accent = (c: string, a: string) => c + C(ACC[a]);

/** {\"u}, \'{e}, {\'\i} and \c{c} become ü, é, í and ç; \& becomes &. */
export function deTex(s: string): string {
  let t = String(s)
    .replace(/\{\\(["'`^~=.])\s*\{?\\?([A-Za-z])\}?\}/g, (_, a, c) => accent(c, a))
    .replace(/\\(["'`^~=.])\s*\{?\\?([A-Za-z])\}?/g, (_, a, c) => accent(c, a))
    .replace(/\{?\\([cuvHrk])\s*\{\\?([A-Za-z])\}\}?/g, (_, a, c) => accent(c, a))
    .replace(/\{\\([cuvHrk])\s+([A-Za-z])\}/g, (_, a, c) => accent(c, a));
  for (const [cmd, ch] of LETTERS) t = t.replace(new RegExp(`\\{\\\\${cmd}\\}|\\\\${cmd}(?![A-Za-z])\\s?`, "g"), ch);
  return t
    .replace(/\\([&%_$#])/g, "$1")
    .replace(/~/g, " ")
    .normalize("NFC");
}

/** The reverse, for BibTeX files built with old BibTeX: é becomes {\'e}, & becomes \&. */
export function toTex(s: string): string {
  let t = String(s)
    .normalize("NFD")
    .replace(new RegExp(`([A-Za-z])([${MARK_RANGE}])`, "g"), (m, c: string, k: string) => {
      const a = TEXACC[k];
      if (!a) return c;
      const base = c === "i" ? "\\i" : c === "j" ? "\\j" : c;
      return /[a-z]/i.test(a) ? `{\\${a}{${base}}}` : `{\\${a}${base}}`;
    })
    .normalize("NFC");
  for (const [cmd, ch] of LETTERS) t = t.split(ch).join(`{\\${cmd}}`);
  return t.replace(/([&%#])/g, "\\$1");
}

/** Takes off braces, and remembers the words that were braced to keep their capitals. */
function unbrace(s: string): { text: string; prot: string[] } {
  const prot = [...String(s).matchAll(/\{([^{}\\]+)\}/g)].map((m) => m[1]);
  return { text: String(s).replace(/[{}]/g, "").replace(/\s+/g, " ").trim(), prot };
}
const plain = (s: string | undefined) => (s ? unbrace(deTex(s)).text : "");

/* ---------- reading ---------- */

const BIB_IN: Record<string, RefType> = {
  article: "article",
  book: "book",
  incollection: "chapter",
  inbook: "chapter",
  inproceedings: "conference",
  conference: "conference",
  phdthesis: "thesis",
  mastersthesis: "thesis",
  thesis: "thesis",
  techreport: "report",
  report: "report",
  online: "web",
  electronic: "web",
  www: "web",
  webpage: "web",
  misc: "misc",
  unpublished: "misc",
  manual: "report",
  booklet: "book",
  proceedings: "book",
};

/** Splits a BibTeX name list on " and " outside braces. */
function splitAnd(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const p of s.split(/(\s+and\s+|[{}])/i)) {
    if (p === "{") depth++;
    if (p === "}") depth--;
    if (depth === 0 && /^\s+and\s+$/i.test(p)) {
      out.push(cur);
      cur = "";
    } else cur += p;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

function bibNames(s: string): Name[] {
  return splitAnd(s).map((x) => {
    // {World Health Organization} is one name, not a family name and given names.
    if (/^\{[^{}]*\}$/.test(x)) return { org: plain(x) };
    return parseNames(plain(x))[0] ?? { family: "", given: "" };
  });
}

function bibValue(body: string, k: number): { v: string; end: number } {
  if (body[k] === "{") {
    let d = 0;
    let q = k;
    do {
      if (body[q] === "{") d++;
      else if (body[q] === "}") d--;
      q++;
    } while (q < body.length && d);
    return { v: body.slice(k + 1, q - 1), end: q };
  }
  if (body[k] === '"') {
    let q = k + 1;
    let d = 0;
    while (q < body.length && !(body[q] === '"' && d === 0)) {
      if (body[q] === "{") d++;
      if (body[q] === "}") d--;
      q++;
    }
    return { v: body.slice(k + 1, q), end: q + 1 };
  }
  const m = /^[^,}\s#]+/.exec(body.slice(k));
  return { v: m ? m[0] : "", end: k + (m ? m[0].length : 0) };
}

const MONTHS_BIB: Record<string, string> = { jan: "1", feb: "2", mar: "3", apr: "4", may: "5", jun: "6", jul: "7", aug: "8", sep: "9", oct: "10", nov: "11", dec: "12" };

export function parseBib(src: string): ReadRef[] {
  const recs: ReadRef[] = [];
  const strings: Record<string, string> = {};
  let i = 0;
  while ((i = src.indexOf("@", i)) >= 0) {
    const m = /^@\s*([A-Za-z]+)\s*([{(])/.exec(src.slice(i));
    if (!m) {
      i++;
      continue;
    }
    const kind = m[1].toLowerCase();
    let j = i + m[0].length;
    let depth = 1;
    const start = j;
    while (j < src.length && depth) {
      const ch = src[j];
      if (ch === "{" || ch === "(") depth++;
      else if (ch === "}" || ch === ")") depth--;
      j++;
    }
    const body = src.slice(start, j - 1);
    i = j;
    if (kind === "comment" || kind === "preamble") continue;
    const fields: Record<string, string> = {};
    let empty = 0;
    let k = 0;
    let key = "";
    if (kind !== "string") {
      const comma = body.indexOf(",");
      key = (comma < 0 ? body : body.slice(0, comma)).trim();
      k = comma < 0 ? body.length : comma + 1;
    }
    while (k < body.length) {
      const fm = /^\s*([A-Za-z][\w:.-]*)\s*=\s*/.exec(body.slice(k));
      if (!fm) break;
      k += fm[0].length;
      const name = fm[1].toLowerCase();
      // Values can be joined with #, as in month = jan # "~5".
      let v = "";
      for (;;) {
        const part = bibValue(body, k);
        const raw = part.v;
        v += body[k] === "{" || body[k] === '"' ? raw : (strings[raw.toLowerCase()] ?? raw);
        k = part.end;
        const hash = /^\s*#\s*/.exec(body.slice(k));
        if (!hash) break;
        k += hash[0].length;
      }
      k += (/^\s*,?/.exec(body.slice(k)) ?? [""])[0].length;
      if (kind === "string") {
        strings[name] = v;
        continue;
      }
      if (!v.trim()) {
        empty++;
        continue;
      }
      fields[name] = v.trim();
    }
    if (kind === "string") continue;
    const type = BIB_IN[kind] ?? "misc";
    const t = unbrace(deTex(fields.title ?? ""));
    const r: ReadRef = {
      ...blankRef(type),
      key,
      srcType: kind,
      known: kind in BIB_IN,
      empty,
      authors: fields.author ? bibNames(fields.author) : [],
      editors: fields.editor ? bibNames(fields.editor) : [],
      title: t.text,
      prot: t.prot,
      container: plain(fields.journal ?? fields.journaltitle ?? fields.booktitle ?? (type === "web" ? (fields.organization ?? fields.howpublished) : "")),
      year: fields.year ?? (fields.date ?? "").slice(0, 4),
      volume: fields.volume ?? "",
      issue: type === "article" ? (fields.number ?? fields.issue ?? "") : (fields.issue ?? ""),
      number: type !== "article" ? (fields.number ?? "") : "",
      pages: fields.pages ?? "",
      doi: normDoi(fields.doi),
      url: fields.url ?? "",
      publisher: plain(fields.publisher ?? fields.school ?? fields.institution ?? (type === "web" ? "" : fields.organization)),
      edition: plain(fields.edition),
      degree: kind === "mastersthesis" ? "Master's" : kind === "phdthesis" ? "PhD" : /master/i.test(fields.type ?? "") ? "Master's" : kind === "thesis" ? "PhD" : "",
      accessed: fields.urldate ?? "",
      month: fields.month ? (MONTHS_BIB[fields.month.toLowerCase().slice(0, 3)] ?? fields.month) : undefined,
    };
    for (const x of ["isbn", "issn", "abstract", "keywords", "note", "address", "series", "language"]) if (fields[x]) r.extra[x] = plain(fields[x]);
    recs.push(r);
  }
  return recs;
}

const RIS_IN: Record<string, RefType> = {
  JOUR: "article",
  JFULL: "article",
  MGZN: "article",
  NEWS: "article",
  EJOUR: "article",
  BOOK: "book",
  EBOOK: "book",
  EDBOOK: "book",
  CHAP: "chapter",
  ECHAP: "chapter",
  CPAPER: "conference",
  CONF: "conference",
  THES: "thesis",
  RPRT: "report",
  GOVDOC: "report",
  ELEC: "web",
  WEB: "web",
  BLOG: "web",
  GEN: "misc",
};

export function parseRis(src: string): ReadRef[] {
  const recs: ReadRef[] = [];
  let r: (ReadRef & { sp?: string; ep?: string }) | null = null;
  for (const line of stripBom(src).split(/\r?\n/)) {
    const m = /^([A-Z][A-Z0-9])\s{1,2}-(?:\s+(.*))?$/.exec(line.trimEnd());
    if (!m) continue;
    const tag = m[1];
    const v = (m[2] ?? "").trim();
    if (tag === "TY") {
      r = { ...blankRef(RIS_IN[v] ?? "misc"), srcType: v, known: v in RIS_IN, empty: 0 };
      continue;
    }
    if (!r) continue;
    if (tag === "ER") {
      if (r.sp || r.ep) r.pages = [r.sp, r.ep].filter(Boolean).join("-");
      delete r.sp;
      delete r.ep;
      recs.push(r);
      r = null;
      continue;
    }
    if (!v) {
      r.empty++;
      continue;
    }
    switch (tag) {
      case "AU":
      case "A1":
        r.authors.push(v.includes(",") ? parseNames(v)[0] : { org: v });
        break;
      case "A2":
      case "ED":
        if (r.type === "chapter" || r.type === "conference" || tag === "ED") r.editors.push(v.includes(",") ? parseNames(v)[0] : { org: v });
        break;
      case "TI":
      case "T1":
        r.title = v;
        break;
      case "T2":
      case "JO":
      case "JF":
      case "BT":
      case "JA":
        if (!r.container || tag === "T2" || tag === "JF") r.container = v;
        break;
      case "PY":
      case "Y1":
      case "DA":
        r.year ||= (v.match(/\d{4}/) ?? [""])[0];
        break;
      case "VL":
        r.volume = v;
        break;
      case "IS":
        r.issue = v;
        break;
      case "SP":
        r.sp = v;
        break;
      case "EP":
        r.ep = v;
        break;
      case "DO":
        r.doi = normDoi(v);
        break;
      case "UR":
        r.url ||= v;
        break;
      case "PB":
        r.publisher = v;
        break;
      case "ET":
        r.edition = v;
        break;
      case "ID":
        r.key = v;
        break;
      case "Y2":
        r.accessed = v;
        break;
      case "M3":
        if (r.type === "thesis") r.degree = /master/i.test(v) ? "Master's" : "PhD";
        break;
      case "SN":
        r.extra[/\d{4}-\d{3}[\dX]$/.test(v) ? "issn" : "isbn"] = v;
        break;
      case "AB":
        r.extra.abstract = v;
        break;
      case "KW":
        r.extra.keywords = r.extra.keywords ? `${r.extra.keywords}, ${v}` : v;
        break;
      case "N1":
        r.extra.note = v;
        break;
      case "CY":
        r.extra.address = v;
        break;
    }
  }
  return recs;
}

const CSL_IN: Record<string, RefType> = {
  "article-journal": "article",
  article: "article",
  "article-magazine": "article",
  "article-newspaper": "article",
  book: "book",
  chapter: "chapter",
  "paper-conference": "conference",
  thesis: "thesis",
  report: "report",
  webpage: "web",
  "post-weblog": "web",
};

interface CslName {
  family?: string;
  given?: string;
  literal?: string;
}
type CslItem = Record<string, unknown> & { type?: string; id?: string | number; author?: CslName[]; editor?: CslName[] };

const cslName = (n: CslName): Name => (n.literal ? { org: n.literal } : { family: n.family ?? "", given: n.given ?? "" });
const datePart = (d: unknown, i: number) => {
  const p = (d as { "date-parts"?: (number | string)[][] } | undefined)?.["date-parts"]?.[0]?.[i];
  return p == null ? "" : String(p);
};

export function parseCsl(src: string): ReadRef[] {
  let a: unknown = JSON.parse(src);
  if (!Array.isArray(a)) a = (a as { items?: unknown[] }).items ?? [a];
  return (a as CslItem[]).map((x) => {
    const type = CSL_IN[x.type ?? ""] ?? "misc";
    const s = (k: string) => (x[k] == null ? "" : String(x[k]));
    return {
      ...blankRef(type),
      key: x.id == null ? "" : String(x.id),
      srcType: x.type ?? "",
      known: (x.type ?? "") in CSL_IN,
      empty: 0,
      authors: (x.author ?? []).map(cslName),
      editors: (x.editor ?? []).map(cslName),
      title: s("title"),
      container: s("container-title"),
      year: datePart(x.issued, 0),
      volume: s("volume"),
      issue: s("issue"),
      number: s("number"),
      pages: s("page"),
      doi: normDoi(s("DOI")),
      url: s("URL"),
      publisher: s("publisher"),
      edition: s("edition"),
      degree: type === "thesis" ? (/master/i.test(s("genre")) ? "Master's" : "PhD") : "",
      accessed: x.accessed ? [datePart(x.accessed, 0), datePart(x.accessed, 1), datePart(x.accessed, 2)].filter(Boolean).join("-") : "",
      extra: Object.fromEntries(
        [
          ["isbn", s("ISBN")],
          ["issn", s("ISSN")],
          ["abstract", s("abstract")],
          ["note", s("note")],
        ].filter(([, v]) => v),
      ),
    };
  });
}

/** BibTeX, RIS or CSL JSON, or "" when there is nothing, or "?" when it's none of them. */
export function detectFormat(s: string): RefFormat | "" | "?" {
  const t = stripBom(s).trim();
  if (!t) return "";
  if (/^[[{]/.test(t)) return "csl";
  if (/^TY\s{1,2}-/m.test(t)) return "ris";
  if (/@\s*[A-Za-z]+\s*[{(]/.test(t)) return "bib";
  return "?";
}

export function readRefs(s: string): { format: RefFormat | "" | "?"; refs: ReadRef[]; error?: string } {
  const format = detectFormat(s);
  try {
    const refs = format === "bib" ? parseBib(s) : format === "ris" ? parseRis(s) : format === "csl" ? parseCsl(s) : [];
    return { format, refs };
  } catch (e) {
    return { format, refs: [], error: e instanceof Error ? e.message : String(e) };
  }
}

/* ---------- writing ---------- */

export interface WriteOptions {
  /** Accents as LaTeX commands (BibTeX only). */
  tex?: boolean;
  /** Page ranges with an en dash (-- in BibTeX). */
  pages?: boolean;
  /** Braces around words like DNA (BibTeX only). */
  protect?: boolean;
}

const BIB_OUT: Record<RefType, string> = { article: "article", book: "book", chapter: "incollection", conference: "inproceedings", report: "techreport", web: "online", misc: "misc", thesis: "phdthesis" };
const RIS_OUT: Record<RefType, string> = { article: "JOUR", book: "BOOK", chapter: "CHAP", conference: "CPAPER", thesis: "THES", report: "RPRT", web: "ELEC", misc: "GEN" };
const CSL_OUT: Record<RefType, string> = { article: "article-journal", book: "book", chapter: "chapter", conference: "paper-conference", thesis: "thesis", report: "report", web: "webpage", misc: "document" };

/** Wraps words with capitals after the first letter (DNA, iPhone) and words braced before, so BibTeX keeps them. */
export function protect(title: string, prot: string[] = []): string {
  const keep = new Set(prot);
  return title
    .split(/(\s+)/)
    .map((w) => {
      const core = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
      if (!core || /^\s+$/.test(w)) return w;
      if (keep.has(core) || /.\p{Lu}/u.test(core.replace(/[^\p{L}]/gu, ""))) return w.replace(core, `{${core}}`);
      return w;
    })
    .join("");
}

const pageText = (p: string, o: WriteOptions, joiner: string) => (o.pages ? dash(p).replace("–", joiner) : p);

export function toBibtex(refs: Ref[], o: WriteOptions = {}): string {
  const tx = (s: string) => (o.tex ? toTex(s) : s.replace(/([&%#])/g, "\\$1"));
  const name = (a: Name) => {
    const v = a.org ? `{${a.org}}` : a.given ? `${a.family}, ${a.given}` : (a.family ?? "");
    return a.org ? `{${tx(a.org)}}` : o.tex ? toTex(v) : v;
  };
  return refs
    .map((r) => {
      const t = r.type === "thesis" && /master/i.test(r.degree) ? "mastersthesis" : BIB_OUT[r.type];
      const F: [string, string][] = [];
      const add = (k: string, v: string | undefined) => v && F.push([k, v]);
      if (r.authors.length) add("author", r.authors.map(name).join(" and "));
      if (r.editors.length) add("editor", r.editors.map(name).join(" and "));
      add("title", o.protect ? protect(tx(r.title), r.prot) : tx(r.title));
      if (r.container) add(r.type === "article" ? "journal" : r.type === "web" ? "organization" : r.type === "misc" || r.type === "report" || r.type === "book" || r.type === "thesis" ? "howpublished" : "booktitle", tx(r.container));
      add("year", r.year);
      add("month", r.month);
      add("volume", r.volume);
      add("number", r.issue || r.number);
      add("pages", r.pages && pageText(r.pages, o, "--"));
      add("edition", r.edition);
      add(r.type === "thesis" ? "school" : r.type === "report" ? "institution" : "publisher", r.publisher && tx(r.publisher));
      add("doi", r.doi);
      add("url", r.url);
      add("urldate", r.accessed);
      for (const [k, v] of Object.entries(r.extra)) add(k, tx(v));
      const w = Math.max(...F.map(([k]) => k.length));
      return `@${t}{${r.key},\n${F.map(([k, v]) => `  ${k.padEnd(w)} = {${v}}`).join(",\n")}\n}`;
    })
    .join("\n\n");
}

export function toRis(refs: Ref[], o: WriteOptions = {}): string {
  return refs
    .map((r) => {
      const L: [string, string][] = [["TY", RIS_OUT[r.type]]];
      const add = (k: string, v: string | undefined) => v && L.push([k, v]);
      for (const a of r.authors) add("AU", a.org ?? (a.given ? `${a.family}, ${a.given}` : a.family));
      for (const a of r.editors) add("A2", a.org ?? (a.given ? `${a.family}, ${a.given}` : a.family));
      add("TI", r.title);
      add("T2", r.container);
      add("PY", r.year);
      add("VL", r.volume);
      add("IS", r.issue || r.number);
      if (r.pages) {
        const p = o.pages ? dash(r.pages).split("–") : [r.pages];
        add("SP", p[0]);
        add("EP", p[1]);
      }
      add("ET", r.edition);
      add("PB", r.publisher);
      if (r.type === "thesis") add("M3", /master/i.test(r.degree) ? "Master's thesis" : "Doctoral thesis");
      add("DO", r.doi);
      add("UR", r.url);
      add("Y2", r.accessed);
      add("SN", r.extra.isbn || r.extra.issn);
      add("CY", r.extra.address);
      for (const k of (r.extra.keywords ?? "").split(/\s*[,;]\s*/)) add("KW", k);
      add("AB", r.extra.abstract);
      add("N1", r.extra.note);
      add("ID", r.key);
      return `${L.map(([k, v]) => `${k}  - ${v}`).join("\n")}\nER  - `;
    })
    .join("\n\n");
}

export function toCsl(refs: Ref[], o: WriteOptions = {}): string {
  return JSON.stringify(
    refs.map((r) => {
      const x: Record<string, unknown> = { id: r.key, type: CSL_OUT[r.type] };
      if (r.authors.length) x.author = r.authors.map((a) => (a.org ? { literal: a.org } : { family: a.family, given: a.given }));
      if (r.editors.length) x.editor = r.editors.map((a) => (a.org ? { literal: a.org } : { family: a.family, given: a.given }));
      x.title = r.title;
      if (r.container) x["container-title"] = r.container;
      if (/^\d{4}$/.test(r.year)) x.issued = { "date-parts": [[Number(r.year), ...(r.month && /^\d+$/.test(r.month) ? [Number(r.month)] : [])]] };
      const add = (k: string, v: string | undefined) => v && (x[k] = v);
      add("volume", r.volume);
      add("issue", r.issue);
      add("number", r.number);
      add("page", r.pages && pageText(r.pages, o, "-"));
      add("edition", r.edition);
      add("publisher", r.publisher);
      add("DOI", r.doi);
      add("URL", r.url);
      if (r.type === "thesis") add("genre", /master/i.test(r.degree) ? "Master's thesis" : "PhD thesis");
      add("ISBN", r.extra.isbn);
      add("ISSN", r.extra.issn);
      add("abstract", r.extra.abstract);
      add("note", r.extra.note);
      return x;
    }),
    null,
    2,
  );
}

export function writeRefs(refs: Ref[], format: RefFormat, o: WriteOptions = {}): string {
  return format === "bib" ? toBibtex(refs, o) : format === "ris" ? toRis(refs, o) : toCsl(refs, o);
}

/* ---------- tidying ---------- */

/** "tan2023", or "tan2023shade" with the first word of the title that isn't a small word. */
export function makeKey(r: Pick<Ref, "authors" | "title" | "year">, withWord = false): string {
  const a = r.authors[0];
  const first = (s: string) => s.split(/\s+/)[0] ?? "";
  let k =
    ascii(a ? (a.org ? first(a.org) : (a.family ?? "")) : first(r.title))
      .toLowerCase()
      .replace(/[^a-z]/g, "") || "ref";
  k += /^\d{4}/.test(r.year) ? r.year.slice(0, 4) : "nd";
  if (withWord) {
    const w = r.title
      .split(/\s+/)
      .map((x) => ascii(x).toLowerCase().replace(/[^a-z]/g, ""))
      .find((x) => x && !SMALL.has(x));
    if (w) k += w;
  }
  return k;
}

/** The same paper: the same DOI, or the same title and year. */
export const sameKey = (r: Pick<Ref, "title" | "year">) => ascii(r.title).toLowerCase().replace(/[^a-z0-9]/g, "") + "|" + r.year;
export const isSame = (a: Pick<Ref, "doi" | "title" | "year">, b: Pick<Ref, "doi" | "title" | "year">) =>
  (!!a.doi && normDoi(a.doi).toLowerCase() === normDoi(b.doi).toLowerCase()) || (!!a.title && sameKey(a) === sameKey(b));

export type KeyMode = "keep" | "ay" | "ayw";
export type SortMode = "file" | "author" | "year";

export interface TidyOptions {
  dedupe: boolean;
  keys: KeyMode;
  sort: SortMode;
}

export interface Tidied {
  refs: ReadRef[];
  /** [removed key, kept key, why] */
  repeats: [string, string, "doi" | "title"][];
  /** New key for each old key that changed. */
  renamed: number;
}

const byAuthor = (a: Ref, b: Ref) => ascii(leadName(a)).toLowerCase().localeCompare(ascii(leadName(b)).toLowerCase()) || a.year.localeCompare(b.year);

export function tidy(input: ReadRef[], o: TidyOptions): Tidied {
  let refs = input.map((r, i) => ({ ...r, key: r.key || `entry${i + 1}` }));
  const repeats: Tidied["repeats"] = [];
  if (o.dedupe) {
    const kept: ReadRef[] = [];
    for (const r of refs) {
      const hit = kept.find((x) => isSame(x, r));
      if (hit) repeats.push([r.key, hit.key, r.doi && normDoi(hit.doi).toLowerCase() === normDoi(r.doi).toLowerCase() ? "doi" : "title"]);
      else kept.push(r);
    }
    refs = kept;
  }
  if (o.sort === "author") refs.sort(byAuthor);
  if (o.sort === "year") refs.sort((a, b) => (a.year || "9999").localeCompare(b.year || "9999") || byAuthor(a, b));
  const used = new Set<string>();
  let renamed = 0;
  for (const r of refs) {
    let k = o.keys === "keep" ? r.key : makeKey(r, o.keys === "ayw");
    if (used.has(k)) {
      let c = 97;
      while (used.has(k + String.fromCharCode(c))) c++;
      k += String.fromCharCode(c);
    }
    used.add(k);
    if (k !== r.key) renamed++;
    r.key = k;
  }
  return { refs, repeats, renamed };
}
