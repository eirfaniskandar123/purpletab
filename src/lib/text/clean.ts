export interface CleanOptions {
  /** Runs of spaces and tabs become one space, and spaces at the start and end of each line go. */
  spaces: boolean;
  /** Blank lines: keep them, keep at most one in a row, or remove them all. */
  blank: "keep" | "one" | "none";
  /** Lines broken in the middle of a sentence (text copied from a PDF or an email) are joined back into paragraphs. */
  joinLines: boolean;
  /** Zero-width characters, soft hyphens and the byte order mark go; no-break spaces become plain spaces. */
  hidden: boolean;
  /** Curly quotes and apostrophes become straight ones. */
  straightQuotes: boolean;
  /** HTML tags go and entities like &amp; become their characters. */
  html: boolean;
  /** The second and later copies of a line go. */
  duplicates: boolean;
  /** Emoji go. Plain ©, ® and ™ stay. */
  emoji: boolean;
}

export const CLEAN_DEFAULTS: CleanOptions = {
  spaces: true,
  blank: "one",
  joinLines: false,
  hidden: true,
  straightQuotes: false,
  html: false,
  duplicates: false,
  emoji: false,
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", copy: "©", reg: "®", trade: "™" };

function stripHtml(t: string): string {
  return t
    .replace(/<(script|style)[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr|blockquote)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") {
        const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    });
}

/** A line that ends a sentence, a heading-like short line, or a list item keeps its break when lines are joined. */
const ENDS = /[.!?:;。！？"”')\]]$/;
const LIST = /^(\s*[-*•–]\s|\s*\d+[.)]\s)/;

function joinBroken(t: string): string {
  return t
    .split(/\n{2,}/)
    .map((para) => {
      const lines = para.split("\n");
      let out = lines[0] ?? "";
      for (let i = 1; i < lines.length; i++) {
        const prev = out.trimEnd();
        const line = lines[i];
        if (!prev || !line.trim() || LIST.test(line) || ENDS.test(prev)) out += "\n" + line;
        // "exam-\nple" from a hyphenated line break becomes "example".
        else if (/[a-z]-$/.test(prev) && /^\s*[a-z]/.test(line)) out = prev.slice(0, -1) + line.trimStart();
        else out = prev + " " + line.trimStart();
      }
      return out;
    })
    .join("\n\n");
}

/** Cleans text in a fixed order, so the result doesn't depend on which options were turned on first. */
export function cleanText(input: string, o: CleanOptions): string {
  let t = input.replace(/\r\n?/g, "\n");
  if (o.html) t = stripHtml(t);
  if (o.hidden) t = t.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, "").replace(/[\u00a0\u2007\u202f]/g, " ");
  if (o.straightQuotes) t = t.replace(/[‘’‚‛′]/g, "'").replace(/[“”„‟″]/g, '"');
  if (o.emoji) t = t.replace(/(\p{Extended_Pictographic}|\p{Regional_Indicator})(\u200d|\ufe0f|\p{Emoji_Modifier}|\p{Extended_Pictographic})*/gu, (m) => (/^[\u00a9\u00ae\u2122\u203c\u2049]$/u.test(m) ? m : ""));
  if (o.spaces) t = t.replace(/[ \t]+/g, " ").replace(/^ +| +$/gm, "");
  if (o.joinLines) t = joinBroken(t);
  if (o.duplicates) {
    const seen = new Set<string>();
    t = t
      .split("\n")
      .filter((l) => {
        const k = l.trim();
        if (!k) return true;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .join("\n");
  }
  if (o.blank === "none") t = t.replace(/\n[ \t]*(?=\n)/g, "").replace(/^\n+/, "");
  else if (o.blank === "one") t = t.replace(/\n([ \t]*\n){2,}/g, "\n\n");
  if (o.spaces || o.blank !== "keep") t = t.replace(/^\n+|\n+$/g, "");
  return t;
}
