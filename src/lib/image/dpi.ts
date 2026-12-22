/** Writes how sharp a picture is meant to be printed into the file, so Word and journals see 300 or 600 dpi, not 96. */

let CRC: Uint32Array | null = null;
export function crc32(b: Uint8Array, start = 0xffffffff): number {
  if (!CRC) {
    CRC = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC[n] = c >>> 0;
    }
  }
  let c = start;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** One PNG chunk: its length, name, data and checksum. */
export function pngChunk(name: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + 12);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(data.length + 8, crc32(out.subarray(4, data.length + 8)));
  return out;
}

/** PNG's note of its sharpness, in pixels per metre. */
export function physChunk(dpi: number): Uint8Array {
  const d = new Uint8Array(9);
  const dv = new DataView(d.buffer);
  const ppm = Math.round(dpi / 0.0254);
  dv.setUint32(0, ppm);
  dv.setUint32(4, ppm);
  d[8] = 1;
  return pngChunk("pHYs", d);
}

export async function pngWithDpi(png: Blob, dpi: number): Promise<Blob> {
  const buf = new Uint8Array(await png.arrayBuffer());
  // After the 8-byte signature and the 25-byte IHDR chunk.
  return new Blob([buf.subarray(0, 33), physChunk(dpi) as BlobPart, buf.subarray(33)], { type: "image/png" });
}

/** A JPG made by a browser starts with a JFIF note, which holds the sharpness. If it doesn't, one is added. */
export async function jpgWithDpi(jpg: Blob, dpi: number): Promise<Blob> {
  const buf = new Uint8Array(await jpg.arrayBuffer());
  const n = Math.round(dpi);
  const has = buf[2] === 0xff && buf[3] === 0xe0 && String.fromCharCode(...buf.subarray(6, 10)) === "JFIF";
  const note = has ? buf.slice(2, 4 + buf[4] * 256 + buf[5]) : new Uint8Array([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0]);
  note.set([1, n >> 8, n & 255, n >> 8, n & 255], 11);
  return new Blob([buf.subarray(0, 2), note, buf.subarray(has ? 2 + note.length : 2)], { type: "image/jpeg" });
}
