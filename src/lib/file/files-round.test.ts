import { describe, expect, it } from "vitest";
import { contentHash, type DupFile, extrasCsv, groupDuplicates, hamming, keeperOf, printOf, sameSize } from "./duplicates";
import { DEFAULT_RENAME, planRenames, type RenameFile, renameScript, splitExt, takenDate } from "./rename";
import { checkName, fixedName, KINDS, sniff, withArticle } from "./sniff";

const bytes = (...parts: (string | number[])[]) => {
  const out: number[] = [];
  for (const p of parts) {
    if (typeof p === "string") for (const ch of p) out.push(ch.charCodeAt(0) & 255);
    else out.push(...p);
  }
  return new Uint8Array(out);
};

describe("batch rename", () => {
  const f = (name: string, index: number, taken?: string, changed = "2026-12-08T20:00:00"): RenameFile => ({ name, index, size: 1000 + index, taken: taken ? new Date(taken) : null, changed: new Date(changed) });
  const files = [f("IMG_2.JPG", 0, "2026-12-03T10:00:00"), f("IMG_1.JPG", 1, "2026-12-03T09:00:00"), f("Screenshot.png", 2, undefined, "2026-12-04T21:03:11"), f("notes.txt", 3, undefined, "2026-12-01T08:00:00")];

  it("splits the extension off", () => {
    expect(splitExt("photo.JPG")).toEqual(["photo", ".JPG"]);
    expect(splitExt("archive.tar.gz")).toEqual(["archive.tar", ".gz"]);
    expect(splitExt(".env")).toEqual([".env", ""]);
    expect(splitExt("README")).toEqual(["README", ""]);
  });

  it("numbers and dates files in the order they were taken", () => {
    const plan = planRenames(files, { ...DEFAULT_RENAME, pattern: "Trip [Date] [Number]", order: "date" });
    expect(plan.map((p) => p.name)).toEqual(["Trip 2026-12-01 01.txt", "Trip 2026-12-03 02.jpg", "Trip 2026-12-03 03.jpg", "Trip 2026-12-04 04.png"]);
    expect(plan[1].file.name).toBe("IMG_1.JPG");
    // Files without a date taken say so, and use the date they were changed.
    expect(plan[0].notes).toContain("no-date");
  });

  it("finds and replaces, sets capitals and spaces, and keeps the extension's case if asked", () => {
    const plan = planRenames([f("My Holiday Photo.JPG", 0)], { ...DEFAULT_RENAME, find: "Holiday", replace: "Trip", capitals: "lower", spaces: "-", lowerExt: false });
    expect(plan[0].name).toBe("my-trip-photo.JPG");
    expect(planRenames([f("my holiday.jpg", 0)], { ...DEFAULT_RENAME, capitals: "title" })[0].name).toBe("My Holiday.jpg");
  });

  it("adds (2) when two files would get the same name, ignoring capitals", () => {
    const plan = planRenames([f("a.jpg", 0), f("A.JPG", 1), f("b.jpg", 2)], { ...DEFAULT_RENAME, pattern: "photo" });
    expect(plan.map((p) => p.name)).toEqual(["photo.jpg", "photo (2).jpg", "photo (3).jpg"]);
    expect(plan[1].notes).toContain("same");
  });

  it("removes characters Windows can't use and avoids its reserved names", () => {
    const plan = planRenames([f("x.txt", 0)], { ...DEFAULT_RENAME, pattern: 'a:b*c?"d<e>f|g.' });
    expect(plan[0].name).toBe("abcdefg.txt");
    expect(plan[0].notes).toContain("cleaned");
    expect(planRenames([f("x.txt", 0)], { ...DEFAULT_RENAME, pattern: "CON" })[0].name).toBe("CON_.txt");
  });

  it("pads numbers to fit the last one", () => {
    const many = Array.from({ length: 120 }, (_, i) => f(`f${i}.txt`, i));
    expect(planRenames(many, { ...DEFAULT_RENAME, pattern: "[Number]", digits: 2 }).at(-1)!.name).toBe("120.txt");
    expect(planRenames(many, { ...DEFAULT_RENAME, pattern: "[Number]", digits: 2 })[0].name).toBe("001.txt");
  });

  it("writes scripts that go through a temporary name only when two names swap", () => {
    const plan = planRenames([f("a.txt", 0), f("b.txt", 1), f("c.TXT", 2)], { ...DEFAULT_RENAME, pattern: "[Name]" });
    // Only c.TXT changes (lower-case extension): case-only changes go through a temporary name.
    const sh = renameScript(plan, "mac");
    expect(sh).toContain("mv -n -- 'c.TXT' 'localtab-rename-1.tmp'");
    expect(sh).toContain("mv -n -- 'localtab-rename-1.tmp' 'c.txt'");
    expect(sh).not.toContain("a.txt");
    const swap = [
      { file: f("a.txt", 0), name: "b.txt", notes: [] },
      { file: f("b.txt", 1), name: "a.txt", notes: [] },
      { file: f("it's.txt", 2), name: "new.txt", notes: [] },
    ];
    const ps = renameScript(swap, "windows");
    expect(ps).toContain("Rename-Item -LiteralPath 'a.txt' -NewName 'localtab-rename-1.tmp'");
    expect(ps).toContain("Rename-Item -LiteralPath 'localtab-rename-2.tmp' -NewName 'a.txt'");
    expect(ps).toContain("Rename-Item -LiteralPath 'it''s.txt' -NewName 'new.txt'");
    expect(renameScript(swap, "mac")).toContain(`mv -n -- 'it'\\''s.txt' 'new.txt'`);
  });

  it("reads the date a JPEG was taken from its EXIF data", () => {
    // A little-endian TIFF block: IFD0 with an Exif pointer, then DateTimeOriginal.
    const tiff = bytes("II", [0x2a, 0, 8, 0, 0, 0], [1, 0], [0x69, 0x87, 4, 0, 1, 0, 0, 0, 26, 0, 0, 0], [0, 0, 0, 0], [1, 0], [0x03, 0x90, 2, 0, 20, 0, 0, 0, 44, 0, 0, 0], [0, 0, 0, 0], "2026:12:03 09:15:22", [0]);
    const app1 = bytes("Exif", [0, 0]);
    const len = 2 + app1.length + tiff.length;
    const jpeg = bytes([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 255], [...app1], [...tiff], [0xff, 0xda]);
    expect(takenDate(jpeg)?.getTime()).toBe(new Date(2026, 11, 3, 9, 15, 22).getTime());
    expect(takenDate(bytes([0xff, 0xd8, 0xff, 0xdb, 0, 4, 0, 0]))).toBeNull();
    expect(takenDate(bytes("hello"))).toBeNull();
  });
});

describe("what is this file", () => {
  it("knows common files by their first bytes", () => {
    expect(sniff(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], "IHDR", [0, 0, 2, 0, 0, 0, 1, 0x80]))).toMatchObject({ kind: "png", width: 512, height: 384 });
    expect(sniff(bytes([0, 0, 0, 0x18], "ftypheic", [0, 0, 0, 0], "mif1heic"))).toMatchObject({ kind: "heic" });
    expect(sniff(bytes([0, 0, 0, 0x18], "ftypmif1", [0, 0, 0, 0], "mif1avif"))).toMatchObject({ kind: "avif" });
    expect(sniff(bytes([0, 0, 0, 0x20], "ftypM4A ", [0, 0, 0, 0], "M4A isom"))).toMatchObject({ kind: "m4a" });
    expect(sniff(bytes([0, 0, 0, 0x14], "ftypqt  "))).toMatchObject({ kind: "mov" });
    expect(sniff(bytes("%PDF-1.7\n%"))).toMatchObject({ kind: "pdf", pdfVersion: "1.7", marker: 5 });
    expect(sniff(bytes("MZ", [0x90, 0]))).toMatchObject({ kind: "exe" });
    expect(sniff(bytes("GIF89a", [10, 0, 20, 0]))).toMatchObject({ kind: "gif", width: 10, height: 20 });
    expect(sniff(bytes("TABLOCK", [1]))).toMatchObject({ kind: "locked" });
    expect(sniff(bytes("SQLite format 3", [0]))).toMatchObject({ kind: "sqlite" });
  });

  it("looks inside ZIP-based files", () => {
    const zip = (name: string) => bytes([0x50, 0x4b, 3, 4, 20, 0, 6, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, name.length, 0, 0, 0], name);
    expect(sniff(zip("word/document.xml")).kind).toBe("docx");
    expect(sniff(zip("xl/workbook.xml")).kind).toBe("xlsx");
    expect(sniff(zip("mimetypeapplication/epub+zip")).kind).toBe("epub");
    expect(sniff(zip("AndroidManifest.xml")).kind).toBe("apk");
    expect(sniff(zip("photos/beach.jpg"))).toMatchObject({ kind: "zip", note: "First file inside: photos/beach.jpg" });
  });

  it("reads text: CSV, JSON, SVG, encodings and line endings", () => {
    expect(sniff(bytes("a,b,c\r\n1,2,3\r\n4,5,6\r\n"))).toMatchObject({ kind: "csv", lineEnds: "crlf", encoding: "UTF-8", note: "3 columns, split by commas" });
    expect(sniff(bytes('{"a": [1, 2]}'))).toMatchObject({ kind: "json" });
    expect(sniff(bytes('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"/>'))).toMatchObject({ kind: "svg" });
    expect(sniff(bytes("<!DOCTYPE html><html></html>"))).toMatchObject({ kind: "html" });
    expect(sniff(bytes([0xef, 0xbb, 0xbf], "hello\nworld"))).toMatchObject({ kind: "txt", lineEnds: "lf", marker: 3 });
    expect(sniff(bytes("caf", [0xe9], " au lait"))).toMatchObject({ kind: "txt", encoding: expect.stringContaining("Windows-1252") });
    expect(sniff(bytes([1, 2, 0, 3, 0, 0, 9]))).toMatchObject({ kind: null });
  });

  it("checks the name against what's inside", () => {
    expect(checkName("IMG_4471.jpg", KINDS.heic)).toMatchObject({ check: "wrong", ext: "jpg" });
    expect(checkName("photo.JPEG", KINDS.jpg).check).toBe("fits");
    expect(checkName("invoice-march", KINDS.pdf).check).toBe("none");
    expect(checkName("contract.pdf.exe", KINDS.exe)).toMatchObject({ check: "disguised", fakeExt: "pdf" });
    expect(checkName("invoice.pdf", KINDS.exe)).toMatchObject({ check: "disguised", fakeExt: "pdf" });
    expect(checkName("setup.exe", KINDS.exe).check).toBe("fits");
    expect(fixedName("IMG_4471.jpg", KINDS.heic)).toBe("IMG_4471.heic");
    expect(fixedName("invoice-march", KINDS.pdf)).toBe("invoice-march.pdf");
    expect(withArticle(KINDS.xlsx.name)).toBe("an Excel workbook");
    expect(withArticle(KINDS.heic.name)).toBe("a HEIC photo");
    expect(withArticle(KINDS.mp3.name)).toBe("an MP3 audio");
  });

  it("every kind has a name, a type and links only to real tools", async () => {
    const { LIVE_TOOLS } = await import("@/tools/registry");
    const live = new Set(LIVE_TOOLS.map((t) => t.slug));
    for (const [id, k] of Object.entries(KINDS)) {
      expect(k.name, id).toBeTruthy();
      expect(k.mime, id).toMatch(/\//);
      for (const t of k.tools) expect(live.has(t), `${id} → ${t}`).toBe(true);
    }
  });
});

describe("duplicate finder", () => {
  const d = (id: number, name: string, size: number, extra: Partial<DupFile> = {}): DupFile => ({ id, name, path: "", size, changed: new Date(2026, 0, id + 1), ...extra });
  // A picture with a clear pattern: bright on the left, dark on the right, with a few rows reversed.
  const picture = (flip: number[]) => {
    const rgba: number[] = [];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) {
      const v = flip.includes(y) ? x * 25 : 250 - x * 25;
      rgba.push(v, v, v, 255);
    }
    return printOf(rgba);
  };

  it("reads only files that share a size", () => {
    expect([...sameSize([d(1, "a", 10), d(2, "b", 10), d(3, "c", 11), d(4, "empty", 0), d(5, "empty2", 0)])]).toEqual([1, 2]);
  });

  it("groups exact copies and picks which to keep", () => {
    const files = [d(1, "report.pdf", 100, { hash: "x" }), d(2, "report (1).pdf", 100, { hash: "x" }), d(3, "other.pdf", 100, { hash: "y" }), d(4, "r.pdf", 100, { hash: "x" })];
    const [g] = groupDuplicates(files, false);
    expect(g.kind).toBe("exact");
    expect(g.files.map((f) => f.id)).toEqual([1, 2, 4]);
    expect(keeperOf(g, "oldest").id).toBe(1);
    expect(keeperOf(g, "newest").id).toBe(4);
    expect(keeperOf(g, "shortest").id).toBe(4);
    const csv = extrasCsv([g], (x) => keeperOf(x, "oldest"));
    expect(csv.split("\r\n")[1]).toBe("," + "report (1).pdf,100,2026-01-03,Exact copy,report.pdf");
  });

  it("finds look-alike photos, keeps the biggest, and skips plain pictures", () => {
    const a = picture([1, 5]);
    const b = picture([1, 5, 6]); // 8 bits away: one row flipped
    const c = picture([1]);
    expect(hamming(a, c)).toBeLessThanOrEqual(8);
    const files = [
      d(1, "beach.jpg", 4000, { hash: "a", print: a, width: 4000, height: 3000 }),
      d(2, "beach copy.jpg", 4000, { hash: "a", print: a, width: 4000, height: 3000 }),
      d(3, "beach-small.jpg", 600, { hash: "s", print: a, width: 800, height: 600 }),
      d(4, "beach-square.jpg", 500, { hash: "q", print: a, width: 600, height: 600 }),
      d(5, "white.png", 10, { print: new Uint8Array(8), width: 100, height: 100 }),
      d(6, "white2.png", 12, { print: new Uint8Array(8), width: 100, height: 100 }),
    ];
    expect(groupDuplicates(files, false).map((g) => g.kind)).toEqual(["exact"]);
    const look = groupDuplicates(files, true);
    expect(look).toHaveLength(1);
    expect(look[0].kind).toBe("look");
    // Same photo at another size joins; a square crop and plain white pictures don't.
    expect(look[0].files.map((f) => f.id).sort()).toEqual([1, 2, 3]);
    expect(keeperOf(look[0], "newest").id).toBe(1);
    expect(groupDuplicates([d(1, "x", 1, { print: a }), d(2, "y", 2, { print: b })], true, 6)).toHaveLength(0);
  });

  it("hashes a file in pieces, the same way every time", async () => {
    const one = await contentHash(new Blob([new Uint8Array(20_000_000).fill(7)]));
    const two = await contentHash(new Blob([new Uint8Array(20_000_000).fill(7)]));
    const other = await contentHash(new Blob([new Uint8Array(20_000_000).fill(8)]));
    expect(one).toBe(two);
    expect(one).not.toBe(other);
    expect(one).toMatch(/^[0-9a-f]{64}$/);
  });
});
