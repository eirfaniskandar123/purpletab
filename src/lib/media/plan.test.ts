import { describe, expect, it } from "vitest";
import { createGif } from "@/lib/image/gif";
import { clampRange, clock, fitSide, gifTimes, guessGifBytes, MB, planVideo, readClock, retryBps, stem } from "./plan";

describe("times", () => {
  it("writes and reads clock times", () => {
    expect(clock(65.34)).toBe("1:05.3");
    expect(clock(59.96)).toBe("1:00.0");
    expect(clock(3723)).toBe("1:02:03.0");
    expect(clock(9.4, 0)).toBe("0:09");
    expect(readClock("1:05.3")).toBeCloseTo(65.3);
    expect(readClock("65,3")).toBeCloseTo(65.3);
    expect(readClock("1:02:03")).toBe(3723);
    for (const bad of ["", "abc", "1:2:3:4", "-5", "1.5:20"]) expect(readClock(bad), bad).toBeNull();
  });

  it("keeps a selection inside the file", () => {
    expect(clampRange(-2, 50, 10)).toEqual([0, 10]);
    expect(clampRange(8, 5, 10, "start")).toEqual([8, 8.1]);
    expect(clampRange(8, 5, 10, "end")).toEqual([4.9, 5]);
    expect(clampRange(20, 5, 10, "start")).toEqual([9.9, 10]);
    expect(clampRange(0, 0, 0.05, "end")).toEqual([0, 0.05]);
    // With a longest length, the other end follows.
    expect(clampRange(0, 60, 100, "start", { max: 30 })).toEqual([0, 30]);
    expect(clampRange(0, 60, 100, "end", { max: 30 })).toEqual([30, 60]);
  });
});

describe("planVideo", () => {
  const hd = { width: 1920, height: 1080, fps: 30, audio: true };

  it("never plans more bits than the target holds", () => {
    for (const duration of [5, 60, 300]) {
      const p = planVideo({ ...hd, targetBytes: 20 * MB, duration })!;
      expect(((p.videoBps + p.audioBps) * duration) / 8).toBeLessThanOrEqual(20 * MB);
    }
  });

  it("keeps the size when there are enough bits, and shrinks it when there aren't", () => {
    expect(planVideo({ ...hd, targetBytes: 64 * MB, duration: 30 })).toMatchObject({ width: 1920, height: 1080 });
    const long = planVideo({ ...hd, targetBytes: 20 * MB, duration: 180 })!;
    expect(long.height).toBeLessThan(1080);
    expect(long.width % 2 + (long.height % 2)).toBe(0);
  });

  it("drops to 30 frames a second before making the picture smaller", () => {
    expect(planVideo({ ...hd, fps: 60, targetBytes: 20 * MB, duration: 40 })).toMatchObject({ height: 1080, fps: 30 });
  });

  it("doesn't use more bits than the original, and respects the largest side", () => {
    expect(planVideo({ ...hd, targetBytes: 500 * MB, duration: 10, sourceBps: 2_000_000 })!.videoBps).toBe(2_000_000);
    expect(planVideo({ ...hd, targetBytes: 64 * MB, duration: 10, maxSide: 480 })!.height).toBe(480);
  });

  it("says no when the result would be a blur", () => {
    expect(planVideo({ ...hd, targetBytes: 5 * MB, duration: 7200 })).toBeNull();
  });

  it("works for tall videos and never enlarges", () => {
    expect(fitSide(1080, 1920, 720)).toEqual({ width: 720, height: 1280 });
    expect(fitSide(320, 180, 720)).toEqual({ width: 320, height: 180 });
  });

  it("aims lower after a result that was too large", () => {
    expect(retryBps(1_000_000, 22 * MB, 20 * MB)).toBeLessThan(910_000);
  });
});

describe("GIF", () => {
  it("picks frame times and stops at the limit", () => {
    expect(gifTimes(1, 1.5, 10)).toEqual([1, 1.1, 1.2, 1.3, 1.4]);
    expect(gifTimes(0, 1000, 20)).toHaveLength(300);
    expect(guessGifBytes(1000, 400, 4, 11)).toBe(2000);
    expect(stem("my.holiday.mp4")).toBe("my.holiday");
  });

  it("stores only what changes between frames", async () => {
    const w = 200;
    const h = 120;
    const frame = (box: number) => {
      const d = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        const x = i % w;
        const on = x >= box && x < box + 4 && i < w * 4;
        // A noisy backdrop, which is what makes full frames large.
        d.set(on ? [255, 0, 0, 255] : [(i * 37) % 200, (i * 91) % 200, (i * 13) % 200, 255], i * 4);
      }
      return d;
    };
    const gif = await createGif(w, h, { delay: 100, loop: true });
    gif.add(frame(0));
    const first = gif.size();
    gif.add(frame(8));
    const second = gif.size() - first;
    expect(second).toBeLessThan(first / 3);
    const bytes = new Uint8Array(await gif.finish().arrayBuffer());
    expect(String.fromCharCode(...bytes.slice(0, 6))).toBe("GIF89a");
    expect(String.fromCharCode(...bytes)).toContain("NETSCAPE2.0");
  });
});
