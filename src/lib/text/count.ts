export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  /** Minutes, at 238 words a minute (an average adult reading silently). */
  readingMinutes: number;
  /** Minutes, at 140 words a minute (a calm talk). */
  speakingMinutes: number;
  /** The most used words of 3 or more letters, leaving out common small words. */
  topWords: { word: string; count: number }[];
}

const STOP = new Set(
  "the and for are but not you all any can her was one our out his has had how its may new now old see two way who did get let put say she too use that with have this will your from they know want been good much some time very when come here just like long make many more only over such take than them well were what into also each most other which their there these would about could after first where those being should".split(" "),
);

/** Words, using the browser's word rules so apostrophes, hyphens and languages without spaces (Chinese, Japanese, Thai) count properly. */
function wordsOf(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: "word" });
    const out: string[] = [];
    let joinNext = false;
    for (const s of seg.segment(text)) {
      if (s.isWordLike) {
        // "well-known" counts as one word, like in word processors.
        if (joinNext && out.length) out[out.length - 1] += "-" + s.segment;
        else out.push(s.segment);
        joinNext = false;
      } else joinNext = (s.segment === "-" || s.segment === "‑") && out.length > 0 && text[s.index - 1] !== " ";
    }
    return out;
  }
  return text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [];
}

function sentencesOf(text: string): number {
  if (!text.trim()) return 0;
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: "sentence" });
    return [...seg.segment(text)].filter((s) => /[\p{L}\p{N}]/u.test(s.segment)).length;
  }
  return text.split(/[.!?。！？]+\s*/).filter((s) => /[\p{L}\p{N}]/u.test(s)).length;
}

export function countText(text: string): TextStats {
  const words = wordsOf(text);
  const chars = [...text];
  const freq = new Map<string, number>();
  for (const w of words) {
    const k = w.toLocaleLowerCase().replace(/’/g, "'");
    if ([...k].length < 3 || STOP.has(k) || /^\d+$/.test(k)) continue;
    freq.set(k, (freq.get(k) ?? 0) + 1);
  }
  return {
    words: words.length,
    characters: chars.length,
    charactersNoSpaces: chars.filter((c) => !/\s/.test(c)).length,
    sentences: sentencesOf(text),
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
    lines: text ? text.split(/\r\n|\r|\n/).length : 0,
    readingMinutes: words.length / 238,
    speakingMinutes: words.length / 140,
    topWords: [...freq]
      .filter(([, n]) => n > 1)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([word, count]) => ({ word, count })),
  };
}

/** "Under a minute", "1 min", "4 min 30 s" */
export function formatMinutes(min: number): string {
  if (min <= 0) return "0 s";
  const s = Math.round(min * 60);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r >= 5 ? `${m} min ${r} s` : `${m} min`;
}
