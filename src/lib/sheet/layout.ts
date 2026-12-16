import type { PageSetup, Range, Sheet } from "./types";

export type ScaleMode = "file" | "actual" | "fitSheet" | "fitCols" | "fitRows" | "custom";
export type MarginChoice = "file" | "normal" | "narrow" | "wide";

export interface PrintOptions {
  scale: ScaleMode;
  /** Percent, for "custom". */
  custom: number;
  /** "file", or paper width and height in points, upright. */
  paper: "file" | [number, number];
  orientation: "file" | "portrait" | "landscape";
  margins: MarginChoice;
  useAreas: boolean;
  titles: boolean;
  /** null follows each sheet's own setting, for these four. */
  gridlines: boolean | null;
  headings: boolean | null;
  centre: boolean | null;
  order: "down" | "over" | null;
}

/** Excel's margin presets, in inches. */
export const MARGINS: Record<Exclude<MarginChoice, "file">, PageSetup["margins"]> = {
  normal: { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
  narrow: { left: 0.25, right: 0.25, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
  wide: { left: 1, right: 1, top: 1, bottom: 1, header: 0.5, footer: 0.5 },
};

export const A4: [number, number] = [595.28, 841.89];

/** One printed page of a sheet. */
export interface PagePlan {
  sheet: Sheet;
  /** Rows and columns on this page, in order, title rows and columns first. */
  rows: number[];
  cols: number[];
  /** Percent as a fraction. */
  scale: number;
  /** Paper as printed (turned for landscape), in points. */
  paper: [number, number];
  /** Margins in points. */
  margins: { left: number; right: number; top: number; bottom: number; header: number; footer: number };
  /** Where the top-left of the printed cells sits, from the page's top-left corner, in points. */
  x: number;
  y: number;
  headings: boolean;
  gridlines: boolean;
  /** Width of the row numbers and height of the column letters, in sheet points. */
  headW: number;
  headH: number;
  /** This page's place among the sheet's pages, counted from 1. */
  index: number;
  of: number;
}

/** Most pages one file can make, so a huge sheet can't freeze the tab. */
export const MAX_PAGES = 2000;

export class TooManyPages extends Error {}

const sum = (xs: number[], f: (i: number) => number) => xs.reduce((a, i) => a + f(i), 0);

/**
 * Cut a list of rows (or columns) into pages. Titles are repeated at the start of every page after the
 * first; `after` holds the items a page break comes after.
 */
export function chunk(items: number[], size: (i: number) => number, limit: number, titles: number[], after: Set<number> | null): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  let used = 0;
  let prev = -1;
  for (const i of items) {
    const s = size(i);
    if (cur.some((x) => !titles.includes(x)) && (used + s > limit + 0.01 || (after?.has(prev) ?? false))) {
      out.push(cur);
      cur = titles.filter((t) => t < i);
      used = sum(cur, size);
    }
    if (!cur.includes(i)) {
      cur.push(i);
      used += s;
    }
    prev = i;
  }
  if (cur.length) out.push(cur);
  return out;
}

const between = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

/** The pages one sheet prints on. */
export function planSheet(sheet: Sheet, o: PrintOptions, rowH: (r: number) => number = sheet.rowH): PagePlan[] {
  const s = sheet.setup;
  const landscape = (o.orientation === "file" ? (s.orientation ?? "portrait") : o.orientation) === "landscape";
  const base = o.paper === "file" ? (s.paper ?? A4) : o.paper;
  const paper: [number, number] = landscape ? [Math.max(...base), Math.min(...base)] : [Math.min(...base), Math.max(...base)];
  const mIn = o.margins === "file" ? s.margins : MARGINS[o.margins];
  const margins = { left: mIn.left * 72, right: mIn.right * 72, top: mIn.top * 72, bottom: mIn.bottom * 72, header: mIn.header * 72, footer: mIn.footer * 72 };
  const availW = Math.max(36, paper[0] - margins.left - margins.right);
  const availH = Math.max(36, paper[1] - margins.top - margins.bottom);

  const areas: Range[] = o.useAreas && s.areas.length ? s.areas : [sheet.used];
  const lastRow = Math.max(...areas.map((a) => a.r2));
  const headings = o.headings ?? s.headings;
  const gridlines = o.gridlines ?? s.gridlines;
  const headW = headings ? String(lastRow + 1).length * 5.5 + 8 : 0;
  const headH = headings ? 15 : 0;
  const colW = (c: number) => sheet.colW(c);

  const pages: PagePlan[] = [];
  for (const area of areas) {
    const cols = between(area.c1, area.c2).filter((c) => colW(c) > 0);
    const rows = between(area.r1, area.r2).filter((r) => rowH(r) > 0);
    if (!cols.length || !rows.length) continue;
    const tRows = o.titles && s.titleRows ? between(...s.titleRows).filter((r) => rowH(r) > 0) : [];
    const tCols = o.titles && s.titleCols ? between(...s.titleCols).filter((c) => colW(c) > 0) : [];
    // Title rows and columns above or left of the area still print on its pages.
    const withTitles = (list: number[], titles: number[]) => [...titles.filter((t) => t < list[0]), ...list];
    const allRows = withTitles(rows, tRows);
    const allCols = withTitles(cols, tCols);

    const mode = o.scale === "file" ? (s.fitToPage ? "fit" : "scale") : o.scale;
    const pieces = (k: number, breaks: boolean) => ({
      cc: chunk(allCols, colW, availW / k - headW, tCols, breaks ? new Set(s.colBreaks) : null),
      rc: chunk(allRows, rowH, availH / k - headH, tRows, breaks ? new Set(s.rowBreaks) : null),
    });
    const fit = (wide: number, tall: number) => {
      // Fitting never makes a sheet bigger, and Excel works in whole percents.
      const totW = sum(allCols, colW) + headW;
      const totH = sum(allRows, rowH) + headH;
      let pct = Math.floor(Math.min(1, wide ? (wide * availW) / totW : 1, tall ? (tall * availH) / totH : 1) * 100);
      pct = Math.max(10, Math.min(100, pct));
      for (; pct > 10; pct--) {
        const p = pieces(pct / 100, false);
        if ((!wide || p.cc.length <= wide) && (!tall || p.rc.length <= tall)) break;
      }
      return pct / 100;
    };
    let k: number;
    let breaks = true;
    if (mode === "fit") {
      k = fit(s.fitW, s.fitH);
      breaks = false;
    } else if (mode === "fitSheet") {
      k = fit(1, 1);
      breaks = false;
    } else if (mode === "fitCols") {
      k = fit(1, 0);
      breaks = false;
    } else if (mode === "fitRows") {
      k = fit(0, 1);
      breaks = false;
    } else if (mode === "custom") k = Math.max(10, Math.min(400, o.custom)) / 100;
    else if (mode === "scale") k = s.scale / 100;
    else k = 1;

    const { cc, rc } = pieces(k, breaks);
    if (pages.length + cc.length * rc.length > MAX_PAGES) throw new TooManyPages(`${sheet.name} would print on more than ${MAX_PAGES} pages`);
    const order: [number[], number[]][] = [];
    if ((o.order ?? s.order) === "down") for (const c of cc) for (const r of rc) order.push([r, c]);
    else for (const r of rc) for (const c of cc) order.push([r, c]);
    for (const [r, c] of order) {
      const w = (sum(c, colW) + headW) * k;
      const h = (sum(r, rowH) + headH) * k;
      const centreX = o.centre ?? s.hCenter;
      const centreY = s.vCenter;
      pages.push({
        sheet,
        rows: r,
        cols: c,
        scale: k,
        paper,
        margins,
        x: margins.left + (centreX ? Math.max(0, (availW - w) / 2) : 0),
        y: margins.top + (centreY ? Math.max(0, (availH - h) / 2) : 0),
        headings,
        gridlines,
        headW,
        headH,
        index: 0,
        of: 0,
      });
    }
  }
  pages.forEach((p, i) => {
    p.index = i + 1;
    p.of = pages.length;
  });
  return pages;
}

/** How a sheet is set to print, in words, for the "Set in the file" list. */
export function describeSetup(sheet: Sheet): string {
  const s = sheet.setup;
  const parts: string[] = [];
  if (s.orientation) parts.push(s.orientation);
  if (s.fitToPage) {
    const w = s.fitW;
    const h = s.fitH;
    parts.push(w === 1 && h === 1 ? "fit to 1 page" : w && !h ? `fit to ${w} ${w === 1 ? "page" : "pages"} wide` : !w && h ? `fit to ${h} ${h === 1 ? "page" : "pages"} tall` : w && h ? `fit to ${w} × ${h} pages` : "100%");
  } else parts.push(`${s.scale}%`);
  if (s.areas.length) parts.push(`print area ${s.areas.map(rangeName).join(", ")}`);
  if (s.titleRows) parts.push(s.titleRows[0] === s.titleRows[1] ? `row ${s.titleRows[0] + 1} repeats on every page` : `rows ${s.titleRows[0] + 1}–${s.titleRows[1] + 1} repeat on every page`);
  if (s.titleCols) parts.push(`columns ${colLetters(s.titleCols[0])}–${colLetters(s.titleCols[1])} repeat on every page`);
  const breaks = s.rowBreaks.length + s.colBreaks.length;
  if (breaks) parts.push(`${breaks} page ${breaks === 1 ? "break" : "breaks"} (Excel uses ${breaks === 1 ? "it" : "them"} at actual or custom size, and skips ${breaks === 1 ? "it" : "them"} when fitting)`);
  if (s.gridlines) parts.push("gridlines");
  if (s.headings) parts.push("row and column headings");
  if (sheet.hiddenCols.size || sheet.hiddenRows.size) parts.push(`${[sheet.hiddenRows.size && `${sheet.hiddenRows.size} hidden ${sheet.hiddenRows.size === 1 ? "row" : "rows"}`, sheet.hiddenCols.size && `${sheet.hiddenCols.size} hidden ${sheet.hiddenCols.size === 1 ? "column" : "columns"}`].filter(Boolean).join(" and ")}`);
  return parts.join(", ");
}

const colLetters = (c: number) => {
  let s = "";
  for (let n = c + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};

export const rangeName = (r: Range) => `${colLetters(r.c1)}${r.r1 + 1}:${colLetters(r.c2)}${r.r2 + 1}`;
