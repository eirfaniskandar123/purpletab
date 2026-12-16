/**
 * A small TrueType subsetter. pdf-lib's own subsetting (through fontkit 1.1) drops letters when the
 * PDF is drawn, so fonts are cut down here instead and embedded whole.
 *
 * Glyph numbers stay the same: the outlines of glyphs that aren't used are emptied, the letter map
 * keeps only the letters used, and tables a PDF doesn't need are left out. GSUB, GPOS and GDEF go too, because fontkit 1.1 misreads the ones in
 * current Google fonts, which swaps in wrong letters.
 */

const DROP = new Set(["GSUB", "GPOS", "GDEF", "BASE", "JSTF", "MATH", "STAT", "DSIG", "kern", "morx", "feat", "gasp", "hdmx", "LTSH", "VDMX", "meta", "vhea", "vmtx", "VORG"]);

interface Table {
  tag: string;
  data: Uint8Array;
}

function readTables(src: Uint8Array): Map<string, Uint8Array> {
  const v = new DataView(src.buffer, src.byteOffset, src.byteLength);
  const n = v.getUint16(4);
  const out = new Map<string, Uint8Array>();
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16;
    const tag = String.fromCharCode(src[o], src[o + 1], src[o + 2], src[o + 3]);
    const off = v.getUint32(o + 8);
    const len = v.getUint32(o + 12);
    if (off + len > src.length) throw new Error(`The font's ${tag} table is cut short`);
    out.set(tag, src.subarray(off, off + len));
  }
  return out;
}

const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** The font with only these letters: `letters` maps each code point to its glyph. */
export function subsetFont(src: Uint8Array, letters: Map<number, number>): Uint8Array {
  const glyphs = letters.values();
  const tables = readTables(src);
  const head = tables.get("head");
  const maxp = tables.get("maxp");
  const loca = tables.get("loca");
  const glyf = tables.get("glyf");
  if (!head || !maxp || !loca || !glyf) throw new Error("Only TrueType fonts with outlines can be cut down");
  const numGlyphs = view(maxp).getUint16(4);
  const long = view(head).getInt16(50) === 1;
  const lv = view(loca);
  const at = (g: number) => (long ? lv.getUint32(g * 4) : lv.getUint16(g * 2) * 2);
  const gv = view(glyf);

  // Glyphs to keep, with the parts of composite glyphs.
  const keep = new Set<number>([0]);
  const todo = [...glyphs].filter((g) => g >= 0 && g < numGlyphs);
  while (todo.length) {
    const g = todo.pop()!;
    if (keep.has(g) && g !== 0) continue;
    keep.add(g);
    const start = at(g);
    const end = at(g + 1);
    if (end - start < 10 || gv.getInt16(start) >= 0) continue;
    let p = start + 10;
    for (;;) {
      const flags = gv.getUint16(p);
      const part = gv.getUint16(p + 2);
      if (!keep.has(part)) todo.push(part);
      p += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
      if (!(flags & 0x20) || p >= end) break;
    }
  }

  // New glyf and loca, long offsets.
  let size = 0;
  for (const g of keep) size += (at(g + 1) - at(g) + 3) & ~3;
  const newGlyf = new Uint8Array(size);
  const newLoca = new Uint8Array((numGlyphs + 1) * 4);
  const nl = view(newLoca);
  let off = 0;
  for (let g = 0; g < numGlyphs; g++) {
    nl.setUint32(g * 4, off);
    if (!keep.has(g)) continue;
    const s = at(g);
    const e = at(g + 1);
    if (e > s) newGlyf.set(glyf.subarray(s, e), off);
    off += (e - s + 3) & ~3;
  }
  nl.setUint32(numGlyphs * 4, off);
  const newHead = head.slice();
  view(newHead).setUint32(8, 0);
  view(newHead).setInt16(50, 1);

  const list: Table[] = [];
  for (const [tag, data] of tables) {
    if (DROP.has(tag)) continue;
    const swap: Record<string, Uint8Array> = { glyf: newGlyf, loca: newLoca, head: newHead, cmap: letterMap(letters), post: shortPost(data) };
    list.push({ tag, data: swap[tag] ?? data });
  }
  return writeFont(src.subarray(0, 4), list);
}

/** A cmap with one format 12 table (Windows, full Unicode) holding only these letters. */
function letterMap(letters: Map<number, number>): Uint8Array {
  const pairs = [...letters].filter(([, g]) => g > 0).sort((a, b) => a[0] - b[0]);
  const out = new Uint8Array(12 + 16 + pairs.length * 12);
  const v = view(out);
  v.setUint16(0, 0);
  v.setUint16(2, 1);
  v.setUint16(4, 3);
  v.setUint16(6, 10);
  v.setUint32(8, 12);
  v.setUint16(12, 12);
  v.setUint32(16, 16 + pairs.length * 12);
  v.setUint32(24, pairs.length);
  pairs.forEach(([cp, g], i) => {
    const o = 28 + i * 12;
    v.setUint32(o, cp);
    v.setUint32(o + 4, cp);
    v.setUint32(o + 8, g);
  });
  return out;
}

/** A post table without glyph names (version 3). */
function shortPost(post: Uint8Array): Uint8Array {
  const out = new Uint8Array(32);
  out.set(post.subarray(0, Math.min(32, post.length)));
  view(out).setUint32(0, 0x00030000);
  return out;
}

function checksum(b: Uint8Array) {
  let sum = 0;
  const padded = b.length % 4 ? new Uint8Array((b.length + 3) & ~3) : b;
  if (padded !== b) padded.set(b);
  const v = view(padded);
  for (let i = 0; i < padded.length; i += 4) sum = (sum + v.getUint32(i)) >>> 0;
  return sum;
}

function writeFont(version: Uint8Array, list: Table[]): Uint8Array {
  list.sort((a, b) => (a.tag < b.tag ? -1 : 1));
  const n = list.length;
  const dirSize = 12 + n * 16;
  const total = list.reduce((a, t) => a + ((t.data.length + 3) & ~3), dirSize);
  const out = new Uint8Array(total);
  const v = view(out);
  out.set(version, 0);
  let pow = 1;
  let log = 0;
  while (pow * 2 <= n) {
    pow *= 2;
    log++;
  }
  v.setUint16(4, n);
  v.setUint16(6, pow * 16);
  v.setUint16(8, log);
  v.setUint16(10, n * 16 - pow * 16);
  let off = dirSize;
  list.forEach((t, i) => {
    const o = 12 + i * 16;
    for (let k = 0; k < 4; k++) out[o + k] = t.tag.charCodeAt(k);
    v.setUint32(o + 4, checksum(t.data));
    v.setUint32(o + 8, off);
    v.setUint32(o + 12, t.data.length);
    out.set(t.data, off);
    off += (t.data.length + 3) & ~3;
  });
  return out;
}
