/**
 * Caption helper: counts a caption the way each app does, and tidies its hashtags.
 * Limits are what the apps use as of December 2026, as far as public guides agree. They change, so the page says "about".
 */

export interface Platform {
  id: string;
  name: string;
  /** Most characters a post or caption can have. */
  max: number;
  /** About how many show before "more". */
  shown?: number;
  /** Most hashtags the app takes. */
  tags?: number;
  /** X counts emoji and wide letters as 2 and every link as 23. */
  weighted?: boolean;
  note: string;
}

export const PLATFORMS: Platform[] = [
  { id: "instagram", name: "Instagram", max: 2200, shown: 125, tags: 5, note: "About 125 show before \"more\". Up to 5 hashtags." },
  { id: "tiktok", name: "TikTok", max: 4000, shown: 100, note: "4,000 in the app. Apps that post for you may stop at 2,200." },
  { id: "x", name: "X", max: 280, weighted: true, note: "Emoji count as 2 and links as 23. Longer posts need Premium." },
  { id: "threads", name: "Threads", max: 500, tags: 1, note: "One topic tag per post." },
  { id: "bluesky", name: "Bluesky", max: 300, note: "No \"more\": the whole post shows." },
  { id: "linkedin", name: "LinkedIn", max: 3000, shown: 210, note: "About 210 show before \"see more\"." },
  { id: "youtube", name: "YouTube description", max: 5000, shown: 100, note: "The first line or two show under the video." },
  { id: "facebook", name: "Facebook", max: 63206, shown: 125, note: "Long posts fold after a few lines." },
];

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/** The characters a person sees: an emoji with a skin tone or a flag is one. */
export function graphemes(text: string): string[] {
  return segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);
}

const LINK = /https?:\/\/[^\s]+|\bwww\.[^\s]+/gi;
const WIDE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|[ᄀ-ᅟ⺀-〾ぁ-㏿㐀-䶿一-鿿ꥠ-꥿가-힣豈-﫿︰-﹏＀-｠￠-￦]/u;

/** How long the caption is on this app. */
export function countFor(text: string, p: Platform): number {
  if (!p.weighted) return graphemes(text).length;
  const links = text.match(LINK) ?? [];
  let n = links.length * 23;
  for (const g of graphemes(text.replace(LINK, ""))) n += WIDE.test(g) ? 2 : 1;
  return n;
}

const TAG = /#[\p{L}\p{M}\p{N}_]+/gu;
/** A hashtag with the spaces before it, so taking it out leaves no gap. */
const TAG_SPACED = /[ \t]*#[\p{L}\p{M}\p{N}_]+/gu;

export const hashtags = (text: string): string[] => text.match(TAG) ?? [];

export const words = (text: string): number => (text.trim() ? text.trim().split(/\s+/).length : 0);

const tidy = (text: string) =>
  text
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Keep the first of each hashtag (case doesn't matter) and drop the rest. */
export function removeRepeatTags(text: string): string {
  const seen = new Set<string>();
  return tidy(
    text.replace(TAG_SPACED, (m) => {
      const k = m.trim().toLowerCase();
      if (seen.has(k)) return "";
      seen.add(k);
      return m;
    }),
  );
}

/** Take every hashtag out of the text and put them on one line at the end. */
export function moveTagsToEnd(text: string): string {
  const tags = hashtags(text);
  if (!tags.length) return text;
  const body = tidy(text.replace(TAG_SPACED, ""));
  return body ? `${body}\n\n${tags.join(" ")}` : tags.join(" ");
}

export const removeTags = (text: string): string => tidy(text.replace(TAG_SPACED, ""));

/** Blank lines get an invisible Braille blank, which apps don't squash, so paragraph gaps survive the paste. */
export const keepBlankLines = (text: string): string => text.replace(/\r\n/g, "\n").replace(/\n[ \t]*(?=\n)/g, "\n⠀");

/** What shows before "more": the first `n` characters, cut at a word. */
export function beforeMore(text: string, n: number): { shown: string; cut: boolean } {
  const g = graphemes(text);
  if (g.length <= n) return { shown: text, cut: false };
  const head = g.slice(0, n).join("");
  const atWord = head.replace(/\s+\S*$/, "");
  return { shown: (atWord.length > n / 2 ? atWord : head).trimEnd(), cut: true };
}
