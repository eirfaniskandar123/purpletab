/**
 * New workbooks for the Excel tools. Everything is written from nothing: only the cells asked for go in, with no
 * leftovers from the files they came from (hidden sheets, names, authors or links).
 */
import { type Area, colName, esc, XLSX_MIME } from "@/lib/match/table";
import { isDate, type Look, PLAIN, type Source, type SrcCol, type SrcTable, type Val } from "./source";

export interface OutCell {
  c: number;
  s?: number;
  v: Val;
}
export interface OutRow {
  r: number;
  ht?: number;
  s?: number;
  cells: OutCell[];
}
export interface OutSheet {
  name: string;
  rows: OutRow[];
  cols?: { from: number; to: number; width?: number; s?: number }[];
  merges?: Area[];
  /** Keep this many rows in view while scrolling. */
  freeze?: number;
  view?: string;
  fit?: boolean;
  page?: string;
  defaults?: string;
  tables?: SrcTable[];
  notes?: { r: number; c: number; text: string }[];
}

export const MAX_ROWS = 1_048_576;
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006";
const CT = "application/vnd.openxmlformats-officedocument.spreadsheetml";
const doc = (s: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${s}`;
const areaRef = (a: Area) => `${colName(a.c1)}${a.r1}:${colName(a.c2)}${a.r2}`;

/** The looks used in a new file. The same look from two files is stored once. */
export class Looks {
  private fonts = [PLAIN.font];
  private fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  private borders = ["<border><left/><right/><top/><bottom/><diagonal/></border>"];
  private codes: string[] = [];
  private xfs: string[] = [];
  private known = new Map<string, number>();
  private seen = new Map<Source, Map<number, number>>();

  constructor(base: Look = PLAIN) {
    this.fonts[0] = base.font;
    this.add({ ...PLAIN, font: base.font });
  }
  private at(list: string[], xml: string): number {
    if (!xml) return 0;
    const i = list.indexOf(xml);
    return i >= 0 ? i : list.push(xml) - 1;
  }
  add(l: Look): number {
    const key = `${l.font}|${l.fill}|${l.border}|${l.fmt}|${l.align}`;
    const old = this.known.get(key);
    if (old != null) return old;
    const own = /^#(\d+)$/.exec(l.fmt);
    const [f, i, b, n] = [this.at(this.fonts, l.font), this.at(this.fills, l.fill), this.at(this.borders, l.border), own ? Number(own[1]) : l.fmt ? 164 + this.at(this.codes, l.fmt) : 0];
    const attrs = `numFmtId="${n}" fontId="${f}" fillId="${i}" borderId="${b}" xfId="0"${n ? ' applyNumberFormat="1"' : ""}${f ? ' applyFont="1"' : ""}${i ? ' applyFill="1"' : ""}${b ? ' applyBorder="1"' : ""}`;
    this.xfs.push(l.align ? `<xf ${attrs} applyAlignment="1">${l.align}</xf>` : `<xf ${attrs}/>`);
    this.known.set(key, this.xfs.length - 1);
    return this.xfs.length - 1;
  }
  /** A look from one of the files, by its number there. */
  from(src: Source, s = 0): number {
    let m = this.seen.get(src);
    if (!m) this.seen.set(src, (m = new Map()));
    let id = m.get(s);
    if (id == null) m.set(s, (id = this.add(src.look(s))));
    return id;
  }
  xml(): string {
    const part = (tag: string, l: string[]) => `<${tag} count="${l.length}">${l.join("")}</${tag}>`;
    const fmts = this.codes.length ? part("numFmts", this.codes.map((c, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(c)}"/>`)) : "";
    return `<styleSheet xmlns="${NS}">${fmts}${part("fonts", this.fonts)}${part("fills", this.fills)}${part("borders", this.borders)}<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>${part("cellXfs", this.xfs)}<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}

/** A date from a file that counts days from 1904, or the other way round. */
export const moveDay = (v: Val, look: Look, from: boolean, to: boolean): Val => (from !== to && v && "n" in v && v.n >= 1 && isDate(look) ? { n: v.n + (from ? 1462 : -1462) } : v);

/** Excel shows at most 32,767 characters in a cell and refuses a file with more. */
const MAX_TEXT = 32_767;

function cellXml(r: number, x: OutCell): string {
  const open = `<c r="${colName(x.c)}${r}"${x.s ? ` s="${x.s}"` : ""}`;
  const { v } = x;
  if (!v) return x.s ? `${open}/>` : "";
  if ("n" in v) return `${open}><v>${v.n}</v></c>`;
  if ("b" in v) return `${open} t="b"><v>${v.b ? 1 : 0}</v></c>`;
  if ("e" in v) return `${open} t="e"><v>${esc(v.e)}</v></c>`;
  return `${open} t="inlineStr"><is>${v.rich && v.t.length <= MAX_TEXT ? v.rich : `<t xml:space="preserve">${esc(v.t.slice(0, MAX_TEXT))}</t>`}</is></c>`;
}

/** A table needs its headings as plain text, each one different. */
const tableFits = (t: SrcTable, rows: Map<number, OutRow>) => {
  if (t.area.r2 <= t.area.r1) return false;
  const head = rows.get(t.area.r1);
  const names = t.names.map((n) => n.toLowerCase());
  return (
    t.names.length === t.area.c2 - t.area.c1 + 1 &&
    new Set(names).size === names.length &&
    t.names.every((n, i) => {
      const v = head?.cells.find((x) => x.c === t.area.c1 + i)?.v;
      return !!n && !/[\r\n]/.test(n) && !!v && "t" in v && v.t === n;
    })
  );
};

const enc = new TextEncoder();
/** Joins text piece by piece, so a very long sheet doesn't need one enormous string. */
class Bytes {
  private parts: Uint8Array[] = [];
  private now: string[] = [];
  private size = 0;
  put(s: string) {
    this.now.push(s);
    if ((this.size += s.length) > 1_000_000) this.flush();
  }
  private flush() {
    this.parts.push(enc.encode(this.now.join("")));
    [this.now, this.size] = [[], 0];
  }
  done(): Uint8Array {
    this.flush();
    const out = new Uint8Array(this.parts.reduce((a, p) => a + p.length, 0));
    let at = 0;
    for (const p of this.parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  }
}

function noteParts(notes: NonNullable<OutSheet["notes"]>): { comments: string; vml: string } {
  const list = [...notes].sort((a, b) => a.r - b.r || a.c - b.c);
  const comments = `<comments xmlns="${NS}"><authors><author></author></authors><commentList>${list.map((n) => `<comment ref="${colName(n.c)}${n.r}" authorId="0"><text><r><rPr><sz val="9"/><rFont val="Tahoma"/><family val="2"/></rPr><t xml:space="preserve">${esc(n.text)}</t></r></text></comment>`).join("")}</commentList></comments>`;
  const shape = (n: (typeof list)[number], i: number) =>
    `<v:shape id="_x0000_s${1025 + i}" type="#_x0000_t202" style="position:absolute;margin-left:80pt;margin-top:2pt;width:120pt;height:46pt;z-index:${i + 1};visibility:hidden" fillcolor="#ffffe1" o:insetmode="auto"><v:fill color2="#ffffe1"/><v:shadow on="t" color="black" obscured="t"/><v:path o:connecttype="none"/><v:textbox style="mso-direction-alt:auto"><div style="text-align:left"></div></v:textbox><x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:Anchor>${n.c + 1}, 12, ${Math.max(0, n.r - 2)}, 8, ${n.c + 3}, 40, ${n.r + 2}, 4</x:Anchor><x:AutoFill>False</x:AutoFill><x:Row>${n.r - 1}</x:Row><x:Column>${n.c}</x:Column></x:ClientData></v:shape>`;
  const vml = `<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><o:shapelayout v:ext="edit"><o:idmap v:ext="edit" data="1"/></o:shapelayout><v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe"><v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect"/></v:shapetype>${list.map(shape).join("")}</xml>`;
  return { comments, vml };
}

const reserved = /^(con|prn|aux|nul|com\d|lpt\d)$/i;
/** A name Windows, macOS and Linux all allow. */
export function safeFile(name: string): string {
  const s = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120)
    .replace(/[. ]+$/, "");
  return !s ? "untitled" : reserved.test(s) ? `${s}_` : s;
}
/** Makes names different from each other, ignoring capitals: "North", "North (2)". */
export function unique(names: string[], max = 200): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    let out = name.slice(0, max);
    for (let i = 2; used.has(out.toLowerCase()); i++) {
      const end = ` (${i})`;
      out = name.slice(0, max - end.length).trimEnd() + end;
    }
    used.add(out.toLowerCase());
    return out;
  });
}
/** Sheet names Excel allows: 31 characters, no \ / ? * [ ] :, no quote at either end, and no two alike. */
export const sheetNames = (names: string[]) =>
  unique(
    names.map((n) => {
      const s = n.replace(/[\\/?*[\]:]/g, "-").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 31).replace(/^'+|'+$/g, "").trim();
      return !s ? "Sheet" : /^history$/i.test(s) ? "History_" : s;
    }),
    31,
  );

/** Writes the file. */
export async function writeBook(sheets: OutSheet[], looks: Looks, o: { date1904?: boolean; theme?: string | null } = {}): Promise<Uint8Array> {
  const { default: Zip } = await import("jszip");
  const zip = new Zip();
  const names = sheetNames(sheets.map((s) => s.name));
  const types: string[] = [];
  let tableNo = 0;
  let noteNo = 0;
  sheets.forEach((s, i) => {
    const out = new Bytes();
    const rels: string[] = [];
    const tail: string[] = [];
    const rows = s.rows.filter((r) => r.r <= MAX_ROWS);
    const freeze = s.freeze ? `<sheetView workbookViewId="0"><pane ySplit="${s.freeze}" topLeftCell="A${s.freeze + 1}" activePane="bottomLeft" state="frozen"/></sheetView>` : null;
    out.put(doc(`<worksheet xmlns="${NS}" xmlns:r="${REL}">${s.fit ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : ""}<sheetViews>${freeze ?? (s.view || '<sheetView workbookViewId="0"/>')}</sheetViews>${s.defaults || '<sheetFormatPr defaultRowHeight="15"/>'}`));
    const cols = (s.cols ?? []).filter((c) => c.width || c.s).sort((a, b) => a.from - b.from);
    if (cols.length) out.put(`<cols>${cols.map((c) => `<col min="${c.from + 1}" max="${c.to + 1}" width="${c.width ?? 9.140625}"${c.width ? ' customWidth="1"' : ""}${c.s ? ` style="${c.s}"` : ""}/>`).join("")}</cols>`);
    out.put("<sheetData>");
    for (const r of rows) out.put(`<row r="${r.r}"${r.s ? ` s="${r.s}" customFormat="1"` : ""}${r.ht ? ` ht="${r.ht}" customHeight="1"` : ""}>${r.cells.map((c) => cellXml(r.r, c)).join("")}</row>`);
    out.put("</sheetData>");
    if (s.merges?.length) out.put(`<mergeCells count="${s.merges.length}">${s.merges.map((m) => `<mergeCell ref="${areaRef(m)}"/>`).join("")}</mergeCells>`);
    out.put(s.page ?? "");
    if (s.notes?.length) {
      const n = ++noteNo;
      const { comments, vml } = noteParts(s.notes);
      zip.file(`xl/comments${n}.xml`, doc(comments));
      zip.file(`xl/drawings/vmlDrawing${n}.vml`, vml);
      types.push(`<Override PartName="/xl/comments${n}.xml" ContentType="${CT}.comments+xml"/>`);
      rels.push(`<Relationship Id="rId1" Type="${REL}/vmlDrawing" Target="../drawings/vmlDrawing${n}.vml"/><Relationship Id="rId2" Type="${REL}/comments" Target="../comments${n}.xml"/>`);
      tail.push('<legacyDrawing r:id="rId1"/>');
    }
    const byRow = s.tables?.length ? new Map(rows.map((r) => [r.r, r])) : null;
    const tables = byRow ? s.tables!.filter((t) => tableFits(t, byRow)) : [];
    if (tables.length) {
      tail.push(
        `<tableParts count="${tables.length}">${tables
          .map((t) => {
            const n = ++tableNo;
            const ref = areaRef(t.area);
            zip.file(`xl/tables/table${n}.xml`, doc(`<table xmlns="${NS}" id="${n}" name="Table${n}" displayName="Table${n}" ref="${ref}" totalsRowShown="0"><autoFilter ref="${ref}"/><tableColumns count="${t.names.length}">${t.names.map((name, k) => `<tableColumn id="${k + 1}" name="${esc(name)}"/>`).join("")}</tableColumns><tableStyleInfo name="${t.style}" showFirstColumn="0" showLastColumn="0" showRowStripes="${t.stripes ? 1 : 0}" showColumnStripes="0"/></table>`));
            types.push(`<Override PartName="/xl/tables/table${n}.xml" ContentType="${CT}.table+xml"/>`);
            rels.push(`<Relationship Id="rId${10 + n}" Type="${REL}/table" Target="../tables/table${n}.xml"/>`);
            return `<tablePart r:id="rId${10 + n}"/>`;
          })
          .join("")}</tableParts>`,
      );
    }
    out.put(`${tail.join("")}</worksheet>`);
    zip.file(`xl/worksheets/sheet${i + 1}.xml`, out.done());
    types.push(`<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${CT}.worksheet+xml"/>`);
    if (rels.length) zip.file(`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, doc(`<Relationships xmlns="${PKG}/relationships">${rels.join("")}</Relationships>`));
  });
  const n = sheets.length;
  if (o.theme) {
    zip.file("xl/theme/theme1.xml", o.theme);
    types.push('<Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>');
  }
  zip.file("xl/styles.xml", doc(looks.xml()));
  zip.file("xl/workbook.xml", doc(`<workbook xmlns="${NS}" xmlns:r="${REL}"><workbookPr${o.date1904 ? ' date1904="1"' : ""}/><bookViews><workbookView/></bookViews><sheets>${names.map((name, i) => `<sheet name="${esc(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`));
  zip.file("xl/_rels/workbook.xml.rels", doc(`<Relationships xmlns="${PKG}/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${n + 1}" Type="${REL}/styles" Target="styles.xml"/>${o.theme ? `<Relationship Id="rId${n + 2}" Type="${REL}/theme" Target="theme/theme1.xml"/>` : ""}</Relationships>`));
  zip.file("_rels/.rels", doc(`<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`));
  zip.file("[Content_Types].xml", doc(`<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/><Override PartName="/xl/workbook.xml" ContentType="${CT}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}.styles+xml"/>${types.join("")}</Types>`));
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

export const xlsxBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: XLSX_MIME });

/** Column widths from a file, with their looks. */
export const copyCols = (src: Source, looks: Looks, map: (c: SrcCol) => SrcCol | null = (c) => c) =>
  src.cols.flatMap((c) => {
    const m = map(c);
    return m ? [{ from: m.from, to: m.to, width: m.width, ...(m.s && { s: looks.from(src, m.s) }) }] : [];
  });

/** A whole sheet as it is, with results in place of formulas. */
export function wholeSheet(name: string, src: Source, looks: Looks, to1904: boolean): OutSheet {
  return {
    name,
    rows: src.rows.map((r) => ({ r: r.r, ht: r.ht, ...(r.s != null && { s: looks.from(src, r.s) }), cells: r.cells.map((x) => ({ c: x.c, s: looks.from(src, x.s), v: moveDay(x.v, src.look(x.s), src.date1904, to1904) })) })),
    cols: copyCols(src, looks),
    merges: src.merges,
    view: src.view,
    fit: src.fit,
    page: src.page,
    defaults: src.defaults,
    tables: src.tables,
  };
}
