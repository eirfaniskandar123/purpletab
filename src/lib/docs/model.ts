/**
 * Documents for the docs builder: pages of blocks. Text is kept as runs (words with bold, italic, code or
 * a link), never as HTML, so a saved file or a paste can't bring scripts in. Screenshots point at a
 * picture kept beside the document; flowcharts and charts are kept as their text and drawn when needed.
 */
import { cleanMarks, type Marks } from "@/lib/annot/annot";
import { SAMPLE_FLOW } from "@/lib/flow/flow";

export interface Run {
  text: string;
  b?: boolean;
  i?: boolean;
  code?: boolean;
  href?: string;
}
export type Inline = Run[];

export type NoteKind = "note" | "tip" | "warn";
export type ChartKind = "bar" | "line";

export interface FlowData {
  src: string;
  look: "colour" | "plain";
  font: "sans" | "serif";
}

export type Block =
  | { id: string; t: "p" | "h2" | "h3"; text: Inline }
  | { id: string; t: "note"; kind: NoteKind; text: Inline }
  | { id: string; t: "ul" | "ol"; items: Inline[] }
  | { id: string; t: "code"; code: string }
  | { id: string; t: "hr" }
  | { id: string; t: "table"; head: boolean; rows: Inline[][] }
  | { id: string; t: "shot"; pic: string | null; marks: Marks | null; caption: string; showNotes: boolean }
  | { id: string; t: "flow"; flow: FlowData; caption: string }
  | { id: string; t: "chart"; csv: string; kind: ChartKind; caption: string };

export type BlockType = Block["t"];

export interface Page {
  id: string;
  title: string;
  blocks: Block[];
}

export interface DocSettings {
  paper: "a4" | "letter";
  font: "sans" | "serif";
  cover: boolean;
  contents: boolean;
  numbers: boolean;
  pageNums: boolean;
}

export interface Doc {
  id: string;
  title: string;
  /** Milliseconds since 1970. */
  created: number;
  edited: number;
  settings: DocSettings;
  pages: Page[];
}

export const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().replace(/-/g, "").slice(0, 12) : Math.random().toString(36).slice(2, 14));

export const txt = (s: string): Inline => (s ? [{ text: s }] : []);
export const plain = (r: Inline) => r.map((x) => x.text).join("");

/** Joins runs that look the same and drops empty ones. */
export function tidyInline(r: Inline): Inline {
  const out: Inline = [];
  for (const x of r) {
    if (!x.text) continue;
    const last = out[out.length - 1];
    if (last && !!last.b === !!x.b && !!last.i === !!x.i && !!last.code === !!x.code && last.href === x.href) last.text += x.text;
    else out.push({ text: x.text, ...(x.b && { b: true }), ...(x.i && { i: true }), ...(x.code && { code: true }), ...(x.href && { href: x.href }) });
  }
  return out;
}

/** Links may only go to web pages and email addresses. */
export function safeHref(u: string): string | undefined {
  const s = u.trim();
  if (/^https?:\/\/[^\s<>"']+$/i.test(s) || /^mailto:[^\s<>"']+$/i.test(s)) return s;
  return undefined;
}

export const DEFAULT_SETTINGS: DocSettings = { paper: "a4", font: "sans", cover: true, contents: true, numbers: true, pageNums: true };

export const NEW_FLOW = "flowchart TD\n  a([Start]) --> b[First step]\n  b --> c{All done?}\n  c -- Yes --> d([End])\n  c -- No --> b";
export const NEW_CHART = "Group,Score\nA,12\nB,19\nC,7";

/** A new, empty block of a type. */
export function freshBlock(t: BlockType): Block {
  const id = uid();
  switch (t) {
    case "ul":
    case "ol":
      return { id, t, items: [[]] };
    case "note":
      return { id, t, kind: "note", text: [] };
    case "code":
      return { id, t, code: "" };
    case "hr":
      return { id, t };
    case "table":
      return { id, t, head: true, rows: [[[], [], []], [[], [], []], [[], [], []]] };
    case "shot":
      return { id, t, pic: null, marks: null, caption: "", showNotes: true };
    case "flow":
      return { id, t, flow: { src: NEW_FLOW, look: "colour", font: "sans" }, caption: "" };
    case "chart":
      return { id, t, csv: NEW_CHART, kind: "bar", caption: "" };
    default:
      return { id, t, text: [] };
  }
}

/** A copy with new ids, for Duplicate. */
export const copyBlock = (b: Block): Block => ({ ...structuredClone(b), id: uid() });

export const isText = (b: Block): b is Extract<Block, { text: Inline }> => b.t === "p" || b.t === "h2" || b.t === "h3" || b.t === "note";
export const isFigure = (b: Block) => b.t === "shot" || b.t === "flow" || b.t === "chart";

/** Whether a block has nothing to show (left out of downloads). */
export function isEmpty(b: Block): boolean {
  if (isText(b)) return !plain(b.text).trim();
  if (b.t === "ul" || b.t === "ol") return b.items.every((x) => !plain(x).trim());
  if (b.t === "code") return !b.code.trim();
  if (b.t === "shot") return !b.pic || !b.marks;
  return false;
}

export const BLOCK_NAMES: Record<BlockType, string> = {
  p: "Text",
  h2: "Heading",
  h3: "Subheading",
  ul: "Bulleted list",
  ol: "Numbered list",
  note: "Note",
  code: "Code",
  hr: "Divider",
  table: "Table",
  shot: "Screenshot",
  flow: "Flowchart",
  chart: "Chart",
};

/** Numbers for pages (1), headings (1.1, 1.1.1) and figures (Figure 1). */
export interface Numbering {
  pages: string[];
  heads: Map<string, string>;
  figures: Map<string, number>;
}

export function numbering(doc: Doc): Numbering {
  const heads = new Map<string, string>();
  const figures = new Map<string, number>();
  let fig = 0;
  doc.pages.forEach((p, i) => {
    let h2 = 0;
    let h3 = 0;
    for (const b of p.blocks) {
      if (b.t === "h2") {
        h2++;
        h3 = 0;
        heads.set(b.id, `${i + 1}.${h2}`);
      } else if (b.t === "h3") {
        h3++;
        heads.set(b.id, `${i + 1}.${h2 || 0}.${h3}`);
      } else if (isFigure(b) && !isEmpty(b)) figures.set(b.id, ++fig);
    }
  });
  return { pages: doc.pages.map((_, i) => String(i + 1)), heads, figures };
}

/** The contents: pages and their headings, in order. */
export function outline(doc: Doc): { level: 1 | 2 | 3; text: string; num: string; page: number; id: string }[] {
  const N = numbering(doc);
  const out: { level: 1 | 2 | 3; text: string; num: string; page: number; id: string }[] = [];
  doc.pages.forEach((p, i) => {
    out.push({ level: 1, text: p.title.trim() || "Untitled page", num: String(i + 1), page: i, id: p.id });
    for (const b of p.blocks) if ((b.t === "h2" || b.t === "h3") && plain(b.text).trim()) out.push({ level: b.t === "h2" ? 2 : 3, text: plain(b.text).trim(), num: N.heads.get(b.id) ?? "", page: i, id: b.id });
  });
  return out;
}

/** A file-friendly name from the document's title. */
export const fileName = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "document";

/* ---------- starting points ---------- */

const P = (s: string): Block => ({ id: uid(), t: "p", text: txt(s) });
const H = (t: "h2" | "h3", s: string): Block => ({ id: uid(), t, text: txt(s) });
const page = (title: string, blocks: Block[]): Page => ({ id: uid(), title, blocks });

export type TemplateId = "blank" | "review" | "guide" | "notes";
export const TEMPLATES: { id: TemplateId; name: string; hint: string }[] = [
  { id: "blank", name: "Blank", hint: "One empty page" },
  { id: "review", name: "Design review", hint: "Findings with screenshots" },
  { id: "guide", name: "User guide", hint: "Steps with pictures" },
  { id: "notes", name: "Release notes", hint: "What's new, fixed and known" },
];

export function newDoc(t: TemplateId = "blank"): Doc {
  const now = Date.now();
  const base = { id: uid(), created: now, edited: now, settings: { ...DEFAULT_SETTINGS } };
  const shot = (): Block => freshBlock("shot");
  const list = (t: "ul" | "ol"): Block => ({ id: uid(), t, items: [[]] });
  switch (t) {
    case "review":
      return { ...base, title: "Design review", pages: [page("Summary", [P(""), H("h2", "What we tested"), list("ul")]), page("Findings", [P("Paste a screenshot, then number the problems on it."), shot()]), page("Next steps", [list("ol")])] };
    case "guide":
      return { ...base, title: "User guide", pages: [page("Getting started", [P(""), H("h2", "Before you start"), list("ul")]), page("How to", [H("h2", "First task"), list("ol"), shot()]), page("Questions", [H("h2", "A common question?"), P("")])] };
    case "notes":
      return { ...base, title: "Release notes", pages: [page("What's new", [list("ul")]), page("Fixed", [list("ul")]), page("Known problems", [{ id: uid(), t: "note", kind: "warn", text: [] }])] };
    default:
      return { ...base, title: "", pages: [page("", [P("")])] };
  }
}

/** The sample document. Its screenshot is the made-up app screen; `pic` is filled in by the caller. */
export function sampleDoc(pic: string | null, marks: Marks | null): Doc {
  const now = Date.now();
  return {
    id: uid(),
    title: "Upload flow review",
    created: now,
    edited: now,
    settings: { ...DEFAULT_SETTINGS },
    pages: [
      page("Summary", [
        P("We watched six people use a made-up field app to sign in and upload files to a project. This report lists what got in their way, and what to change first."),
        { id: uid(), t: "note", kind: "tip", text: [{ text: "Three changes would fix most of the problems:", b: true }, { text: " a clearer Upload button, errors that say what to do, and file sizes in KB or MB." }] },
        H("h2", "What we tested"),
        { id: uid(), t: "ul", items: [txt("Signing in, with and without a saved password"), txt("Uploading three files to the North field project"), txt("Finding a file again the next day")] },
        H("h2", "Who took part"),
        P("Six people who use the app at least once a week: two field staff, two lab staff and two office staff."),
      ]),
      page("Sign-in flow", [
        P("This is how signing in works today. People who type a wrong password go round the loop with no hint about what went wrong."),
        { id: uid(), t: "flow", flow: { src: SAMPLE_FLOW, look: "colour", font: "sans" }, caption: "How signing in works today" },
        H("h2", "What we saw"),
        P("Four of six people typed their password more than once. Two gave up and asked a colleague."),
      ]),
      page("Upload screen", [
        P("The upload screen after a failed upload. The numbers on the picture match the notes under it."),
        { id: uid(), t: "shot", pic, marks, caption: "The upload screen after a failed upload", showNotes: true },
        H("h2", "Suggested changes"),
        { id: uid(), t: "ol", items: [txt("Make Upload the main button, and turn it on as soon as files are added."), txt("Replace error codes with a sentence that says what to do."), txt("Show file sizes in KB or MB.")] },
        { id: uid(), t: "table", head: true, rows: [[txt("Change"), txt("Effort"), txt("Helps")], [txt("Main Upload button"), txt("Small"), txt("Everyone")], [txt("Clear errors"), txt("Medium"), txt("Everyone")], [txt("Sizes in KB or MB"), txt("Small"), txt("Office staff")]] },
      ]),
      page("Results", [
        P("We ran the same tasks again with a prototype that had the three changes."),
        { id: uid(), t: "chart", csv: "Task,Before,After\nSign in,62,91\nUpload,48,88\nFind a file,71,90", kind: "bar", caption: "People who finished each task without help (%)" },
        H("h2", "Next steps"),
        P("Build the three changes, then test them with six new people in January."),
      ]),
    ],
  };
}

/* ---------- reading untrusted data (saved files, storage) ---------- */

const LIMITS = { pages: 500, blocks: 2000, runs: 2000, text: 100_000, rows: 500, cols: 30, items: 500 };
const str = (v: unknown, max = LIMITS.text) => (typeof v === "string" ? v.slice(0, max) : "");
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);

export function cleanInline(v: unknown): Inline {
  if (!Array.isArray(v)) return typeof v === "string" ? txt(v.slice(0, LIMITS.text)) : [];
  const out: Inline = [];
  for (const raw of v.slice(0, LIMITS.runs)) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const text = str(r.text);
    if (!text) continue;
    const href = typeof r.href === "string" ? safeHref(r.href) : undefined;
    out.push({ text, ...(r.b === true && { b: true }), ...(r.i === true && { i: true }), ...(r.code === true && { code: true }), ...(href && { href }) });
  }
  return tidyInline(out);
}

const ID = /^[A-Za-z0-9_-]{1,40}$/;
const cleanId = (v: unknown) => (typeof v === "string" && ID.test(v) ? v : uid());

export function cleanBlock(v: unknown): Block | null {
  const o = (v ?? {}) as Record<string, unknown>;
  const id = cleanId(o.id);
  switch (o.t) {
    case "p":
    case "h2":
    case "h3":
      return { id, t: o.t, text: cleanInline(o.text) };
    case "note":
      return { id, t: "note", kind: o.kind === "tip" || o.kind === "warn" ? o.kind : "note", text: cleanInline(o.text) };
    case "ul":
    case "ol": {
      const items = Array.isArray(o.items) ? o.items.slice(0, LIMITS.items).map(cleanInline) : [];
      return { id, t: o.t, items: items.length ? items : [[]] };
    }
    case "code":
      return { id, t: "code", code: str(o.code) };
    case "hr":
      return { id, t: "hr" };
    case "table": {
      const rows = (Array.isArray(o.rows) ? o.rows : []).slice(0, LIMITS.rows).map((r) => (Array.isArray(r) ? r.slice(0, LIMITS.cols).map(cleanInline) : []));
      const cols = Math.max(1, ...rows.map((r) => r.length));
      const even = rows.length ? rows.map((r) => [...r, ...Array.from({ length: cols - r.length }, () => [] as Inline)]) : [[[]]];
      return { id, t: "table", head: bool(o.head, true), rows: even };
    }
    case "shot": {
      const pic = typeof o.pic === "string" && ID.test(o.pic) ? o.pic : null;
      const m = (o.marks ?? null) as Record<string, unknown> | null;
      const W = m && typeof m.W === "number" && m.W > 0 && m.W <= 16000 ? Math.round(m.W) : 0;
      const Hh = m && typeof m.H === "number" && m.H > 0 && m.H <= 16000 ? Math.round(m.H) : 0;
      return { id, t: "shot", pic, marks: pic && W && Hh ? cleanMarks(m, W, Hh) : null, caption: str(o.caption, 500), showNotes: bool(o.showNotes, true) };
    }
    case "flow": {
      const f = (o.flow ?? {}) as Record<string, unknown>;
      return { id, t: "flow", flow: { src: str(f.src), look: f.look === "plain" ? "plain" : "colour", font: f.font === "serif" ? "serif" : "sans" }, caption: str(o.caption, 500) };
    }
    case "chart":
      return { id, t: "chart", csv: str(o.csv, 50_000), kind: o.kind === "line" ? "line" : "bar", caption: str(o.caption, 500) };
    default:
      return null;
  }
}

export function cleanDoc(v: unknown): Doc | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const s = (o.settings ?? {}) as Record<string, unknown>;
  const pages: Page[] = [];
  let blocks = 0;
  for (const raw of Array.isArray(o.pages) ? o.pages.slice(0, LIMITS.pages) : []) {
    const p = (raw ?? {}) as Record<string, unknown>;
    const list: Block[] = [];
    for (const b of Array.isArray(p.blocks) ? p.blocks : []) {
      if (blocks >= LIMITS.blocks * 5) break;
      const c = cleanBlock(b);
      if (c) {
        list.push(c);
        blocks++;
      }
    }
    pages.push({ id: cleanId(p.id), title: str(p.title, 300), blocks: list.length ? list : [{ id: uid(), t: "p", text: [] }] });
  }
  if (!pages.length) return null;
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : Date.now());
  return {
    id: cleanId(o.id),
    title: str(o.title, 300),
    created: num(o.created),
    edited: num(o.edited),
    settings: {
      paper: s.paper === "letter" ? "letter" : "a4",
      font: s.font === "serif" ? "serif" : "sans",
      cover: bool(s.cover, true),
      contents: bool(s.contents, true),
      numbers: bool(s.numbers, true),
      pageNums: bool(s.pageNums, true),
    },
    pages,
  };
}

/** Pictures a document uses. */
export const picsOf = (doc: Doc) => doc.pages.flatMap((p) => p.blocks).flatMap((b) => (b.t === "shot" && b.pic ? [b.pic] : []));
