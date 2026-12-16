import type { PDFDocument, PDFFont } from "pdf-lib";
import { subsetFont } from "./subset";
import type { Font } from "./types";

/**
 * Fonts for Excel to PDF. Calibri and similar fonts use Carlito, which has the same letter widths, so
 * columns come out as wide as in Excel. Arial, Times and Courier use the PDF's own fonts. Chinese,
 * Japanese and Korean letters use Noto Sans, downloaded only when a file has them. Scripts whose letters
 * join or stack (Arabic, Hebrew, Thai, Indian scripts and emoji) are drawn by the browser as pictures.
 */

export const FONT_DIR = "/vendor/pdf-fonts-1";

export type Face = "carlito" | "carlito-b" | "carlito-i" | "carlito-bi" | "sc" | "kr";

export const FACE_FILES: Record<Face, string> = {
  carlito: "Carlito-Regular.ttf",
  "carlito-b": "Carlito-Bold.ttf",
  "carlito-i": "Carlito-Italic.ttf",
  "carlito-bi": "Carlito-BoldItalic.ttf",
  sc: "NotoSansSC-Regular.ttf",
  kr: "NotoSansKR-Regular.ttf",
};

/** Download sizes, to say how much is needed. */
export const FACE_BYTES: Record<Face, number> = { carlito: 593908, "carlito-b": 648128, "carlito-i": 580792, "carlito-bi": 745192, sc: 10559284, kr: 6191364 };

export type Family = "sans" | "helvetica" | "times" | "courier";

/** Which kind of font stands in for a font name. */
export function familyOf(name: string): Family {
  const n = name.toLowerCase();
  if (/courier|consolas|mono|lucida console|menlo/.test(n)) return "courier";
  if (/times|cambria|georgia|garamond|book antiqua|palatino|serif|minion|baskerville|constantia/.test(n) && !/sans/.test(n)) return "times";
  if (/arial|helvetica|liberation sans|nimbus sans|verdana|tahoma|segoe|roboto|open sans|dejavu sans/.test(n)) return "helvetica";
  return "sans";
}

const carlitoFace = (bold: boolean, italic: boolean): Face => (bold && italic ? "carlito-bi" : bold ? "carlito-b" : italic ? "carlito-i" : "carlito");

/** Letters the PDF's own fonts have (Windows-1252), besides plain ASCII and Latin-1. */
const WINANSI_EXTRA = new Set([..."€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ"].map((c) => c.codePointAt(0)!));
export const inWinAnsi = (cp: number) => (cp >= 32 && cp <= 126) || (cp >= 160 && cp <= 255) || WINANSI_EXTRA.has(cp) || cp === 9;

/** Hangul syllables and letters. */
const isHangul = (cp: number) => (cp >= 0x1100 && cp <= 0x11ff) || (cp >= 0x3130 && cp <= 0x318f) || (cp >= 0xac00 && cp <= 0xd7af) || (cp >= 0xa960 && cp <= 0xa97f) || (cp >= 0xd7b0 && cp <= 0xd7ff);
/** Chinese characters, kana, CJK punctuation and full-width forms. */
const isCjk = (cp: number) =>
  (cp >= 0x2e80 && cp <= 0x2fdf) || (cp >= 0x3000 && cp <= 0x30ff) || (cp >= 0x3190 && cp <= 0x31ff) || (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe4f) || (cp >= 0xff00 && cp <= 0xffef) || (cp >= 0x20000 && cp <= 0x3134f);
/** Scripts the PDF library can't shape: right-to-left, joined or stacked letters, and emoji. */
export const needsPicture = (cp: number) =>
  (cp >= 0x0590 && cp <= 0x08ff) || (cp >= 0x0900 && cp <= 0x0dff) || (cp >= 0x0e00 && cp <= 0x0eff) || (cp >= 0x0f00 && cp <= 0x109f) || (cp >= 0x1780 && cp <= 0x17ff) || (cp >= 0xfb1d && cp <= 0xfdff) || (cp >= 0xfe70 && cp <= 0xfeff) || cp >= 0x1f000;

/** Carlito covers Latin, Greek and Cyrillic; the rest goes to the other fonts. */
const inCarlito = (cp: number) => cp < 0x0590 || (cp >= 0x1e00 && cp <= 0x1eff) || (cp >= 0x2000 && cp <= 0x20cf) || (cp >= 0x2100 && cp <= 0x215f);

export type Slot = { kind: "std"; family: Exclude<Family, "sans">; bold: boolean; italic: boolean } | { kind: "face"; face: Face; fakeBold?: boolean } | { kind: "picture" };

/** The font for one letter of text in a cell's font. */
export function slotFor(cp: number, font: Font): Slot {
  if (needsPicture(cp)) return { kind: "picture" };
  if (isHangul(cp)) return { kind: "face", face: "kr", fakeBold: font.bold };
  if (isCjk(cp)) return { kind: "face", face: "sc", fakeBold: font.bold };
  const family = familyOf(font.name);
  if (family !== "sans" && inWinAnsi(cp)) return { kind: "std", family, bold: font.bold, italic: font.italic };
  if (inCarlito(cp) || inWinAnsi(cp)) return { kind: "face", face: carlitoFace(font.bold, font.italic) };
  return { kind: "picture" };
}

const slotKey = (s: Slot) => (s.kind === "std" ? `${s.family}-${s.bold ? "b" : ""}${s.italic ? "i" : ""}` : s.kind === "face" ? `${s.face}${s.fakeBold ? "+" : ""}` : "pic");

/** Text cut into runs that each use one font. */
export function splitRuns(text: string, font: Font): { text: string; slot: Slot }[] {
  const out: { text: string; slot: Slot; key: string }[] = [];
  for (const ch of text) {
    const slot = slotFor(ch.codePointAt(0)!, font);
    const key = slotKey(slot);
    const last = out[out.length - 1];
    // Spaces stay with the run they're in, so words aren't broken up.
    if (last && (last.key === key || (ch === " " && last.slot.kind !== "picture"))) last.text += ch;
    else out.push({ text: ch, slot, key });
  }
  return out.map(({ text: t, slot }) => ({ text: t, slot }));
}

/** The downloaded fonts a set of texts needs. */
export function facesNeeded(texts: Iterable<[string, Font]>): Set<Face> {
  const need = new Set<Face>();
  for (const [text, font] of texts) for (const r of splitRuns(text, font)) if (r.slot.kind === "face") need.add(r.slot.face);
  return need;
}

const downloads = new Map<Face, Promise<Uint8Array>>();
const parsedFaces = new Map<Face, Promise<{ glyphForCodePoint: (cp: number) => { id: number } }>>();

/** The whole font read once, to find the glyph for each letter. */
function parseFace(face: Face, bytes: Uint8Array) {
  let p = parsedFaces.get(face);
  if (!p) {
    p = import("@pdf-lib/fontkit").then((m) => (m as unknown as { default: { create: (b: Uint8Array) => { glyphForCodePoint: (cp: number) => { id: number } } } }).default.create(bytes));
    parsedFaces.set(face, p);
  }
  return p;
}

/** Fetch a font from this site, once per visit. */
export function loadFace(face: Face, fetcher: (url: string) => Promise<Uint8Array> = defaultFetch): Promise<Uint8Array> {
  let p = downloads.get(face);
  if (!p) {
    p = fetcher(`${FONT_DIR}/${FACE_FILES[face]}`).catch((e) => {
      downloads.delete(face);
      throw e;
    });
    downloads.set(face, p);
  }
  return p;
}

async function defaultFetch(url: string): Promise<Uint8Array> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`couldn't download a font (${r.status})`);
  return new Uint8Array(await r.arrayBuffer());
}

type Lib = typeof import("pdf-lib");

/** Measures text drawn as a picture, in points. In the browser this uses a canvas. */
export type PictureMeasure = (text: string, font: Font, size: number) => number;

/** Fonts embedded in one PDF, with widths for laying out text. */
export class FontBox {
  private fonts = new Map<string, PDFFont>();
  private constructor(private measurePicture?: PictureMeasure) {}

  /** Embed every font the texts need, downloading the ones this site keeps. */
  static async create(lib: Lib, doc: PDFDocument, texts: Iterable<[string, Font]>, o: { fetcher?: (url: string) => Promise<Uint8Array>; measurePicture?: PictureMeasure } = {}) {
    const box = new FontBox(o.measurePicture);
    const slots = new Map<string, Slot>();
    // The letters each downloaded font has to draw, to cut it down to them.
    const letters = new Map<Face, Set<number>>();
    for (const [text, font] of texts)
      for (const r of splitRuns(text, font)) {
        if (r.slot.kind === "picture") continue;
        slots.set(slotKey(r.slot), r.slot);
        if (r.slot.kind !== "face") continue;
        let set = letters.get(r.slot.face);
        if (!set) letters.set(r.slot.face, (set = new Set()));
        for (const ch of r.text) set.add(ch.codePointAt(0)!);
      }
    const faces = [...letters.keys()];
    if (faces.length) {
      const mod = (await import("@pdf-lib/fontkit")) as unknown as { default: Parameters<PDFDocument["registerFontkit"]>[0] };
      doc.registerFontkit(mod.default);
    }
    const bytes = new Map<Face, Uint8Array>();
    await Promise.all(
      faces.map(async (f) => {
        const whole = await loadFace(f, o.fetcher);
        const parsed = await parseFace(f, whole);
        bytes.set(f, subsetFont(whole, new Map([...letters.get(f)!].map((cp) => [cp, parsed.glyphForCodePoint(cp).id]))));
      }),
    );
    const S = lib.StandardFonts;
    const STD = { helvetica: [S.Helvetica, S.HelveticaBold, S.HelveticaOblique, S.HelveticaBoldOblique], times: [S.TimesRoman, S.TimesRomanBold, S.TimesRomanItalic, S.TimesRomanBoldItalic], courier: [S.Courier, S.CourierBold, S.CourierOblique, S.CourierBoldOblique] };
    for (const [key, sl] of slots) {
      if (sl.kind === "std") box.fonts.set(key, await doc.embedFont(STD[sl.family][(sl.bold ? 1 : 0) + (sl.italic ? 2 : 0)]));
      else if (sl.kind === "face" && !box.fonts.has(sl.face)) box.fonts.set(sl.face, await doc.embedFont(bytes.get(sl.face)!));
    }
    for (const [key, sl] of slots) if (sl.kind === "face") box.fonts.set(key, box.fonts.get(sl.face)!);
    box.fonts.set("fallback", await doc.embedFont(S.Helvetica));
    return box;
  }

  /** The embedded font for a run, or null for a picture. */
  font(slot: Slot): PDFFont | null {
    if (slot.kind === "picture") return null;
    return this.fonts.get(slotKey(slot)) ?? this.fonts.get("fallback")!;
  }

  /** Width of a run in points. */
  runWidth(text: string, slot: Slot, font: Font, size: number): number {
    const f = this.font(slot);
    if (f) return safeWidth(f, text, size);
    return this.measurePicture ? this.measurePicture(text, font, size) : [...text].length * size * 0.62;
  }

  /** Width of text in a cell's font, in points. */
  width(text: string, font: Font, size = font.size): number {
    let w = 0;
    for (const r of splitRuns(text, font)) w += this.runWidth(r.text, r.slot, font, size);
    return w;
  }
}

function safeWidth(f: PDFFont, text: string, size: number) {
  try {
    return f.widthOfTextAtSize(text, size);
  } catch {
    return [...text].length * size * 0.55;
  }
}
