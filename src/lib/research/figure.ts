/**
 * Journal figure: what each publisher asks for, how the pictures are laid out, and what would be sent back.
 * Sizes are in millimetres, and letters in points, as journals give them.
 */

export type Contents = "photo" | "line" | "both";
export type FileType = "tiff" | "png" | "jpg" | "pdf";
export type LetterStyle = "A" | "a" | "(a)" | "none";
export type JournalId = "elsevier" | "ieee" | "nature" | "plos" | "mdpi" | "own";

export interface Journal {
  name: string;
  /** Widths it prints at. Without them, people type one. */
  widths?: { mm: number; name: string }[];
  /** The tallest a figure can be. */
  tall?: number;
  dpi: Record<Contents, number>;
  /** The smallest and largest letters it takes. */
  pt?: number;
  ptMax?: number;
  /** The files it takes. Without them, its page doesn't say. */
  types?: FileType[];
  /** The largest file, in MB. */
  mb?: number;
  letters?: LetterStyle;
  from?: string;
  link?: string;
  note?: string;
}

/** From each publisher's own page, read on 22 December 2026. A missing field means the page doesn't say. */
export const RULES_READ = "22 December 2026";
export const JOURNALS: Record<JournalId, Journal> = {
  elsevier: {
    name: "Elsevier journals",
    widths: [{ mm: 90, name: "1 column" }, { mm: 140, name: "1½ columns" }, { mm: 190, name: "2 columns" }],
    dpi: { photo: 300, both: 500, line: 1000 },
    pt: 7,
    from: "Elsevier, Artwork sizing",
    link: "https://www.elsevier.com/about/policies-and-standards/author/artwork-and-media-instructions/artwork-sizing",
  },
  ieee: {
    name: "IEEE journals",
    widths: [{ mm: 88.9, name: "1 column" }, { mm: 182, name: "2 columns" }],
    tall: 220,
    dpi: { photo: 300, both: 600, line: 600 },
    pt: 9,
    types: ["tiff", "png", "pdf"],
    from: "IEEE Author Center, Resolution and size",
    link: "https://journals.ieeeauthorcenter.ieee.org/create-your-ieee-journal-article/create-graphics-for-your-article/resolution-and-size/",
    note: "It doesn’t say how sharp a mix of photos and drawings has to be, so Both uses the higher number.",
  },
  nature: {
    name: "Nature",
    widths: [{ mm: 89, name: "1 column" }, { mm: 183, name: "2 columns" }],
    tall: 170,
    dpi: { photo: 450, both: 450, line: 450 },
    pt: 5,
    ptMax: 7,
    letters: "a",
    from: "Nature research figure guide",
    link: "https://research-figure-guide.nature.com/figures/building-and-exporting-figure-panels/",
    note: "It asks for 300 dpi in one place and 450 in another, so this uses 450. PDF is the file it likes best.",
  },
  plos: {
    name: "PLOS ONE",
    widths: [{ mm: 132, name: "Text width" }, { mm: 190.5, name: "Full page" }],
    tall: 222.3,
    dpi: { photo: 300, both: 600, line: 600 },
    pt: 8,
    ptMax: 12,
    types: ["tiff"],
    mb: 10,
    from: "PLOS ONE, Figures",
    link: "https://journals.plos.org/plosone/s/figures",
  },
  mdpi: {
    name: "MDPI journals",
    dpi: { photo: 300, both: 300, line: 300 },
    types: ["tiff", "jpg", "pdf"],
    from: "MDPI, Instructions for authors",
    link: "https://www.mdpi.com/journal/ijms/instructions",
    note: "It doesn’t give a width.",
  },
  own: { name: "Another journal", dpi: { photo: 300, both: 600, line: 600 } },
};
export const TYPE_NAMES: Record<FileType, string> = { tiff: "TIFF", png: "PNG", jpg: "JPG", pdf: "PDF" };
export const EXT: Record<FileType, string> = { tiff: "tif", png: "png", jpg: "jpg", pdf: "pdf" };

/** A picture as the layout sees it. `pixels` is its width in pixels, or null for a drawing that's sharp at any size. */
export interface Shape {
  name: string;
  /** Width divided by height. */
  ratio: number;
  pixels: number | null;
}
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface LayoutOptions {
  width: number;
  /** Pictures in a row. */
  cols: number;
  gap: number;
  /** Pictures in a row have the same width, or the same height. */
  line: "width" | "height";
}
export interface Layout {
  boxes: Box[];
  w: number;
  h: number;
}

export function layout(shapes: Pick<Shape, "ratio">[], o: LayoutOptions): Layout {
  const cols = Math.max(1, Math.min(o.cols, shapes.length));
  const boxes: Box[] = [];
  let y = 0;
  const cell = (o.width - o.gap * (cols - 1)) / cols;
  for (let i = 0; i < shapes.length; i += cols) {
    const row = shapes.slice(i, i + cols);
    if (i) y += o.gap;
    // A last row that isn't full keeps to the columns above it.
    const even = o.line === "height" && row.length === cols;
    const high = even ? (o.width - o.gap * (cols - 1)) / row.reduce((a, s) => a + s.ratio, 0) : 0;
    let x = 0;
    let tallest = 0;
    for (const s of row) {
      const w = even ? high * s.ratio : cell;
      const h = w / s.ratio;
      boxes.push({ x, y, w, h });
      x += w + o.gap;
      tallest = Math.max(tallest, h);
    }
    y += tallest;
  }
  return { boxes, w: o.width, h: y };
}

export const MAX_PICTURES = 8;
export const letterOf = (style: LetterStyle, i: number) => (style === "none" ? "" : style === "A" ? "ABCDEFGH"[i] : style === "a" ? "abcdefgh"[i] : `(${"abcdefgh"[i]})`);

const INCH = 25.4;
/** The sharpness a picture really has at the size it's placed. */
export const realDpi = (pixels: number, mm: number) => Math.floor(pixels / (mm / INCH) + 1e-6);
export const pixelsAt = (mm: number, dpi: number) => Math.max(1, Math.round((mm / INCH) * dpi));

/** A capital letter or a number is about 0.716 of its size in points. `share` is its height as a share of the figure's width. */
export const CAP = 0.716;
export const letterPoints = (share: number, width: number) => (share * width * 72) / INCH / CAP;

/** The letter marker on the figure: from the left, from the top, and its height, as shares of the figure's width. */
export type Mark = [x: number, y: number, h: number];
/** The marker as it's kept: on one picture, as shares of that picture's width. So it stays on its letter when the layout changes. */
export interface Pinned {
  pic: number;
  at: Mark;
}
export function pin([x, y, h]: Mark, ids: number[], l: Layout): Pinned {
  const [cx, cy] = [x * l.w, (y + h / 2) * l.w];
  const far = (b: Box) => Math.hypot(Math.max(b.x - cx, 0, cx - b.x - b.w), Math.max(b.y - cy, 0, cy - b.y - b.h));
  let i = 0;
  l.boxes.forEach((b, n) => far(b) < far(l.boxes[i]) && (i = n));
  const b = l.boxes[i];
  return { pic: ids[i], at: [(x * l.w - b.x) / b.w, (y * l.w - b.y) / b.w, (h * l.w) / b.w] };
}
/** Where a kept marker is now, or null when its picture is gone. */
export function unpin(p: Pinned, ids: number[], l: Layout): Mark | null {
  const b = l.boxes[ids.indexOf(p.pic)];
  return b ? [(b.x + p.at[0] * b.w) / l.w, (b.y + p.at[1] * b.w) / l.w, (p.at[2] * b.w) / l.w] : null;
}

const mm = (v: number) => `${Number(v.toFixed(1))} mm`;
export interface Finding {
  ok: boolean;
  title?: string;
  text: string;
}

/** What a journal would send back, and what's fine. `pt` is the size of the letter someone marked, or null. */
export function check(j: Journal, shapes: Shape[], l: Layout, o: { dpi: number; letters: LetterStyle; pt: number | null }): Finding[] {
  const out: Finding[] = [];
  const called = (i: number) => (shapes.length > 1 && o.letters !== "none" ? letterOf(o.letters, i) : shapes.length > 1 ? `Picture ${i + 1}` : "The picture");
  const withPixels = shapes.map((s, i) => ({ s, i, w: l.boxes[i].w })).filter((x) => x.s.pixels != null);
  const low = withPixels.filter((x) => realDpi(x.s.pixels!, x.w) < o.dpi);
  for (const { s, i, w } of low) {
    const most = Math.floor((s.pixels! / o.dpi) * INCH * 10) / 10;
    out.push({ ok: false, title: `${called(i)} isn’t sharp enough.`, text: `${s.name} has ${s.pixels} pixels for ${mm(w)}, so ${realDpi(s.pixels!, w)} dpi of the ${o.dpi} needed. It passes up to ${mm(most)} wide, or save it larger from the program that made it.` });
  }
  if (withPixels.length > low.length) out.push({ ok: true, text: `${low.length ? "The others have" : withPixels.length === 1 ? "The picture has" : "Every picture has"} at least ${o.dpi} dpi at this size.` });
  const drawings = shapes.length - withPixels.length;
  if (drawings) out.push({ ok: true, text: `${drawings === 1 ? "One picture is" : `${drawings} pictures are`} an SVG or a PDF, so lines and letters stay sharp at any size. Photos inside ${drawings === 1 ? "it" : "them"} aren’t checked.` });
  if (j.tall && l.h > j.tall + 0.05) out.push({ ok: false, title: "Too tall.", text: `It’s ${mm(l.h)}, and ${mm(j.tall)} is the most. Put more pictures in a row, or make it narrower.` });
  else out.push({ ok: true, text: `${mm(l.w)} wide and ${mm(l.h)} tall.` });
  if (o.pt != null) {
    const size = o.pt.toFixed(1);
    if (j.pt && o.pt < j.pt - 0.05) out.push({ ok: false, title: "Small letters.", text: `The marked one prints at ${size} pt, and ${j.pt} pt is the least.` });
    else if (j.ptMax && o.pt > j.ptMax + 0.05) out.push({ ok: false, title: "Large letters.", text: `The marked one prints at ${size} pt, and ${j.ptMax} pt is the most.` });
    else out.push({ ok: true, text: `The marked letter prints at ${size} pt.` });
  }
  if (j.letters && shapes.length > 1 && o.letters !== j.letters && o.letters !== "none") out.push({ ok: false, title: "Letters on the pictures.", text: "This journal uses small a, b and c." });
  return out;
}
