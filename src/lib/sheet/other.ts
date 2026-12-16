import { decodeText, detectDelimiter, parseRows } from "@/lib/data/csv";
import { SheetError } from "./xlsx";
import { type Cell, DEFAULT_FONT, defaultSetup, type Font, type HAlign, type Line, plainStyle, type Range, type Sheet, type Style, type VAlign, type Workbook } from "./types";
import { type El, kid, kids, num, parseXml, path } from "./xml";

const NUMBER = /^[-+]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?([eE][-+]?\d+)?%?$/;

function sheetFrom(name: string, rows: Map<number, Map<number, Cell>>, o: { colW: Map<number, number>; defaultColW: number; rowH?: Map<number, number>; defaultRowH: number; hiddenCols?: Set<number>; hiddenRows?: Set<number>; merges?: Range[]; used: Range }): Sheet {
  const hiddenCols = o.hiddenCols ?? new Set<number>();
  const hiddenRows = o.hiddenRows ?? new Set<number>();
  return {
    name,
    hidden: false,
    rows,
    colW: (c) => (hiddenCols.has(c) ? 0 : (o.colW.get(c) ?? o.defaultColW)),
    rowH: (r) => (hiddenRows.has(r) ? 0 : (o.rowH?.get(r) ?? o.defaultRowH)),
    hiddenCols,
    hiddenRows,
    fixedRows: new Set(),
    sizedRows: new Set(o.rowH?.keys() ?? []),
    merges: o.merges ?? [],
    used: o.used,
    pictures: [],
    skipped: { charts: 0, other: 0 },
    setup: defaultSetup(),
    rtl: false,
  };
}

/** A CSV or TSV file as one sheet, with columns as wide as their text and gridlines on. */
export function readCsv(bytes: Uint8Array, name: string): Workbook {
  const { text } = decodeText(bytes);
  const table = parseRows(text, detectDelimiter(text));
  if (!table.length) throw new SheetError("it’s empty");
  const font = DEFAULT_FONT;
  const digit = 5.25;
  const rows = new Map<number, Map<number, Cell>>();
  const widths = new Map<number, number>();
  let maxC = 0;
  table.forEach((row, r) => {
    const cells = new Map<number, Cell>();
    row.forEach((v, c) => {
      if (v === "") return;
      cells.set(c, { text: v, kind: NUMBER.test(v.trim()) ? "n" : "s", s: 0 });
      widths.set(c, Math.max(widths.get(c) ?? 0, Math.min(60, [...v].length)));
      maxC = Math.max(maxC, c);
    });
    if (cells.size) rows.set(r, cells);
  });
  const colW = new Map([...widths].map(([c, n]) => [c, Math.max(48, n * digit * 1.05 + 8)]));
  const sheet = sheetFrom(name.replace(/\.[^.]+$/, ""), rows, { colW, defaultColW: 48, defaultRowH: 15, used: { r1: 0, c1: 0, r2: table.length - 1, c2: maxC } });
  sheet.setup.gridlines = true;
  return { name, sheets: [sheet], styles: [plainStyle(font)], digit, fonts: new Set([font.name]) };
}

/** "2.258cm" → points. */
export function length(v: string | undefined, fallback = 0): number {
  const m = /^(-?[\d.]+)\s*(cm|mm|in|pt|pc|px)?$/.exec((v ?? "").trim());
  if (!m) return fallback;
  const n = Number(m[1]);
  return n * ({ cm: 72 / 2.54, mm: 72 / 25.4, in: 72, pt: 1, pc: 12, px: 0.75 }[m[2] ?? "pt"] ?? 1);
}

/** "0.06pt solid #000000" → a line. */
function border(v: string | undefined): Line | undefined {
  if (!v || v === "none") return undefined;
  const w = /([\d.]+(?:cm|mm|in|pt|px))/.exec(v);
  const c = /#[0-9a-f]{6}/i.exec(v);
  const width = w ? length(w[1], 0.5) : 0.5;
  return { w: Math.max(0.25, Math.min(3, width)), color: c ? c[0].toUpperCase() : "#000000", dash: /dash/.test(v) ? "dash" : /dot/.test(v) ? "dot" : undefined, double: /double/.test(v) || undefined };
}

/** The text of an ODS cell: paragraphs on their own lines, with its spaces, tabs and line breaks. */
function odsText(el: El): string {
  let out = "";
  for (const x of el.c) {
    if (typeof x === "string") out += x;
    else if (x.n === "s") out += " ".repeat(num(x.a.c, 1));
    else if (x.n === "tab") out += "\t";
    else if (x.n === "line-break") out += "\n";
    else if (x.n === "annotation") continue;
    else out += odsText(x);
  }
  return out;
}

interface OdsStyle {
  parent?: string;
  family?: string;
  cell: Record<string, string>;
  para: Record<string, string>;
  text: Record<string, string>;
  col: Record<string, string>;
  row: Record<string, string>;
  table: Record<string, string>;
  master?: string;
}

function readOdsStyles(root: El | undefined, into: Map<string, OdsStyle>) {
  for (const group of ["styles", "automatic-styles"]) {
    for (const s of kids(kid(root, group), "style")) {
      into.set(s.a.name, {
        parent: s.a["parent-style-name"],
        family: s.a.family,
        cell: kid(s, "table-cell-properties")?.a ?? {},
        para: kid(s, "paragraph-properties")?.a ?? {},
        text: kid(s, "text-properties")?.a ?? {},
        col: kid(s, "table-column-properties")?.a ?? {},
        row: kid(s, "table-row-properties")?.a ?? {},
        table: kid(s, "table-properties")?.a ?? {},
        master: s.a["master-page-name"],
      });
    }
    for (const d of kids(kid(root, group), "default-style")) {
      if (d.a.family === "table-cell")
        into.set("#default", { cell: kid(d, "table-cell-properties")?.a ?? {}, para: kid(d, "paragraph-properties")?.a ?? {}, text: kid(d, "text-properties")?.a ?? {}, col: {}, row: {}, table: {} });
    }
  }
}

/** Open a LibreOffice, OpenOffice or Google Sheets .ods file. */
export async function readOds(bytes: Uint8Array, name: string): Promise<Workbook> {
  const { default: Zip } = await import("jszip");
  let zip;
  try {
    zip = await Zip.loadAsync(bytes);
  } catch {
    throw new SheetError("it doesn’t open as a spreadsheet");
  }
  const content = zip.file("content.xml");
  if (!content) throw new SheetError("it doesn’t open as a spreadsheet");
  const doc = parseXml(await content.async("string"));
  const stylesFile = zip.file("styles.xml");
  const stylesDoc = stylesFile ? parseXml(await stylesFile.async("string")) : undefined;
  const raw = new Map<string, OdsStyle>();
  readOdsStyles(stylesDoc, raw);
  readOdsStyles(doc, raw);

  // Page layouts by master page.
  const layouts = new Map<string, Record<string, string>>();
  for (const pl of kids(kid(stylesDoc, "automatic-styles"), "page-layout")) layouts.set(pl.a.name, kid(pl, "page-layout-properties")?.a ?? {});
  const masters = new Map<string, Record<string, string>>();
  for (const mp of kids(kid(stylesDoc, "master-styles"), "master-page")) masters.set(mp.a.name, layouts.get(mp.a["page-layout-name"]) ?? {});

  /** A property, looked up through the style's parents to the default. */
  const prop = (styleName: string | undefined, group: "cell" | "para" | "text", key: string): string | undefined => {
    for (let s = styleName ? raw.get(styleName) : undefined, i = 0; s && i < 10; s = s.parent ? raw.get(s.parent) : undefined, i++) {
      if (s[group][key] !== undefined) return s[group][key];
    }
    return raw.get("Default")?.[group][key] ?? raw.get("#default")?.[group][key];
  };

  const styles: Style[] = [];
  const styleIndex = new Map<string, number>();
  const fontNames = new Set<string>();
  const styleOf = (n: string | undefined): number => {
    const key = n ?? "";
    const known = styleIndex.get(key);
    if (known !== undefined) return known;
    const font: Font = {
      name: prop(n, "text", "font-name") ?? prop(n, "text", "font-family")?.replace(/'/g, "") ?? "Liberation Sans",
      size: length(prop(n, "text", "font-size"), 10) || 10,
      bold: prop(n, "text", "font-weight") === "bold" || Number(prop(n, "text", "font-weight")) >= 600,
      italic: prop(n, "text", "font-style") === "italic",
      underline: !!prop(n, "text", "text-underline-style") && prop(n, "text", "text-underline-style") !== "none",
      strike: !!prop(n, "text", "text-line-through-style") && prop(n, "text", "text-line-through-style") !== "none",
      color: /^#[0-9a-f]{6}$/i.test(prop(n, "text", "color") ?? "") ? prop(n, "text", "color")!.toUpperCase() : "#000000",
    };
    fontNames.add(font.name);
    const bg = prop(n, "cell", "background-color");
    const all = border(prop(n, "cell", "border"));
    const align = prop(n, "para", "text-align");
    const h: HAlign = align === "center" ? "center" : align === "end" || align === "right" ? "right" : align === "start" || align === "left" ? "left" : align === "justify" ? "justify" : "general";
    const va = prop(n, "cell", "vertical-align");
    const v: VAlign = va === "top" ? "top" : va === "middle" ? "center" : "bottom";
    const style: Style = {
      ...plainStyle(font),
      fill: bg && bg !== "transparent" && /^#[0-9a-f]{6}$/i.test(bg) ? bg.toUpperCase() : null,
      border: { l: border(prop(n, "cell", "border-left")) ?? all, r: border(prop(n, "cell", "border-right")) ?? all, t: border(prop(n, "cell", "border-top")) ?? all, b: border(prop(n, "cell", "border-bottom")) ?? all },
      h,
      v,
      wrap: prop(n, "cell", "wrap-option") === "wrap",
      rotate: num(prop(n, "cell", "rotation-angle"), 0) % 360,
    };
    styles.push(style);
    styleIndex.set(key, styles.length - 1);
    return styles.length - 1;
  };
  styleOf(undefined);

  const sheets: Sheet[] = [];
  const tables = kids(path(doc, "body", "spreadsheet"), "table");
  for (const t of tables) {
    const colW = new Map<number, number>();
    const hiddenCols = new Set<number>();
    const colDefault = new Map<number, string>();
    let c = 0;
    const titleCols: number[] = [];
    const walkCols = (el: El, header = false) => {
      for (const k of kids(el)) {
        if (k.n === "table-column") {
          const rep = Math.min(num(k.a["number-columns-repeated"], 1), 1024);
          const w = length(raw.get(k.a["style-name"])?.col["column-width"], 0);
          for (let i = 0; i < rep; i++, c++) {
            if (w) colW.set(c, w);
            if (k.a.visibility === "collapse" || k.a.visibility === "filter") hiddenCols.add(c);
            if (k.a["default-cell-style-name"]) colDefault.set(c, k.a["default-cell-style-name"]);
            if (header) titleCols.push(c);
          }
        } else if (k.n === "table-header-columns") walkCols(k, true);
        else if (k.n === "table-column-group" || k.n === "table-columns") walkCols(k, header);
      }
    };
    walkCols(t);

    const rows = new Map<number, Map<number, Cell>>();
    const rowH = new Map<number, number>();
    const hiddenRows = new Set<number>();
    const merges: Range[] = [];
    const titleRows: number[] = [];
    let r = 0;
    let maxR = 0;
    let maxC = 0;
    const walkRows = (el: El, header = false) => {
      for (const k of kids(el)) {
        if (k.n === "table-header-rows") {
          walkRows(k, true);
          continue;
        }
        if (k.n === "table-row-group" || k.n === "table-rows") {
          walkRows(k, header);
          continue;
        }
        if (k.n !== "table-row") continue;
        const rep = num(k.a["number-rows-repeated"], 1);
        const h = length(raw.get(k.a["style-name"])?.row["row-height"], 0);
        const cells = new Map<number, Cell>();
        let ci = 0;
        for (const cell of kids(k)) {
          if (cell.n !== "table-cell" && cell.n !== "covered-table-cell") continue;
          const crep = num(cell.a["number-columns-repeated"], 1);
          const text = kids(cell, "p")
            .map(odsText)
            .join("\n");
          const styleName = cell.a["style-name"] ?? colDefault.get(ci) ?? k.a["default-cell-style-name"];
          const s = styleOf(styleName);
          const st = styles[s];
          const visible = cell.n === "table-cell" && (text !== "" || st.fill || st.border.l || st.border.t);
          if (visible) {
            const type = cell.a["value-type"];
            for (let i = 0; i < Math.min(crep, 256); i++) {
              cells.set(ci + i, { text, kind: type && type !== "string" ? (type === "boolean" ? "b" : "n") : text ? "s" : "empty", s, hashes: !!type && type !== "string" && type !== "boolean" });
              maxC = Math.max(maxC, ci + i);
            }
            const cs = num(cell.a["number-columns-spanned"], 1);
            const rs = num(cell.a["number-rows-spanned"], 1);
            if (cs > 1 || rs > 1) merges.push({ r1: r, c1: ci, r2: r + rs - 1, c2: ci + cs - 1 });
          }
          ci += crep;
        }
        const count = cells.size ? Math.min(rep, 10000) : rep;
        for (let i = 0; i < count && (cells.size || h || k.a.visibility); i++) {
          if (cells.size) {
            rows.set(r + i, i === 0 ? cells : new Map(cells));
            maxR = Math.max(maxR, r + i);
          }
          if (h) rowH.set(r + i, h);
          if (k.a.visibility === "collapse" || k.a.visibility === "filter") hiddenRows.add(r + i);
          if (header) titleRows.push(r + i);
          if (i > 2000) break;
        }
        r += rep;
      }
    };
    walkRows(t);

    const tableStyle = raw.get(t.a["style-name"]);
    if (tableStyle?.table.display === "false") continue;
    const sheet = sheetFrom(t.a.name ?? `Sheet${sheets.length + 1}`, rows, { colW, defaultColW: 64.2, rowH, defaultRowH: 12.8, hiddenCols, hiddenRows, merges, used: { r1: 0, c1: 0, r2: maxR, c2: maxC } });
    const page = masters.get(tableStyle?.master ?? "Default") ?? masters.values().next().value ?? {};
    applyOdsPage(sheet, page);
    if (titleRows.length) sheet.setup.titleRows = [Math.min(...titleRows), Math.max(...titleRows)];
    if (titleCols.length) sheet.setup.titleCols = [Math.min(...titleCols), Math.max(...titleCols)];
    const area = t.a["print-ranges"];
    if (area) {
      sheet.setup.areas = area
        .split(/\s+/)
        .map((p) => {
          const m = /\.\$?([A-Z]+)\$?(\d+):.*\.\$?([A-Z]+)\$?(\d+)$/i.exec(p);
          if (!m) return null;
          const col = (s: string) => [...s.toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
          return { r1: Number(m[2]) - 1, c1: col(m[1]), r2: Number(m[4]) - 1, c2: col(m[3]) };
        })
        .filter((x): x is Range => !!x);
    }
    sheets.push(sheet);
  }
  if (!sheets.length) throw new SheetError("it has no sheets to print");
  return { name, sheets, styles, digit: 5.25, fonts: fontNames };
}

function applyOdsPage(sheet: Sheet, p: Record<string, string>) {
  const s = sheet.setup;
  const w = length(p["page-width"], 0);
  const h = length(p["page-height"], 0);
  if (w && h) s.paper = [Math.min(w, h), Math.max(w, h)];
  if (p["print-orientation"] === "landscape" || p["print-orientation"] === "portrait") s.orientation = p["print-orientation"];
  const inch = (k: string, d: number) => (p[k] ? length(p[k], d * 72) / 72 : d);
  s.margins = { left: inch("margin-left", 0.79), right: inch("margin-right", 0.79), top: inch("margin-top", 0.79), bottom: inch("margin-bottom", 0.79), header: 0.3, footer: 0.3 };
  const print = p.print ?? "";
  s.gridlines = /\bgrid\b/.test(print);
  s.headings = /\bheaders\b/.test(print);
  s.order = p["print-page-order"] === "ltr" ? "over" : "down";
  const centre = p["table-centering"] ?? "none";
  s.hCenter = centre === "horizontal" || centre === "both";
  s.vCenter = centre === "vertical" || centre === "both";
  if (p["scale-to"]) s.scale = Math.max(10, Math.min(400, parseFloat(p["scale-to"]) || 100));
  if (p["scale-to-X"] || p["scale-to-Y"]) {
    s.fitToPage = true;
    s.fitW = num(p["scale-to-X"], 0);
    s.fitH = num(p["scale-to-Y"], 0);
  } else if (p["scale-to-pages"]) {
    s.fitToPage = true;
    s.fitW = num(p["scale-to-pages"], 1);
    s.fitH = num(p["scale-to-pages"], 1);
  }
}
