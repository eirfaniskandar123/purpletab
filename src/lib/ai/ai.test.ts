import { statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import LETTERS from "./letters.json";
import { firstLoad, MODELS } from "./models";
import { boxesFrom, type Box, countWords, dropRepeats, findSize, layOut, looksRead, onItsSide, readLetters, smallestBox, standUp, type Strip, swapWord, textOf, wordsOf } from "./ocr";
import { Clock, timeLeft } from "./pool";
import { EDGE, firstFrame, framePixels, moveFrame, paperFor, SCALE, sizeFrame, spreadColour, TILE, tiles, upscaleTile } from "./upscale";
import { addPart, cleanSound, fft, LATE, levels, partSound, peaks, placer, quieter, quietText, voiceParts } from "./voice";
import START from "./voice-state.json";

describe("models", () => {
  it("says the real size of every file", () => {
    for (const m of Object.values(MODELS)) expect(statSync(`public${m.url}`).size).toBe(m.bytes);
    expect(firstLoad(["find", "read"])).toBe("15.7");
    expect(firstLoad(["voice"])).toBe("13.3");
    expect(firstLoad(["upscale"])).toBe("7.7");
  });
  it("knows every letter the reader can answer with", () => {
    expect(LETTERS).toHaveLength(837);
    expect(LETTERS.at(-1)).toBe(" ");
    for (const c of ["A", "z", "0", "'", '"', "\\", "é", "ß", "€"]) expect(LETTERS).toContain(c);
    expect(START.start).toHaveLength(481 + 96);
    expect(START.size).toBeGreaterThan(START.start.length);
  });
});

describe("time left", () => {
  it("waits for something to go by", () => {
    let t = 1;
    const c = new Clock(() => t);
    expect(c.left(0)).toBe("");
    t += 1000;
    expect(c.left(0.1)).toBe("");
    t += 9000;
    expect(c.left(0.5)).toBe("about 10 seconds left");
    expect(timeLeft(1)).toBe("about 5 seconds left");
    expect(timeLeft(150)).toBe("about 3 minutes left");
  });
});

describe("upscale", () => {
  it("covers every pixel once", () => {
    for (const [w, h] of [[1, 1], [128, 128], [129, 300], [567, 425]]) {
      const seen = new Uint8Array(w * h);
      for (const t of tiles(w, h)) {
        expect(t.x + t.w).toBeLessThanOrEqual(w);
        expect(t.w).toBeLessThanOrEqual(TILE + 2 * EDGE);
        const [cx, cy, cw, ch] = t.crop;
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) seen[(t.y + cy + y) * w + t.x + cx + x]++;
      }
      expect(seen.every((v) => v === 1)).toBe(true);
    }
  });
  /** Stands in for the model: every pixel becomes a square of the same colour. */
  const copy = async (d: Float32Array, w: number, h: number) => {
    const [W, H] = [w * SCALE, h * SCALE];
    const out = new Float32Array(3 * W * H);
    for (let c = 0; c < 3; c++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[c * W * H + y * W + x] = d[c * w * h + Math.floor(y / SCALE) * w + Math.floor(x / SCALE)];
    return out;
  };
  it("keeps the right part of a tile, with its colours and its shape", async () => {
    const [w, h] = [6, 5];
    const px = new Uint8ClampedArray(w * h * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) % 256));
    px[(2 * w + 3) * 4 + 3] = 0;
    const out = await upscaleTile(px, w, h, [1, 1, 4, 3], copy);
    expect(out).toHaveLength(16 * 12 * 4);
    const at = (x: number, y: number) => [...out.slice((y * 16 + x) * 4, (y * 16 + x) * 4 + 4)];
    expect(at(0, 0)).toEqual([...px.slice((w + 1) * 4, (w + 1) * 4 + 4)]);
    expect(at(15, 11)).toEqual([...px.slice((3 * w + 4) * 4, (3 * w + 4) * 4 + 4)]);
    expect(at(8, 4)[3]).toBe(0);
  });
  it("doesn't run the model on empty parts", async () => {
    const out = await upscaleTile(new Uint8ClampedArray(64), 4, 4, [0, 0, 4, 4], () => Promise.reject(new Error("ran")));
    expect(out.every((v) => v === 0)).toBe(true);
  });
  it("gives see-through pixels their neighbour's colour", () => {
    const px = new Uint8ClampedArray(5 * 4);
    px.set([200, 100, 50, 255], 0);
    const out = spreadColour(px, 5, 1);
    expect([...out.slice(16, 20)]).toEqual([200, 100, 50, 0]);
  });
  it("frames a part inside the picture and under the limit", () => {
    const f = firstFrame(4000, 3000, 2e6);
    const p = framePixels(f, 4000, 3000);
    expect(p.w * p.h).toBeLessThanOrEqual(2e6);
    const end = framePixels(moveFrame(f, 9, 9), 4000, 3000);
    expect(end.x + end.w).toBe(4000);
    expect(end.y + end.h).toBe(3000);
    expect(sizeFrame({ x: 0.5, y: 0.2, size: 0.1 }, 2).size).toBe(0.5);
    expect(paperFor(4000, 3000)).toBe("A3");
    expect(paperFor(800, 600)).toBeNull();
  });
});

const strip = (text: string, x: number, y: number, o: { h?: number; t?: number; sure?: number } = {}): Strip => {
  const h = o.h ?? 20;
  const w = text.length * h * 0.5;
  const box: Box = { x: x + w / 2, y, w, h, t: o.t ?? 0 };
  return { box, words: wordsOf(box, [...text].map((c, i) => [c, o.sure ?? 0.99, (i + 0.5) / text.length])) };
};

describe("text from a picture", () => {
  it("sizes the picture for the finder", () => {
    expect(findSize(4000, 3000)).toEqual([1600, 1216]);
    expect(findSize(300, 20)).toEqual([608, 32]);
  });
  it("reads letters once, and doubled letters twice", () => {
    const say = [1, 1, 0, 2, 2, 0, 2, 3];
    const data = say.flatMap((k) => [0, 1, 2, 3].map((c) => (c === k ? 0.9 : 0.03)));
    expect(readLetters(data, 8, 4, ["h", "e", " "]).map((l) => l[0]).join("")).toBe("hee ");
  });
  it("finds a turned line", () => {
    const pts: [number, number][] = [];
    for (let u = -50; u <= 50; u++) for (let v = -5; v <= 5; v++) pts.push([100 + u * Math.cos(0.2) - v * Math.sin(0.2), 80 + u * Math.sin(0.2) + v * Math.cos(0.2)]);
    const b = smallestBox(pts)!;
    expect(b.t).toBeCloseTo(0.2, 2);
    expect(b.w).toBeCloseTo(100, 0);
    expect(b.h).toBeCloseTo(10, 0);
  });
  it("turns the finder's map into boxes in the picture's own pixels", () => {
    const map = new Float32Array(100 * 50);
    for (let y = 20; y < 26; y++) for (let x = 10; x < 70; x++) map[y * 100 + x] = 0.9;
    map[5] = 0.9; // a speck
    const [b, ...more] = boxesFrom(map, 100, 50, 200, 100);
    expect(more).toHaveLength(0);
    expect(b.x).toBeCloseTo(79, 0);
    expect(b.y).toBeCloseTo(45, 0);
    expect(b.h).toBeGreaterThan(12);
    expect(onItsSide([b])).toBe(false);
    expect(onItsSide([{ ...b, t: 1.5 }])).toBe(true);
  });
  it("keeps prices with their items, even on a tilted photo", () => {
    const t = 0.05;
    const rows = ["Roti canai", "Teh tarik", "Nasi lemak"].flatMap((n, i) => [strip(n, 10, 50 + i * 30, { t }), strip(`${i + 1}.50`, 400, 50 + i * 30 + Math.tan(t) * 370, { t })]);
    expect(textOf(layOut(rows.reverse()), "lines").text).toBe("Roti canai\t1.50\nTeh tarik\t2.50\nNasi lemak\t3.50");
  });
  it("starts a new paragraph after a wider gap, and joins lines up when asked", () => {
    const lines = layOut([strip("The hall is closed", 10, 20), strip("on Friday.", 10, 45), strip("Thank you", 10, 110), strip("all.", 10, 135)]);
    expect(textOf(lines, "lines").text).toBe("The hall is closed\non Friday.\n\nThank you\nall.");
    const { text, at } = textOf(lines, "joined", { "1.0.0": "by" });
    expect(text).toBe("The hall is closed by Friday.\n\nThank you all.");
    expect(text.slice(...at["1.0.1"])).toBe("Friday.");
    expect(countWords(text)).toBe(9);
  });
  it("splits a missed space after a full stop, and doubts a letter o among digits", () => {
    expect(strip("anda.Notis kedua", 0, 0).words.map((w) => w.text)).toEqual(["anda.", "Notis", "kedua"]);
    expect(strip("www.Site.com A.Bakar", 0, 0).words).toHaveLength(3);
    expect(strip("RM 5oo 500", 0, 0).words.map((w) => w.sure < 0.8)).toEqual([false, true, false]);
  });
  it("keeps a comma once when two boxes both read it", () => {
    // Places and sureness as they came from a real scan: the boxes overlap by about one letter.
    const read = (text: string, left: number, w: number, sure: Record<number, number> = {}, y = 50) => ({
      box: { x: left + w / 2, y, w, h: 30, t: 0 },
      letters: [...text].map((c, i): [string, number, number] => [c, sure[i] ?? 0.99, (i + 0.5) / text.length]),
    });
    const both = (a: ReturnType<typeof read>, b: ReturnType<typeof read>) => {
      const lines = layOut(dropRepeats([b, a]).map((r) => ({ box: r.box, words: wordsOf(r.box, r.letters) })));
      return textOf(lines, "lines").text.replace(/\s+/g, " ");
    };
    expect(both(read("Sticky notes,", 0, 130), read(", 12 pads", 119, 90))).toBe("Sticky notes, 12 pads");
    expect(both(read("Sticky notes, ", 0, 140), read(",12 pads", 119, 80))).toBe("Sticky notes, 12 pads");
    // A half-seen comma read as something else gives way to the surer one, on either side.
    expect(both(read("Divider,", 0, 80), read("; 10 parts", 69, 100, { 0: 0.55 }))).toBe("Divider, 10 parts");
    expect(both(read("Divider.", 0, 80, { 7: 0.5 }), read(", 10 parts", 69, 100))).toBe("Divider , 10 parts");
    // Different places, different marks, digits and other lines are left alone.
    expect(both(read("Yes,", 0, 40), read(", no", 52, 40))).toBe("Yes, , no");
    expect(both(read("(5)", 0, 30), read("- 2", 19, 30))).toBe("(5) - 2");
    expect(both(read("Room 1", 0, 60), read("1 bed", 49, 50))).toBe("Room 1 1 bed");
    expect(both(read("Paper,", 0, 60), read(", ink", 49, 50, {}, 90))).toBe("Paper, , ink");
  });
  it("stands a lone digit up again", () => {
    const line: Box = { x: 100, y: 50, w: 200, h: 20, t: 0.02 };
    const [, one] = standUp([line, { x: 300, y: 50, w: 20, h: 9, t: Math.PI / 2 }]);
    expect([one.w, one.h]).toEqual([9, 20]);
    expect(one.t).toBeCloseTo(0, 5);
  });
  it("reads columns one after the other", () => {
    const l = [0, 1, 2, 3].map((i) => strip(`left line number ${i}`, 0, 20 + i * 25));
    const r = [0, 1, 2, 3].map((i) => strip(`right line number ${i}`, 300, 20 + i * 25));
    const text = textOf(layOut([...l, ...r]), "lines").text;
    expect(text.indexOf("left line number 3")).toBeLessThan(text.indexOf("right line number 0"));
  });
  it("doesn't pass a jumble off as text", () => {
    expect(looksRead([])).toBe(false);
    expect(looksRead(layOut([strip("Hello there", 0, 20)]))).toBe(true);
    expect(looksRead(layOut([strip("l1~ fq,", 0, 20, { sure: 0.4 })]))).toBe(false);
  });
  it("changes edited text only when it's clear which word is meant", () => {
    expect(swapWord("utama dan ut", "ut", "at")).toBe("utama dan at");
    expect(swapWord("ut ut", "ut", "at")).toBeNull();
    expect(swapWord("RM1.50", "x", "y")).toBeNull();
    expect(swapWord("cost $5", "$5", "$&6")).toBe("cost $&6");
  });
});

const noise = (n: number, seed = 7) => {
  let s = seed;
  return Float32Array.from({ length: n }, () => ((s = (s * 16807) % 2147483647) / 2147483647) * 0.6 - 0.3);
};

describe("voice cleanup", () => {
  it("transforms and comes back", () => {
    const x = noise(960);
    const [r, i] = fft(x, new Float32Array(960)).map((a) => a.slice());
    let [re, im] = [0, 0];
    for (let k = 0; k < 960; k++) {
      re += x[k] * Math.cos((2 * Math.PI * 7 * k) / 960);
      im -= x[k] * Math.sin((2 * Math.PI * 7 * k) / 960);
    }
    expect(r[7]).toBeCloseTo(re, 8);
    expect(i[7]).toBeCloseTo(im, 8);
    const [b] = fft(r, i, true);
    for (let k = 0; k < 960; k += 37) expect(b[k] / 960).toBeCloseTo(x[k], 8);
  });
  it("puts the parts back in place, with nothing lost at the joins or at the end", async () => {
    const size = 9600;
    const x = noise(24_321);
    const out = new Float32Array(x.length);
    for (const p of voiceParts(x.length, size)) {
      // Stands in for the model: it changes nothing, and answers four pieces late like the real one.
      const late: Float32Array[] = Array.from({ length: LATE / 480 }, () => new Float32Array(962));
      const clean = await cleanSound(partSound(x, p), p.from - p.start, p.to - p.from, async (t) => {
        late.push(t);
        return late.shift()!;
      });
      addPart(out, p, clean, size);
    }
    let worst = 0;
    for (let i = 0; i < x.length; i++) worst = Math.max(worst, Math.abs(out[i] - x[i]));
    expect(worst).toBeLessThan(1e-5);
  });
  it("says how much quieter the gaps are", () => {
    const before = noise(48_000);
    const after = before.map((v, i) => (i < 24_000 ? v : v * 0.1));
    const l = levels(before, after, before.length);
    expect(quieter(l, 0)).toBeCloseTo(0, 5);
    expect(quieter(l, 1)).toBeCloseTo(20, 1);
    expect(quietText(quieter(l, 1))).toBe("20 dB quieter");
    expect(quietText(64)).toBe("Almost silent");
    expect(quietText(quieter(levels(new Float32Array(9600), new Float32Array(9600), 9600), 1))).toBe("No change");
    expect(peaks(Float32Array.from([0, -0.5, 0.2, 0.1]), 4, 2)[0]).toBeCloseTo(0.5);
  });
  it("closes one-sample cracks and keeps real gaps", () => {
    const at = placer(48_000);
    expect(at(0, 1024)).toBe(0);
    expect(at(1025 / 48_000, 1024)).toBe(1024);
    expect(at(1, 1024)).toBe(48_000);
  });
});
