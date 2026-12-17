/**
 * The six reference styles of the Citation generator, written rule by rule: APA 7th, MLA 9th,
 * Chicago author-date (17th), Harvard (Cite Them Right), IEEE and Vancouver (NLM).
 * Each style gives the reference as HTML (only <i> tags; all text is escaped) and the in-text citations.
 */
import { ascii, dash, leadName, nameOf, normDoi, type Ref, SMALL } from "./refs";

export type Style = "apa" | "chicago" | "harvard" | "mla" | "ieee" | "vancouver";

export const STYLE_GROUPS: { label: string; items: { value: Style; label: string }[] }[] = [
  {
    label: "Author and year",
    items: [
      { value: "apa", label: "APA 7th edition" },
      { value: "chicago", label: "Chicago author-date" },
      { value: "harvard", label: "Harvard" },
    ],
  },
  { label: "Author and page", items: [{ value: "mla", label: "MLA 9th edition" }] },
  {
    label: "Numbered",
    items: [
      { value: "ieee", label: "IEEE" },
      { value: "vancouver", label: "Vancouver" },
    ],
  },
];
export const STYLES = STYLE_GROUPS.flatMap((g) => g.items.map((i) => i.value));
export const isStyle = (s: string): s is Style => (STYLES as string[]).includes(s);

/** Numbered styles list sources in the order they're cited; the others go A to Z. */
export const NUMBERED = new Set<Style>(["ieee", "vancouver"]);
/** Styles that want titles in sentence case. MLA and Chicago want title case. */
export const SENTENCE = new Set<Style>(["apa", "harvard", "ieee", "vancouver"]);

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MLA_MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];

export const esc = (s: string | undefined) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** "5 March", "March 5" or "2024-03-05" as a month (0–11, or -1) and day (or 0). */
export function parseDay(s: string): { m: number; d: number } {
  const t = String(s ?? "");
  const iso = /\d{4}-(\d{1,2})(?:-(\d{1,2}))?/.exec(t);
  if (iso) return { m: Number(iso[1]) - 1, d: iso[2] ? Number(iso[2]) : 0 };
  const m = MONTHS.findIndex((x) => new RegExp(`\\b${x.slice(0, 3)}`, "i").test(t));
  const d = /\b(\d{1,2})\b/.exec(t);
  return { m, d: d ? Number(d[1]) : 0 };
}

/** Title Case is guessed when nearly every main word starts with a capital. */
export function isTitleCase(t: string): boolean {
  const w = t.split(/\s+/).filter((x) => /^\p{L}/u.test(x) && !SMALL.has(x.toLowerCase()));
  if (w.length < 3) return false;
  return w.filter((x) => /^\p{Lu}/u.test(x)).length / w.length > 0.8;
}

/**
 * Sentence case, only for titles written In Title Case (so a title already in sentence case keeps its
 * names). Keeps words like DNA and iPhone, and the first word after a colon.
 */
export function sentenceCase(t: string): string {
  if (!isTitleCase(t)) return t;
  let first = true;
  return t
    .split(/(\s+)/)
    .map((w) => {
      if (/^\s*$/.test(w)) return w;
      const keep = first || /.\p{Lu}/u.test(w.replace(/[^\p{L}]/gu, ""));
      first = /[:?!]$/.test(w);
      return keep ? w : w.charAt(0).toLowerCase() + w.slice(1);
    })
    .join("");
}

/** Capitals on the main words; small words stay lower case unless first, last or after a colon. */
export function titleCase(t: string): string {
  const ws = t.split(/(\s+)/);
  let first = true;
  return ws
    .map((w, i) => {
      if (/^\s*$/.test(w)) return w;
      const last = i === ws.length - 1;
      const bare = w.toLowerCase().replace(/[^\p{L}]/gu, "");
      const out = !first && !last && SMALL.has(bare) ? (/.\p{Lu}/u.test(w) ? w : w.toLowerCase()) : w.charAt(0).toUpperCase() + w.slice(1);
      first = /[:?!]$/.test(w);
      return out;
    })
    .join("");
}

/** "Wei Ling" → "W. L."; with dot false → "WL" (Vancouver); space false → "W.L." (Harvard). */
export function initials(given: string | undefined, dot = true, space = true): string {
  return String(given ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) =>
      w
        .split("-")
        .filter(Boolean)
        .map((p) => p.charAt(0).toUpperCase() + (dot ? "." : ""))
        .join(dot ? "-" : ""),
    )
    .join(dot && space ? " " : "");
}

/** "2" → "2nd". Words like "Revised" stay as they are. */
export function ordinal(e: string): string {
  const n = Number.parseInt(e, 10);
  if (!n || String(n) !== e.trim()) return e;
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return n + s;
}

const endDot = (s: string) => (/[.?!]$/.test(s.replace(/<\/i>$/, "")) ? s : `${s}.`);
const J = (...p: (string | false | undefined | null | 0)[]) => p.filter((x) => x != null && x !== "" && x !== false && x !== 0).join("");
const master = (r: Ref) => /master/i.test(r.degree);

export interface Citation {
  /** The reference, as HTML with <i> for italics. */
  ref: string;
  /** In brackets, and in a sentence. */
  cites: [string, string];
}

/**
 * The reference for one source. `n` is its number in numbered styles; `fixCaps` changes titles to the
 * style's capitals.
 */
export function cite(style: Style, src: Ref, n = 1, fixCaps = true): Citation {
  const cv = (x: string) => (fixCaps ? (SENTENCE.has(style) ? sentenceCase(x) : titleCase(x)) : x);
  const r: Ref = { ...src, pages: dash(src.pages), container: (src.type === "chapter" || src.type === "conference") && src.container ? cv(src.container) : src.container };
  const e = esc;
  const T = e(cv(r.title));
  const A = r.authors.filter((a) => nameOf(a).trim());
  const fam = A.map((a) => e(nameOf(a)));
  const yr = e(r.year || "n.d.");
  const { m, d } = parseDay(r.date);
  const orgA = A.length === 1 && A[0].org ? A[0].org : "";
  const site = r.container && r.container !== orgA ? e(r.container) : "";
  const L = e(r.doi ? `https://doi.org/${normDoi(r.doi)}` : r.url);
  const ED = r.editors.filter((a) => nameOf(a).trim());
  const t = r.type;
  const and = (xs: string[], word: string, comma: boolean) => (xs.length <= 1 ? (xs[0] ?? "") : xs.length === 2 ? `${xs[0]}${comma ? "," : ""} ${word} ${xs[1]}` : `${xs.slice(0, -1).join(", ")}, ${word} ${xs[xs.length - 1]}`);

  if (style === "apa") {
    const nm = A.map((a) => e(a.org ?? `${a.family}, ${initials(a.given)}`.replace(/, $/, "")));
    const au = nm.length <= 1 ? (nm[0] ?? "") : nm.length <= 20 ? `${nm.slice(0, -1).join(", ")}, &amp; ${nm[nm.length - 1]}` : `${nm.slice(0, 19).join(", ")}, . . . ${nm[nm.length - 1]}`;
    const italic = ["book", "web", "report", "thesis", "misc"].includes(t);
    const TT = italic ? `<i>${T}</i>` : T;
    const D = `(${yr}${t === "web" && m >= 0 ? `, ${MONTHS[m]}${d ? ` ${d}` : ""}` : ""})`;
    const ed = t === "book" && r.edition ? ` (${e(ordinal(r.edition))} ed.)` : t === "report" && r.number ? ` (Report No. ${e(r.number)})` : t === "thesis" ? ` [${master(r) ? "Master’s thesis" : "Doctoral dissertation"}${r.publisher ? `, ${e(r.publisher)}` : ""}]` : "";
    const head = au ? `${endDot(au)} ${D}. ${endDot(TT + ed)}` : `${endDot(TT + ed)} ${D}.`;
    const eds = ED.map((x) => e(x.org ?? `${initials(x.given)} ${x.family}`.trim()));
    const edStr = eds.length ? `${eds.length === 2 ? `${eds[0]} &amp; ${eds[1]}` : eds.length > 2 ? `${eds.slice(0, -1).join(", ")}, &amp; ${eds[eds.length - 1]}` : eds[0]} (${eds.length > 1 ? "Eds." : "Ed."}), ` : "";
    let body = "";
    if (t === "article") body = J(r.container && `<i>${e(r.container)}</i>`, r.volume && `, <i>${e(r.volume)}</i>`, r.issue && `(${e(r.issue)})`, r.pages && `, ${e(r.pages)}`, r.container && ".");
    else if (t === "chapter" || t === "conference") body = J("In ", edStr, r.container && `<i>${e(r.container)}</i>`, r.pages && ` (pp. ${e(r.pages)})`, ".", r.publisher && ` ${endDot(e(r.publisher))}`);
    else if (t === "web") body = site ? `${site}.` : "";
    else if (t !== "thesis") body = r.publisher && r.publisher !== orgA ? endDot(e(r.publisher)) : "";
    const ref = J(head, body && ` ${body}`, L && ` ${L}`);
    const s = fam.length <= 1 ? fam[0] || `<i>${T}</i>` : fam.length === 2 ? `${fam[0]} &amp; ${fam[1]}` : `${fam[0]} et al.`;
    return { ref, cites: [`(${s}, ${yr})`, `${s.replace(" &amp; ", " and ")} (${yr})`] };
  }

  if (style === "mla") {
    const p0 = A[0];
    const nm = !p0 ? "" : p0.org ? e(p0.org) : A.length === 1 ? e(`${p0.family}, ${p0.given}`.replace(/, $/, "")) : A.length === 2 ? `${e(`${p0.family}, ${p0.given}`)}, and ${e(A[1].org ?? `${A[1].given} ${A[1].family}`.trim())}` : `${e(`${p0.family}, ${p0.given}`)}, et al`;
    const au = nm && !(orgA && orgA === r.container) ? `${endDot(nm)} ` : "";
    const q = (x: string) => `“${endDot(x)}”`;
    const eds = ED.map((x) => e(x.org ?? `${x.given} ${x.family}`.trim()));
    const edBy = eds.length ? `edited by ${and(eds, "and", false)}, ` : "";
    const y = r.year ? e(r.year) : "";
    let ref: string;
    if (t === "article") ref = J(au, q(T), r.container && ` <i>${e(r.container)}</i>`, r.volume && `, vol. ${e(r.volume)}`, r.issue && `, no. ${e(r.issue)}`, y && `, ${y}`, r.pages && `, pp. ${e(r.pages)}`, L && `, ${L}`, ".");
    else if (t === "book" || t === "report" || t === "misc") ref = J(au, `<i>${endDot(T)}</i>`, r.edition && ` ${e(ordinal(r.edition))} ed.,`, r.publisher && ` ${e(r.publisher)},`, y && ` ${y}`, ".", r.doi && ` ${L}.`);
    else if (t === "chapter" || t === "conference") ref = J(au, q(T), r.container && ` <i>${e(r.container)}</i>,`, edBy && ` ${edBy}`, r.publisher && ` ${e(r.publisher)},`, y && ` ${y}`, r.pages && `, pp. ${e(r.pages)}`, ".", r.doi && ` ${L}.`);
    else if (t === "web") ref = J(au, q(T), r.container && ` <i>${e(r.container)}</i>,`, d && ` ${d}`, m >= 0 && ` ${MLA_MONTHS[m]}`, y && ` ${y}`, r.url && `, ${e(r.url.replace(/^https?:\/\//, ""))}`, ".", r.accessed && ` Accessed ${e(r.accessed)}.`);
    else ref = J(au, `<i>${endDot(T)}</i>`, y && ` ${y}.`, r.publisher && ` ${e(r.publisher)},`, master(r) ? " MA thesis." : " PhD dissertation.");
    ref = ref.replace(/,\s*\./g, ".").replace(/,,/g, ",").replace(/” ,/g, "”");
    const s = fam.length <= 1 ? fam[0] || `<i>${T}</i>` : fam.length === 2 ? `${fam[0]} and ${fam[1]}` : `${fam[0]} et al.`;
    const pg = r.pages.split("–")[0];
    return { ref, cites: [`(${s}${pg ? ` ${e(pg)}` : ""})`, `${s}${pg ? ` … (${e(pg)})` : ""}`] };
  }

  if (style === "chicago") {
    const nm = A.slice(0, 10).map((a, i) => e(a.org ?? (i === 0 ? `${a.family}, ${a.given}`.replace(/, $/, "") : `${a.given} ${a.family}`.trim())));
    const au = nm.length > 2 ? `${nm.slice(0, -1).join(", ")}, and ${nm[nm.length - 1]}` : nm.length === 2 ? `${nm[0]}, and ${nm[1]}` : (nm[0] ?? "") + (A.length > 10 ? ", et al" : "");
    const q = (x: string) => `“${endDot(x)}”`;
    const eds = and(
      ED.map((x) => e(x.org ?? `${x.given} ${x.family}`.trim())),
      "and",
      false,
    );
    const head = J(au && `${endDot(au)} `, yr, ". ");
    let ref: string;
    if (t === "article") ref = J(head, q(T), r.container && ` <i>${e(r.container)}</i>`, r.volume && ` ${e(r.volume)}`, r.issue && ` (${e(r.issue)})`, r.pages && `: ${e(r.pages)}`, ".", L && ` ${L}.`);
    else if (t === "book" || t === "report" || t === "misc") ref = J(head, `<i>${endDot(T)}</i>`, r.edition && ` ${e(ordinal(r.edition))} ed.`, r.number && ` Report ${e(r.number)}.`, r.publisher && ` ${endDot(e(r.publisher))}`, L && ` ${L}.`);
    else if (t === "chapter" || t === "conference") ref = J(head, q(T), " In ", r.container && `<i>${e(r.container)}</i>`, eds && `, edited by ${eds}`, r.pages && `, ${e(r.pages)}`, ".", r.publisher && ` ${endDot(e(r.publisher))}`, L && ` ${L}.`);
    else if (t === "web") ref = J(head, q(T), site && ` ${site}.`, m >= 0 && ` ${MONTHS[m]}${d ? ` ${d}` : ""}.`, L && ` ${L}.`);
    else ref = J(head, q(T), master(r) ? " Master’s thesis" : " PhD diss.", r.publisher && `, ${e(r.publisher)}`, ".", L && ` ${L}.`);
    const s = fam.length <= 3 ? and(fam, "and", fam.length > 2) || `<i>${T}</i>` : `${fam[0]} et al.`;
    return { ref, cites: [`(${s} ${yr})`, `${s} (${yr})`] };
  }

  if (style === "harvard") {
    const nm = A.map((a) => e(a.org ?? `${a.family}, ${initials(a.given, true, false)}`.replace(/, $/, "")));
    const au = nm.length >= 4 ? `${nm[0]} et al.` : nm.length <= 1 ? (nm[0] ?? "") : `${nm.slice(0, -1).join(", ")} and ${nm[nm.length - 1]}`;
    const eds = ED.map((x) => e(x.org ?? `${x.family}, ${initials(x.given, true, false)}`.replace(/, $/, "")));
    const edStr = eds.length ? `${eds.length > 1 ? `${eds.slice(0, -1).join(", ")} and ${eds[eds.length - 1]}` : eds[0]} (${eds.length > 1 ? "eds" : "ed."}) ` : "";
    const head = J(au && `${au} `, `(${yr}) `);
    const avail = L ? ` Available at: ${L}${t === "web" && r.accessed ? ` (Accessed: ${e(r.accessed)}).` : "."}` : "";
    let ref: string;
    if (t === "article") ref = J(head, `‘${T}’`, r.container && `, <i>${e(r.container)}</i>`, r.volume && `, ${e(r.volume)}`, r.issue && `(${e(r.issue)})`, r.pages && `, pp. ${e(r.pages)}`, ".", avail);
    else if (t === "book" || t === "report" || t === "misc") ref = J(head, `<i>${endDot(T)}</i>`, r.edition && ` ${e(ordinal(r.edition))} edn.`, r.publisher && ` ${endDot(e(r.publisher))}`, avail);
    else if (t === "chapter" || t === "conference") ref = J(head, `‘${T}’, `, t === "chapter" && edStr && `in ${edStr}`, r.container && `<i>${endDot(e(r.container))}</i>`, r.publisher && ` ${e(r.publisher)}`, r.pages && `${r.publisher ? "," : ""} pp. ${e(r.pages)}`, (r.publisher || r.pages) && ".", avail);
    else if (t === "web") ref = J(head, `<i>${endDot(T)}</i>`, avail);
    else ref = J(head, `<i>${endDot(T)}</i>`, master(r) ? " Master’s thesis." : " PhD thesis.", r.publisher && ` ${endDot(e(r.publisher))}`, avail);
    const s = fam.length >= 4 ? `${fam[0]} et al.` : fam.length <= 1 ? fam[0] || `<i>${T}</i>` : `${fam.slice(0, -1).join(", ")} and ${fam[fam.length - 1]}`;
    return { ref, cites: [`(${s}, ${yr})`, `${s} (${yr})`] };
  }

  if (style === "ieee") {
    const nm = A.map((a) => e(a.org ?? `${initials(a.given)} ${a.family}`.trim()));
    const au = nm.length > 6 ? `${nm[0]} <i>et al.</i>` : and(nm, "and", nm.length > 2);
    const eds = ED.map((x) => e(x.org ?? `${initials(x.given)} ${x.family}`.trim()));
    const q = `“${T},”`;
    const pre = au ? `${au}, ` : "";
    const doi = r.doi ? `, doi: ${e(normDoi(r.doi))}.` : ".";
    let ref: string;
    if (t === "article") ref = J(pre, q, r.container && ` <i>${e(r.container)}</i>,`, r.volume && ` vol. ${e(r.volume)},`, r.issue && ` no. ${e(r.issue)},`, r.pages && ` pp. ${e(r.pages)},`, ` ${yr}`, doi);
    else if (t === "book") ref = J(pre, `<i>${T}</i>, `, r.edition && `${e(ordinal(r.edition))} ed. `, r.publisher && `${e(r.publisher)}, `, yr, doi);
    else if (t === "chapter" || t === "conference") ref = J(pre, q, " in ", r.container && `<i>${e(r.container)}</i>`, eds.length && `, ${and(eds, "and", eds.length > 2)}, ${eds.length > 1 ? "Eds" : "Ed"}.`, r.publisher && ` ${e(r.publisher)},`, ` ${yr}`, r.pages && `, pp. ${e(r.pages)}`, doi);
    else if (t === "web") ref = J(pre, q, site && ` ${site}.`, r.accessed && ` Accessed: ${e(r.accessed)}.`, L && ` [Online]. Available: ${L}`);
    else if (t === "thesis") ref = J(pre, q, master(r) ? " M.S. thesis" : " Ph.D. dissertation", r.publisher && `, ${e(r.publisher)}`, `, ${yr}.`, L && ` [Online]. Available: ${L}`);
    else ref = J(pre, q, r.publisher && ` ${e(r.publisher)},`, r.number && ` Rep. ${e(r.number)},`, ` ${yr}.`, L && ` [Online]. Available: ${L}`);
    const s = A.length ? (fam.length === 1 ? fam[0] : fam.length === 2 ? `${fam[0]} and ${fam[1]}` : `${fam[0]} <i>et al.</i>`) : "";
    return { ref: `[${n}] ${ref}`, cites: [`[${n}]`, `${s ? `${s} ` : ""}[${n}]`] };
  }

  /* Vancouver */
  const nm = A.map((a) => e(a.org ?? `${a.family} ${initials(a.given, false)}`.trim()));
  const au = nm.length > 6 ? `${nm.slice(0, 6).join(", ")}, et al` : nm.join(", ");
  const eds = ED.map((x) => e(x.org ?? `${x.family} ${initials(x.given, false)}`.trim()));
  const pg = r.pages.replace("–", "-");
  const head = J(au && `${endDot(au)} `, endDot(T));
  let ref: string;
  if (t === "article") ref = J(head, r.container && ` ${endDot(e(r.container))}`, ` ${yr}`, r.volume && `;${e(r.volume)}`, r.issue && `(${e(r.issue)})`, pg && `:${e(pg)}`, ".", r.doi && ` doi:${e(normDoi(r.doi))}`);
  else if (t === "book") ref = J(head, r.edition && ` ${e(ordinal(r.edition))} ed.`, r.publisher && ` ${e(r.publisher)};`, ` ${yr}.`);
  else if (t === "chapter" || t === "conference") ref = J(head, " In: ", eds.length && `${eds.join(", ")}, ${eds.length > 1 ? "editors" : "editor"}. `, r.container && `${endDot(e(r.container))} `, r.publisher && `${e(r.publisher)}; `, `${yr}.`, pg && ` p. ${e(pg)}.`);
  else if (t === "web") ref = J(au && `${endDot(au)} `, T, " [Internet].", site && ` ${site};`, ` ${yr}`, r.accessed && ` [cited ${e(r.accessed)}]`, ".", L && ` Available from: ${L}`);
  else if (t === "thesis") ref = J(au && `${endDot(au)} `, T, ` [${master(r) ? "master’s thesis" : "dissertation"}].`, r.publisher && ` ${e(r.publisher)};`, ` ${yr}.`);
  else ref = J(au && `${endDot(au)} `, T, L ? " [Internet]." : ".", r.publisher && ` ${e(r.publisher)};`, ` ${yr}.`, L && ` Available from: ${L}`);
  const s = A.length ? (fam.length === 1 ? fam[0] : fam.length === 2 ? `${fam[0]} and ${fam[1]}` : `${fam[0]} et al.`) : "";
  return { ref: `${n}. ${ref}`, cites: [`(${n})`, `${s ? `${s} ` : ""}(${n})`] };
}

/** The list in the order the style wants: A to Z by author for author styles, as added for numbered ones. */
export function ordered<T extends Ref>(list: T[], style: Style): { ref: T; index: number }[] {
  const all = list.map((ref, index) => ({ ref, index }));
  if (NUMBERED.has(style)) return all;
  const key = (r: Ref) => ascii(leadName(r)).toLowerCase();
  return all.sort((a, b) => key(a.ref).localeCompare(key(b.ref)) || a.ref.year.localeCompare(b.ref.year) || a.index - b.index);
}

/** HTML to plain text: drops the <i> tags and decodes the escapes. */
export const htmlText = (h: string) =>
  h
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
