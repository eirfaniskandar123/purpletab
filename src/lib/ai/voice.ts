/**
 * Voice cleanup: the sums around the model. The sound is cut into 20 ms pieces, turned into its tones, cleaned, and put
 * back together. Plain numbers in and out: the model runs in lib/workers/ai.worker.ts.
 */

export const RATE = 48_000;
const SIZE = 960;
const HOP = 480;
const TONES = SIZE / 2 + 1;
/** The model answers this many samples late, so the result is moved back by it. */
export const LATE = 1920;
/** Long sounds are cleaned in parts. Each part starts a little early, so the model knows the noise by the time it counts. */
export const PART = RATE * 60;
const RUN_UP = RATE * 3;
/** Parts fade into each other. */
export const FADE = 960;

const FACTORS = [4, 4, 4, 3, 5];
const COS = Float64Array.from({ length: SIZE }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE));
const SIN = Float64Array.from({ length: SIZE }, (_, i) => Math.sin((2 * Math.PI * i) / SIZE));
const TURNS = Object.fromEntries([3, 4, 5].map((p) => [p, Float64Array.from({ length: p * p * 2 }, (_, i) => (i % 2 ? Math.sin : Math.cos)((2 * Math.PI * ((((i >> 1) % p) * Math.floor((i >> 1) / p)) % p)) / p))]));
const room = [0, 1, 2, 3].map(() => new Float64Array(SIZE));
const tr = new Float64Array(5);
const ti = new Float64Array(5);

/** A Fourier transform of 960 numbers (4 × 4 × 4 × 3 × 5). The answer lives in shared memory, so use it before the next call. */
export function fft(re: ArrayLike<number>, im: ArrayLike<number>, back = false): [Float64Array, Float64Array] {
  let [xr, xi, yr, yi] = room;
  xr.set(re);
  xi.set(im);
  let n = SIZE;
  let s = 1;
  const sign = back ? 1 : -1;
  for (const p of FACTORS) {
    const m = n / p;
    const turn = TURNS[p];
    for (let k = 0; k < m; k++)
      for (let j = 0; j < s; j++) {
        for (let q = 0; q < p; q++) {
          const o = j + s * (k + m * q);
          tr[q] = xr[o];
          ti[q] = xi[o];
        }
        for (let u = 0; u < p; u++) {
          let r = 0;
          let i = 0;
          for (let q = 0; q < p; q++) {
            const c = turn[(u * p + q) * 2];
            const z = sign * turn[(u * p + q) * 2 + 1];
            r += tr[q] * c - ti[q] * z;
            i += tr[q] * z + ti[q] * c;
          }
          const t = (u * k * s) % SIZE;
          const c = COS[t];
          const z = sign * SIN[t];
          const o = j + s * (p * k + u);
          yr[o] = r * c - i * z;
          yi[o] = r * z + i * c;
        }
      }
    [xr, yr] = [yr, xr];
    [xi, yi] = [yi, xi];
    n = m;
    s *= p;
  }
  return [xr, xi];
}

const WINDOW = Float64Array.from({ length: SIZE }, (_, i) => Math.sin(0.5 * Math.PI * Math.sin((Math.PI * (i + 0.5)) / SIZE) ** 2));

export interface Part {
  /** The piece of the recording this part is for. */
  from: number;
  to: number;
  /** Where the sound given to the model starts and ends. The end can be past the recording: silence is added there. */
  start: number;
  end: number;
}

export function voiceParts(length: number, size = PART): Part[] {
  const count = Math.max(1, Math.ceil(length / size));
  return Array.from({ length: count }, (_, i) => {
    const from = i * size;
    const to = Math.min(length, from + size + (i < count - 1 ? FADE : 0));
    return { from, to, start: Math.max(0, from - RUN_UP), end: to + LATE + SIZE };
  });
}

/** The sound for one part, with silence where the recording has ended. */
export function partSound(sound: Float32Array, p: Part): Float32Array {
  const out = new Float32Array(p.end - p.start);
  out.set(sound.subarray(p.start, Math.min(sound.length, p.end)));
  return out;
}

/** Adds a cleaned part to the result, fading into the part before it. */
export function addPart(out: Float32Array, p: Part, clean: Float32Array, size = PART) {
  const next = p.from + size; // where the following part takes over
  for (let i = p.from; i < p.to; i++) {
    const inn = p.from > 0 && i < p.from + FADE ? (i - p.from) / FADE : 1;
    const away = i >= next ? (next + FADE - i) / FADE : 1;
    out[i] += clean[i - p.from] * inn * away;
  }
}

/**
 * Cleans one stretch of sound. `step` runs the model on one piece of 10 ms: 481 tones as pairs of numbers, in and out.
 * Leaves out the first `skip` samples (and the model's own delay) and gives back `take` of them.
 */
export async function cleanSound(sound: Float32Array, skip: number, take: number, step: (tones: Float32Array) => Promise<ArrayLike<number>>, onPart?: (done: number) => void): Promise<Float32Array> {
  const out = new Float32Array(take);
  const frames = Math.ceil(sound.length / HOP) + 1;
  const zero = new Float64Array(SIZE);
  const piece = new Float64Array(SIZE);
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);
  const tones = new Float32Array(TONES * 2);
  const first = skip + LATE;
  for (let t = 0; t < frames; t++) {
    const at = (t - 1) * HOP;
    for (let i = 0; i < SIZE; i++) piece[i] = (sound[at + i] ?? 0) * WINDOW[i];
    const [r, m] = fft(piece, zero);
    for (let k = 0; k < TONES; k++) {
      tones[k * 2] = r[k];
      tones[k * 2 + 1] = m[k];
    }
    const y = await step(tones.slice());
    for (let k = 0; k < TONES; k++) {
      re[k] = y[k * 2];
      im[k] = y[k * 2 + 1];
      if (k && k < TONES - 1) {
        re[SIZE - k] = re[k];
        im[SIZE - k] = -im[k];
      }
    }
    const [back] = fft(re, im, true);
    for (let i = 0; i < SIZE; i++) {
      const o = at + i - first;
      if (o >= 0 && o < take) out[o] += (back[i] * WINDOW[i]) / SIZE;
    }
    if (t % 50 === 49) onPart?.((t + 1) / frames);
  }
  return out;
}

/** The sound to hear or save: `amount` (0 to 1) of the noise taken out. */
export const mixAt = (before: number, after: number, amount: number) => before + (after - before) * amount;

/** Loudness of the sound before, after, and what they share, for every 50 ms. Lets the slider answer at once, however long the recording is. */
export interface Levels {
  a: Float32Array;
  b: Float32Array;
  ab: Float32Array;
}
const BLOCK = RATE / 20;

export function levels(before: Float32Array, after: Float32Array, length: number): Levels {
  const n = Math.floor(length / BLOCK);
  const out = { a: new Float32Array(n), b: new Float32Array(n), ab: new Float32Array(n) };
  for (let i = 0; i < n; i++) {
    let [a, b, ab] = [0, 0, 0];
    for (let k = i * BLOCK; k < (i + 1) * BLOCK; k++) {
      a += before[k] * before[k];
      b += after[k] * after[k];
      ab += before[k] * after[k];
    }
    out.a[i] = a / BLOCK;
    out.b[i] = b / BLOCK;
    out.ab[i] = ab / BLOCK;
  }
  return out;
}

/** How much quieter the gaps between words are, in decibels. Places that were silent to begin with don't count. */
export function quieter({ a, b, ab }: Levels, amount: number): number {
  const heard = [...a.keys()].filter((i) => a[i] > 1e-9).sort((i, j) => b[i] - b[j]);
  const gaps = heard.slice(0, Math.ceil(heard.length * 0.12));
  if (!gaps.length) return 0;
  let was = 0;
  let is = 0;
  for (const i of gaps) {
    was += a[i];
    is += (1 - amount) ** 2 * a[i] + amount ** 2 * b[i] + 2 * amount * (1 - amount) * ab[i];
  }
  return 10 * Math.log10(was / Math.max(is, was * 1e-9));
}

export function quietText(db: number): string {
  const d = Math.round(db);
  return d >= 40 ? "Almost silent" : d > 0 ? `${d} dB quieter` : "No change";
}

/** The loudest point in each of `count` stretches, for drawing. */
export function peaks(sound: Float32Array, length: number, count: number): Float32Array {
  const out = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const to = Math.floor(((i + 1) / count) * length);
    let m = 0;
    for (let k = Math.floor((i / count) * length); k < to; k++) m = Math.max(m, Math.abs(sound[k]));
    out[i] = m;
  }
  return out;
}

/**
 * Turns the times stamped on pieces of sound into places in one long recording. Stamps are rounded in the file, so a
 * piece can seem to start a sample early or late. Then it goes right after the one before it, or there would be a click.
 */
export function placer(rate = RATE) {
  let due = 0;
  return (time: number, frames: number): number => {
    const said = Math.round(time * rate);
    const at = Math.abs(said - due) <= rate * 0.005 ? due : Math.max(0, said);
    due = at + frames;
    return at;
  };
}
