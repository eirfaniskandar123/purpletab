import type { Color, PDFDocument, PDFImage, PDFPage } from "pdf-lib";
import { rgbOf } from "./colour";
import { FontBox, type PictureMeasure, splitRuns } from "./fonts";
import type { PagePlan } from "./layout";
import { type Cell, colName, type Font, type Line, type Picture, type Range, type Sheet, type Style, type Workbook } from "./types";

type Lib = typeof import("pdf-lib");

/** Text the PDF fonts can't shape, drawn by the browser: a PNG and its size in points. */
export type PictureText = (text: string, font: Font, size: number, color: string) => Promise<{ png: Uint8Array; w: number; h: number } | null>;

export interface DrawOptions {
  fileName: string;
  pageNumbers: boolean;
  sheetName: boolean;
  /** Draw only this many pages, for the preview. */
  limit?: number;
  now?: Date;
  locale?: string;
  pictureText?: PictureText;
  measurePicture?: PictureMeasure;
  /** Turn a GIF, BMP or WebP picture into a PNG. */
  toPng?: (bytes: Uint8Array, mime: string) => Promise<Uint8Array | null>;
  /** Whether a picture decodes. A broken PNG can stall pdf-lib, so the browser checks each one first. */
  canDecode?: (bytes: Uint8Array, mime: string) => Promise<boolean>;
  fetchFont?: (url: string) => Promise<Uint8Array>;
  onPage?: (done: number, total: number) => void;
}

/** Cell padding, left and right, in points. */
const PAD = 1.5;
/** Line height and where the baseline sits in a line, as parts of the font size (Calibri's and Carlito's). */
const LINE = 1.22;
const BASE = 0.86;

/** Every text and font in the pages, to choose and download fonts. */
export function* textsOf(book: Workbook, pages: PagePlan[], o: Pick<DrawOptions, "fileName" | "pageNumbers" | "sheetName" | "now" | "locale">): Generator<[string, Font]> {
  const seen = new Set<Sheet>();
  const hf = book.styles[0].font;
  for (const p of pages) {
    if (seen.has(p.sheet)) continue;
    seen.add(p.sheet);
    for (const row of p.sheet.rows.values()) for (const cell of row.values()) if (cell.text) yield [cell.text, book.styles[cell.s]?.font ?? hf];
    yield [p.sheet.setup.header + p.sheet.setup.footer + p.sheet.name, hf];
  }
  // Page numbers, headings, #### and the date and time a header can show.
  yield ["Page 0123456789 of #ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz&/:.,-()% ", hf];
  const now = o.now ?? new Date();
  yield [`${now.toLocaleDateString(o.locale)} ${now.toLocaleTimeString(o.locale, { hour: "numeric", minute: "2-digit" })}`, hf];
  yield [o.fileName, hf];
}

/** Wrap text into lines no wider than `max`. */
export function wrap(text: string, max: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    const words = para.split(/(?<=\s)|(?=[　-鿿가-힯])/);
    let line = "";
    for (const w of words) {
      const next = line + w;
      if (!line || measure(next.trimEnd()) <= max) line = next;
      else {
        out.push(line.trimEnd());
        line = w.trimStart();
      }
      // A word longer than the line is broken between letters.
      while (line.length > 1 && measure(line.trimEnd()) > max) {
        let cut = line.length - 1;
        while (cut > 1 && measure(line.slice(0, cut)) > max) cut--;
        out.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

/** Row heights with rows that have no height in the file grown to fit their wrapped or large text. */
export function fitRows(book: Workbook, sheet: Sheet, box: FontBox): (r: number) => number {
  const grown = new Map<number, number>();
  const merged = new Set<string>();
  for (const m of sheet.merges) for (let r = m.r1; r <= m.r2; r++) for (let c = m.c1; c <= m.c2; c++) if (m.r1 !== m.r2) merged.add(`${r},${c}`);
  for (const [r, row] of sheet.rows) {
    if (sheet.sizedRows.has(r) || sheet.fixedRows.has(r) || sheet.hiddenRows.has(r)) continue;
    let need = sheet.rowH(r);
    for (const [c, cell] of row) {
      if (!cell.text || merged.has(`${r},${c}`)) continue;
      const st = book.styles[cell.s] ?? book.styles[0];
      const lines = st.wrap ? wrap(cell.text, Math.max(4, sheet.colW(c) - PAD * 2), (s) => box.width(s, st.font)).length : 1;
      need = Math.max(need, lines * st.font.size * LINE + 1.5);
    }
    if (need > sheet.rowH(r) + 0.5) grown.set(r, Math.min(409, need));
  }
  return (r) => grown.get(r) ?? sheet.rowH(r);
}

/** Header and footer text from Excel's codes: &L, &C and &R start the parts; &P is the page number and so on. */
export function headerParts(code: string, v: { page: number; pages: number; sheet: string; file: string; now: Date; locale?: string }): { left: string; center: string; right: string } {
  const parts = { left: "", center: "", right: "" };
  let cur: keyof typeof parts = "center";
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch !== "&") {
      parts[cur] += ch;
      continue;
    }
    const n = code[i + 1] ?? "";
    i++;
    if (n === "L") cur = "left";
    else if (n === "C") cur = "center";
    else if (n === "R") cur = "right";
    else if (n === "P") parts[cur] += String(v.page);
    else if (n === "N") parts[cur] += String(v.pages);
    else if (n === "A") parts[cur] += v.sheet;
    else if (n === "F") parts[cur] += v.file;
    else if (n === "D") parts[cur] += v.now.toLocaleDateString(v.locale);
    else if (n === "T") parts[cur] += v.now.toLocaleTimeString(v.locale, { hour: "numeric", minute: "2-digit" });
    else if (n === "&") parts[cur] += "&";
    else if (n === '"') {
      const end = code.indexOf('"', i + 1);
      i = end < 0 ? code.length : end;
    } else if (n === "K") i += /^[0-9A-F]{6}/i.test(code.slice(i + 1, i + 7)) ? 6 : 5;
    else if (/\d/.test(n)) while (/\d/.test(code[i + 1] ?? "")) i++;
    // &B, &I, &U, &S, &E, &X, &Y, &O, &H, &G and &Z change styles or add things that aren't kept.
  }
  return parts;
}

interface PageGeo {
  /** Sheet points → page points. */
  x: (sx: number) => number;
  y: (sy: number) => number;
  k: number;
  colL: Map<number, number>;
  rowT: Map<number, number>;
  /** Where an absolute sheet position lands on this page, in sheet points. */
  ax: (abs: number) => number;
  ay: (abs: number) => number;
  /** The printed cells, in sheet points. */
  w: number;
  h: number;
}

/** Positions of every column and row from the sheet's top-left corner. */
function prefix(size: (i: number) => number, upto: number): number[] {
  const out = new Array<number>(upto + 2);
  out[0] = 0;
  for (let i = 0; i <= upto; i++) out[i + 1] = out[i] + size(i);
  return out;
}

/** Draw the pages into a new PDF. */
export async function makePdf(book: Workbook, pages: PagePlan[], o: DrawOptions, rowHs: Map<Sheet, (r: number) => number> = new Map()): Promise<Uint8Array> {
  const lib = await import("pdf-lib");
  const doc = await lib.PDFDocument.create();
  doc.setTitle(o.fileName.replace(/\.[^.]+$/, ""));
  doc.setProducer("LocalTab");
  doc.setCreator("LocalTab Excel to PDF");
  const todo = pages.slice(0, o.limit ?? pages.length);
  const now = o.now ?? new Date();
  const box = await FontBox.create(lib, doc, textsOf(book, todo, { ...o, now }), { fetcher: o.fetchFont, measurePicture: o.measurePicture });
  const images = new Map<Picture, PDFImage | null>();
  for (const [i, plan] of todo.entries()) {
    await drawPage(lib, doc, box, book, plan, { ...o, now, page: i + 1, pages: pages.length, rowH: rowHs.get(plan.sheet) ?? plan.sheet.rowH, images });
    o.onPage?.(i + 1, todo.length);
  }
  return doc.save();
}

interface PageContext extends DrawOptions {
  now: Date;
  page: number;
  pages: number;
  rowH: (r: number) => number;
  images: Map<Picture, PDFImage | null>;
}

const toRgb = (lib: Lib, hex: string): Color => lib.rgb(...rgbOf(hex));

async function drawPage(lib: Lib, doc: PDFDocument, box: FontBox, book: Workbook, p: PagePlan, ctx: PageContext) {
  const { sheet } = p;
  const page = doc.addPage(p.paper);
  const H = p.paper[1];
  const k = p.scale;
  const rowH = ctx.rowH;

  // Where each column and row starts on this page, in sheet points from the printed area's corner.
  const colL = new Map<number, number>();
  let cx = p.headW;
  for (const c of p.cols) {
    colL.set(c, cx);
    cx += sheet.colW(c);
  }
  const rowT = new Map<number, number>();
  let cy = p.headH;
  for (const r of p.rows) {
    rowT.set(r, cy);
    cy += rowH(r);
  }
  const titleCols = new Set(sheet.setup.titleCols ? range(...sheet.setup.titleCols) : []);
  const titleRows = new Set(sheet.setup.titleRows ? range(...sheet.setup.titleRows) : []);
  const anchorC = p.cols.find((c) => !titleCols.has(c)) ?? p.cols[0];
  const anchorR = p.rows.find((r) => !titleRows.has(r)) ?? p.rows[0];
  const maxC = Math.max(sheet.used.c2, ...p.cols, ...sheet.merges.map((m) => m.c2)) + 2;
  const maxR = Math.max(sheet.used.r2, ...p.rows, ...sheet.merges.map((m) => m.r2)) + 2;
  const absX = prefix((c) => sheet.colW(c), maxC);
  const absY = prefix(rowH, maxR);
  const geo: PageGeo = {
    x: (sx) => p.x + sx * k,
    y: (sy) => H - (p.y + sy * k),
    k,
    colL,
    rowT,
    ax: (abs) => colL.get(anchorC)! + (abs - absX[anchorC]),
    ay: (abs) => rowT.get(anchorR)! + (abs - absY[anchorR]),
    w: cx,
    h: cy,
  };
  const ops = lib;
  const clipTo = (x1: number, y1: number, x2: number, y2: number) => {
    // Sheet rectangle → a clipping path on the page.
    page.pushOperators(ops.pushGraphicsState(), ops.rectangle(geo.x(x1), geo.y(y2), (x2 - x1) * k, (y2 - y1) * k), ops.clip(), ops.endPath());
  };
  const unclip = () => page.pushOperators(ops.popGraphicsState());

  const styleOf = (cell: Cell | undefined): Style => (cell && book.styles[cell.s]) || book.styles[0];
  const cellAt = (r: number, c: number) => sheet.rows.get(r)?.get(c);

  // Merged cells on this page.
  const merges = sheet.merges.filter((m) => p.rows.some((r) => r >= m.r1 && r <= m.r2) && p.cols.some((c) => c >= m.c1 && c <= m.c2));
  const mergeOf = new Map<string, Range>();
  for (const m of merges) for (let r = m.r1; r <= Math.min(m.r2, m.r1 + 500); r++) for (let c = m.c1; c <= Math.min(m.c2, m.c1 + 200); c++) mergeOf.set(`${r},${c}`, m);
  const mergeRect = (m: Range) => ({ x1: geo.ax(absX[m.c1]), x2: geo.ax(absX[m.c2 + 1]), y1: geo.ay(absY[m.r1]), y2: geo.ay(absY[m.r2 + 1]) });

  clipTo(0, 0, geo.w, geo.h);

  // 1. Fills.
  for (const r of p.rows) {
    for (const c of p.cols) {
      if (mergeOf.has(`${r},${c}`)) continue;
      const fill = styleOf(cellAt(r, c)).fill;
      if (fill) page.drawRectangle({ x: geo.x(colL.get(c)!), y: geo.y(rowT.get(r)! + rowH(r)), width: sheet.colW(c) * k, height: rowH(r) * k, color: toRgb(lib, fill) });
    }
  }
  // 2. Gridlines.
  if (p.gridlines) {
    const grid = toRgb(lib, "#BFBFBF");
    const t = Math.max(0.25, 0.5 * k);
    for (const c of p.cols) page.drawLine({ start: { x: geo.x(colL.get(c)!), y: geo.y(p.headH) }, end: { x: geo.x(colL.get(c)!), y: geo.y(geo.h) }, thickness: t, color: grid });
    page.drawLine({ start: { x: geo.x(geo.w), y: geo.y(p.headH) }, end: { x: geo.x(geo.w), y: geo.y(geo.h) }, thickness: t, color: grid });
    for (const r of p.rows) page.drawLine({ start: { x: geo.x(p.headW), y: geo.y(rowT.get(r)!) }, end: { x: geo.x(geo.w), y: geo.y(rowT.get(r)!) }, thickness: t, color: grid });
    page.drawLine({ start: { x: geo.x(p.headW), y: geo.y(geo.h) }, end: { x: geo.x(geo.w), y: geo.y(geo.h) }, thickness: t, color: grid });
  }
  // 3. Merged cells' backgrounds: their own fill, or white over the gridlines.
  for (const m of merges) {
    const fill = styleOf(cellAt(m.r1, m.c1)).fill ?? (p.gridlines ? "#FFFFFF" : null);
    if (!fill) continue;
    const q = mergeRect(m);
    const inset = fill === "#FFFFFF" ? 0.4 : 0;
    page.drawRectangle({ x: geo.x(q.x1) + inset, y: geo.y(q.y2) + inset, width: Math.max(0, (q.x2 - q.x1) * k - inset * 2), height: Math.max(0, (q.y2 - q.y1) * k - inset * 2), color: toRgb(lib, fill) });
  }
  // 4. Pictures.
  for (const pic of sheet.pictures) {
    const x1 = geo.ax(absX[Math.min(pic.c, maxC)] + pic.dx);
    const y1 = geo.ay(absY[Math.min(pic.r, maxR)] + pic.dy);
    if (x1 > geo.w || y1 > geo.h || x1 + pic.w < 0 || y1 + pic.h < 0) continue;
    let img = ctx.images.get(pic);
    if (img === undefined) {
      img = await embedPicture(doc, pic, ctx.toPng, ctx.canDecode);
      ctx.images.set(pic, img);
    }
    if (img) page.drawImage(img, { x: geo.x(x1), y: geo.y(y1 + pic.h), width: pic.w * k, height: pic.h * k });
  }
  // 5. Borders, leaving out the lines inside merged cells.
  const drawBorder = (l: Line | undefined, x1: number, y1: number, x2: number, y2: number) => {
    if (!l) return;
    const t = Math.max(0.25, l.w * k);
    const dash = l.dash === "dash" ? [3 * k, 1.5 * k] : l.dash === "dot" ? [0.75 * k, 0.75 * k] : undefined;
    const color = toRgb(lib, l.color);
    const line = (dx: number, dy: number) => page.drawLine({ start: { x: geo.x(x1) + dx, y: geo.y(y1) + dy }, end: { x: geo.x(x2) + dx, y: geo.y(y2) + dy }, thickness: t, color, dashArray: dash });
    if (l.double) {
      const off = 1 * k;
      if (y1 === y2) {
        line(0, off);
        line(0, -off);
      } else {
        line(-off, 0);
        line(off, 0);
      }
    } else line(0, 0);
  };
  for (const r of p.rows) {
    for (const c of p.cols) {
      const cell = cellAt(r, c);
      if (!cell) continue;
      const b = styleOf(cell).border;
      if (!b.l && !b.r && !b.t && !b.b) continue;
      const m = mergeOf.get(`${r},${c}`);
      const x1 = colL.get(c)!;
      const x2 = x1 + sheet.colW(c);
      const y1 = rowT.get(r)!;
      const y2 = y1 + rowH(r);
      if (!m || c === m.c1) drawBorder(b.l, x1, y1, x1, y2);
      if (!m || c === m.c2) drawBorder(b.r, x2, y1, x2, y2);
      if (!m || r === m.r1) drawBorder(b.t, x1, y1, x2, y1);
      if (!m || r === m.r2) drawBorder(b.b, x1, y2, x2, y2);
    }
  }
  // 6. Text.
  const hasText = (r: number, c: number) => !!cellAt(r, c)?.text || mergeOf.has(`${r},${c}`);
  for (const m of merges) {
    const cell = cellAt(m.r1, m.c1);
    if (!cell?.text) continue;
    const q = mergeRect(m);
    await drawText(lib, page, box, book, geo, cell, styleOf(cell), { x1: q.x1, x2: q.x2, y1: q.y1, y2: q.y2 }, { x1: Math.max(0, q.x1), x2: Math.min(geo.w, q.x2) }, ctx);
  }
  for (const r of p.rows) {
    const row = sheet.rows.get(r);
    if (!row) continue;
    const pos = p.cols;
    for (const [i, c] of pos.entries()) {
      const cell = row.get(c);
      if (!cell?.text || mergeOf.has(`${r},${c}`)) continue;
      const st = styleOf(cell);
      const x1 = colL.get(c)!;
      const rect = { x1, x2: x1 + sheet.colW(c), y1: rowT.get(r)!, y2: rowT.get(r)! + rowH(r) };
      // Text that doesn't fit runs into empty cells beside it, the way Excel shows it.
      const clip = { x1: rect.x1, x2: rect.x2 };
      const h = alignOf(st, cell);
      const spills = !st.wrap && !st.shrink && cell.kind !== "n" && st.rotate === 0 && h !== "fill" && h !== "justify" && h !== "distributed";
      if (spills) {
        const need = box.width(cell.text.replace(/\n/g, " "), st.font) + PAD * 2 + st.indent * book.digit * 1.42;
        const centred = h === "center" || h === "centerContinuous";
        let right = i + 1;
        let left = i - 1;
        const free = (j: number) => j >= 0 && j < pos.length && !hasText(r, pos[j]);
        if (h === "left") while (clip.x2 - clip.x1 < need && free(right)) clip.x2 = colL.get(pos[right])! + sheet.colW(pos[right++]);
        else if (h === "right") while (clip.x2 - clip.x1 < need && free(left)) clip.x1 = colL.get(pos[left--])!;
        else if (centred) {
          // Grow both ways evenly, so the text stays centred on its own cell.
          while (clip.x2 - clip.x1 < need && free(right) && free(left)) {
            clip.x2 = colL.get(pos[right])! + sheet.colW(pos[right++]);
            clip.x1 = colL.get(pos[left--])!;
          }
          const mid = (rect.x1 + rect.x2) / 2;
          const half = Math.min(mid - clip.x1, clip.x2 - mid);
          clip.x1 = mid - half;
          clip.x2 = mid + half;
        }
      }
      await drawText(lib, page, box, book, geo, cell, st, rect, clip, ctx);
    }
  }
  unclip();

  // 7. Row numbers and column letters.
  if (p.headings) {
    const fill = toRgb(lib, "#F2F2F2");
    const edge = toRgb(lib, "#A6A6A6");
    const ink = "#404040";
    const font = { ...book.styles[0].font, bold: false, italic: false, size: 9, color: ink };
    const cellBox = async (x1: number, y1: number, x2: number, y2: number, text: string) => {
      page.drawRectangle({ x: geo.x(x1), y: geo.y(y2), width: (x2 - x1) * k, height: (y2 - y1) * k, color: fill, borderColor: edge, borderWidth: Math.max(0.25, 0.5 * k) });
      const size = font.size * k;
      const w = box.width(text, font, size);
      await drawRuns(lib, page, box, text, font, size, geo.x((x1 + x2) / 2) - w / 2, geo.y((y1 + y2) / 2) - size * 0.32, ink, ctx);
    };
    await cellBox(0, 0, p.headW, p.headH, "");
    for (const c of p.cols) await cellBox(colL.get(c)!, 0, colL.get(c)! + sheet.colW(c), p.headH, colName(c));
    for (const r of p.rows) await cellBox(0, rowT.get(r)!, p.headW, rowT.get(r)! + rowH(r), String(r + 1));
  }

  // 8. Header and footer, as set in the file, plus page numbers and the sheet name where those are free.
  const vars = { page: ctx.page, pages: ctx.pages, sheet: sheet.name, file: ctx.fileName, now: ctx.now, locale: ctx.locale };
  const head = headerParts(sheet.setup.header, vars);
  const foot = headerParts(sheet.setup.footer, vars);
  // Not twice: the file's own header or footer may already show them.
  const codes = (sheet.setup.header + sheet.setup.footer).replace(/&&/g, "");
  if (ctx.sheetName && !/&A/.test(codes)) {
    if (!head.center.trim()) head.center = sheet.name;
    else if (!head.left.trim()) head.left = sheet.name;
  }
  if (ctx.pageNumbers && !/&P/.test(codes) && !foot.center.trim()) foot.center = `Page ${ctx.page} of ${ctx.pages}`;
  const hf = { ...book.styles[0].font, size: 10, bold: false, italic: false, underline: false, strike: false, color: "#000000" };
  const W = p.paper[0];
  const putLine = async (text: string, where: "left" | "center" | "right", y: number) => {
    const t = text.replace(/\s+/g, " ").trim();
    if (!t) return;
    const w = box.width(t, hf);
    const x = where === "left" ? p.margins.left : where === "right" ? W - p.margins.right - w : (W - w) / 2;
    await drawRuns(lib, page, box, t, hf, hf.size, x, y, "#000000", ctx);
  };
  for (const where of ["left", "center", "right"] as const) {
    await putLine(head[where], where, H - p.margins.header - hf.size * BASE);
    await putLine(foot[where], where, p.margins.footer + hf.size * 0.3);
  }
}

const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

/** How a cell's text lines up across: General puts numbers right, words left, and TRUE or errors in the middle. */
function alignOf(st: Style, cell: Cell): Style["h"] {
  if (st.h !== "general") return st.h;
  if (cell.kind === "n") return "right";
  if (cell.kind === "b" || cell.kind === "e") return "center";
  return "left";
}

/** Draw a cell's text inside its box (sheet points), clipped to `clip` across. */
async function drawText(lib: Lib, page: PDFPage, box: FontBox, book: Workbook, geo: PageGeo, cell: Cell, st: Style, rect: { x1: number; x2: number; y1: number; y2: number }, clip: { x1: number; x2: number }, ctx: PageContext) {
  const k = geo.k;
  const color = cell.color ?? st.font.color;
  const h = alignOf(st, cell);
  const indent = st.indent * book.digit * 1.42;
  const innerW = Math.max(1, rect.x2 - rect.x1 - PAD * 2 - indent);
  let size = st.font.size;
  let text = cell.text;
  const measure = (s: string) => box.width(s, st.font, size);
  if (!st.wrap) text = text.replace(/\r?\n/g, " ");
  if (st.shrink && !st.wrap) {
    const w = measure(text);
    if (w > innerW) size = Math.max(1, (size * innerW) / w);
  }
  let lines: string[];
  if (st.rotate === 255) lines = [...text];
  else if (st.wrap || h === "justify" || h === "distributed") lines = wrap(text, innerW, measure);
  else lines = [text];
  if (cell.hashes && lines.length === 1 && measure(lines[0]) > innerW + 0.5) {
    const hw = Math.max(0.1, measure("#"));
    lines = ["#".repeat(Math.max(1, Math.floor(innerW / hw)))];
  }
  if (h === "fill" && lines.length === 1 && lines[0]) {
    const w = Math.max(0.1, measure(lines[0]));
    lines = [lines[0].repeat(Math.max(1, Math.floor(innerW / w)))];
  }

  page.pushOperators(lib.pushGraphicsState(), lib.rectangle(geo.x(clip.x1), geo.y(rect.y2), (clip.x2 - clip.x1) * k, (rect.y2 - rect.y1) * k), lib.clip(), lib.endPath());
  const S = size * k;

  if (st.rotate && st.rotate !== 255) {
    const deg = st.rotate <= 90 ? st.rotate : -(st.rotate - 90);
    const rad = (deg * Math.PI) / 180;
    const w = box.width(lines.join(" "), st.font, S);
    const cx = geo.x((rect.x1 + rect.x2) / 2);
    const cy = geo.y((rect.y1 + rect.y2) / 2);
    const x = cx - (w / 2) * Math.cos(rad) + S * 0.3 * Math.sin(rad);
    const y = cy - (w / 2) * Math.sin(rad) - S * 0.3 * Math.cos(rad);
    await drawRuns(lib, page, box, lines.join(" "), st.font, S, x, y, color, ctx, deg);
    page.pushOperators(lib.popGraphicsState());
    return;
  }

  const lh = size * LINE;
  const blockH = lines.length * lh;
  const top = st.v === "top" ? rect.y1 + 0.5 : st.v === "center" || st.v === "justify" || st.v === "distributed" ? (rect.y1 + rect.y2) / 2 - blockH / 2 : rect.y2 - blockH - 0.5;
  for (const [i, line] of lines.entries()) {
    if (!line) continue;
    const w = box.width(line, st.font, S) / k;
    const left = rect.x1 + PAD + (h === "left" || h === "general" || h === "justify" || h === "distributed" || h === "fill" ? indent : 0);
    const right = rect.x2 - PAD - (h === "right" ? indent : 0);
    const sx = h === "right" ? right - w : h === "center" || h === "centerContinuous" ? (rect.x1 + rect.x2) / 2 - w / 2 : left;
    const baseline = top + i * lh + size * BASE;
    const px = geo.x(sx);
    const py = geo.y(baseline);
    await drawRuns(lib, page, box, line, st.font, S, px, py, color, ctx);
    const rgb = toRgb(lib, color);
    if (st.font.underline) page.drawLine({ start: { x: px, y: py - S * 0.12 }, end: { x: px + w * k, y: py - S * 0.12 }, thickness: Math.max(0.3, S * 0.06), color: rgb });
    if (st.font.strike) page.drawLine({ start: { x: px, y: py + S * 0.28 }, end: { x: px + w * k, y: py + S * 0.28 }, thickness: Math.max(0.3, S * 0.06), color: rgb });
  }
  page.pushOperators(lib.popGraphicsState());
}

/** Draw a line of text run by run, each in its own font; scripts the fonts can't shape become pictures. */
async function drawRuns(lib: Lib, page: PDFPage, box: FontBox, text: string, font: Font, size: number, x: number, y: number, color: string, ctx: PageContext, rotate = 0) {
  const rad = (rotate * Math.PI) / 180;
  const rgb = toRgb(lib, color);
  let along = 0;
  for (const run of splitRuns(text, font)) {
    const f = box.font(run.slot);
    const w = box.runWidth(run.text, run.slot, font, size);
    const at = { x: x + along * Math.cos(rad), y: y + along * Math.sin(rad) };
    if (f) {
      try {
        page.drawText(run.text, { x: at.x, y: at.y, size, font: f, color: rgb, rotate: lib.degrees(rotate) });
        if (run.slot.kind === "face" && run.slot.fakeBold) page.drawText(run.text, { x: at.x + size * 0.035, y: at.y, size, font: f, color: rgb, rotate: lib.degrees(rotate) });
      } catch {
        // A letter the font can't show is skipped rather than stopping the whole PDF.
      }
    } else if (ctx.pictureText) {
      const pic = await ctx.pictureText(run.text, font, size, color);
      if (pic) {
        const img = await page.doc.embedPng(pic.png);
        page.drawImage(img, { x: at.x, y: at.y - size * 0.3, width: pic.w, height: pic.h, rotate: lib.degrees(rotate) });
      }
    }
    along += w;
  }
}

async function embedPicture(doc: PDFDocument, pic: Picture, toPng?: DrawOptions["toPng"], canDecode?: DrawOptions["canDecode"]): Promise<PDFImage | null> {
  try {
    if (canDecode && !(await canDecode(pic.bytes, pic.mime))) return null;
    if (pic.type === "png") return await doc.embedPng(pic.bytes);
    if (pic.type === "jpg") return await doc.embedJpg(pic.bytes);
    const png = toPng && (await toPng(pic.bytes, pic.mime));
    return png ? await doc.embedPng(png) : null;
  } catch {
    return null;
  }
}
