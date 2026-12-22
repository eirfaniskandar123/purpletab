import { describe, expect, it } from "vitest";
import { type Planes, type SpeedChanger, Stretcher, Varispeed } from "./stretch";

const RATE = 48000;
const tone = (hz: number, seconds: number) => Float32Array.from({ length: RATE * seconds }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / RATE));

/** Runs sound through in pieces of uneven length, like the decoder hands it over. */
function run(c: SpeedChanger, planes: Planes): Planes {
  const parts: Planes[] = [];
  for (let at = 0, k = 0; at < planes[0].length; k++) {
    const n = [1024, 960, 333][k % 3];
    parts.push(c.push(planes.map((p) => p.subarray(at, at + n))));
    at += n;
  }
  parts.push(c.flush());
  const total = parts.reduce((n, p) => n + p[0].length, 0);
  return planes.map((_, ch) => {
    const out = new Float32Array(total);
    let at = 0;
    for (const p of parts) {
      out.set(p[ch], at);
      at += p[ch].length;
    }
    return out;
  });
}
/** How high a tone is, from how often it crosses zero in the middle part. */
function pitch(p: Float32Array): number {
  const [a, b] = [Math.floor(p.length * 0.2), Math.floor(p.length * 0.8)];
  let n = 0;
  for (let i = a + 1; i < b; i++) if (p[i - 1] < 0 && p[i] >= 0) n++;
  return (n * RATE) / (b - a);
}
const loud = (p: Float32Array) => Math.sqrt(p.reduce((s, v) => s + v * v, 0) / p.length);

describe.each([0.25, 0.5, 0.75, 1.25, 1.5, 2, 4, 8])("at %f×", (speed) => {
  const source = tone(220, speed > 2 ? 4 : 1); // long enough to count waves in what's left of it
  it("keeps the pitch and gets the length right", () => {
    const [left, right] = run(new Stretcher(2, RATE, speed), [source, source]);
    expect(Math.abs(left.length - source.length / speed)).toBeLessThanOrEqual(1);
    expect(Math.abs(pitch(left) / 220 - 1)).toBeLessThan(0.03);
    expect(Math.abs(loud(left) / loud(source) - 1)).toBeLessThan(0.1);
    expect(right.every((v, i) => v === left[i])).toBe(true);
  });
  it("lets the pitch follow the speed", () => {
    const [p] = run(new Varispeed(1, RATE, speed), [source]);
    expect(Math.abs(p.length - source.length / speed)).toBeLessThanOrEqual(1);
    expect(Math.abs(pitch(p) / (220 * speed) - 1)).toBeLessThan(0.03);
  });
});

it("handles a sound shorter than one slice", () => {
  for (const c of [new Stretcher(1, RATE, 2), new Varispeed(1, RATE, 2)]) expect(run(c, [tone(220, 1).subarray(0, 200)])[0].length).toBe(100);
});
