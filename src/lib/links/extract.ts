import { CLEAN_DEFAULTS, cleanUrl, findLinks } from "./clean";

export type Sort = "found" | "az" | "site";

export interface ExtractOptions {
  dedupe: boolean;
  /** Clean tracking first, so links that differ only by tracking count once. */
  clean: boolean;
  emails: boolean;
  /** Keep only links to this site and its subdomains, like "example.com". */
  only: string;
  sort: Sort;
}

export const EXTRACT_DEFAULTS: ExtractOptions = { dedupe: true, clean: false, emails: false, only: "", sort: "found" };

export interface Extracted {
  url: string;
  /** "example.com", or "Email" for addresses. */
  site: string;
  /** How many times it was in the text. */
  count: number;
}

const EMAIL = /(?<![\w.+-])[\w.+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?![\w-])/gi;

export const siteOf = (url: string) => {
  if (url.startsWith("mailto:")) return "Email";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

/** Every link (and email address, if asked) in a text or an HTML page. */
export function extractLinks(text: string, o: ExtractOptions = EXTRACT_DEFAULTS): { links: Extracted[]; total: number } {
  const found: string[] = [];
  const at: number[] = [];
  const all = findLinks(text);
  for (const f of all) {
    found.push(o.clean ? (cleanUrl(f.url, CLEAN_DEFAULTS)?.to ?? f.url) : f.url);
    at.push(f.index);
  }
  if (o.emails) {
    for (const m of text.matchAll(EMAIL)) {
      // Skip the user@ part of links like https://user@example.com.
      if (all.some((f) => m.index! >= f.index && m.index! < f.index + f.text.length)) continue;
      found.push(`mailto:${m[0].toLowerCase()}`);
      at.push(m.index!);
    }
  }
  let order = found.map((url, i) => ({ url, i, at: at[i] })).sort((a, b) => a.at - b.at);
  const only = o.only.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  if (only) order = order.filter(({ url }) => {
    const s = siteOf(url);
    return s === only || s.endsWith(`.${only}`);
  });
  const total = order.length;

  const counts = new Map<string, number>();
  for (const { url } of order) counts.set(url, (counts.get(url) ?? 0) + 1);
  let links: Extracted[] = (o.dedupe ? [...counts.keys()] : order.map((x) => x.url)).map((url) => ({ url, site: siteOf(url), count: o.dedupe ? counts.get(url)! : 1 }));

  const bare = (u: string) => u.replace(/^[a-z]+:(\/\/)?(www\.)?/i, "").toLowerCase();
  if (o.sort === "az") links = [...links].sort((a, b) => bare(a.url).localeCompare(bare(b.url)));
  if (o.sort === "site") links = [...links].sort((a, b) => (a.site === "Email" ? 1 : 0) - (b.site === "Email" ? 1 : 0) || a.site.localeCompare(b.site) || bare(a.url).localeCompare(bare(b.url)));
  return { links, total };
}

/** A CSV of the links: link, site, times found. */
export function linksToCsv(links: Extracted[]) {
  const cell = (s: string | number) => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
  return `${["Link", "Site", "Times found"].join(",")}\r\n${links.map((l) => [l.url, l.site, l.count].map(cell).join(",")).join("\r\n")}\r\n`;
}
