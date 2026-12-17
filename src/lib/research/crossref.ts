/**
 * DOI lookup for the Citation generator. Only the DOI is sent, to Crossref's public API
 * (api.crossref.org), which holds the details of most journal papers, books and conference papers.
 */
import { blankRef, normDoi, type Name, type Ref, type RefType } from "./refs";

export const CROSSREF = "https://api.crossref.org";

const TYPES: Record<string, RefType> = {
  "journal-article": "article",
  "book-chapter": "chapter",
  "book-section": "chapter",
  "book-part": "chapter",
  "reference-entry": "chapter",
  "proceedings-article": "conference",
  book: "book",
  monograph: "book",
  "edited-book": "book",
  "reference-book": "book",
  dissertation: "thesis",
  report: "report",
  "report-component": "report",
  "posted-content": "misc",
  dataset: "misc",
};

interface CrName {
  given?: string;
  family?: string;
  name?: string;
}
export interface CrossrefWork {
  type?: string;
  title?: string[];
  subtitle?: string[];
  "container-title"?: string[];
  author?: CrName[];
  editor?: CrName[];
  issued?: { "date-parts"?: (number | null)[][] };
  volume?: string;
  issue?: string;
  page?: string;
  DOI?: string;
  URL?: string;
  publisher?: string;
  "edition-number"?: string;
  ISBN?: string[];
  ISSN?: string[];
  institution?: { name?: string }[];
}

/** Crossref titles can hold tags like <i> and <sub>, and stray spaces. */
const clean = (s: string | undefined) =>
  String(s ?? "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
const names = (list: CrName[] | undefined): Name[] => (list ?? []).map((a) => (a.family ? { family: clean(a.family), given: clean(a.given) } : { org: clean(a.name ?? a.given) })).filter((a) => a.org || a.family);

/** Crossref's record as a reference. */
export function fromCrossref(w: CrossrefWork): Ref {
  const type = TYPES[w.type ?? ""] ?? "misc";
  const title = clean(w.title?.[0]);
  const sub = clean(w.subtitle?.[0]);
  const date = w.issued?.["date-parts"]?.[0] ?? [];
  const r: Ref = {
    ...blankRef(type),
    authors: names(w.author),
    editors: names(w.editor),
    title: sub && !title.includes(sub) ? `${title}: ${sub}` : title,
    container: clean(w["container-title"]?.[0]),
    year: date[0] ? String(date[0]) : "",
    volume: clean(w.volume),
    issue: clean(w.issue),
    pages: clean(w.page),
    doi: normDoi(w.DOI),
    publisher: clean(type === "thesis" ? (w.institution?.[0]?.name ?? w.publisher) : w.publisher),
    edition: clean(w["edition-number"]),
    degree: type === "thesis" ? "PhD" : "",
  };
  if (w.ISBN?.[0]) r.extra.isbn = w.ISBN[0];
  return r;
}

export type LookupResult = { ok: true; ref: Ref } | { ok: false; reason: "notfound" | "offline" | "busy" | "error" };

/** Asks Crossref for one DOI. Gives up after 12 seconds. */
export async function lookupDoi(doi: string, signal?: AbortSignal): Promise<LookupResult> {
  const d = normDoi(doi);
  const ctl = new AbortController();
  const stop = () => ctl.abort();
  signal?.addEventListener("abort", stop);
  const timer = setTimeout(stop, 12_000);
  try {
    const res = await fetch(`${CROSSREF}/works/${encodeURIComponent(d)}`, { signal: ctl.signal, headers: { Accept: "application/json" }, credentials: "omit", referrerPolicy: "no-referrer" });
    if (res.status === 404) return { ok: false, reason: "notfound" };
    if (res.status === 429 || res.status >= 500) return { ok: false, reason: "busy" };
    if (!res.ok) return { ok: false, reason: "error" };
    const body = (await res.json()) as { message?: CrossrefWork };
    if (!body.message) return { ok: false, reason: "error" };
    return { ok: true, ref: fromCrossref(body.message) };
  } catch {
    if (signal?.aborted) return { ok: false, reason: "error" };
    return { ok: false, reason: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "busy" };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}
