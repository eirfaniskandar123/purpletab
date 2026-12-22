/**
 * Changes how fast sound plays. Two ways:
 * - `Stretcher` keeps the pitch, so voices stay natural. It lays short overlapping slices closer together or further
 *   apart, and slides each one a little so its waves line up with the slice before it (the method is called WSOLA).
 * - `Varispeed` lets the pitch follow the speed, like a tape.
 * Both take sound in pieces of any length and give back what's ready, so long videos don't fill the memory.
 */

/** One Float32Array per channel, all the same length. */
export type Planes = Float32Array[];

export interface SpeedChanger {
  push(planes: Planes): Planes;
  /** The rest, once everything is in. */
  flush(): Planes;
}

/** A growing piece of sound that forgets what's no longer needed. Positions count from the very first sample. */
class Tape {
  private data: Planes;
  private from = 0;
  private used = 0;
  constructor(channels: number) {
    this.data = Array.from({ length: channels }, () => new Float32Array(65536));
  }
  get end() {
    return this.from + this.used;
  }
  add(planes: Planes, n = planes[0].length) {
    if (this.used + n > this.data[0].length) {
      const size = Math.max(this.data[0].length * 2, this.used + n);
      this.data = this.data.map((d) => {
        const more = new Float32Array(size);
        more.set(d.subarray(0, this.used));
        return more;
      });
    }
    this.data.forEach((d, c) => d.set(planes[c].subarray(0, n), this.used));
    this.used += n;
  }
  /** Drops everything before `at`, once that's worth the copying. */
  forget(at: number) {
    const n = Math.min(this.used, at - this.from);
    if (n < 32768) return;
    for (const d of this.data) d.copyWithin(0, n, this.used);
    this.from += n;
    this.used -= n;
  }
  read(channel: number, at: number) {
    const i = at - this.from;
    return i < 0 || i >= this.used ? 0 : this.data[channel][i];
  }
}

/** Collects output in pieces and hands it over as one. */
const join = (parts: Planes[], channels: number): Planes =>
  Array.from({ length: channels }, (_, c) => {
    const out = new Float32Array(parts.reduce((n, p) => n + p[0].length, 0));
    let at = 0;
    for (const p of parts) {
      out.set(p[c], at);
      at += p[c].length;
    }
    return out;
  });

export class Stretcher implements SpeedChanger {
  private readonly tape: Tape;
  /** All channels as one, so every channel gets the same cuts and the stereo picture stays put. */
  private readonly mono: Tape;
  private readonly hop: number;
  private readonly slack: number;
  private readonly fade: Float32Array;
  private readonly tail: Planes;
  private slice = 0;
  private last = 0;
  private given = 0;
  private readonly channels: number;
  private readonly speed: number;

  constructor(channels: number, sampleRate: number, speed: number) {
    this.channels = channels;
    this.speed = speed;
    this.tape = new Tape(channels);
    this.mono = new Tape(1);
    // Slices of 40 ms hold at least two waves of a low voice, and are short enough not to smear words.
    this.hop = Math.round(sampleRate * 0.02);
    this.slack = Math.round(sampleRate * 0.0125);
    this.fade = Float32Array.from({ length: this.hop }, (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / this.hop));
    this.tail = Array.from({ length: channels }, () => new Float32Array(this.hop));
  }

  push(planes: Planes): Planes {
    const n = planes[0].length;
    const mix = new Float32Array(n);
    for (const p of planes) for (let i = 0; i < n; i++) mix[i] += p[i] / this.channels;
    this.tape.add(planes);
    this.mono.add([mix]);
    return this.run(false);
  }

  flush(): Planes {
    const total = Math.round(this.tape.end / this.speed);
    const out = this.run(true);
    // The last slice reaches past the end, so what comes out is cut to the length it should have.
    const extra = Math.max(0, this.given - total);
    return out.map((p) => p.subarray(0, Math.max(0, p.length - extra)));
  }

  private run(all: boolean): Planes {
    const { hop, slack, tape } = this;
    const parts: Planes[] = [];
    const total = tape.end / this.speed;
    for (;;) {
      const ideal = Math.round(this.slice * hop * this.speed);
      if (all ? this.given >= total : Math.max(ideal + slack, this.last + hop) + 2 * hop > tape.end) break;
      const at = this.slice ? this.match(ideal, this.last + hop) : 0;
      const out: Planes = [];
      for (let c = 0; c < this.channels; c++) {
        const o = new Float32Array(hop);
        const tail = this.tail[c];
        for (let i = 0; i < hop; i++) {
          const v = tape.read(c, at + i);
          o[i] = this.slice ? tail[i] * (1 - this.fade[i]) + v * this.fade[i] : v;
        }
        for (let i = 0; i < hop; i++) tail[i] = tape.read(c, at + hop + i);
        out.push(o);
      }
      parts.push(out);
      this.given += hop;
      this.last = at;
      this.slice++;
      const keep = Math.min(at, Math.round(this.slice * hop * this.speed) - slack) - 8;
      tape.forget(keep);
      this.mono.forget(keep);
    }
    return join(parts, this.channels);
  }

  /** The spot near `ideal` whose waves look most like `next`, the sound that would have followed. */
  private match(ideal: number, next: number): number {
    const { hop, slack, mono } = this;
    // Playing on without a jump is always the smoothest, when it's close enough.
    if (Math.abs(next - ideal) <= 1) return next;
    const want = Float32Array.from({ length: hop }, (_, i) => mono.read(0, next + i));
    const have = Float32Array.from({ length: hop + 2 * slack }, (_, i) => mono.read(0, ideal - slack + i));
    const score = (d: number, step: number) => {
      let both = 0;
      let power = 1e-9;
      for (let i = 0; i < hop; i += step) {
        const h = have[d + i];
        both += h * want[i];
        power += h * h;
      }
      return both / Math.sqrt(power);
    };
    let best = slack;
    let top = score(slack, 4) + 1e-6; // in silence, stay in the middle
    for (let d = 0; d <= 2 * slack; d += 4) {
      const s = score(d, 4);
      if (s > top) [best, top] = [d, s];
    }
    const near = best;
    top = score(near, 1);
    for (let d = Math.max(0, near - 4); d <= Math.min(2 * slack, near + 4); d++) {
      const s = score(d, 1);
      if (s > top) [best, top] = [d, s];
    }
    return ideal - slack + best;
  }
}

const REACH = 8;

export class Varispeed implements SpeedChanger {
  private readonly tape: Tape;
  private made = 0;
  private readonly wide: number;
  private readonly channels: number;
  private readonly speed: number;

  constructor(channels: number, _sampleRate: number, speed: number) {
    this.channels = channels;
    this.speed = speed;
    this.tape = new Tape(channels);
    // Faster means higher, and tones too high for the file would come back as noise. A wider filter takes them out.
    this.wide = Math.max(1, speed);
  }

  push(planes: Planes): Planes {
    this.tape.add(planes);
    return this.run(this.tape.end - Math.ceil(REACH * this.wide));
  }

  flush(): Planes {
    return this.run(this.tape.end);
  }

  private run(limit: number): Planes {
    const { tape, wide, speed } = this;
    const reach = Math.ceil(REACH * wide);
    const n = Math.max(0, Math.ceil(limit / speed) - this.made);
    const out = Array.from({ length: this.channels }, () => new Float32Array(n));
    const taps = new Float32Array(2 * reach + 1);
    for (let i = 0; i < n; i++) {
      const at = (this.made + i) * speed;
      const mid = Math.round(at);
      let sum = 0;
      for (let k = -reach; k <= reach; k++) {
        const x = (mid + k - at) / wide;
        const v = Math.abs(x) >= REACH ? 0 : x === 0 ? 1 : ((Math.sin(Math.PI * x) / (Math.PI * x)) * (1 + Math.cos((Math.PI * x) / REACH))) / 2;
        taps[k + reach] = v;
        sum += v;
      }
      for (let c = 0; c < this.channels; c++) {
        let v = 0;
        for (let k = -reach; k <= reach; k++) v += taps[k + reach] * tape.read(c, mid + k);
        out[c][i] = v / sum;
      }
    }
    this.made += n;
    tape.forget(Math.floor(this.made * speed) - reach - 1);
    return out;
  }
}
