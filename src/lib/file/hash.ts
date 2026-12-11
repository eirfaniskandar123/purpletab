/**
 * File checksums. SHA hashes come from the browser (Web Crypto). Web Crypto has no MD5, which many
 * download pages still list, so MD5 is written out here (RFC 1321) and can run in steps with progress.
 */

const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);

export class Md5 {
  private a = 0x67452301;
  private b = 0xefcdab89;
  private c = 0x98badcfe;
  private d = 0x10325476;
  private buf = new Uint8Array(64);
  private used = 0;
  private bytes = 0;
  private m = new Uint32Array(16);

  private block(src: Uint8Array, at: number) {
    const m = this.m;
    for (let i = 0; i < 16; i++) {
      const j = at + i * 4;
      m[i] = src[j] | (src[j + 1] << 8) | (src[j + 2] << 16) | (src[j + 3] << 24);
    }
    let { a, b, c, d } = this;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      const s = S[(i >> 4) * 4 + (i % 4)];
      const x = (a + f + K[i] + m[g]) | 0;
      a = d;
      d = c;
      c = b;
      b = (b + ((x << s) | (x >>> (32 - s)))) | 0;
    }
    this.a = (this.a + a) | 0;
    this.b = (this.b + b) | 0;
    this.c = (this.c + c) | 0;
    this.d = (this.d + d) | 0;
  }

  update(data: Uint8Array): this {
    let i = 0;
    this.bytes += data.length;
    if (this.used) {
      const take = Math.min(64 - this.used, data.length);
      this.buf.set(data.subarray(0, take), this.used);
      this.used += take;
      i = take;
      if (this.used < 64) return this;
      this.block(this.buf, 0);
      this.used = 0;
    }
    for (; i + 64 <= data.length; i += 64) this.block(data, i);
    if (i < data.length) {
      this.buf.set(data.subarray(i), 0);
      this.used = data.length - i;
    }
    return this;
  }

  hex(): string {
    const bits = this.bytes * 8;
    const pad = new Uint8Array((this.used < 56 ? 56 : 120) - this.used + 8);
    pad[0] = 0x80;
    const v = new DataView(pad.buffer);
    v.setUint32(pad.length - 8, bits >>> 0, true);
    v.setUint32(pad.length - 4, Math.floor(bits / 2 ** 32), true);
    const bytes = this.bytes;
    this.update(pad);
    this.bytes = bytes;
    const out = new DataView(new ArrayBuffer(16));
    [this.a, this.b, this.c, this.d].forEach((w, i) => out.setUint32(i * 4, w, true));
    return toHex(new Uint8Array(out.buffer));
  }
}

export const md5 = (data: Uint8Array) => new Md5().update(data).hex();

export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export type Algo = "SHA-256" | "MD5" | "SHA-1" | "SHA-512" | "SHA-384";
export const ALGOS: Algo[] = ["SHA-256", "MD5", "SHA-1", "SHA-512", "SHA-384"];
const LENGTHS: Record<number, Algo[]> = { 32: ["MD5"], 40: ["SHA-1"], 64: ["SHA-256"], 96: ["SHA-384"], 128: ["SHA-512"] };

/** MD5 in steps, giving the page time to show progress on large files. */
export async function md5Steps(data: Uint8Array, onProgress?: (done: number) => void): Promise<string> {
  const h = new Md5();
  const step = 8 * 1024 * 1024;
  for (let i = 0; i < data.length; i += step) {
    h.update(data.subarray(i, i + step));
    onProgress?.(Math.min(1, (i + step) / data.length));
    await new Promise((r) => setTimeout(r, 0));
  }
  return h.hex();
}

export async function hashAll(data: Uint8Array, onProgress?: (done: number) => void): Promise<Record<Algo, string>> {
  const sha = async (a: Exclude<Algo, "MD5">) => toHex(new Uint8Array(await crypto.subtle.digest(a, data as Uint8Array<ArrayBuffer>)));
  const [s256, s1, s512, s384] = await Promise.all([sha("SHA-256"), sha("SHA-1"), sha("SHA-512"), sha("SHA-384")]);
  return { "SHA-256": s256, MD5: await md5Steps(data, onProgress), "SHA-1": s1, "SHA-512": s512, "SHA-384": s384 };
}

/**
 * Reads a pasted checksum. Takes "ABC123…", "abc1 23…", or the "hash  filename" lines from
 * SHA256SUMS files, and ignores case and spaces. Returns null when there's no hash of a known length.
 */
export function readHash(input: string): { hex: string; algos: Algo[] } | null {
  const ok = (h: string) => /^[0-9a-f]+$/i.test(h) && !!LENGTHS[h.length];
  const whole = input.replace(/[\s:-]/g, "");
  const hex = (ok(whole) ? whole : input.trim().split(/\s+/).find(ok))?.toLowerCase();
  return hex ? { hex, algos: LENGTHS[hex.length] } : null;
}
