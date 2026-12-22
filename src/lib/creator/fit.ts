import { breakLines } from "@/lib/design/og-card";

/** Text that fits a box: the largest size that works, then lines of about even length. */

type Measure = (text: string) => number;
export interface FitText {
  size: number;
  /** From one line to the next, in pixels. */
  lead: number;
  lines: string[];
  /** Some of it didn't fit, even at the smallest size. */
  cut: boolean;
}
export interface FitBox {
  width: number;
  height: number;
  largest: number;
  smallest?: number;
  /** Line height, as a share of the size. */
  leading?: number;
}

/** Characters that may start a new line without a space before them (Chinese and Japanese). */
const WIDE = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/;

/** Breaks lines at `max`, and keeps the line breaks people typed. */
export function linesOf(text: string, max: number, measure: Measure): string[] {
  return text
    .split(/\r?\n/)
    .flatMap((p) => breakLines(p, max, measure))
    .filter(Boolean);
}

export function fitText(text: string, box: FitBox, measureAt: (size: number) => Measure): FitText {
  const { width, height, largest, smallest = 20, leading = 1.08 } = box;
  const words = text.trim().split(/\s+/).filter(Boolean);
  const whole = (max: number, m: Measure) => words.every((w) => WIDE.test(w) || m(w) <= max);
  let size = Math.max(smallest, Math.round(largest));
  let lines = linesOf(text, width, measureAt(size));
  while (size > smallest && (lines.length * size * leading > height || !whole(width, measureAt(size)))) {
    size = Math.max(smallest, size - 2);
    lines = linesOf(text, width, measureAt(size));
  }
  const measure = measureAt(size);
  const lead = size * leading;
  const room = Math.max(1, Math.floor(height / lead + 0.001));
  if (lines.length > room) {
    const kept = lines.slice(0, room);
    let last = kept[room - 1];
    while (last && measure(`${last}…`) > width) last = last.slice(0, -1).trimEnd();
    kept[room - 1] = `${last}…`;
    return { size, lead, lines: kept, cut: true };
  }
  for (let w = width - 12; w > width * 0.5; w -= 12) {
    const tighter = linesOf(text, w, measure);
    if (tighter.length !== lines.length || !whole(w, measure)) break;
    lines = tighter;
  }
  return { size, lead, lines, cut: false };
}

/** One line that never runs past its box. */
export function oneLine(text: string, max: number, measure: Measure): string {
  if (measure(text) <= max) return text;
  let t = text;
  while (t && measure(`${t}…`) > max) t = t.slice(0, -1).trimEnd();
  return `${t}…`;
}
