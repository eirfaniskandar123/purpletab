/**
 * Writes very large pictures a strip at a time, because one canvas for a whole figure at 1000 dpi can be more than a
 * browser allows. Each strip is RGB, eight bits a colour, on white.
 */
import { physChunk, pngChunk } from "./dpi";

export interface Strips {
  w: number;
  h: number;
  /** The colours of `rows` rows from `y` down, three bytes a pixel. */
  read: (y: number, rows: number) => Promise<Uint8Array>;
}
export type OnProgress = (share: number) => void;

/** Rows drawn at once: fewer for wide pictures, so a strip stays around 8 million pixels. */
export const stripRows = (w: number) => Math.max(64, Math.min(1024, Math.floor(8e6 / w / 64) * 64));

export const rgbOf = (rgba: Uint8ClampedArray): Uint8Array => {
  const out = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, o = 0; i < rgba.length; i += 4) {
    out[o++] = rgba[i];
    out[o++] = rgba[i + 1];
    out[o++] = rgba[i + 2];
  }
  return out;
};

/* ---------- TIFF ---------- */

/** LZW as TIFF uses it: codes of 9 to 12 bits, highest bit first. The reader is one entry behind, so codes grow at 512, 1024 and 2048 here. */
export function lzw(data: Uint8Array): Uint8Array {
  const CLEAR = 256;
  const END = 257;
  // Room for the worst case: every byte a 12-bit code, and the clear codes.
  const out = new Uint8Array(Math.ceil(data.length * 1.6) + 16);
  let at = 0;
  let bits = 0;
  let held = 0;
  let size = 9;
  const put = (code: number) => {
    held = (held << size) | code;
    bits += size;
    while (bits >= 8) {
      bits -= 8;
      out[at++] = (held >>> bits) & 255;
    }
    held &= (1 << bits) - 1;
  };
  // A table of known pairs, as an open hash: (code so far, next byte) to a new code.
  const SIZE = 16384;
  const keys = new Int32Array(SIZE);
  const codes = new Uint16Array(SIZE);
  let next = 258;
  const clear = () => {
    keys.fill(-1);
    next = 258;
  };
  clear();
  put(CLEAR);
  if (data.length) {
    let cur = data[0];
    for (let i = 1; i < data.length; i++) {
      const b = data[i];
      const key = (cur << 8) | b;
      let slot = (key * 40503) & (SIZE - 1);
      while (keys[slot] !== -1 && keys[slot] !== key) slot = (slot + 1) & (SIZE - 1);
      if (keys[slot] === key) {
        cur = codes[slot];
        continue;
      }
      put(cur);
      cur = b;
      keys[slot] = key;
      codes[slot] = next++;
      if (next === 512) size = 10;
      else if (next === 1024) size = 11;
      else if (next === 2048) size = 12;
      else if (next === 4094) {
        put(CLEAR);
        size = 9;
        clear();
      }
    }
    put(cur);
    // The reader adds one more entry before the last code, so the size may grow once more.
    next++;
    if (next === 512) size = 10;
    else if (next === 1024) size = 11;
    else if (next === 2048) size = 12;
    else if (next === 4094) {
      put(CLEAR);
      size = 9;
    }
  }
  put(END);
  if (bits) out[at++] = (held << (8 - bits)) & 255;
  return out.slice(0, at);
}

/** Rows as the difference from the pixel before, which packs smaller. */
function difference(rgb: Uint8Array, w: number) {
  const row = w * 3;
  for (let y = 0; y < rgb.length; y += row) for (let i = y + row - 1; i >= y + 3; i--) rgb[i] = (rgb[i] - rgb[i - 3]) & 255;
}

const ROWS = 64;
export async function writeTiff(s: Strips, dpi: number, onProgress?: OnProgress): Promise<Blob> {
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  const counts: number[] = [];
  let at = 8;
  const step = stripRows(s.w);
  for (let y = 0; y < s.h; y += step) {
    const rows = Math.min(step, s.h - y);
    const rgb = await s.read(y, rows);
    difference(rgb, s.w);
    for (let r = 0; r < rows; r += ROWS) {
      const packed = lzw(rgb.subarray(r * s.w * 3, Math.min(rows, r + ROWS) * s.w * 3));
      // Everything starts on an even byte.
      const even = packed.length % 2 ? new Uint8Array(packed.length + 1) : packed;
      if (even !== packed) even.set(packed);
      parts.push(even);
      offsets.push(at);
      counts.push(packed.length);
      at += even.length;
    }
    onProgress?.((y + rows) / s.h);
  }

  const SHORT = 3;
  const LONG = 4;
  const RATIONAL = 5;
  const sharp = [Math.round(dpi * 100), 100];
  const tags: [tag: number, type: number, values: number[]][] = [
    [256, LONG, [s.w]],
    [257, LONG, [s.h]],
    [258, SHORT, [8, 8, 8]],
    [259, SHORT, [5]],
    [262, SHORT, [2]],
    [273, LONG, offsets],
    [277, SHORT, [3]],
    [278, LONG, [ROWS]],
    [279, LONG, counts],
    [282, RATIONAL, sharp],
    [283, RATIONAL, sharp],
    [284, SHORT, [1]],
    [296, SHORT, [2]],
    [317, SHORT, [2]],
  ];
  const width = (type: number) => (type === SHORT ? 2 : 4);
  const head = 2 + tags.length * 12 + 4;
  const extra = tags.reduce((n, [, type, v]) => n + (v.length * width(type) > 4 ? v.length * width(type) + (v.length * width(type)) % 4 : 0), 0);
  const ifd = new Uint8Array(head + extra);
  const dv = new DataView(ifd.buffer);
  dv.setUint16(0, tags.length, true);
  let free = head;
  tags.forEach(([tag, type, v], i) => {
    const o = 2 + i * 12;
    const bytes = v.length * width(type);
    dv.setUint16(o, tag, true);
    dv.setUint16(o + 2, type, true);
    dv.setUint32(o + 4, type === RATIONAL ? 1 : v.length, true);
    let to = o + 8;
    if (bytes > 4) {
      dv.setUint32(o + 8, at + free, true);
      to = free;
      free += bytes + (bytes % 4);
    }
    v.forEach((n, k) => (type === SHORT ? dv.setUint16(to + k * 2, n, true) : dv.setUint32(to + k * 4, n, true)));
  });
  const top = new Uint8Array(8);
  const tv = new DataView(top.buffer);
  top.set([0x49, 0x49, 42, 0]);
  tv.setUint32(4, at, true);
  return new Blob([top, ...(parts as BlobPart[]), ifd], { type: "image/tiff" });
}

/* ---------- PNG, and pictures inside a PDF ---------- */

const { abs } = Math;
const paeth = (a: number, b: number, c: number) => {
  const pa = abs(b - c);
  const pb = abs(a - c);
  const pc = abs(a + b - c - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

/** Each row as it packs smallest: as it is, or as the difference from its neighbours. A quarter of the row decides which. */
function filterRows(rgb: Uint8Array, w: number, before: Uint8Array): Uint8Array {
  const n = w * 3;
  const rows = rgb.length / n;
  const out = new Uint8Array(rows * (n + 1));
  // The rows with an empty one above and three empty bytes in front, so no pixel is a special case.
  const wide = n + 3;
  const pad = new Uint8Array((rows + 1) * wide);
  pad.set(before, 3);
  for (let y = 0; y < rows; y++) pad.set(rgb.subarray(y * n, (y + 1) * n), (y + 1) * wide + 3);
  const cost = (v: number) => ((v &= 255) < 128 ? v : 256 - v);
  for (let y = 0; y < rows; y++) {
    const at = (y + 1) * wide + 3;
    const up = at - wide;
    let none = 0;
    let sub = 0;
    let above = 0;
    let both = 0;
    for (let i = y % 4; i < n; i += 4) {
      const v = pad[at + i];
      const a = pad[at + i - 3];
      const b = pad[up + i];
      none += cost(v);
      sub += cost(v - a);
      above += cost(v - b);
      both += cost(v - paeth(a, b, pad[up + i - 3]));
    }
    const least = Math.min(none, sub, above, both);
    let o = y * (n + 1);
    if (least === none) {
      out[o++] = 0;
      for (let i = 0; i < n; i++) out[o++] = pad[at + i];
    } else if (least === sub) {
      out[o++] = 1;
      for (let i = 0; i < n; i++) out[o++] = pad[at + i] - pad[at + i - 3];
    } else if (least === above) {
      out[o++] = 2;
      for (let i = 0; i < n; i++) out[o++] = pad[at + i] - pad[up + i];
    } else {
      out[o++] = 4;
      for (let i = 0; i < n; i++) out[o++] = pad[at + i] - paeth(pad[at + i - 3], pad[up + i], pad[up + i - 3]);
    }
  }
  return out;
}

/** The rows of a picture, packed the way PNG and PDF both read. */
export async function packRows(s: Strips, onProgress?: OnProgress): Promise<Uint8Array[]> {
  const z = new CompressionStream("deflate");
  const parts: Uint8Array[] = [];
  const reading = (async () => {
    const r = z.readable.getReader();
    for (let x = await r.read(); !x.done; x = await r.read()) parts.push(x.value);
  })();
  const w = z.writable.getWriter();
  let last = new Uint8Array(s.w * 3);
  const step = stripRows(s.w);
  for (let y = 0; y < s.h; y += step) {
    const rows = Math.min(step, s.h - y);
    const rgb = await s.read(y, rows);
    await w.write(filterRows(rgb, s.w, last) as BufferSource);
    last = rgb.slice(-s.w * 3);
    onProgress?.((y + rows) / s.h);
  }
  await w.close();
  await reading;
  return parts;
}

export async function writePng(s: Strips, dpi: number, onProgress?: OnProgress): Promise<Blob> {
  const head = new Uint8Array(13);
  const dv = new DataView(head.buffer);
  dv.setUint32(0, s.w);
  dv.setUint32(4, s.h);
  head.set([8, 2, 0, 0, 0], 8);
  const parts = await packRows(s, onProgress);
  return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk("IHDR", head), physChunk(dpi), ...parts.map((p) => pngChunk("IDAT", p)), pngChunk("IEND", new Uint8Array())] as BlobPart[], { type: "image/png" });
}
