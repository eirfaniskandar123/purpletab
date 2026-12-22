/** Subtitles as plain data: reading and writing SRT and VTT, cutting a script into lines, and checking they can be read. */

export interface Line {
  id: number;
  start: number;
  end: number;
  text: string;
}
export type Span = Omit<Line, "id">;

/** The largest subtitle file that opens, and the most lines it may hold. A three hour film has about 2,500. */
export const SUBS_MAX_BYTES = 5 * 1024 * 1024;
export const MAX_LINES = 5000;
/** Letters a second most people can read. */
const READ_SPEED = 17;
export const MIN_LINE = 0.2;

const TIME = String.raw`(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})`;
const TIMES = new RegExp(String.raw`^\s*${TIME}\s*-->\s*${TIME}`);
const seconds = (h: string | undefined, m: string, s: string, ms: string) => Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, "0")) / 1000;

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", nbsp: " ", quot: '"', apos: "'", lrm: "", rlm: "" };
/** Styling is left out, and the words are kept. */
const plain = (text: string) =>
  text
    .replace(/\{\\[^}]*\}/g, "")
    .replace(/<\/?[a-z\d][^>]*>/gi, "")
    .replace(/&(amp|lt|gt|nbsp|quot|apos|lrm|rlm);/g, (_, n: string) => NAMED[n]);

/** Reads SRT and VTT. Anything that isn't a line with times is skipped. */
export function parseSubtitles(file: string): Span[] {
  const rows = file.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const out: Span[] = [];
  for (let i = 0; i < rows.length && out.length < MAX_LINES; i++) {
    const m = TIMES.exec(rows[i]);
    if (!m) continue;
    const words: string[] = [];
    while (++i < rows.length && rows[i].trim() && !TIMES.test(rows[i])) words.push(rows[i]);
    // Some files forget the empty line, so the next line's number ends up in this one.
    if (i < rows.length && TIMES.test(rows[i])) {
      if (/^\s*\d+\s*$/.test(words.at(-1) ?? "")) words.pop();
      i--;
    }
    const start = seconds(m[1], m[2], m[3], m[4]);
    const end = seconds(m[5], m[6], m[7], m[8]);
    const text = plain(words.join("\n")).trim();
    if (text && end > start) out.push({ start, end, text });
  }
  return out.sort((a, b) => a.start - b.start);
}

const stamp = (t: number, dot: string) => {
  const ms = Math.max(0, Math.round(t * 1000));
  const p = (n: number, k = 2) => String(n).padStart(k, "0");
  return `${p(Math.floor(ms / 3_600_000))}:${p(Math.floor(ms / 60_000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${dot}${p(ms % 1000, 3)}`;
};
/** An empty line would end the subtitle early, so those are taken out. */
const body = (text: string) => text.trim().replace(/\n\s*\n+/g, "\n");
const filled = (lines: Span[]) => lines.filter((l) => l.text.trim());

export const toSrt = (lines: Span[]) =>
  filled(lines)
    .map((l, i) => `${i + 1}\n${stamp(l.start, ",")} --> ${stamp(l.end, ",")}\n${body(l.text).replace(/-->/g, "→")}\n`)
    .join("\n");

export const toVtt = (lines: Span[]) =>
  `WEBVTT\n\n${filled(lines)
    .map((l) => `${stamp(l.start, ".")} --> ${stamp(l.end, ".")}\n${body(l.text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}\n`)
    .join("\n")}`;

/* ---------------- From a script ---------------- */

/** The longest a line gets when a script is cut. It fits in two rows. */
export const LONGEST = 64;
const WIDE = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/;

/** Up to a full stop with a space after it, so "3.50" and "site.com" stay whole. Chinese and Japanese stops need no space. */
const SENTENCE = /.+?(?:[.!?…]+["”’')\]]*(?=\s|$)|[。！？]+[”’」』)]*|$)/g;
const SHORTENED = /\b(?:Mr|Mrs|Ms|Dr|Prof|St|vs|No|e\.g|i\.e)\.$/;

/** Cuts a script into lines of a comfortable length. New sentences start new lines. */
export function cutScript(script: string): string[] {
  const out: string[] = [];
  const sentences: string[] = [];
  let open = "";
  for (const piece of script.split(/\n+/).flatMap((row) => row.match(SENTENCE) ?? [])) {
    open += piece;
    if (SHORTENED.test(open)) continue;
    sentences.push(open);
    open = "";
  }
  sentences.push(open);
  for (const sentence of sentences) {
    const words = sentence.trim().split(/\s+/).filter(Boolean);
    const total = words.join(" ").length;
    if (!total) continue;
    // Chinese and Japanese have no spaces, so those are cut by length.
    if (words.length < 3 && WIDE.test(sentence) && total > LONGEST / 2) {
      for (let i = 0; i < total; i += LONGEST / 2) out.push(words.join(" ").slice(i, i + LONGEST / 2));
      continue;
    }
    // Aiming for even pieces avoids a last line with one word in it.
    const aim = total / Math.ceil(total / LONGEST);
    let line = "";
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (line && (next.length > LONGEST || line.length >= aim)) {
        out.push(line);
        line = w;
      } else line = next;
    }
    if (line) out.push(line);
  }
  return out;
}

/** Spreads lines over a video. Longer ones get more time. */
export function spread(texts: string[], duration: number): Span[] {
  const weight = (t: string) => t.length + 8;
  const all = texts.reduce((n, t) => n + weight(t), 0);
  let at = 0;
  return texts.map((text) => {
    const start = at;
    at += (weight(text) / all) * duration;
    return { start: tidy(start), end: tidy(Math.min(duration, at)), text };
  });
}

export const tidy = (t: number) => Math.round(t * 1000) / 1000;

/* ---------------- Editing ---------------- */

/** What makes a line hard to follow, in words ready to show. */
export function issues(lines: Span[], i: number): string[] {
  const { start, end, text } = lines[i];
  const length = text.replace(/\s+/g, " ").trim().length;
  if (!length) return ["No words yet, so this line isn't saved."];
  const out: string[] = [];
  const next = lines[i + 1];
  if (next && end > next.start + 0.001) out.push("Runs into the next line.");
  const need = length / READ_SPEED;
  const time = end - start;
  if (time < need - 0.05) out.push(`Too quick to read. Give it about ${need.toFixed(1)} seconds, or use fewer words.`);
  else if (time < 0.7) out.push("On screen for less than a second.");
  return out;
}

/** The line on screen at a moment. When two overlap, the later one wins. */
export function lineAt(lines: Span[], t: number): number {
  // This runs for every picture of a video, so a long list isn't walked from end to end.
  let low = 0;
  let high = lines.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (lines[mid].start <= t) low = mid + 1;
    else high = mid;
  }
  for (let i = low - 1; i >= Math.max(0, low - 20); i--) if (t < lines[i].end) return i;
  return -1;
}

/** Cuts one line in two near its middle, after a comma or full stop when there's one close by. Null for a single word. */
export function splitLine({ start, end, text }: Span): [Span, Span] | null {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return null;
  let at = 1;
  let best = Infinity;
  for (let k = 1; k < words.length; k++) {
    const uneven = Math.abs(words.slice(0, k).join(" ").length - words.slice(k).join(" ").length);
    const score = uneven - (/[,.;:!?、。，]$/.test(words[k - 1]) ? 14 : 0);
    if (score < best) [best, at] = [score, k];
  }
  const a = words.slice(0, at).join(" ");
  const b = words.slice(at).join(" ");
  const mid = tidy(start + ((end - start) * a.length) / (a.length + b.length));
  return [
    { start, end: mid, text: a },
    { start: mid, end, text: b },
  ];
}

/**
 * Timing by tapping: line `i` starts at `t`, which also ends the line before it.
 * Lines still to come move out of the way, so the order always holds.
 */
export function tapLine<T extends Span>(lines: T[], i: number, t: number, duration: number): T[] {
  const out = lines.map((l) => ({ ...l }));
  if (i > 0) out[i - 1].end = tidy(Math.min(duration, Math.max(out[i - 1].start + MIN_LINE, t)));
  if (i >= out.length) return out;
  let from = tidy(Math.min(duration - MIN_LINE, Math.max(t, i ? out[i - 1].end : 0)));
  for (let k = i; k < out.length; k++) {
    if (k > i && out[k].start >= from) break;
    const length = Math.max(MIN_LINE, out[k].end - out[k].start);
    out[k].start = tidy(Math.min(from, duration - MIN_LINE));
    out[k].end = tidy(Math.min(duration, out[k].start + length));
    from = out[k].end;
  }
  return out;
}

/** Where a dragged block may go: it stops at its neighbours and at the ends of the video. */
export function dragLine(lines: Span[], i: number, part: "start" | "end" | "all", by: number, duration: number): [number, number] {
  const { start, end } = lines[i];
  const low = Math.min(start, lines[i - 1]?.end ?? 0);
  const high = Math.max(end, lines[i + 1]?.start ?? duration);
  // Never past the start of the next line, also when the two overlap: the lines have to stay in order.
  if (part === "start") return [tidy(Math.max(low, Math.min(end - MIN_LINE, lines[i + 1]?.start ?? duration, start + by))), end];
  if (part === "end") return [start, tidy(Math.min(high, Math.max(start + MIN_LINE, end + by)))];
  const d = Math.max(low - start, Math.min(high - end, by));
  return [tidy(start + d), tidy(end + d)];
}
