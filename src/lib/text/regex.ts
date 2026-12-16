/**
 * Regex tester: JavaScript regular expressions (what browsers run), with matches, groups, replace,
 * and a plain-words reading of the pattern. Matching runs in a worker so a runaway pattern can't freeze the page.
 */

export const REGEX_FLAGS: { flag: string; name: string }[] = [
  { flag: "g", name: "Find all" },
  { flag: "i", name: "Ignore capitals" },
  { flag: "m", name: "^ and $ per line" },
  { flag: "s", name: "Dot matches new lines" },
  { flag: "u", name: "Unicode" },
];

export const REGEX_PRESETS: { name: string; pattern: string }[] = [
  { name: "Email", pattern: String.raw`[\w.+-]+@[\w-]+(?:\.[\w-]+)+` },
  { name: "Link", pattern: String.raw`https?:\/\/[^\s]+` },
  { name: "Date 2026-12-16", pattern: String.raw`\d{4}-\d{2}-\d{2}` },
  { name: "Time 14:30", pattern: String.raw`\b(?:[01]?\d|2[0-3]):[0-5]\d\b` },
  { name: "Phone", pattern: String.raw`\+?\d[\d\s-]{7,}\d` },
  { name: "Hex colour", pattern: String.raw`#(?:[0-9a-f]{3}){1,2}\b` },
  { name: "Whole word", pattern: String.raw`\bword\b` },
  { name: "Named groups", pattern: String.raw`(?<year>\d{4})-(?<month>\d{2})` },
];

/** Make the regex, or say in plain words what's wrong with it. */
export function compile(pattern: string, flags: string): { re: RegExp } | { error: string } {
  try {
    return { re: new RegExp(pattern, flags) };
  } catch (e) {
    const msg = (e as Error).message.replace(/^Invalid regular expression: \/[\s\S]*\/[a-z]*: /, "").replace(/^Invalid regular expression: /, "");
    return { error: `That pattern doesn't work: ${msg.charAt(0).toLowerCase()}${msg.slice(1).replace(/\.$/, "")}.` };
  }
}

export interface Match {
  index: number;
  text: string;
  groups: (string | undefined)[];
  /** Group number to name, for named groups. */
  names: Record<number, string>;
}

/** Group numbers of named groups, in the order they open. */
function groupNames(pattern: string): Record<number, string> {
  const names: Record<number, string> = {};
  let n = 0;
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === "\\") {
      i++;
      continue;
    }
    if (c === "[") {
      for (i++; i < pattern.length && pattern[i] !== "]"; i++) if (pattern[i] === "\\") i++;
      continue;
    }
    if (c !== "(") continue;
    if (pattern[i + 1] !== "?") n++;
    else if (pattern[i + 2] === "<" && pattern[i + 3] !== "=" && pattern[i + 3] !== "!") {
      n++;
      const end = pattern.indexOf(">", i);
      names[n] = pattern.slice(i + 3, end);
    }
  }
  return names;
}

/** Every match (or the first, without g), up to `max`. */
export function findMatches(pattern: string, flags: string, text: string, max = 1000): { matches: Match[]; more: boolean } {
  const all = flags.includes("g");
  const re = new RegExp(pattern, all ? flags : flags + "g");
  const names = groupNames(pattern);
  const matches: Match[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    matches.push({ index: m.index, text: m[0], groups: m.slice(1), names });
    if (m[0] === "") re.lastIndex += re.unicode && (text.codePointAt(re.lastIndex) ?? 0) > 0xffff ? 2 : 1;
    if (!all || matches.length >= max) break;
  }
  return { matches, more: all && matches.length >= max && re.exec(text) !== null };
}

/** Copy as JavaScript: /pattern/flags, with slashes escaped. */
export const asLiteral = (pattern: string, flags: string) => `/${pattern.replace(/(^|[^\\])\//g, "$1\\/")}/${flags}`;

// ---- Plain words ------------------------------------------------------------

type Reader = [RegExp, string | ((m: RegExpMatchArray) => string)];

const READ: Reader[] = [
  [/^\\d/, "a digit, 0 to 9"],
  [/^\\D/, "anything but a digit"],
  [/^\\w/, "a letter, digit or _"],
  [/^\\W/, "anything but a letter, digit or _"],
  [/^\\s/, "a space, tab or new line"],
  [/^\\S/, "anything but a space"],
  [/^\\b/, "the edge of a word"],
  [/^\\B/, "not the edge of a word"],
  [/^\\n/, "a new line"],
  [/^\\t/, "a tab"],
  [/^\\r/, "a carriage return"],
  [/^\\(\d+)/, (m) => `the same text as group ${m[1]}`],
  [/^\\k<(\w+)>/, (m) => `the same text as the group "${m[1]}"`],
  [/^\\p\{([^}]+)\}/, (m) => `a character in Unicode class ${m[1]}`],
  [/^\\u\{?([0-9a-fA-F]+)\}?/, (m) => `the character U+${m[1].toUpperCase()}`],
  [/^\\x([0-9a-fA-F]{2})/, (m) => `the character with code ${m[1].toUpperCase()}`],
  [/^\\(.)/, (m) => `the character "${m[1]}"`],
  [/^\(\?<(\w+)>/, (m) => `start of a group named "${m[1]}"`],
  [/^\(\?:/, "start of a group that isn't saved"],
  [/^\(\?=/, "followed by…"],
  [/^\(\?!/, "not followed by…"],
  [/^\(\?<=/, "after…"],
  [/^\(\?<!/, "not after…"],
  [/^\(/, "start of group"],
  [/^\)/, "end of the group"],
  [/^\[\^((?:\\.|[^\]\\])*)\]/, (m) => `any one character except ${m[1]}`],
  [/^\[((?:\\.|[^\]\\])*)\]/, (m) => `one of ${m[1]}`],
  [/^\{(\d+)\}\??/, (m) => `exactly ${m[1]} times`],
  [/^\{(\d+),\}(\?)?/, (m) => `${m[1]} or more times${m[2] ? ", as few as possible" : ""}`],
  [/^\{(\d+),(\d+)\}(\?)?/, (m) => `${m[1]} to ${m[2]} times${m[3] ? ", as few as possible" : ""}`],
  [/^\+\?/, "one or more, as few as possible"],
  [/^\*\?/, "any number, as few as possible"],
  [/^\?\?/, "optional, skipped if it can be"],
  [/^\+/, "one or more of that"],
  [/^\*/, "any number of that, even none"],
  [/^\?/, "optional"],
  [/^\^/, "the start"],
  [/^\$/, "the end"],
  [/^\|/, "or"],
  [/^\./, "any character"],
  [/^[^\\()[\]{}+*?^$|.]+/, (m) => `the text "${m[0]}"`],
];

/** The pattern read piece by piece. Groups are numbered as JavaScript numbers them. */
export function explain(pattern: string, limit = 60): [piece: string, meaning: string][] {
  const out: [string, string][] = [];
  let rest = pattern;
  let group = 0;
  while (rest && out.length < limit) {
    let hit: [string, string] | null = null;
    for (const [re, say] of READ) {
      const m = rest.match(re);
      if (m) {
        hit = [m[0], typeof say === "function" ? say(m) : say];
        break;
      }
    }
    if (!hit) hit = [rest[0], `the character "${rest[0]}"`];
    if (hit[1] === "start of group") hit[1] = `start of group ${++group}`;
    else if (hit[1].startsWith("start of a group named")) group++;
    out.push(hit);
    rest = rest.slice(hit[0].length);
  }
  return out;
}
