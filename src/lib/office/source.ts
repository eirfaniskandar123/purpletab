/**
 * A sheet with its looks, read for copying into a new file: values, colours, borders, number formats, widths and
 * heights. Theme colours are worked out here, because two files can have different themes. Only what's listed is
 * read, so nothing else in the file can end up in a copy.
 */
import type JSZip from "jszip";
import { type Area, areaOf, attr, type Book, esc, isOn, join, sheetData, type SheetTable, tagRe, unzip } from "@/lib/match/table";
import { colourOf, themeColours } from "@/lib/sheet/colour";
import { builtInFormat, isDateFormat } from "@/lib/sheet/numfmt";
import { colIndex } from "@/lib/sheet/types";
import { decode, type El, kid, kids, parseXml, path, textOf } from "@/lib/sheet/xml";

/** What a cell holds. `rich` is text with its own bold or coloured words, as XML. */
export type Val = { n: number } | { t: string; rich?: string } | { b: boolean } | { e: string } | null;

/** How a cell looks, as pieces of XML that mean the same in any file. */
export interface Look {
  font: string;
  fill: string;
  border: string;
  /** A format code, or "#14" for one of Excel's own. */
  fmt: string;
  align: string;
}
export interface SrcCell {
  c: number;
  s: number;
  v: Val;
}
export interface SrcRow {
  r: number;
  ht?: number;
  s?: number;
  cells: SrcCell[];
}
export interface SrcCol {
  from: number;
  to: number;
  width?: number;
  s?: number;
}
export interface SrcTable {
  area: Area;
  names: string[];
  style: string;
  stripes: boolean;
}
export interface Source {
  rows: SrcRow[];
  cols: SrcCol[];
  merges: Area[];
  look: (s: number | undefined) => Look;
  date1904: boolean;
  /** Frozen panes, grid lines and the page setup, as XML. */
  view: string;
  fit: boolean;
  page: string;
  defaults: string;
  tables: SrcTable[];
  theme: string | null;
}

export const PLAIN: Look = { font: '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>', fill: "", border: "", fmt: "#0", align: "" };
export const BOLD_FONT = '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>';
export const bolder = (font: string) => (/<b\/>/.test(font) ? font : font.replace("<font>", "<font><b/>"));
export const isDate = (l: Look) => isDateFormat(l.fmt[0] === "#" && /^#\d+$/.test(l.fmt) ? builtInFormat(Number(l.fmt.slice(1))) : l.fmt);
export const solid = (hex: string) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${hex}"/><bgColor indexed="64"/></patternFill></fill>`;

const FONT_PARTS = ["b", "i", "strike", "condense", "extend", "outline", "shadow", "u", "vertAlign", "sz", "color", "name", "rFont", "family", "charset"];
const COLOURS = new Set(["color", "fgColor", "bgColor"]);
const ALIGN = ["horizontal", "vertical", "textRotation", "wrapText", "indent", "shrinkToFit", "readingOrder", "justifyLastLine", "relativeIndent"];

type Colour = (el: El) => string | null;

/** An element as XML again, without prefixes, with only plain attributes and its colours worked out. */
function xmlOf(el: El, colour: Colour): string {
  if (COLOURS.has(el.n)) {
    if (el.a.auto || Number(el.a.indexed) >= 64) return el.n === "color" ? "" : `<${el.n} indexed="${el.n === "bgColor" ? 65 : 64}"/>`;
    const hex = colour(el);
    return hex ? `<${el.n} rgb="FF${hex.slice(1)}"/>` : "";
  }
  const attrs = Object.entries(el.a)
    .filter(([k]) => /^[a-zA-Z]+$/.test(k) && k !== "Ignorable")
    .map(([k, v]) => ` ${k}="${esc(v)}"`)
    .join("");
  const inner = kids(el).map((k) => xmlOf(k, colour)).join("");
  return inner ? `<${el.n}${attrs}>${inner}</${el.n}>` : `<${el.n}${attrs}/>`;
}
const fontXml = (el: El, colour: Colour, tag: string) => {
  const inner = kids(el)
    .filter((k) => FONT_PARTS.includes(k.n))
    // "b" switched off is the same as no "b".
    .filter((k) => !(["b", "i", "strike"].includes(k.n) && (k.a.val === "0" || k.a.val === "false")))
    .map((k) => (["b", "i", "strike"].includes(k.n) ? `<${k.n}/>` : xmlOf(k, colour)))
    .join("");
  return `<${tag}>${inner}</${tag}>`;
};

function readLooks(st: El | undefined, colour: Colour): (s: number | undefined) => Look {
  const custom = new Map(kids(kid(st, "numFmts"), "numFmt").map((f) => [f.a.numFmtId, f.a.formatCode ?? ""]));
  const fonts = kids(kid(st, "fonts"), "font").map((f) => fontXml(f, colour, "font"));
  const fills = kids(kid(st, "fills"), "fill").map((f, i) => (i < 2 || kid(f, "patternFill")?.a.patternType === "none" || !kids(f).length ? "" : xmlOf(f, colour)));
  const borders = kids(kid(st, "borders"), "border").map((b) => (kids(b).some((k) => k.a.style && k.a.style !== "none") ? xmlOf(b, colour) : ""));
  const xfs = kids(kid(st, "cellXfs"), "xf");
  const made: Look[] = [];
  return (s = 0) =>
    (made[s] ??= (() => {
      const x = xfs[s] ?? xfs[0];
      if (!x) return PLAIN;
      const id = x.a.numFmtId ?? "0";
      const al = kid(x, "alignment");
      const align = al ? ALIGN.flatMap((k) => (al.a[k] != null ? ` ${k}="${esc(al.a[k])}"` : [])).join("") : "";
      return {
        font: fonts[Number(x.a.fontId ?? 0)] ?? fonts[0] ?? PLAIN.font,
        fill: fills[Number(x.a.fillId ?? 0)] ?? "",
        border: borders[Number(x.a.borderId ?? 0)] ?? "",
        fmt: custom.get(id) || `#${id}`,
        align: align && `<alignment${align}/>`,
      };
    })());
}

/** A string item as text, and as XML when some of its words look different. */
function richOf(si: El, colour: Colour): Val {
  const runs = kids(si, "r");
  if (!runs.length) return { t: textOf(kid(si, "t")) };
  const t = runs.map((r) => textOf(kid(r, "t"))).join("");
  const rich = runs
    .map((r) => {
      const pr = kid(r, "rPr");
      return `<r>${pr ? fontXml(pr, colour, "rPr") : ""}<t xml:space="preserve">${esc(textOf(kid(r, "t")))}</t></r>`;
    })
    .join("");
  return { t, rich };
}

const isoSerial = (iso: string, date1904: boolean) => {
  const t = Date.parse(/Z$|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}${iso.includes("T") ? "" : "T00:00:00"}Z`);
  return Number.isFinite(t) ? t / 86_400_000 + 25_569 - (date1904 ? 1462 : 0) : null;
};

/** Opens a file once, and gives its sheets with their looks. */
export async function openSource(book: Book): Promise<(sheet: SheetTable) => Promise<Source>> {
  if (!book.bytes) return async (sheet) => plainSource(sheet);
  const zip = await unzip(book.bytes);
  const text = async (p: string) => (await zip.file(p)?.async("string")) ?? null;
  const xml = async (p: string) => {
    const s = await text(p);
    return s == null ? undefined : parseXml(s);
  };
  const wb = await xml("xl/workbook.xml");
  const rels = kids(await xml("xl/_rels/workbook.xml.rels"), "Relationship");
  const target = (type: string, other: string) => join("xl/", rels.find((r) => r.a.Type?.endsWith(`/${type}`))?.a.Target ?? other);
  const date1904 = isOn(kid(wb, "workbookPr")?.a.date1904);
  const st = await xml(target("styles", "styles.xml"));
  const themeXml = await text(target("theme", "theme/theme1.xml"));
  const theme = themeColours(themeXml ? parseXml(themeXml) : undefined);
  const own = kids(path(st, "colors", "indexedColors"), "rgbColor").map((c) => (c.a.rgb ?? "").slice(-6));
  const colour: Colour = (el) => colourOf(el, theme, own.length ? own : null);
  const look = readLooks(st, colour);
  const strings = kids(await xml(target("sharedStrings", "sharedStrings.xml")), "si").map((si) => richOf(si, colour));

  return async (sheet) => {
    const empty: Source = { rows: [], cols: [], merges: [], look, date1904, view: "", fit: false, page: "", defaults: "", tables: [], theme: themeXml && !/r:embed|r:link/.test(themeXml) ? themeXml : null };
    const body = await text(sheet.path!);
    const at = body && sheetData(body);
    if (!body || !at) return empty;
    const { p } = at;
    const one = (name: string, from: string) => new RegExp(`<${p}${name}(?=[\\s/>])([^>]*?)/?>`).exec(from)?.[1];
    const pick = (a: string | undefined, names: string[]) => (a ? names.flatMap((n) => (attr(a, n) != null ? ` ${n}="${attr(a, n)}"` : [])).join("") : "");
    const top = body.slice(0, at.from);
    const tail = body.slice(at.to);
    const inner = body.slice(at.from, at.to);

    const rows: SrcRow[] = [];
    const rowRe = tagRe(p, "row");
    const cellRe = tagRe(p, "c");
    const value = new RegExp(`<${p}v(?:\\s[^>]*)?>([\\s\\S]*?)</${p}v>`);
    let r = 0;
    for (let m = rowRe.exec(inner); m; m = rowRe.exec(inner)) {
      r = Number(attr(m[1], "r")) || r + 1;
      const ht = attr(m[1], "ht");
      const rs = attr(m[1], "s");
      const row: SrcRow = { r, cells: [], ...(ht && isOn(attr(m[1], "customHeight")) && { ht: Number(ht) }), ...(rs && isOn(attr(m[1], "customFormat")) && { s: Number(rs) }) };
      let c = -1;
      cellRe.lastIndex = 0;
      for (let x = m[2] ? cellRe.exec(m[2]) : null; x; x = cellRe.exec(m[2])) {
        const ref = attr(x[1], "r");
        c = ref ? colIndex(ref.replace(/\d+$/, "")) : c + 1;
        const type = attr(x[1], "t");
        const raw = x[2] ? value.exec(x[2])?.[1] : undefined;
        const v = decode(raw ?? "");
        let val: Val = null;
        if (type === "inlineStr") val = x[2] ? richOf(kid(parseXml(`<c>${x[2]}</c>`), "is") ?? { n: "is", a: {}, c: [] }, colour) : null;
        else if (raw == null) val = null;
        else if (type === "s") val = strings[Number(v)] ?? null;
        else if (type === "b") val = { b: v === "1" };
        else if (type === "e") val = { e: v };
        else if (type === "str") val = { t: v };
        else {
          const n = type === "d" ? isoSerial(v, date1904) : v === "" ? null : Number(v);
          val = n == null ? null : Number.isFinite(n) ? { n } : { t: v };
        }
        row.cells.push({ c, s: Number(attr(x[1], "s") ?? 0), v: val && "t" in val && !val.t ? null : val });
      }
      if (row.cells.length || row.ht || row.s != null) rows.push(row);
    }

    const cols = [...top.matchAll(tagRe(p, "col"))].map((m): SrcCol => {
      const w = attr(m[1], "width");
      const s = attr(m[1], "style");
      return { from: Number(attr(m[1], "min")) - 1, to: Number(attr(m[1], "max")) - 1, ...(w && Number(w) > 0 && { width: Number(w) }), ...(s && { s: Number(s) }) };
    });
    const merges = [...tail.matchAll(tagRe(p, "mergeCell"))].flatMap((m) => areaOf(attr(m[1], "ref") ?? "") ?? []);
    const pane = pick(one("pane", top), ["xSplit", "ySplit", "topLeftCell", "activePane", "state"]);
    const lines = attr(one("sheetView", top) ?? "", "showGridLines");
    const setup = pick(one("pageSetup", tail), ["paperSize", "scale", "fitToWidth", "fitToHeight", "pageOrder", "orientation"]);
    const margins = pick(one("pageMargins", tail), ["left", "right", "top", "bottom", "header", "footer"]);
    const base = pick(one("sheetFormatPr", top), ["baseColWidth", "defaultColWidth", "defaultRowHeight", "customHeight"]);
    return {
      ...empty,
      rows: rows.sort((a, b) => a.r - b.r),
      cols,
      merges,
      view: `<sheetView${lines === "0" || lines === "false" ? ' showGridLines="0"' : ""} workbookViewId="0">${pane.includes("frozen") ? `<pane${pane}/>` : ""}</sheetView>`,
      fit: isOn(attr(one("pageSetUpPr", top) ?? "", "fitToPage")),
      page: (margins.split("=").length === 7 ? `<pageMargins${margins}/>` : "") + (setup ? `<pageSetup${setup}/>` : ""),
      defaults: base.includes("defaultRowHeight") ? `<sheetFormatPr${base}/>` : "",
      tables: await readTables(zip, sheet.path!),
    };
  };
}

/** The tables on a sheet, for their banded colours and filter buttons. */
async function readTables(zip: JSZip, sheetPath: string): Promise<SrcTable[]> {
  const dir = sheetPath.slice(0, sheetPath.lastIndexOf("/") + 1);
  const rels = await zip.file(`${dir}_rels/${sheetPath.slice(dir.length)}.rels`)?.async("string");
  const out: SrcTable[] = [];
  for (const r of rels ? kids(parseXml(rels), "Relationship") : []) {
    if (!r.a.Type?.endsWith("/table")) continue;
    const x = await zip.file(join(dir, r.a.Target))?.async("string");
    const t = x ? parseXml(x) : undefined;
    const area = areaOf(t?.a.ref ?? "");
    const info = kid(t, "tableStyleInfo");
    // A style made in that file isn't in the new one.
    if (!t || !area || !info?.a.name || !/^TableStyle(Light|Medium|Dark)\d+$/.test(info.a.name) || t.a.headerRowCount === "0") continue;
    out.push({ area: { ...area, r2: area.r2 - Number(t.a.totalsRowCount ?? 0) }, names: kids(kid(t, "tableColumns"), "tableColumn").map((c) => c.a.name ?? ""), style: info.a.name, stripes: isOn(info.a.showRowStripes) });
  }
  return out;
}

/** A CSV or pasted cells as a sheet: bold headings and widths that fit. */
export function plainSource(sheet: SheetTable): Source {
  const looks: Look[] = [PLAIN, { ...PLAIN, font: BOLD_FONT }];
  const ids = new Map<string, number>();
  const styleOf = (fmt: string | undefined) => {
    if (!fmt) return 0;
    if (!ids.has(fmt)) ids.set(fmt, looks.push({ ...PLAIN, fmt }) - 1);
    return ids.get(fmt)!;
  };
  const rows = sheet.all.map((r) => ({
    r: r.r,
    cells: r.cells.flatMap((x, c): SrcCell[] => (x?.t ? [{ c, s: r === sheet.head || r.r === sheet.head.r ? 1 : styleOf(x.fmt), v: x.n != null ? { n: x.n } : { t: x.t } }] : [])),
  }));
  return { rows, cols: fitCols(sheet.all.slice(0, 2000).map((r) => r.cells.map((c) => c?.show ?? c?.t ?? ""))), merges: [], look: (s = 0) => looks[s] ?? PLAIN, date1904: false, view: "", fit: false, page: "", defaults: "", tables: [], theme: null };
}

/** Column widths that fit what's in them. */
export function fitCols(rows: string[][]): SrcCol[] {
  const width = rows.reduce((a, r) => Math.max(a, r.length), 0);
  return Array.from({ length: width }, (_, c) => ({ from: c, to: c, width: Math.min(48, Math.max(8, 3 + rows.reduce((a, r) => Math.max(a, r[c]?.length ?? 0), 0))) }));
}

/** The cells of a row. Merged cells going down are split, and each row below gets the value. */
export function rowReader(src: Source, head: number): (r: number) => { row?: SrcRow; cells: SrcCell[] } {
  const at = new Map(src.rows.map((r) => [r.r, r]));
  const fill = new Map<number, SrcCell[]>();
  for (const m of src.merges) {
    if (m.r2 <= m.r1 || m.r1 <= head) continue;
    const v = at.get(m.r1)?.cells.find((x) => x.c === m.c1);
    if (v?.v) for (let r = m.r1 + 1; r <= m.r2; r++) fill.set(r, [...(fill.get(r) ?? []), v]);
  }
  return (r) => {
    const row = at.get(r);
    const extra = fill.get(r);
    if (!extra) return { row, cells: row?.cells ?? [] };
    return { row, cells: [...(row?.cells ?? []).filter((x) => !extra.some((e) => e.c === x.c)), ...extra].sort((a, b) => a.c - b.c) };
  };
}
