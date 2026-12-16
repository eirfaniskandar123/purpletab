/**
 * Fancy text: each letter swapped for a look-alike from Unicode, so it pastes into apps that don't let you pick a font.
 * Built from code points, so the source stays plain ASCII. Letters with accents and other scripts stay as they are.
 */

const cp = (n: number) => String.fromCodePoint(n);

/** A letter block: where A, a and 0 start, and the letters Unicode keeps elsewhere ("holes"). */
function block(A: number, a: number, zero: number, holes: Record<string, number> = {}) {
  return (ch: string) => {
    if (holes[ch]) return cp(holes[ch]);
    const c = ch.codePointAt(0)!;
    if (A && c >= 65 && c <= 90) return cp(A + c - 65);
    if (a && c >= 97 && c <= 122) return cp(a + c - 97);
    if (zero && c >= 48 && c <= 57) return cp(zero + c - 48);
    return ch;
  };
}

const each = (f: (ch: string) => string) => (s: string) => [...s].map(f).join("");

/** Small capital letters a to z. */
const SMALL = [0x1d00, 0x299, 0x1d04, 0x1d05, 0x1d07, 0xa730, 0x262, 0x29c, 0x26a, 0x1d0a, 0x1d0b, 0x29f, 0x1d0d, 0x274, 0x1d0f, 0x1d18, 0x1ec, 0x280, 0x73, 0x1d1b, 0x1d1c, 0x1d20, 0x1d21, 0x78, 0x28f, 0x1d22];

/** Upside-down look-alikes: [letter, turned]. */
const FLIP: [number, number][] = [
  [97, 0x250], [98, 0x71], [99, 0x254], [100, 0x70], [101, 0x1dd], [102, 0x25f], [103, 0x183], [104, 0x265], [105, 0x1d09], [106, 0x27e], [107, 0x29e], [108, 0x6c], [109, 0x26f],
  [110, 0x75], [111, 0x6f], [112, 0x64], [113, 0x62], [114, 0x279], [115, 0x73], [116, 0x287], [117, 0x6e], [118, 0x28c], [119, 0x28d], [120, 0x78], [121, 0x28e], [122, 0x7a],
  [65, 0x2200], [66, 0xa4ed], [67, 0x186], [68, 0xa4f7], [69, 0x18e], [70, 0x2132], [71, 0x2141], [72, 0x48], [73, 0x49], [74, 0x17f], [75, 0xa4d8], [76, 0x2c2], [77, 0x57],
  [78, 0x4e], [79, 0x4f], [80, 0x500], [81, 0x1f78], [82, 0xa4e4], [83, 0x53], [84, 0x22a5], [85, 0x2229], [86, 0x39b], [87, 0x4d], [88, 0x58], [89, 0x2144], [90, 0x5a],
  [49, 0x196], [50, 0x1105], [51, 0x190], [52, 0x3123], [53, 0x3db], [54, 0x39], [55, 0x3125], [56, 0x38], [57, 0x36], [48, 0x30],
  [46, 0x2d9], [44, 0x27], [39, 0x2c], [33, 0xa1], [63, 0xbf], [40, 0x29], [41, 0x28], [95, 0x203e], [38, 0x214b],
];
const FLIPS = new Map(FLIP.map(([a, b]) => [cp(a), cp(b)]));

export interface FancyStyle {
  id: string;
  name: string;
  /** When to use it, shown next to the name. */
  note?: string;
  make: (s: string) => string;
}

export const FANCY_STYLES: FancyStyle[] = [
  { id: "bold", name: "Bold", note: "Works almost everywhere", make: each(block(0x1d400, 0x1d41a, 0x1d7ce)) },
  { id: "bold-sans", name: "Bold sans", note: "Clean headings", make: each(block(0x1d5d4, 0x1d5ee, 0x1d7ec)) },
  { id: "italic", name: "Italic", make: each(block(0x1d608, 0x1d622, 0)) },
  { id: "bold-italic", name: "Bold italic", make: each(block(0x1d468, 0x1d482, 0)) },
  { id: "script", name: "Script", make: each(block(0x1d4d0, 0x1d4ea, 0)) },
  { id: "gothic", name: "Gothic", make: each(block(0x1d56c, 0x1d586, 0)) },
  { id: "outline", name: "Outline", make: each(block(0x1d538, 0x1d552, 0x1d7d8, { C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124 })) },
  { id: "typewriter", name: "Typewriter", make: each(block(0x1d670, 0x1d68a, 0x1d7f6)) },
  {
    id: "small-caps",
    name: "Small caps",
    make: each((ch) => {
      const i = ch.toLowerCase().charCodeAt(0) - 97;
      return ch.length === 1 && i >= 0 && i < 26 ? cp(SMALL[i]) : ch;
    }),
  },
  {
    id: "circles",
    name: "Circles",
    note: "May show as boxes on older phones",
    make: each((ch) => {
      const c = ch.codePointAt(0)!;
      if (c >= 65 && c <= 90) return cp(0x24b6 + c - 65);
      if (c >= 97 && c <= 122) return cp(0x24d0 + c - 97);
      if (c === 48) return cp(0x24ea);
      if (c >= 49 && c <= 57) return cp(0x2460 + c - 49);
      return ch;
    }),
  },
  {
    id: "squares",
    name: "Squares",
    note: "Capitals only. May show as boxes on older phones",
    make: each((ch) => {
      const c = ch.toUpperCase().codePointAt(0)!;
      return ch.length === 1 && c >= 65 && c <= 90 ? cp(0x1f130 + c - 65) : ch;
    }),
  },
  {
    id: "wide",
    name: "Wide",
    make: each((ch) => {
      const c = ch.codePointAt(0)!;
      if (c === 32) return cp(0x3000);
      return c > 32 && c < 127 ? cp(c + 0xfee0) : ch;
    }),
  },
  { id: "strike", name: "Strikethrough", make: (s) => [...s].map((ch) => (/\s/.test(ch) ? ch : ch + cp(0x336))).join("") },
  { id: "underline", name: "Underline", make: (s) => [...s].map((ch) => (ch === "\n" ? ch : ch + cp(0x332))).join("") },
  { id: "upside-down", name: "Upside down", note: "Reads from the end", make: (s) => [...s].reverse().map((ch) => FLIPS.get(ch) ?? ch).join("") },
];
