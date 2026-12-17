/** Batch rename: new names from a pattern, and the date a photo was taken from inside it. */

export interface RenameFile {
  name: string;
  size: number;
  /** When the file was last changed. */
  changed: Date;
  /** When the photo was taken, from its EXIF data. */
  taken: Date | null;
  /** Its place in the order the files were added. */
  index: number;
}

export type Order = "added" | "name" | "date" | "size";
export type DateStyle = "ymd" | "dmy" | "compact";
export type Capitals = "keep" | "lower" | "upper" | "title";
export type Spaces = "keep" | "-" | "_";

export interface RenameOptions {
  pattern: string;
  order: Order;
  start: number;
  digits: number;
  dateStyle: DateStyle;
  /** Use the date taken when a file has one, or always the date changed. */
  useTaken: boolean;
  find: string;
  replace: string;
  capitals: Capitals;
  spaces: Spaces;
  lowerExt: boolean;
}

export const DEFAULT_RENAME: RenameOptions = {
  pattern: "[Name]",
  order: "added",
  start: 1,
  digits: 2,
  dateStyle: "ymd",
  useTaken: true,
  find: "",
  replace: "",
  capitals: "keep",
  spaces: "keep",
  lowerExt: true,
};

export const TAGS = ["[Name]", "[Number]", "[Date]", "[Time]"] as const;

export type RenameNote = "cleaned" | "no-date" | "same";

export interface Renamed {
  file: RenameFile;
  name: string;
  notes: RenameNote[];
  /** For "same": the number added to keep the name unique. */
  copy?: number;
}

const pad = (n: number, d: number) => String(n).padStart(d, "0");
// Characters Windows doesn't allow in file names, and control characters.
const BAD = /[\\/:*?"<>|\x00-\x1f]/g;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/** "photo.JPG" → ["photo", ".JPG"]. A name that is only an extension, like ".env", has no extension. */
export function splitExt(name: string): [string, string] {
  const m = /^(.+?)(\.[A-Za-z0-9]{1,8})?$/.exec(name);
  return m ? [m[1], m[2] ?? ""] : [name, ""];
}

export function formatDate(d: Date, style: DateStyle) {
  const y = d.getFullYear();
  const m = pad(d.getMonth() + 1, 2);
  const day = pad(d.getDate(), 2);
  return style === "dmy" ? `${day}-${m}-${y}` : style === "compact" ? `${y}${m}${day}` : `${y}-${m}-${day}`;
}

const formatTime = (d: Date) => `${pad(d.getHours(), 2)}.${pad(d.getMinutes(), 2)}.${pad(d.getSeconds(), 2)}`;

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s\-_.(])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

const sorter = (o: RenameOptions, when: (f: RenameFile) => Date) => (a: RenameFile, b: RenameFile) => {
  if (o.order === "name") return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }) || a.index - b.index;
  if (o.order === "date") return when(a).getTime() - when(b).getTime() || a.index - b.index;
  if (o.order === "size") return a.size - b.size || a.index - b.index;
  return a.index - b.index;
};

/** The new name of every file, in the chosen order. Names that would clash get " (2)", " (3)" and so on. */
export function planRenames(files: RenameFile[], o: RenameOptions): Renamed[] {
  const when = (f: RenameFile) => (o.useTaken && f.taken) || f.changed;
  const list = files.slice().sort(sorter(o, when));
  const digits = Math.max(o.digits, String(o.start + list.length - 1).length);
  const usesDate = /\[(date|time)\]/i.test(o.pattern);
  const seen = new Set<string>();
  return list.map((file, k) => {
    const [base, ext] = splitExt(file.name);
    const d = when(file);
    const notes: RenameNote[] = [];
    let n = o.pattern
      .replace(/\[name\]/gi, base)
      .replace(/\[number\]/gi, pad(o.start + k, digits))
      .replace(/\[date\]/gi, formatDate(d, o.dateStyle))
      .replace(/\[time\]/gi, formatTime(d));
    if (o.find) n = n.split(o.find).join(o.replace);
    if (o.capitals === "lower") n = n.toLowerCase();
    else if (o.capitals === "upper") n = n.toUpperCase();
    else if (o.capitals === "title") n = titleCase(n);
    if (o.spaces !== "keep") n = n.trim().replace(/\s+/g, o.spaces);
    const clean = n.replace(BAD, "").replace(/[. ]+$/, "").trim();
    if (clean !== n.trim()) notes.push("cleaned");
    n = clean || "file";
    if (RESERVED.test(n)) n = `${n}_`;
    if (usesDate && o.useTaken && !file.taken) notes.push("no-date");
    const e = o.lowerExt ? ext.toLowerCase() : ext;
    let name = n + e;
    let copy: number | undefined;
    if (seen.has(name.toLowerCase())) {
      copy = 2;
      while (seen.has(`${n} (${copy})${e}`.toLowerCase())) copy++;
      name = `${n} (${copy})${e}`;
      notes.push("same");
    }
    seen.add(name.toLowerCase());
    return { file, name, notes, copy };
  });
}

/**
 * A script that renames the files where they are. A file whose new name another file still has
 * (as when two names swap), or that only changes capitals, goes through a temporary name first.
 */
export function renameScript(plan: Renamed[], os: "windows" | "mac"): string {
  const moves = plan.filter((p) => p.name !== p.file.name);
  const old = new Set(plan.map((p) => p.file.name.toLowerCase()));
  const via = moves.map((p, i) => (old.has(p.name.toLowerCase()) ? `localtab-rename-${i + 1}.tmp` : ""));
  const ps = (s: string) => `'${s.replace(/'/g, "''")}'`;
  const sh = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
  const files = `${moves.length} ${moves.length === 1 ? "file" : "files"}`;
  if (os === "windows")
    return [
      `# Renames ${files} in the folder this script is in. Made with LocalTab.`,
      "# Right-click this file and choose Run with PowerShell.",
      "$ErrorActionPreference = 'Stop'",
      "Set-Location -LiteralPath $PSScriptRoot",
      ...moves.map((p, i) => `Rename-Item -LiteralPath ${ps(p.file.name)} -NewName ${ps(via[i] || p.name)}`),
      ...moves.flatMap((p, i) => (via[i] ? [`Rename-Item -LiteralPath ${ps(via[i])} -NewName ${ps(p.name)}`] : [])),
      `Write-Host 'Renamed ${files}.'`,
      "",
    ].join("\r\n");
  return [
    "#!/bin/sh",
    `# Renames ${files} in the folder this script is in. Made with LocalTab.`,
    "# In Terminal, type sh and a space, drag this file into the window, and press Return.",
    "set -e",
    'cd "$(dirname "$0")"',
    ...moves.map((p, i) => `mv -n -- ${sh(p.file.name)} ${sh(via[i] || p.name)}`),
    ...moves.flatMap((p, i) => (via[i] ? [`mv -n -- ${sh(via[i])} ${sh(p.name)}`] : [])),
    `echo 'Renamed ${files}.'`,
    "",
  ].join("\n");
}

/* ---------- EXIF: the date a photo was taken ---------- */

const EXIF_DATE = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/;

function parseExifDate(s: string): Date | null {
  const m = EXIF_DATE.exec(s);
  if (!m || m[1] === "0000") return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Reads DateTimeOriginal (or DateTime) from a TIFF block, as found inside JPEG, HEIC and TIFF files. */
function tiffDate(b: Uint8Array, base: number): Date | null {
  if (base + 8 > b.length) return null;
  const le = b[base] === 0x49;
  const u16 = (i: number) => (le ? b[base + i] | (b[base + i + 1] << 8) : (b[base + i] << 8) | b[base + i + 1]);
  const u32 = (i: number) => (le ? (b[base + i] | (b[base + i + 1] << 8) | (b[base + i + 2] << 16)) + b[base + i + 3] * 0x1000000 : b[base + i] * 0x1000000 + ((b[base + i + 1] << 16) | (b[base + i + 2] << 8) | b[base + i + 3]));
  const ascii = (off: number, len: number) => {
    let s = "";
    for (let i = 0; i < len && base + off + i < b.length; i++) s += String.fromCharCode(b[base + off + i]);
    return s;
  };
  const read = (ifd: number) => {
    const out = new Map<number, number>();
    if (base + ifd + 2 > b.length) return out;
    const n = u16(ifd);
    for (let k = 0; k < n && k < 512; k++) {
      const e = ifd + 2 + k * 12;
      if (base + e + 12 > b.length) break;
      out.set(u16(e), u32(e + 8));
    }
    return out;
  };
  const ifd0 = read(u32(4));
  const exif = ifd0.has(0x8769) ? read(ifd0.get(0x8769)!) : new Map<number, number>();
  for (const [tags, tag] of [
    [exif, 0x9003],
    [exif, 0x9004],
    [ifd0, 0x0132],
  ] as const) {
    const off = tags.get(tag);
    if (off != null) {
      const d = parseExifDate(ascii(off, 19));
      if (d) return d;
    }
  }
  return null;
}

/** The date a photo was taken, from the first part of the file (128 KB is plenty). */
export function takenDate(b: Uint8Array): Date | null {
  // JPEG: find the APP1 Exif segment.
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 4 < b.length && b[i] === 0xff) {
      const marker = b[i + 1];
      const len = (b[i + 2] << 8) | b[i + 3];
      if (marker === 0xe1 && String.fromCharCode(...b.subarray(i + 4, i + 8)) === "Exif") return tiffDate(b, i + 10);
      if (marker === 0xda) break;
      i += 2 + len;
    }
    return null;
  }
  // TIFF and camera raw files start with the TIFF block itself.
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 0x2a)) return tiffDate(b, 0);
  // HEIC and others keep a TIFF block somewhere inside: look for its header after "Exif\0\0".
  for (let i = 0; i + 10 < b.length; i++) {
    if (b[i] === 0x45 && b[i + 1] === 0x78 && b[i + 2] === 0x69 && b[i + 3] === 0x66 && b[i + 4] === 0 && b[i + 5] === 0) {
      const d = tiffDate(b, i + 6);
      if (d) return d;
    }
  }
  return null;
}
