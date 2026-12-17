/** The Citation generator's list, kept in this browser so it's there next time. */
import { isSame, type Ref } from "./refs";

export const LIST_KEY = "localtab:citations";
export const STYLE_KEY = "localtab:citation-style";

export function loadList(): Ref[] {
  try {
    const v = JSON.parse(localStorage.getItem(LIST_KEY) ?? "[]");
    return Array.isArray(v) ? (v as Ref[]).filter((r) => r && typeof r.title === "string").map((r) => ({ ...r, authors: r.authors ?? [], editors: r.editors ?? [], extra: r.extra ?? {} })) : [];
  } catch {
    return [];
  }
}

export function saveList(list: Ref[]) {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(list));
  } catch {
    /* storage full or blocked: the list still works until the page closes */
  }
}

/** Adds references that aren't in the list yet (same DOI, or same title and year). Returns the new list and how many were added. */
export function mergeInto(list: Ref[], more: Ref[]): { list: Ref[]; added: number } {
  const out = [...list];
  let added = 0;
  for (const r of more) {
    if (!r.title || out.some((x) => isSame(x, r))) continue;
    out.push(r);
    added++;
  }
  return { list: out, added };
}

/** Strips what the converter adds when reading a file, keeping only the reference. */
export function plainRef(r: Ref & { srcType?: string; empty?: number; known?: boolean }): Ref {
  const ref: Ref & { srcType?: string; empty?: number; known?: boolean } = { ...r };
  delete ref.srcType;
  delete ref.empty;
  delete ref.known;
  return ref;
}
