/** A spreadsheet as the PDF maker sees it. Sizes are in points (1/72 inch); rows and columns count from 0. */

export interface Font {
  name: string;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  /** "#rrggbb" */
  color: string;
}

export interface Line {
  /** Width in points. */
  w: number;
  color: string;
  dash?: "dash" | "dot";
  double?: boolean;
}

export type HAlign = "general" | "left" | "center" | "right" | "fill" | "justify" | "centerContinuous" | "distributed";
export type VAlign = "top" | "center" | "bottom" | "justify" | "distributed";

export interface Style {
  font: Font;
  fill: string | null;
  border: { l?: Line; r?: Line; t?: Line; b?: Line };
  h: HAlign;
  v: VAlign;
  wrap: boolean;
  shrink: boolean;
  indent: number;
  /** Degrees anticlockwise, or 255 for letters stacked downwards. */
  rotate: number;
  /** The number format code. */
  fmt: string;
}

export interface Cell {
  /** What the cell shows, already formatted. */
  text: string;
  kind: "n" | "s" | "b" | "e" | "empty";
  /** Index into Workbook.styles. */
  s: number;
  /** A colour from the number format, like [Red], which wins over the font colour. */
  color?: string;
  /** The text is a formatted number or date: shown as #### when it doesn't fit. */
  hashes?: boolean;
}

export interface Range {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export interface Picture {
  /** Top-left corner: the cell, then how far into it, in points. */
  r: number;
  c: number;
  dx: number;
  dy: number;
  w: number;
  h: number;
  bytes: Uint8Array;
  type: "png" | "jpg" | "other";
  mime: string;
}

export interface PageSetup {
  orientation?: "portrait" | "landscape";
  /** Paper width and height in points, upright. */
  paper?: [number, number];
  /** Percent, when not fitting. */
  scale: number;
  fitToPage: boolean;
  /** Pages wide and tall when fitting; 0 means as many as needed. */
  fitW: number;
  fitH: number;
  order: "down" | "over";
  gridlines: boolean;
  headings: boolean;
  hCenter: boolean;
  vCenter: boolean;
  /** Inches. */
  margins: { left: number; right: number; top: number; bottom: number; header: number; footer: number };
  header: string;
  footer: string;
  /** Page breaks after these rows and columns. */
  rowBreaks: number[];
  colBreaks: number[];
  /** Print areas; empty means the whole used range. */
  areas: Range[];
  titleRows?: [number, number];
  titleCols?: [number, number];
}

export interface Sheet {
  name: string;
  hidden: boolean;
  /** Cells by row, then column. */
  rows: Map<number, Map<number, Cell>>;
  colW: (c: number) => number;
  rowH: (r: number) => number;
  hiddenCols: Set<number>;
  hiddenRows: Set<number>;
  /** Rows whose height the file sets on purpose; others may grow to fit wrapped text. */
  fixedRows: Set<number>;
  /** Rows with a height in the file at all. Rows without one grow to fit their text. */
  sizedRows: Set<number>;
  merges: Range[];
  /** The last row and column with something in them. */
  used: Range;
  pictures: Picture[];
  /** Charts and shapes that aren't drawn, to say so. */
  skipped: { charts: number; other: number };
  setup: PageSetup;
  rtl: boolean;
}

export interface Workbook {
  name: string;
  sheets: Sheet[];
  styles: Style[];
  /** The width of a digit in the workbook's normal font, in points: the unit of column widths. */
  digit: number;
  /** Every font name used. */
  fonts: Set<string>;
}

export const DEFAULT_MARGINS = { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 };

export const DEFAULT_FONT: Font = { name: "Calibri", size: 11, bold: false, italic: false, underline: false, strike: false, color: "#000000" };

export const plainStyle = (font: Font = DEFAULT_FONT): Style => ({ font, fill: null, border: {}, h: "general", v: "bottom", wrap: false, shrink: false, indent: 0, rotate: 0, fmt: "General" });

export function defaultSetup(): PageSetup {
  return { scale: 100, fitToPage: false, fitW: 1, fitH: 1, order: "down", gridlines: false, headings: false, hCenter: false, vCenter: false, margins: { ...DEFAULT_MARGINS }, header: "", footer: "", rowBreaks: [], colBreaks: [], areas: [] };
}

/** "A" → 0, "AB" → 27. */
export function colIndex(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** 0 → "A", 27 → "AB". */
export function colName(c: number): string {
  let s = "";
  for (let n = c + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** "B3" → { r: 2, c: 1 }; "$B$3" works too. */
export function cellRef(ref: string): { r: number; c: number } | null {
  const m = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(ref.trim());
  return m ? { r: Number(m[2]) - 1, c: colIndex(m[1]) } : null;
}

/** Paper sizes Excel uses, by its paper code, in points. */
export const PAPER_CODES: Record<number, [number, number]> = {
  1: [612, 792],
  3: [792, 1224],
  5: [612, 1008],
  8: [841.89, 1190.55],
  9: [595.28, 841.89],
  11: [419.53, 595.28],
  13: [515.91, 728.5],
};
