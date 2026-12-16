/** UUIDs: v4 (random) and v7 (starts with the time, so they sort in order). */

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const dashed = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

export function uuidV4(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return dashed(hex(b));
}

let lastMs = 0;
let seq = 0;

/** RFC 9562 v7: 48-bit milliseconds, then a 12-bit counter so ids made in the same millisecond still sort. */
export function uuidV7(now = Date.now()): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  let ms = now;
  if (ms <= lastMs) {
    ms = lastMs;
    seq++;
    if (seq > 0xfff) {
      ms = ++lastMs;
      seq = 0;
    }
  } else {
    seq = crypto.getRandomValues(new Uint16Array(1))[0] & 0x1ff;
  }
  lastMs = ms;
  for (let i = 5; i >= 0; i--) {
    b[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  b[6] = 0x70 | ((seq >> 8) & 0x0f);
  b[7] = seq & 0xff;
  b[8] = (b[8] & 0x3f) | 0x80;
  return dashed(hex(b));
}

export interface UuidFormat {
  upper: boolean;
  hyphens: boolean;
  quoted: boolean;
}

export const formatUuid = (s: string, f: UuidFormat) => {
  let t = f.hyphens ? s : s.replace(/-/g, "");
  if (f.upper) t = t.toUpperCase();
  return f.quoted ? `"${t}"` : t;
};

export const formatList = (ids: string[], f: UuidFormat) => ids.map((s) => formatUuid(s, f)).join(f.quoted ? ",\n" : "\n");

/** When a v7 id was made. */
export function v7Time(id: string): Date | null {
  const h = id.replace(/-/g, "");
  if (!/^[0-9a-f]{32}$/i.test(h) || h[12] !== "7") return null;
  return new Date(parseInt(h.slice(0, 12), 16));
}
