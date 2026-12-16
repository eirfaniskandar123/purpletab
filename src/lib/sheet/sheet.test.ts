import { readFileSync } from "node:fs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { applyTint } from "./colour";
import { fitRows, headerParts, makePdf, wrap } from "./draw";
import { facesNeeded, familyOf, FONT_DIR, splitRuns } from "./fonts";
import { chunk, describeSetup, planSheet, type PrintOptions } from "./layout";
import { formatNumber, sections, shortDatePattern } from "./numfmt";
import { readCsv, readOds } from "./other";
import { DEFAULT_FONT } from "./types";
import { readXlsx, SheetError, widthToPoints } from "./xlsx";
import { parseXml, textOf } from "./xml";

/** Fonts come from the site's own folder, read from disk in tests. */
const fetchFont = async (url: string) => new Uint8Array(readFileSync(`public${url}`));

const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** A workbook like the mockup's Q4 sales report. */
async function salesBook(): Promise<Uint8Array> {
  const zip = new JSZip();
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  zip.file("_rels/.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file(
    "xl/workbook.xml",
    `<?xml version="1.0"?><workbook ${ns}><workbookPr/><sheets><sheet name="Sales" sheetId="1" r:id="rId1"/><sheet name="Summary" sheetId="2" r:id="rId2"/><sheet name="Notes" sheetId="3" r:id="rId3"/><sheet name="Lists" sheetId="4" state="hidden" r:id="rId4"/></sheets>
    <definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">Sales!$A$1:$M$58</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">Sales!$1:$1</definedName></definedNames></workbook>`,
  );
  zip.file(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
    <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
    <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
    <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/>
    <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
    <Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
    <Relationship Id="rId7" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>`,
  );
  zip.file(
    "xl/theme/theme1.xml",
    `<?xml version="1.0"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:themeElements><a:clrScheme name="Office"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="0E2841"/></a:dk2><a:lt2><a:srgbClr val="E8E8E8"/></a:lt2><a:accent1><a:srgbClr val="156082"/></a:accent1><a:accent2><a:srgbClr val="E97132"/></a:accent2><a:accent3><a:srgbClr val="196B24"/></a:accent3><a:accent4><a:srgbClr val="0F9ED5"/></a:accent4><a:accent5><a:srgbClr val="A02B93"/></a:accent5><a:accent6><a:srgbClr val="4EA72E"/></a:accent6><a:hlink><a:srgbClr val="467886"/></a:hlink><a:folHlink><a:srgbClr val="96607D"/></a:folHlink></a:clrScheme></a:themeElements></a:theme>`,
  );
  zip.file(
    "xl/styles.xml",
    `<?xml version="1.0"?><styleSheet ${ns}>
    <numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;RM&quot;#,##0.00;[Red]\\-&quot;RM&quot;#,##0.00"/><numFmt numFmtId="165" formatCode="d mmm yyyy"/></numFmts>
    <fonts count="3"><font><sz val="11"/><color theme="1"/><name val="Calibri"/></font><font><b/><sz val="11"/><color theme="0"/><name val="Calibri"/></font><font><b/><sz val="14"/><color theme="1"/><name val="Calibri"/></font></fonts>
    <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor theme="4" tint="-0.249977111117893"/></patternFill></fill></fills>
    <borders count="2"><border><left/><right/><top/><bottom/></border><border><left/><right/><top style="thin"><color indexed="64"/></top><bottom style="double"><color indexed="64"/></bottom></border></borders>
    <cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0"/><xf numFmtId="9" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0"><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="164" fontId="1" fillId="0" borderId="1"/></cellXfs></styleSheet>`,
  );
  const strings = ["Order", "Date", "Region", "Rep", "Product", "Units", "Unit price", "Discount", "Net", "Tax", "Total", "Status", "Paid on", "Cost", "North", "South", "Paid", "Due", "Q4 2026 sales summary", "Region", "Total", "Prices are in Malaysian ringgit and include tax. The finance team follows up every Monday on anything still due.", "合计 销售", "합계"];
  zip.file("xl/sharedStrings.xml", `<?xml version="1.0"?><sst ${ns}>${strings.map((s) => `<si><t>${esc(s)}</t></si>`).join("")}</sst>`);
  // Sales: 14 columns (N hidden), a header row and 57 orders, landscape, 1 page wide, a break after row 31.
  const head = `<row r="1">${strings.slice(0, 14).map((_, c) => `<c r="${String.fromCharCode(65 + c)}1" s="1" t="s"><v>${c}</v></c>`).join("")}</row>`;
  const body = Array.from({ length: 57 }, (_, i) => {
    const r = i + 2;
    const cells = [
      `<c r="A${r}"><v>${1000 + i}</v></c>`,
      `<c r="B${r}" s="3"><v>${46000 + i}</v></c>`,
      `<c r="C${r}" t="s"><v>${i % 2 ? 15 : 14}</v></c>`,
      ...["D", "E"].map((L) => `<c r="${L}${r}" t="inlineStr"><is><t>Item ${i}</t></is></c>`),
      `<c r="F${r}"><v>${(i % 9) + 1}</v></c>`,
      `<c r="G${r}" s="2"><v>${(i * 37) % 900}</v></c>`,
      `<c r="H${r}" s="4"><v>0.1</v></c>`,
      ...["I", "J", "K"].map((L) => `<c r="${L}${r}" s="2"><v>${i * 12.5}</v></c>`),
      `<c r="L${r}" t="s"><v>${i % 3 ? 16 : 17}</v></c>`,
      `<c r="M${r}" s="3"><v>${46010 + i}</v></c>`,
      `<c r="N${r}"><v>${i}</v></c>`,
    ];
    return `<row r="${r}">${cells.join("")}</row>`;
  }).join("");
  zip.file(
    "xl/worksheets/sheet1.xml",
    `<?xml version="1.0"?><worksheet ${ns}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetFormatPr defaultRowHeight="15"/>
    <cols><col min="1" max="1" width="10.7109375" customWidth="1"/><col min="2" max="3" width="12.7109375" customWidth="1"/><col min="4" max="5" width="16.7109375" customWidth="1"/><col min="14" max="14" width="9.140625" hidden="1"/></cols>
    <sheetData>${head}${body}</sheetData><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>
    <pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/><headerFooter><oddFooter>&amp;LQ4 report&amp;RPage &amp;P of &amp;N</oddFooter></headerFooter>
    <rowBreaks count="1" manualBreakCount="1"><brk id="31" max="16383" man="1"/></rowBreaks><drawing r:id="rId1"/></worksheet>`,
  );
  zip.file("xl/worksheets/_rels/sheet1.xml.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>`);
  zip.file(
    "xl/drawings/drawing1.xml",
    `<?xml version="1.0"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <xdr:oneCellAnchor><xdr:from><xdr:col>11</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="381000" cy="190500"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/></xdr:blipFill><xdr:spPr/></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>
    <xdr:twoCellAnchor><xdr:from><xdr:col>2</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>60</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>8</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>75</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><a:graphic/></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`,
  );
  zip.file("xl/drawings/_rels/drawing1.xml.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/></Relationships>`);
  zip.file("xl/media/image1.png", PNG);
  // Summary: a merged title, money and a total row.
  zip.file(
    "xl/worksheets/sheet2.xml",
    `<?xml version="1.0"?><worksheet ${ns}><cols><col min="2" max="2" width="14" customWidth="1"/></cols><sheetData><row r="1" ht="21" customHeight="1"><c r="A1" s="5" t="s"><v>18</v></c><c r="B1" s="5"/><c r="C1" s="5"/><c r="D1" s="5"/></row>
    <row r="2"><c r="A2" t="s"><v>19</v></c><c r="B2" t="s"><v>20</v></c></row><row r="3"><c r="A3" t="s"><v>14</v></c><c r="B3" s="2"><v>1234.5</v></c></row><row r="4"><c r="A4" t="s"><v>15</v></c><c r="B4" s="2"><v>-50</v></c></row>
    <row r="5"><c r="A5" t="s"><v>22</v></c><c r="B5" s="7"><f>SUM(B3:B4)</f><v>1184.5</v></c><c r="C5" t="s"><v>23</v></c></row></sheetData><mergeCells count="1"><mergeCell ref="A1:D1"/></mergeCells><pageSetup orientation="portrait"/></worksheet>`,
  );
  // Notes: long wrapped text with no row height, so the row grows.
  zip.file("xl/worksheets/sheet3.xml", `<?xml version="1.0"?><worksheet ${ns}><cols><col min="1" max="1" width="40" customWidth="1"/></cols><sheetData><row r="1"><c r="A1" s="6" t="s"><v>21</v></c></row></sheetData></worksheet>`);
  zip.file("xl/worksheets/sheet4.xml", `<?xml version="1.0"?><worksheet ${ns}><sheetData><row r="1"><c r="A1" t="s"><v>14</v></c></row></sheetData></worksheet>`);
  return zip.generateAsync({ type: "uint8array" });
}

const OPTIONS: PrintOptions = { scale: "file", custom: 100, paper: "file", orientation: "file", margins: "file", useAreas: true, titles: true, gridlines: false, headings: false, centre: false, order: "down" };

async function pdfText(bytes: Uint8Array) {
  const lib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await lib.getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  const pages: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const c = await (await doc.getPage(n)).getTextContent();
    pages.push(c.items.map((i) => ("str" in i ? i.str : "")).join(" "));
  }
  return pages;
}

describe("reading spreadsheets", () => {
  it("reads XML with prefixes, entities and text", () => {
    const x = parseXml(`<?xml version="1.0"?><x:a xmlns:x="u" r:id="rId1"><x:t xml:space="preserve"> A &amp; B &#233;</x:t><b/></x:a>`);
    expect(x.n).toBe("a");
    expect(x.a.id).toBe("rId1");
    expect(textOf(x)).toBe(" A & B é");
  });

  it("formats numbers, money, dates and percents like Excel", () => {
    expect(formatNumber(1234.5, '"RM"#,##0.00;[Red]\\-"RM"#,##0.00').text).toBe("RM1,234.50");
    expect(formatNumber(-50, '"RM"#,##0.00;[Red]\\-"RM"#,##0.00')).toMatchObject({ text: "-RM50.00", color: "#FF0000" });
    expect(formatNumber(46372, "d mmm yyyy").text).toBe("16 Dec 2026");
    expect(formatNumber(0.645, "0%").text).toBe("65%");
    expect(formatNumber(1 / 3, "General").text).toBe("0.333333333");
    expect(sections('0;[Red]-0;"zero";@')).toHaveLength(4);
    expect(shortDatePattern("en-GB")).toBe("dd/mm/yyyy");
    expect(shortDatePattern("en-US")).toBe("m/d/yyyy");
  });

  it("turns column widths into points the way Excel does", () => {
    expect(widthToPoints(9.140625, 7)).toBe(48);
    expect(applyTint("156082", -0.25)).toBe("104862");
  });

  it("reads sheets, print settings, styles, merged cells and pictures", async () => {
    const book = await readXlsx(await salesBook(), "Q4 sales report.xlsx", { locale: "en-GB" });
    expect(book.sheets.map((s) => [s.name, s.hidden])).toEqual([
      ["Sales", false],
      ["Summary", false],
      ["Notes", false],
      ["Lists", true],
    ]);
    const [sales, summary] = book.sheets;
    expect(sales.setup).toMatchObject({ orientation: "landscape", fitToPage: true, fitW: 1, fitH: 0, rowBreaks: [30], areas: [{ r1: 0, c1: 0, r2: 57, c2: 12 }], titleRows: [0, 0] });
    expect(sales.hiddenCols.has(13)).toBe(true);
    expect(sales.colW(13)).toBe(0);
    expect(sales.colW(0)).toBe(56.25);
    expect(sales.rows.get(1)!.get(1)!.text).toBe("9 Dec 2025");
    expect(sales.rows.get(1)!.get(6)!.text).toBe("RM0.00");
    expect(sales.pictures).toHaveLength(1);
    expect(sales.pictures[0]).toMatchObject({ r: 0, c: 11, w: 30, h: 15, type: "png" });
    expect(sales.skipped.charts).toBe(1);
    expect(book.styles[1].fill).toBe("#104862");
    expect(book.styles[1].font.color).toBe("#FFFFFF");
    expect(book.styles[7].border.b).toMatchObject({ double: true, color: "#000000" });
    expect(summary.merges).toEqual([{ r1: 0, c1: 0, r2: 0, c2: 3 }]);
    expect(summary.rows.get(4)!.get(1)!.text).toBe("RM1,184.50");
    expect(summary.rows.get(3)!.get(1)).toMatchObject({ text: "-RM50.00", color: "#FF0000" });
    expect(describeSetup(sales)).toBe("landscape, fit to 1 page wide, print area A1:M58, row 1 repeats on every page, 1 page break (Excel uses it at actual or custom size, and skips it when fitting), 1 hidden column");
  });

  it("explains older .xls files", async () => {
    const xls = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    await expect(readXlsx(xls, "old.xls")).rejects.toBeInstanceOf(SheetError);
  });

  it("reads CSV files with gridlines and columns as wide as their text", () => {
    const book = readCsv(new TextEncoder().encode("Name,Amount\nAlice,12.50\nBob,7\n"), "people.csv");
    const s = book.sheets[0];
    expect(s.name).toBe("people");
    expect(s.setup.gridlines).toBe(true);
    expect(s.rows.get(1)!.get(1)).toMatchObject({ text: "12.50", kind: "n" });
    expect(s.used).toEqual({ r1: 0, c1: 0, r2: 2, c2: 1 });
  });

  it("reads .ods files: cells, merged cells, widths, title rows and the page setup", async () => {
    const zip = new JSZip();
    const o = 'xmlns:office="o" xmlns:table="t" xmlns:text="x" xmlns:style="s" xmlns:fo="f"';
    zip.file(
      "content.xml",
      `<office:document-content ${o}><office:automatic-styles><style:style style:name="co1" style:family="table-column"><style:table-column-properties style:column-width="2.54cm"/></style:style><style:style style:name="ce1" style:family="table-cell"><style:table-cell-properties fo:background-color="#ffff00"/><style:text-properties fo:font-weight="bold"/></style:style><style:style style:name="ta1" style:family="table" style:master-page-name="Default"/></office:automatic-styles>
      <office:body><office:spreadsheet><table:table table:name="Budget" table:style-name="ta1" table:print-ranges="Budget.A1:Budget.B3"><table:table-column table:style-name="co1" table:number-columns-repeated="2"/>
      <table:table-header-rows><table:table-row><table:table-cell table:style-name="ce1" table:number-columns-spanned="2" office:value-type="string"><text:p>Budget 2026</text:p></table:table-cell><table:covered-table-cell/></table:table-row></table:table-header-rows>
      <table:table-row><table:table-cell office:value-type="string"><text:p>Rent</text:p></table:table-cell><table:table-cell office:value-type="currency" office:value="1200"><text:p>RM1,200.00</text:p></table:table-cell></table:table-row>
      <table:table-row table:number-rows-repeated="1048570"><table:table-cell table:number-columns-repeated="1024"/></table:table-row></table:table></office:spreadsheet></office:body></office:document-content>`,
    );
    zip.file(
      "styles.xml",
      `<office:document-styles ${o}><office:automatic-styles><style:page-layout style:name="pm1"><style:page-layout-properties fo:page-width="29.7cm" fo:page-height="21cm" style:print-orientation="landscape" fo:margin-left="1cm" style:print="grid charts" style:scale-to-X="1" style:scale-to-Y="0"/></style:page-layout></office:automatic-styles><office:master-styles><style:master-page style:name="Default" style:page-layout-name="pm1"/></office:master-styles></office:document-styles>`,
    );
    const book = await readOds(await zip.generateAsync({ type: "uint8array" }), "budget.ods");
    const s = book.sheets[0];
    expect(s.name).toBe("Budget");
    expect(s.merges).toEqual([{ r1: 0, c1: 0, r2: 0, c2: 1 }]);
    expect(s.rows.get(1)!.get(1)).toMatchObject({ text: "RM1,200.00", kind: "n" });
    expect(book.styles[s.rows.get(0)!.get(0)!.s]).toMatchObject({ fill: "#FFFF00", font: { bold: true } });
    expect(s.colW(0)).toBeCloseTo(72);
    expect(s.used).toEqual({ r1: 0, c1: 0, r2: 1, c2: 1 });
    expect(s.setup).toMatchObject({ orientation: "landscape", gridlines: true, fitToPage: true, fitW: 1, fitH: 0, titleRows: [0, 0], areas: [{ r1: 0, c1: 0, r2: 2, c2: 1 }] });
    expect(s.setup.paper![0]).toBeCloseTo(595.28, 0);
  });
});

describe("laying out pages", () => {
  it("cuts rows into pages, repeating title rows and keeping page breaks", () => {
    const rows = Array.from({ length: 10 }, (_, i) => i);
    expect(chunk(rows, () => 10, 35, [0], null)).toEqual([[0, 1, 2], [0, 3, 4], [0, 5, 6], [0, 7, 8], [0, 9]]);
    expect(chunk(rows, () => 10, 100, [], new Set([3]))).toEqual([[0, 1, 2, 3], [4, 5, 6, 7, 8, 9]]);
  });

  it("follows the file: landscape, all columns on one page, title row on every page, breaks skipped when fitting", async () => {
    const book = await readXlsx(await salesBook(), "Q4.xlsx");
    const sales = book.sheets[0];
    const pages = planSheet(sales, OPTIONS);
    expect(pages[0].paper[0]).toBeGreaterThan(pages[0].paper[1]);
    expect(pages.every((p) => p.cols.length === 13)).toBe(true);
    expect(pages[0].scale).toBeLessThan(1);
    expect(pages[1].rows[0]).toBe(0);
    // Fitting ignores the break after row 31, so the first page goes past it.
    expect(pages[0].rows.length).toBeGreaterThan(32);
  });

  it("keeps the page break at actual size, and fits a whole sheet on one page", async () => {
    const book = await readXlsx(await salesBook(), "Q4.xlsx");
    const sales = book.sheets[0];
    const actual = planSheet(sales, { ...OPTIONS, scale: "actual", orientation: "portrait" });
    expect(actual[0].rows[actual[0].rows.length - 1]).toBeLessThanOrEqual(30);
    expect(actual.length).toBeGreaterThan(2);
    const down = actual.map((p) => [p.rows[1], p.cols[0]]);
    const over = planSheet(sales, { ...OPTIONS, scale: "actual", orientation: "portrait", order: "over" }).map((p) => [p.rows[1], p.cols[0]]);
    expect(down).not.toEqual(over);
    expect(new Set(down.map(String))).toEqual(new Set(over.map(String)));
    expect(planSheet(sales, { ...OPTIONS, scale: "fitSheet" })).toHaveLength(1);
    expect(planSheet(sales, { ...OPTIONS, useAreas: false, scale: "fitSheet" })[0].cols).toHaveLength(13);
  });
});

describe("drawing the PDF", () => {
  it("wraps text and reads header and footer codes", () => {
    expect(wrap("one two three four", 9, (s) => s.length)).toEqual(["one two", "three", "four"]);
    expect(wrap("abcdefghij", 4, (s) => s.length)).toEqual(["abcd", "efgh", "ij"]);
    const v = { page: 2, pages: 5, sheet: "Sales", file: "Q4.xlsx", now: new Date(2026, 11, 16) };
    expect(headerParts('&L&"Arial,Bold"&12&A&CConfidential&RPage &P of &N &&', v)).toEqual({ left: "Sales", center: "Confidential", right: "Page 2 of 5 &" });
  });

  it("picks fonts per letter: Carlito for Calibri, the PDF's own for Arial, Noto for Chinese and Korean", () => {
    expect(familyOf("Calibri")).toBe("sans");
    expect(familyOf("Arial")).toBe("helvetica");
    expect(familyOf("Times New Roman")).toBe("times");
    expect(splitRuns("Total 合计 합계 مرحبا", DEFAULT_FONT).map((r) => [r.text, r.slot.kind === "face" ? r.slot.face : r.slot.kind])).toEqual([
      ["Total ", "carlito"],
      ["合计 ", "sc"],
      ["합계 ", "kr"],
      ["مرحبا", "picture"],
    ]);
    const arial = { ...DEFAULT_FONT, name: "Arial" };
    expect([...facesNeeded([["Plain text", arial]])]).toEqual([]);
    expect([...facesNeeded([["Łódź", arial]])]).toEqual(["carlito"]);
    expect(FONT_DIR).toBe("/vendor/pdf-fonts-1");
  });

  it("makes a PDF with the text, the footer from the file, page numbers, and Chinese and Korean text you can copy", async () => {
    const book = await readXlsx(await salesBook(), "Q4 sales report.xlsx", { locale: "en-GB" });
    const pages = book.sheets.filter((s) => !s.hidden).flatMap((s) => planSheet(s, OPTIONS));
    const bytes = await makePdf(book, pages, { fileName: "Q4 sales report.xlsx", pageNumbers: true, sheetName: true, fetchFont, now: new Date(2026, 11, 16) });
    const text = await pdfText(bytes);
    expect(text.length).toBe(pages.length);
    expect(text[0]).toContain("Order");
    expect(text[0]).toContain("Q4 report");
    expect(text[0]).toContain(`Page 1 of ${pages.length}`);
    expect(text[0].split("Page 1 of").length - 1).toBe(1);
    expect(text[0]).toContain("Sales");
    const summary = text[pages.findIndex((p) => p.sheet.name === "Summary")];
    expect(summary).toContain("Q4 2026 sales summary");
    expect(summary).toContain("RM1,184.50");
    expect(summary.replace(/\s+/g, "")).toContain("合计销售");
    expect(summary).toContain("합계");
    expect(summary).toContain(`Page ${pages.findIndex((p) => p.sheet.name === "Summary") + 1} of ${pages.length}`);
    // Subset fonts keep the file small even with the Chinese font in it.
    expect(bytes.length).toBeLessThan(150_000);
  }, 30_000);

  it("grows rows without a height to fit wrapped text", async () => {
    const book = await readXlsx(await salesBook(), "Q4.xlsx");
    const notes = book.sheets[2];
    const lib = await import("pdf-lib");
    const { FontBox } = await import("./fonts");
    const box = await FontBox.create(lib, await lib.PDFDocument.create(), [[notes.rows.get(0)!.get(0)!.text, book.styles[6].font]], { fetcher: fetchFont });
    expect(fitRows(book, notes, box)(0)).toBeGreaterThan(30);
  });
});

describe("fonts inside the PDF", () => {
  type FK = { create: (b: Uint8Array) => { glyphForCodePoint: (cp: number) => { id: number }; getGlyph: (id: number) => { path: { commands: unknown[] } } } };

  /** Each embedded font, read back out of the PDF. */
  async function embedded(bytes: Uint8Array) {
    const lib = await import("pdf-lib");
    const fk = (await import("@pdf-lib/fontkit")).default as unknown as FK;
    const doc = await lib.PDFDocument.load(bytes);
    const out: ReturnType<FK["create"]>[] = [];
    for (const [, obj] of doc.context.enumerateIndirectObjects()) {
      const ref = obj instanceof lib.PDFDict ? obj.get(lib.PDFName.of("FontFile2")) : undefined;
      if (ref) out.push(fk.create(lib.decodePDFRawStream(doc.context.lookup(ref) as Parameters<typeof lib.decodePDFRawStream>[0]).decode()));
    }
    return out;
  }

  it("keeps the outline of every letter it draws, and only those, so pages draw right and stay small", async () => {
    const book = await readXlsx(await salesBook(), "Q4 sales report.xlsx", { locale: "en-GB" });
    const summary = book.sheets[1];
    const pages = planSheet(summary, OPTIONS);
    const bytes = await makePdf(book, pages, { fileName: "Q4.xlsx", pageNumbers: true, sheetName: false, fetchFont, now: new Date(2026, 11, 16) });
    const fonts = await embedded(bytes);
    expect(fonts.length).toBe(4);
    const drawn = (text: string) => fonts.find((f) => [...text.replace(/\s/g, "")].every((ch) => f.getGlyph(f.glyphForCodePoint(ch.codePointAt(0)!).id).path.commands.length > 0));
    expect(drawn("Q4 2026 sales summary")).toBeTruthy();
    expect(drawn("RM1,184.50 Total")).toBeTruthy();
    expect(drawn("合计销售")).toBeTruthy();
    expect(drawn("합계")).toBeTruthy();
    // Letters the page doesn't use are emptied.
    expect(fonts.every((f) => f.glyphForCodePoint("Ж".codePointAt(0)!).id === 0 && f.glyphForCodePoint("鬱".codePointAt(0)!).id === 0)).toBe(true);
    expect(bytes.length).toBeLessThan(150_000);
  }, 30_000);
});
