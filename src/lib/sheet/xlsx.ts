import type JSZip from "jszip";
import { colourOf, themeColours } from "./colour";
import { builtInFormat, formatNumber, formatText, isDateFormat } from "./numfmt";
import { type Cell, cellRef, colIndex, DEFAULT_FONT, DEFAULT_MARGINS, defaultSetup, type Font, type HAlign, type Line, PAPER_CODES, type PageSetup, type Picture, plainStyle, type Range, type Sheet, type Style, type VAlign, type Workbook } from "./types";
import { bool, type El, kid, kids, num, parseXml, path, textOf } from "./xml";

/** A plain reason a spreadsheet can't be opened. */
export class SheetError extends Error {}

/** One point is 12,700 EMU, the unit drawings use. */
const EMU = 12700;

const isOle = (b: Uint8Array) => b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;

/** Open an .xlsx or .xlsm file. */
export async function readXlsx(bytes: Uint8Array, name: string, o: { locale?: string } = {}): Promise<Workbook> {
  if (isOle(bytes)) throw new SheetError("it’s an older .xls file, or it’s locked with a password. Open it in Excel and save it as .xlsx without a password first");
  const { default: Zip } = await import("jszip");
  let zip: JSZip;
  try {
    zip = await Zip.loadAsync(bytes);
  } catch {
    throw new SheetError("it doesn’t open as a spreadsheet");
  }
  const read = async (p: string) => {
    const f = zip.file(p);
    return f ? parseXml(await f.async("string")) : undefined;
  };
  const rels = async (part: string) => {
    const dir = part.slice(0, part.lastIndexOf("/") + 1);
    const file = part.slice(part.lastIndexOf("/") + 1);
    const x = await read(`${dir}_rels/${file}.rels`);
    const map = new Map<string, { target: string; type: string }>();
    for (const r of kids(x, "Relationship")) {
      if (r.a.TargetMode === "External") continue;
      map.set(r.a.Id, { target: resolve(dir, r.a.Target), type: r.a.Type ?? "" });
    }
    return map;
  };

  const root = await rels("");
  const wbPath = [...root.values()].find((r) => r.type.endsWith("/officeDocument"))?.target ?? "xl/workbook.xml";
  const wb = await read(wbPath);
  if (!wb) throw new SheetError("it doesn’t open as a spreadsheet");
  const wbRels = await rels(wbPath);
  const byType = (t: string) => [...wbRels.values()].find((r) => r.type.endsWith("/" + t))?.target;

  const date1904 = bool(kid(wb, "workbookPr")?.a.date1904);
  const theme = themeColours(await read(byType("theme") ?? "xl/theme/theme1.xml"));
  const stylesXml = await read(byType("styles") ?? "xl/styles.xml");
  const custom = kids(path(stylesXml, "colors", "indexedColors"), "rgbColor").map((c) => (c.a.rgb ?? "").slice(-6));
  const indexed = custom.length ? custom : null;
  const colour = (el: El | undefined, auto: string | null = null) => colourOf(el, theme, indexed, auto);
  const { styles, fonts, defaultFont } = readStyles(stylesXml, colour, o.locale);

  const sst = await read(byType("sharedStrings") ?? "xl/sharedStrings.xml");
  const strings = kids(sst, "si").map(richText);

  const digitPx = Math.max(4, Math.floor(defaultFont.size * (4 / 3) * 0.51 + 0.2));
  const book: Workbook = { name, sheets: [], styles, digit: digitPx * 0.75, fonts: new Set(fonts.map((f) => f.name)) };

  const names = kids(kid(wb, "definedNames"), "definedName");
  const sheetEls = kids(kid(wb, "sheets"), "sheet");
  for (const [index, s] of sheetEls.entries()) {
    const rel = wbRels.get(s.a.id);
    if (!rel) continue;
    const x = await read(rel.target);
    if (!x) continue;
    const local = names.filter((d) => d.a.localSheetId === String(index));
    const sheet = readSheet(x, {
      name: s.a.name ?? `Sheet${index + 1}`,
      hidden: s.a.state === "hidden" || s.a.state === "veryHidden",
      styles,
      strings,
      date1904,
      digitPx,
      defaultFont,
      printArea: textOf(local.find((d) => d.a.name === "_xlnm.Print_Area")),
      printTitles: textOf(local.find((d) => d.a.name === "_xlnm.Print_Titles")),
    });
    const drawingId = kid(x, "drawing")?.a.id;
    if (drawingId) {
      const sheetRels = await rels(rel.target);
      const d = sheetRels.get(drawingId);
      if (d) await readDrawing(d.target, sheet, read, rels, zip);
    }
    book.sheets.push(sheet);
  }
  if (!book.sheets.length) throw new SheetError("it has no sheets to print");
  return book;
}

/** Join a relationship target onto the folder of the part that points to it. */
function resolve(dir: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const parts = (dir + target).split("/");
  const out: string[] = [];
  for (const p of parts) {
    if (p === "..") out.pop();
    else if (p !== "." && p !== "") out.push(p);
  }
  return out.join("/");
}

/** A shared or inline string: plain text, or the runs of rich text, without phonetic guides. */
function richText(si: El): string {
  const t = kid(si, "t");
  if (t) return textOf(t);
  return kids(si, "r")
    .map((r) => textOf(kid(r, "t")))
    .join("");
}

const BORDER: Record<string, Omit<Line, "color">> = {
  hair: { w: 0.25 },
  thin: { w: 0.5 },
  medium: { w: 1.25 },
  thick: { w: 2 },
  dashed: { w: 0.5, dash: "dash" },
  dotted: { w: 0.5, dash: "dot" },
  double: { w: 0.5, double: true },
  mediumDashed: { w: 1.25, dash: "dash" },
  dashDot: { w: 0.5, dash: "dash" },
  mediumDashDot: { w: 1.25, dash: "dash" },
  dashDotDot: { w: 0.5, dash: "dot" },
  mediumDashDotDot: { w: 1.25, dash: "dot" },
  slantDashDot: { w: 1.25, dash: "dash" },
};

function readStyles(x: El | undefined, colour: (el: El | undefined, auto?: string | null) => string | null, locale?: string) {
  const formats = new Map<number, string>();
  for (const f of kids(kid(x, "numFmts"), "numFmt")) formats.set(num(f.a.numFmtId, -1), f.a.formatCode ?? "General");
  const fmt = (id: number) => formats.get(id) ?? builtInFormat(id, locale);

  const fonts: Font[] = kids(kid(x, "fonts"), "font").map((f) => {
    const u = kid(f, "u");
    return {
      name: kid(f, "name")?.a.val ?? DEFAULT_FONT.name,
      size: num(kid(f, "sz")?.a.val, 11),
      bold: !!kid(f, "b") && kid(f, "b")!.a.val !== "0" && kid(f, "b")!.a.val !== "false",
      italic: !!kid(f, "i") && kid(f, "i")!.a.val !== "0" && kid(f, "i")!.a.val !== "false",
      underline: !!u && u.a.val !== "none",
      strike: !!kid(f, "strike") && kid(f, "strike")!.a.val !== "0",
      color: colour(kid(f, "color"), "#000000") ?? "#000000",
    };
  });
  const defaultFont = fonts[0] ?? DEFAULT_FONT;

  const fills = kids(kid(x, "fills"), "fill").map((f): string | null => {
    const p = kid(f, "patternFill");
    if (p) {
      if (!p.a.patternType || p.a.patternType === "none") return null;
      return colour(kid(p, "fgColor")) ?? (p.a.patternType === "solid" ? null : colour(kid(p, "bgColor")));
    }
    const g = kid(f, "gradientFill");
    return g ? colour(kid(kids(g, "stop")[0], "color")) : null;
  });

  const borders = kids(kid(x, "borders"), "border").map((b) => {
    const side = (...names: string[]): Line | undefined => {
      for (const n of names) {
        const el = kid(b, n);
        const st = el?.a.style;
        if (st && st !== "none" && BORDER[st]) return { ...BORDER[st], color: colour(kid(el, "color"), "#000000") ?? "#000000" };
      }
      return undefined;
    };
    return { l: side("left", "start"), r: side("right", "end"), t: side("top"), b: side("bottom") };
  });

  const styles: Style[] = kids(kid(x, "cellXfs"), "xf").map((xf) => {
    const al = kid(xf, "alignment");
    return {
      font: fonts[num(xf.a.fontId, 0)] ?? defaultFont,
      fill: fills[num(xf.a.fillId, 0)] ?? null,
      border: borders[num(xf.a.borderId, 0)] ?? {},
      h: (al?.a.horizontal as HAlign) ?? "general",
      v: (al?.a.vertical as VAlign) ?? "bottom",
      wrap: bool(al?.a.wrapText),
      shrink: bool(al?.a.shrinkToFit),
      indent: num(al?.a.indent, 0),
      rotate: num(al?.a.textRotation, 0),
      fmt: fmt(num(xf.a.numFmtId, 0)),
    };
  });
  if (!styles.length) styles.push(plainStyle(defaultFont));
  return { styles, fonts, defaultFont };
}

/** "Sales!$A$1:$M$58,Sales!$A$60:$M$70" → ranges. Whole rows and columns work too. */
export function parseRanges(text: string): { cells: Range[]; rows?: [number, number]; cols?: [number, number] } {
  const out: { cells: Range[]; rows?: [number, number]; cols?: [number, number] } = { cells: [] };
  for (const part of text.split(",")) {
    const ref = part.slice(part.lastIndexOf("!") + 1).replace(/\$/g, "").trim();
    let m = /^(\d+):(\d+)$/.exec(ref);
    if (m) {
      out.rows = [Number(m[1]) - 1, Number(m[2]) - 1];
      continue;
    }
    m = /^([A-Z]+):([A-Z]+)$/i.exec(ref);
    if (m) {
      out.cols = [colIndex(m[1]), colIndex(m[2])];
      continue;
    }
    const [a, b] = ref.split(":");
    const p = cellRef(a);
    const q = cellRef(b ?? a);
    if (p && q) out.cells.push({ r1: Math.min(p.r, q.r), c1: Math.min(p.c, q.c), r2: Math.max(p.r, q.r), c2: Math.max(p.c, q.c) });
  }
  return out;
}

/** Excel's date for a "2026-12-16T10:00:00" value. */
function isoToSerial(iso: string, date1904: boolean): number {
  const t = Date.parse(iso.endsWith("Z") || /[+-]\d\d:\d\d$/.test(iso) ? iso : iso + "Z");
  if (!Number.isFinite(t)) return NaN;
  const days = t / 86400000 + 25569;
  return date1904 ? days - 1462 : days;
}

interface SheetContext {
  name: string;
  hidden: boolean;
  styles: Style[];
  strings: string[];
  date1904: boolean;
  digitPx: number;
  defaultFont: Font;
  printArea: string;
  printTitles: string;
}

/** Column width in characters → points, the way Excel turns it into pixels. */
export function widthToPoints(chars: number, digitPx: number): number {
  const px = Math.trunc(((256 * chars + Math.trunc(128 / digitPx)) / 256) * digitPx);
  return px * 0.75;
}

export function readSheet(x: El, ctx: SheetContext): Sheet {
  const fmtPr = kid(x, "sheetFormatPr");
  const defaultRowH = num(fmtPr?.a.defaultRowHeight, Math.round(ctx.defaultFont.size * 1.36 * 4) / 4);
  const rowsHidden = bool(fmtPr?.a.zeroHeight);
  let defaultColPt: number;
  if (fmtPr?.a.defaultColWidth) defaultColPt = widthToPoints(num(fmtPr.a.defaultColWidth, 8.43), ctx.digitPx);
  else {
    const px = num(fmtPr?.a.baseColWidth, 8) * ctx.digitPx + 5;
    defaultColPt = Math.ceil(px / 8) * 8 * 0.75;
  }

  const colWidths = new Map<number, number>();
  const hiddenCols = new Set<number>();
  for (const col of kids(kid(x, "cols"), "col")) {
    const a = num(col.a.min, 1) - 1;
    const b = Math.min(num(col.a.max, a + 1) - 1, 16383);
    const w = col.a.width !== undefined ? widthToPoints(num(col.a.width, 8.43), ctx.digitPx) : defaultColPt;
    // Whole-sheet column settings can cover 16,384 columns; only keep a sensible number.
    for (let c = a; c <= Math.min(b, a + 2000); c++) {
      colWidths.set(c, w);
      if (bool(col.a.hidden) || w === 0) hiddenCols.add(c);
    }
  }

  const rows = new Map<number, Map<number, Cell>>();
  const rowHeights = new Map<number, number>();
  const hiddenRows = new Set<number>();
  const fixedRows = new Set<number>();
  let maxR = -1;
  let maxC = -1;
  let rowGuess = 0;
  for (const row of kids(kid(x, "sheetData"), "row")) {
    const r = row.a.r ? num(row.a.r, rowGuess + 1) - 1 : rowGuess;
    rowGuess = r + 1;
    if (row.a.ht !== undefined) rowHeights.set(r, num(row.a.ht, defaultRowH));
    if (bool(row.a.customHeight)) fixedRows.add(r);
    if (bool(row.a.hidden) || (rowsHidden && row.a.ht === undefined)) hiddenRows.add(r);
    const cells = new Map<number, Cell>();
    let colGuess = 0;
    for (const c of kids(row, "c")) {
      const ref = c.a.r ? cellRef(c.a.r) : null;
      const ci = ref ? ref.c : colGuess;
      colGuess = ci + 1;
      const s = num(c.a.s, 0);
      const style = ctx.styles[s] ?? ctx.styles[0];
      const v = kid(c, "v");
      const raw = v ? textOf(v) : undefined;
      let cell: Cell;
      const t = c.a.t ?? "n";
      if (t === "s" && raw !== undefined) cell = { ...shownText(ctx.strings[num(raw, -1)] ?? "", style), kind: "s", s };
      else if (t === "inlineStr") cell = { ...shownText(richText(kid(c, "is") ?? { n: "is", a: {}, c: [] }), style), kind: "s", s };
      else if (t === "str" && raw !== undefined) cell = { ...shownText(raw, style), kind: "s", s };
      else if (t === "b" && raw !== undefined) cell = { text: raw === "1" ? "TRUE" : "FALSE", kind: "b", s };
      else if (t === "e" && raw !== undefined) cell = { text: raw, kind: "e", s };
      else if (raw !== undefined && raw !== "") {
        const n = t === "d" ? isoToSerial(raw, ctx.date1904) : Number(raw);
        if (Number.isFinite(n)) {
          const shown = formatNumber(n, style.fmt, { date1904: ctx.date1904 });
          cell = { text: shown.text, kind: "n", s, color: shown.color, hashes: shown.hashes || isDateFormat(style.fmt) };
        } else cell = { text: raw, kind: "s", s };
      } else cell = { text: "", kind: "empty", s };
      if (cell.text !== "" || style.fill || style.border.l || style.border.r || style.border.t || style.border.b) {
        cells.set(ci, cell);
        maxR = Math.max(maxR, r);
        maxC = Math.max(maxC, ci);
      }
    }
    if (cells.size) rows.set(r, cells);
  }

  const merges: Range[] = [];
  for (const m of kids(kid(x, "mergeCells"), "mergeCell")) {
    const got = parseRanges(m.a.ref ?? "").cells[0];
    if (got) {
      merges.push(got);
      maxR = Math.max(maxR, got.r2);
      maxC = Math.max(maxC, got.c2);
    }
  }

  const setup = readSetup(x, ctx);
  const view = kid(kid(x, "sheetViews"), "sheetView");
  return {
    name: ctx.name,
    hidden: ctx.hidden,
    rows,
    colW: (c) => (hiddenCols.has(c) ? 0 : (colWidths.get(c) ?? defaultColPt)),
    rowH: (r) => (hiddenRows.has(r) ? 0 : (rowHeights.get(r) ?? defaultRowH)),
    hiddenCols,
    hiddenRows,
    fixedRows,
    sizedRows: new Set(rowHeights.keys()),
    merges,
    used: { r1: 0, c1: 0, r2: Math.max(0, maxR), c2: Math.max(0, maxC) },
    pictures: [],
    skipped: { charts: 0, other: 0 },
    setup,
    rtl: bool(view?.a.rightToLeft),
  };
}

function shownText(text: string, style: Style): Pick<Cell, "text" | "color"> {
  const s = formatText(text, style.fmt);
  return { text: s.text, color: s.color };
}

function readSetup(x: El, ctx: SheetContext): PageSetup {
  const setup = defaultSetup();
  const ps = kid(x, "pageSetup");
  const po = kid(x, "printOptions");
  const pm = kid(x, "pageMargins");
  const hf = kid(x, "headerFooter");
  if (ps) {
    if (ps.a.orientation === "landscape" || ps.a.orientation === "portrait") setup.orientation = ps.a.orientation;
    if (ps.a.paperSize) setup.paper = PAPER_CODES[num(ps.a.paperSize, 9)];
    setup.scale = Math.max(10, Math.min(400, num(ps.a.scale, 100)));
    setup.fitW = num(ps.a.fitToWidth, 1);
    setup.fitH = num(ps.a.fitToHeight, 1);
    setup.order = ps.a.pageOrder === "overThenDown" ? "over" : "down";
  }
  setup.fitToPage = bool(path(x, "sheetPr", "pageSetUpPr")?.a.fitToPage);
  if (po) {
    setup.gridlines = bool(po.a.gridLines);
    setup.headings = bool(po.a.headings);
    setup.hCenter = bool(po.a.horizontalCentered);
    setup.vCenter = bool(po.a.verticalCentered);
  }
  if (pm) {
    const d = DEFAULT_MARGINS;
    setup.margins = { left: num(pm.a.left, d.left), right: num(pm.a.right, d.right), top: num(pm.a.top, d.top), bottom: num(pm.a.bottom, d.bottom), header: num(pm.a.header, d.header), footer: num(pm.a.footer, d.footer) };
  }
  if (hf) {
    setup.header = textOf(kid(hf, "oddHeader"));
    setup.footer = textOf(kid(hf, "oddFooter"));
  }
  // A break's id is the row (or column) it comes before, counted from 0; keep the one it comes after.
  setup.rowBreaks = kids(kid(x, "rowBreaks"), "brk").map((b) => num(b.a.id, 0) - 1).filter((n) => n >= 0);
  setup.colBreaks = kids(kid(x, "colBreaks"), "brk").map((b) => num(b.a.id, 0) - 1).filter((n) => n >= 0);
  if (ctx.printArea) setup.areas = parseRanges(ctx.printArea).cells;
  if (ctx.printTitles) {
    const t = parseRanges(ctx.printTitles);
    setup.titleRows = t.rows;
    setup.titleCols = t.cols;
  }
  return setup;
}

/** Pictures in a sheet's drawing. Charts and shapes are counted, so the tool can say they're left out. */
async function readDrawing(part: string, sheet: Sheet, read: (p: string) => Promise<El | undefined>, rels: (p: string) => Promise<Map<string, { target: string; type: string }>>, zip: JSZip) {
  const x = await read(part);
  if (!x) return;
  const links = await rels(part);
  const at = (el: El | undefined) => ({
    c: num(textOf(kid(el, "col")), 0),
    dx: num(textOf(kid(el, "colOff")), 0) / EMU,
    r: num(textOf(kid(el, "row")), 0),
    dy: num(textOf(kid(el, "rowOff")), 0) / EMU,
  });
  /** Points from the sheet's top-left corner to a column or row. */
  const left = (c: number) => {
    let s = 0;
    for (let i = 0; i < c; i++) s += sheet.colW(i);
    return s;
  };
  const top = (r: number) => {
    let s = 0;
    for (let i = 0; i < r; i++) s += sheet.rowH(i);
    return s;
  };
  for (const anchor of kids(x)) {
    if (!/Anchor$/.test(anchor.n)) continue;
    const content = kids(anchor).find((k) => ["pic", "graphicFrame", "sp", "grpSp", "cxnSp"].includes(k.n));
    if (!content) continue;
    if (content.n === "graphicFrame") {
      sheet.skipped.charts++;
      continue;
    }
    if (content.n !== "pic") {
      if (content.n !== "cxnSp") sheet.skipped.other++;
      continue;
    }
    const embed = path(content, "blipFill", "blip")?.a.embed;
    const target = embed && links.get(embed)?.target;
    const file = target && zip.file(target);
    if (!file) continue;
    const from = at(kid(anchor, "from"));
    let w = 0;
    let h = 0;
    let r = from.r;
    let c = from.c;
    let dx = from.dx;
    let dy = from.dy;
    if (anchor.n === "twoCellAnchor") {
      const to = at(kid(anchor, "to"));
      w = left(to.c) + to.dx - (left(from.c) + from.dx);
      h = top(to.r) + to.dy - (top(from.r) + from.dy);
    } else {
      const ext = kid(anchor, "ext") ?? path(content, "spPr", "xfrm", "ext");
      w = num(ext?.a.cx, 0) / EMU;
      h = num(ext?.a.cy, 0) / EMU;
      if (anchor.n === "absoluteAnchor") {
        const pos = kid(anchor, "pos");
        const px = num(pos?.a.x, 0) / EMU;
        const py = num(pos?.a.y, 0) / EMU;
        c = 0;
        r = 0;
        dx = px;
        dy = py;
      }
    }
    if (w <= 0 || h <= 0) continue;
    const ext = target.split(".").pop()!.toLowerCase();
    const type: Picture["type"] = ext === "png" ? "png" : ext === "jpg" || ext === "jpeg" ? "jpg" : "other";
    const mime = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", webp: "image/webp", tif: "image/tiff", tiff: "image/tiff", svg: "image/svg+xml", emf: "image/emf", wmf: "image/wmf" }[ext] ?? "application/octet-stream";
    sheet.pictures.push({ r, c, dx, dy, w, h, bytes: await file.async("uint8array"), type, mime });
    // Pictures count towards what's printed.
    let rr = r;
    let hh = h + dy;
    while (hh > sheet.rowH(rr) && rr < r + 5000) hh -= sheet.rowH(rr++) || 0.0001;
    let cc = c;
    let ww = w + dx;
    while (ww > sheet.colW(cc) && cc < c + 1000) ww -= sheet.colW(cc++) || 0.0001;
    sheet.used.r2 = Math.max(sheet.used.r2, rr);
    sheet.used.c2 = Math.max(sheet.used.c2, cc);
  }
}
