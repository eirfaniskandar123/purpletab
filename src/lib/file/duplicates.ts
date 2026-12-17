/**
 * Duplicate finder: exact copies by their contents, and photos that look the same at another size.
 *
 * Only files that share their size with another file can be exact copies, so only those are read.
 * Look-alike photos are matched by a difference hash: the picture shrunk to 9 × 8 grey pixels, one
 * bit for each pair of neighbours (is the left one brighter?). Resizing, recompressing and small
 * edits change only a few of the 64 bits.
 */

export interface DupFile {
  id: number;
  name: string;
  /** The folder it was in, when a folder was dropped. */
  path: string;
  size: number;
  changed: Date;
  /** A digest of the whole file, for files that share their size with another. */
  hash?: string;
  /** The picture fingerprint (8 bytes), for photos. */
  print?: Uint8Array;
  width?: number;
  height?: number;
}

export type DupKind = "exact" | "look";
export interface DupGroup {
  kind: DupKind;
  files: DupFile[];
}

export type KeepRule = "oldest" | "newest" | "shortest";

/** Pictures this close (bits out of 64) count as the same photo. */
export const LOOK_DISTANCE = 6;

/** The ids of files that share their size with another file: only these can be exact copies. */
export function sameSize(files: DupFile[]): Set<number> {
  const by = new Map<number, number>();
  for (const f of files) by.set(f.size, (by.get(f.size) ?? 0) + 1);
  return new Set(files.filter((f) => f.size > 0 && by.get(f.size)! > 1).map((f) => f.id));
}

export function hamming(a: Uint8Array, b: Uint8Array) {
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let x = a[i] ^ b[i];
    while (x) {
      d += x & 1;
      x >>= 1;
    }
  }
  return d;
}

/** The fingerprint of a 9 × 8 picture, given as RGBA bytes (288 of them). */
export function printOf(rgba: ArrayLike<number>): Uint8Array {
  const grey = (i: number) => rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114;
  const out = new Uint8Array(8);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (grey(y * 9 + x) > grey(y * 9 + x + 1)) out[y] |= 1 << x;
  return out;
}

/** A plain picture (one colour, or a smooth fade) has almost no fingerprint, so it would match any other. */
const tooPlain = (p: Uint8Array) => {
  let bits = 0;
  for (const x of p) for (let v = x; v; v >>= 1) bits += v & 1;
  return bits < 4 || bits > 60;
};

const sameShape = (a: DupFile, b: DupFile) => {
  if (!a.width || !a.height || !b.width || !b.height) return true;
  const ra = a.width / a.height;
  const rb = b.width / b.height;
  return Math.abs(ra - rb) / Math.max(ra, rb) < 0.04;
};

/** Groups of exact copies and, if asked, of look-alike photos. Largest groups first. */
export function groupDuplicates(files: DupFile[], lookAlike: boolean, distance = LOOK_DISTANCE): DupGroup[] {
  const byHash = new Map<string, DupFile[]>();
  for (const f of files) {
    if (!f.hash) continue;
    const key = `${f.size}:${f.hash}`;
    byHash.set(key, [...(byHash.get(key) ?? []), f]);
  }
  // Each distinct content once: a lone file, or the first of a set of copies.
  const copiesOf = new Map<DupFile, DupFile[]>();
  const seen = new Set<DupFile>();
  for (const f of files) {
    if (seen.has(f)) continue;
    const set = f.hash ? byHash.get(`${f.size}:${f.hash}`)! : [f];
    set.forEach((x) => seen.add(x));
    copiesOf.set(set[0], set);
  }
  const groups: DupGroup[] = [];
  const inLook = new Set<DupFile>();
  if (lookAlike) {
    const pics = [...copiesOf.keys()].filter((f) => f.print && !tooPlain(f.print));
    // Join pictures that are close, and pictures close to those.
    const parent = new Map(pics.map((p) => [p, p]));
    const root = (p: DupFile): DupFile => (parent.get(p) === p ? p : root(parent.get(p)!));
    for (let i = 0; i < pics.length; i++)
      for (let j = i + 1; j < pics.length; j++)
        if (sameShape(pics[i], pics[j]) && hamming(pics[i].print!, pics[j].print!) <= distance) parent.set(root(pics[j]), root(pics[i]));
    const sets = new Map<DupFile, DupFile[]>();
    for (const p of pics) sets.set(root(p), [...(sets.get(root(p)) ?? []), p]);
    for (const set of sets.values()) {
      if (set.length < 2) continue;
      const all = set.flatMap((p) => copiesOf.get(p)!);
      all.forEach((f) => inLook.add(f));
      groups.push({ kind: "look", files: all });
    }
  }
  for (const set of copiesOf.values()) if (set.length > 1 && !inLook.has(set[0])) groups.push({ kind: "exact", files: set });
  const waste = (g: DupGroup) => g.files.reduce((a, f) => a + f.size, 0) - Math.max(...g.files.map((f) => f.size));
  return groups.sort((a, b) => waste(b) - waste(a));
}

/** Which file of a group to keep. Of look-alike photos, the biggest picture, as it has the most detail. */
export function keeperOf(g: DupGroup, rule: KeepRule): DupFile {
  const pick = (better: (a: DupFile, b: DupFile) => number) => g.files.reduce((best, f) => (better(f, best) < 0 ? f : best));
  if (g.kind === "look") return pick((a, b) => (b.width ?? 0) * (b.height ?? 0) - (a.width ?? 0) * (a.height ?? 0) || b.size - a.size || a.changed.getTime() - b.changed.getTime());
  if (rule === "newest") return pick((a, b) => b.changed.getTime() - a.changed.getTime());
  if (rule === "shortest") return pick((a, b) => a.name.length - b.name.length || a.path.length - b.path.length);
  return pick((a, b) => a.changed.getTime() - b.changed.getTime());
}

const CHUNK = 8 * 1024 * 1024;
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

/**
 * A SHA-256 digest of the whole file, read 8 MB at a time so a large video doesn't fill the memory:
 * the digest of each piece, then one digest of those.
 */
export async function contentHash(file: Blob, onBytes?: (n: number) => void): Promise<string> {
  const parts: Uint8Array[] = [];
  for (let at = 0; at < file.size; at += CHUNK) {
    const piece = await file.slice(at, at + CHUNK).arrayBuffer();
    parts.push(new Uint8Array(await crypto.subtle.digest("SHA-256", piece)));
    onBytes?.(piece.byteLength);
  }
  const joined = new Uint8Array(parts.length * 32);
  parts.forEach((p, i) => joined.set(p, i * 32));
  return hex(await crypto.subtle.digest("SHA-256", joined));
}

const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** A line per extra copy, for a CSV: folder, name, size, date changed, and the file it copies. */
export function extrasCsv(groups: DupGroup[], keep: (g: DupGroup) => DupFile): string {
  const q = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const where = (f: DupFile) => (f.path ? `${f.path}/${f.name}` : f.name);
  const rows = [["Folder", "Name", "Size (bytes)", "Changed", "Kind", "Same as"]];
  for (const g of groups) {
    const k = keep(g);
    for (const f of g.files) if (f !== k) rows.push([f.path, f.name, String(f.size), localDay(f.changed), g.kind === "exact" ? "Exact copy" : "Looks alike", where(k)]);
  }
  return rows.map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
}
