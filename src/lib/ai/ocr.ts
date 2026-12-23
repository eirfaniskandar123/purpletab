/**
 * Text from a picture: the sums around the two models. The first model marks where there's text, the second reads one
 * strip at a time. Everything here is plain numbers in and out, so it can be tested without a browser.
 */

/** The longest side the finder sees. Small pictures are enlarged, at most twice. */
export const FIND_SIDE = 1600;
/** Height of a strip the reader takes. */
export const STRIP = 48;
/** Below this, a word is marked for the visitor to check. */
export const UNSURE = 0.8;

export function findSize(w: number, h: number): [number, number] {
  const k = Math.min(FIND_SIDE / Math.max(w, h), 2);
  const fit = (v: number) => Math.max(32, Math.round((v * k) / 32) * 32);
  return [fit(w), fit(h)];
}

const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

/** The model was trained on pictures with blue first, and with these averages in that order. */
export function detectorInput(rgba: Uint8ClampedArray, w: number, h: number): Float32Array {
  const n = w * h;
  const out = new Float32Array(3 * n);
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) out[c * n + i] = (rgba[i * 4 + 2 - c] / 255 - MEAN[c]) / STD[c];
  return out;
}

export function stripInput(rgba: Uint8ClampedArray, w: number): Float32Array {
  const n = w * STRIP;
  const out = new Float32Array(3 * n);
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) out[c * n + i] = rgba[i * 4 + 2 - c] / 127.5 - 1;
  return out;
}

/** A letter, how sure the reader is (0 to 1), and where it stands along the strip (0 to 1). */
export type Letter = [string, number, number];

/** The reader's answer as letters. Every step gives one letter or none, and a letter that lasts several steps counts once. */
export function readLetters(data: ArrayLike<number>, steps: number, classes: number, letters: string[]): Letter[] {
  const out: Letter[] = [];
  let last = 0;
  for (let t = 0; t < steps; t++) {
    let best = 0;
    let sure = -1;
    for (let c = 0; c < classes; c++) {
      const v = data[t * classes + c];
      if (v > sure) [sure, best] = [v, c];
    }
    if (best && best !== last) out.push([letters[best - 1], sure, (t + 0.5) / steps]);
    last = best;
  }
  return out;
}

/** A turned box in the picture's pixels: centre, width along the text, height, and angle in radians. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  t: number;
}

type Point = [number, number];

function hull(points: Point[]): Point[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const r: Point[] = [];
    for (const q of list) {
      while (r.length > 1 && cross(r[r.length - 2], r[r.length - 1], q) <= 0) r.pop();
      r.push(q);
    }
    r.pop();
    return r;
  };
  return [...half(p), ...half(p.reverse())];
}

/** The smallest turned box around some points. Text runs along the longer side. */
export function smallestBox(points: Point[]): Box | null {
  const h = hull(points);
  let best: (Box & { area: number }) | null = null;
  for (let i = 0; i < h.length; i++) {
    const [a, b] = [h[i], h[(i + 1) % h.length]];
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const [c, s] = [Math.cos(t), Math.sin(t)];
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, y] of h) {
      const u = x * c + y * s;
      const v = -x * s + y * c;
      [u0, u1, v0, v1] = [Math.min(u0, u), Math.max(u1, u), Math.min(v0, v), Math.max(v1, v)];
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) {
      const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
      best = { area, x: u * c - v * s, y: u * s + v * c, w: u1 - u0, h: v1 - v0, t };
    }
  }
  if (!best) return null;
  let { w, h: high, t } = best;
  if (high > w) {
    [w, high] = [high, w];
    t += Math.PI / 2;
  }
  while (t > Math.PI / 2) t -= Math.PI;
  while (t <= -Math.PI / 2) t += Math.PI;
  return { x: best.x, y: best.y, w, h: high, t };
}

/** The finder's map as boxes, in the pixels of a picture of `width` × `height`. The map marks the middle of each line, so boxes grow a little. */
export function boxesFrom(map: ArrayLike<number>, w: number, h: number, width: number, height: number): Box[] {
  const seen = new Uint8Array(w * h);
  const out: Box[] = [];
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || map[i] <= 0.3) continue;
    const stack = [i];
    seen[i] = 1;
    const points: Point[] = [];
    let sum = 0;
    while (stack.length) {
      const q = stack.pop()!;
      const x = q % w;
      const y = (q - x) / w;
      sum += map[q];
      points.push([x, y]);
      const near = (j: number) => {
        if (!seen[j] && map[j] > 0.3) {
          seen[j] = 1;
          stack.push(j);
        }
      };
      if (x > 0) near(q - 1);
      if (x < w - 1) near(q + 1);
      if (y > 0) near(q - w);
      if (y < h - 1) near(q + w);
    }
    if (points.length < 10 || sum / points.length < 0.6) continue;
    const b = smallestBox(points);
    if (!b || b.h < 2) continue;
    const grow = ((b.w + 1) * (b.h + 1) * 1.5) / (2 * (b.w + b.h + 2));
    out.push({ x: (b.x * width) / w, y: (b.y * height) / h, w: ((b.w + 1 + 2 * grow) * width) / w, h: ((b.h + 1 + 2 * grow) * height) / h, t: b.t });
  }
  return out;
}

const middle = (list: number[], at = 0.5) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * at))];

/** Whether most of the text runs up or down the picture, so it's lying on its side. */
export function onItsSide(boxes: Box[]): boolean {
  const long = boxes.filter((b) => b.w > b.h * 3);
  return long.length > 0 && long.filter((b) => Math.abs(b.t) > Math.PI / 4).length > long.length / 2;
}

export interface Word {
  text: string;
  /** How sure the reader is about its least sure letter. */
  sure: number;
  x: number;
  y: number;
  w: number;
  h: number;
  t: number;
}

/** A strip's letters as words, each with its own box in the picture. */
export function wordsOf(b: Box, letters: Letter[]): Word[] {
  const step = letters.length > 1 ? (letters[letters.length - 1][2] - letters[0][2]) / (letters.length - 1) : 0.5;
  const groups: { text: string; sure: number; a: number; b: number }[] = [];
  let now: (typeof groups)[number] | null = null;
  letters.forEach(([ch, sure, at], i) => {
    if (!ch.trim()) {
      now = null;
      return;
    }
    // The space after a full stop is narrow, and the reader sometimes misses it: "today.Please" is two words.
    if (now && /\p{Lu}/u.test(ch) && /\p{Ll}/u.test(letters[i + 1]?.[0] ?? "") && /\p{Ll}{2}[.!?]$/u.test(now.text)) now = null;
    if (!now) groups.push((now = { text: "", sure: 1, a: at, b: at }));
    now.text += ch;
    now.sure = Math.min(now.sure, sure);
    now.b = at;
  });
  // A letter o among digits is nearly always a zero, so that's one to check.
  for (const g of groups) if (/\d[oO]|[oO]\d/.test(g.text)) g.sure = Math.min(g.sure, UNSURE - 0.01);
  return groups.map((g) => {
    const from = Math.max(0, g.a - step * 0.55);
    const to = Math.min(1, g.b + step * 0.55);
    const m = ((from + to) / 2 - 0.5) * b.w;
    return { text: g.text, sure: g.sure, x: b.x + m * Math.cos(b.t), y: b.y + m * Math.sin(b.t), w: (to - from) * b.w, h: b.h * 0.86, t: b.t };
  });
}

export interface Read {
  box: Box;
  letters: Letter[];
}
/** Marks that are easily taken for each other when they're cut in half. */
const DOTS = /[,;.]/;

/**
 * The finder sometimes cuts one line into two boxes that overlap at a comma, and both boxes read it: "Paper," and ", A4".
 * Where two boxes read a mark at the same spot, the surer one stays. Letters and digits are never dropped.
 */
export function dropRepeats(list: Read[]): Read[] {
  const out = list.map((r) => ({ ...r, letters: [...r.letters] }));
  const mark = (r: Read, last: boolean) => {
    const i = last ? r.letters.findLastIndex((l) => l[0].trim()) : r.letters.findIndex((l) => l[0].trim());
    if (i < 0 || /[\p{L}\p{N}]/u.test(r.letters[i][0])) return null;
    const [ch, sure, at] = r.letters[i];
    const m = (at - 0.5) * r.box.w;
    return { i, ch, sure, x: r.box.x + m * Math.cos(r.box.t), y: r.box.y + m * Math.sin(r.box.t) };
  };
  for (const a of out)
    for (const b of out) {
      if (a === b || a.box.x >= b.box.x) continue;
      const h = Math.min(a.box.h, b.box.h);
      if (Math.abs(a.box.x - b.box.x) > (a.box.w + b.box.w) / 2 + h) continue;
      const [p, q] = [mark(a, true), mark(b, false)];
      if (!p || !q || (p.ch !== q.ch && !(DOTS.test(p.ch) && DOTS.test(q.ch)))) continue;
      if (Math.hypot(p.x - q.x, p.y - q.y) > h * 0.3) continue;
      if (q.sure > p.sure) a.letters.splice(p.i, 1);
      else b.letters.splice(q.i, 1);
    }
  return out;
}

export interface Line {
  /** Starts a new paragraph. */
  para: boolean;
  /** Pieces with a wide gap between them, like the price at the end of a receipt line. */
  parts: Word[][];
}
export interface Strip {
  box: Box;
  words: Word[];
}

/** Splits strips into columns where a clear gap runs down the page, so newspapers read column by column. */
export function columnsOf(strips: Strip[]): Strip[][] {
  if (!strips.length) return [];
  const long = strips.filter((s) => s.box.w > s.box.h * 3).map((s) => s.box.t);
  const tilt = long.length ? middle(long) : 0;
  const at = new Map(strips.map((s) => [s, s.box.x * Math.cos(tilt) + s.box.y * Math.sin(tilt)]));
  const high = middle(strips.map((s) => s.box.h));
  const left = (s: Strip) => at.get(s)! - s.box.w / 2;
  const right = (s: Strip) => at.get(s)! + s.box.w / 2;
  const split = (list: Strip[], depth: number): Strip[][] => {
    if (list.length < 6 || depth > 3) return [list];
    const L = Math.min(...list.map(left));
    const R = Math.max(...list.map(right));
    // Real columns are mostly long lines. A list of prices isn't a column.
    const full = (g: Strip[]) => g.length > 2 && g.filter((s) => s.box.w > high * 7).length > g.length * 0.6;
    for (let x = L + (R - L) * 0.2; x < L + (R - L) * 0.8; x += high / 3) {
      const a = list.filter((s) => right(s) <= x + high * 0.4);
      const b = list.filter((s) => left(s) >= x - high * 0.4);
      if (a.length + b.length === list.length && full(a) && full(b)) return [...split(a, depth + 1), ...split(b, depth + 1)];
    }
    return [list];
  };
  return split(strips, 0);
}

/** Puts one column's strips into lines, top to bottom. A line follows its own slope, so a tilted photo keeps each price with its item. */
export function linesOf(strips: Strip[]): Line[] {
  const rows: Strip[][] = [];
  for (const s of [...strips].filter((x) => x.words.length).sort((a, b) => a.box.x - a.box.w / 2 - (b.box.x - b.box.w / 2))) {
    let best: [Strip[], number] | null = null;
    for (const r of rows) {
      const l = r[r.length - 1].box;
      if (s.box.x - s.box.w / 2 < l.x + l.w / 2 - Math.min(l.h, s.box.h) * 0.6) continue;
      const y = l.y + (s.box.x - l.x) * Math.tan((l.t + s.box.t) / 2);
      const off = Math.abs(y - s.box.y);
      if (off < Math.min(l.h, s.box.h) * 0.6 && (!best || off < best[1])) best = [r, off];
    }
    if (best) best[0].push(s);
    else rows.push([s]);
  }
  rows.sort((a, b) => a[0].box.y - b[0].box.y);
  const gaps = rows.slice(1).map((r, i) => r[0].box.y - rows[i][0].box.y);
  const usual = gaps.length ? middle(gaps, 0.3) : 0;
  return rows.map((r, i) => {
    const parts: Word[][] = [];
    r.forEach((s, k) => {
      const l = k ? r[k - 1].box : null;
      const wide = l && s.box.x - s.box.w / 2 - (l.x + l.w / 2) > Math.min(l.h, s.box.h) * 0.5;
      if (!l || wide) parts.push([...s.words]);
      else parts[parts.length - 1].push(...s.words);
    });
    return { para: i === 0 || gaps[i - 1] > usual * 1.25, parts };
  });
}

/** Everything read, in reading order. */
export function layOut(strips: Strip[]): Line[] {
  return columnsOf(strips).flatMap(linesOf);
}

export type Layout = "lines" | "joined";
/** Where a word is in the lines, like "3.0.2", so a click on the picture finds it in the text. */
export type Place = string;

/** The text, and where each word starts and ends in it. `fixed` holds words the visitor put right. */
export function textOf(lines: Line[], layout: Layout, fixed: Record<Place, string> = {}): { text: string; at: Record<Place, [number, number]> } {
  let text = "";
  const at: Record<Place, [number, number]> = {};
  lines.forEach((line, r) => {
    // A line with wide gaps is a row of a table, so it stays a line of its own.
    const table = line.parts.length > 1 || (r > 0 && lines[r - 1].parts.length > 1);
    if (r) text += line.para && !(table && layout === "lines") ? "\n\n" : layout === "joined" && !table ? " " : "\n";
    line.parts.forEach((part, p) => {
      if (p) text += "\t";
      part.forEach((w, k) => {
        if (k) text += " ";
        const place = `${r}.${p}.${k}`;
        const from = text.length;
        text += fixed[place] ?? w.text;
        at[place] = [from, text.length];
      });
    });
  });
  return { text, at };
}

export function wordsIn(lines: Line[]): [Place, Word, number][] {
  return lines.flatMap((l, r) => l.parts.flatMap((part, p) => part.map((w, k): [Place, Word, number] => [`${r}.${p}.${k}`, w, r])));
}

/** Handwriting and other alphabets come out as a jumble the reader isn't sure of. That's shown as "no printed text", not as text. */
export function looksRead(lines: Line[]): boolean {
  const words = wordsIn(lines).map(([, w]) => w);
  const letters = words.reduce((a, w) => a + w.text.length, 0);
  if (letters < 2) return false;
  const good = words.filter((w) => w.sure >= UNSURE).reduce((a, w) => a + w.text.length, 0);
  return good / letters >= 0.35;
}

/** Changes a word in text the visitor has edited by hand, but only when it's there exactly once as a whole word. */
export function swapWord(text: string, was: string, now: string): string | null {
  if (!was) return null;
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${was.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "gu");
  return (text.match(re) ?? []).length === 1 ? text.replace(re, () => now) : null;
}

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** A lone letter or digit is taller than wide, so its box comes out lying down. This stands it up again, in line with the rest. */
export function standUp(boxes: Box[]): Box[] {
  const long = boxes.filter((b) => b.w > b.h * 3 && Math.abs(b.t) <= Math.PI / 4).map((b) => b.t);
  if (!long.length) return boxes;
  const tilt = middle(long);
  return boxes.map((b) => {
    if (b.w > b.h * 2.6 || Math.abs(b.t - tilt) <= Math.PI / 4) return b;
    return { ...b, w: b.h, h: b.w, t: b.t > tilt ? b.t - Math.PI / 2 : b.t + Math.PI / 2 };
  });
}
