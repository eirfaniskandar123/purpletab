import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { type Book, fromTables, readExcel, saveBook, type SheetTable, shown } from "@/lib/match/table";
import { combineSample, compareSample } from "@/components/tool/office/samples";
import { addPiece, alike, combinedName, dropPiece, labels, lines, makeLong, makeTabs, type OutCol, type Piece, setColumn, unused } from "./combine";
import { compare, count, guessKey, listFile, listOfChanges, listText, markedFile, pairColumns, type Rules } from "./compare";
import { safeFile, sheetNames, unique } from "./out";
import { eachRef, moveFormula, removeRows, rowGuard, RowMap } from "./rows";
import { openSource } from "./source";
import { groupRows, guessColumn, hiddenLine, isDateColumn, isTotalRow, makeSplit, outNames, type SplitPlan } from "./split";
import { bareCells, numberStyle, readNumber, typeTable, unmerge } from "./values";

/** Files saved by Excel itself: theme colours, merged and hidden cells, notes, a table, a chart and 1904 dates. */
const open = (name: string): Promise<Book> => readExcel(new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures", name))), name, "en-GB");
/** Set OFFICE_OUT to a folder to keep the files, and open them in Excel. */
const keep = (name: string, bytes: Uint8Array) => {
  if (process.env.OFFICE_OUT) fs.writeFileSync(path.join(process.env.OFFICE_OUT, name), bytes);
};
const look = (s: SheetTable, n = s.all.length) => s.all.slice(0, n).map((r) => Array.from(r.cells, (c) => shown(c)));
const parts = async (bytes: Uint8Array) => Object.keys((await JSZip.loadAsync(bytes)).files);
const csv = (name: string, rows: string[][]) => fromTables(name, [["Sheet", rows]]);

describe("values", () => {
  it("reads numbers the way people write them", () => {
    const n = (t: string, s?: "en" | "eu") => readNumber(t, s)?.n ?? null;
    expect(["12", "1,215.00", "RM 690.00", "(45.50)", "-3", "12%", "$1,000", "1 USD", "0.5"].map((t) => n(t))).toEqual([12, 1215, 690, -45.5, -3, 0.12, 1000, 1, 0.5]);
    expect(["00417", "012-555 0117", "601255501234", "A4", "", "1.2.3", "12-3"].map((t) => n(t))).toEqual([null, null, null, null, null, null, null]);
    expect([n("1.215,00", "eu"), n("12,5", "eu")]).toEqual([1215, 12.5]);
    expect(readNumber("RM 1,690.50")).toEqual({ n: 1690.5, fmt: '"RM "#,##0.00', money: "RM" });
    expect([numberStyle(["1.215,00", "3,5"]), numberStyle(["1,215.00", "3.5"]), numberStyle(["12", "1,215"]), numberStyle(["12", "x"])]).toEqual(["eu", "en", "en", null]);
  });

  it("gives a CSV its numbers and dates back, and leaves codes and unclear dates alone", () => {
    const book = csv("a.csv", [
      ["Code", "Price", "Date", "Maybe", "Phone"],
      ["00417", "1,215.00", "27/01/2026", "03/04/2026", "0125550117"],
      ["10418", "9.5", "03/04/2026", "05/06/2026", "0125550118"],
    ]);
    const { sheet, unsure } = typeTable(book.sheets[0]);
    expect(sheet.rows.map((r) => r.cells.map((c) => c?.n ?? null))).toEqual([
      [null, 1215, 46049, null, null],
      [null, 9.5, 46115, null, null],
    ]);
    expect(shown(sheet.rows[0].cells[2])).toBe("27/01/2026");
    expect(unsure).toEqual(["Maybe"]);
  });

  it("makes names that files and sheets can have", () => {
    expect([safeFile("A/B: C?"), safeFile("con"), safeFile("Ltd."), safeFile(" ")]).toEqual(["A-B- C-", "con_", "Ltd", "untitled"]);
    expect(unique(["North", "north", "North"])).toEqual(["North", "north (2)", "North (3)"]);
    expect(sheetNames(["'quoted'", "History", "x".repeat(40), "x".repeat(40), "[a]"])).toEqual(["quoted", "History_", "x".repeat(31), `${"x".repeat(27)} (2)`, "-a-"]);
  });
});

describe("combine files", () => {
  const piece = (book: Book, i = 0): Piece => ({ id: `${book.id}-${i}`, book, sheet: unmerge(book.sheets[i]) });
  const line = (pieces: Piece[]) => pieces.reduce<OutCol[]>((cols, p, i) => addPiece(cols, pieces.slice(0, i), p), []);

  it("knows which headings mean the same", () => {
    const yes = [["Date", "Order date"], ["Customer", "Customer name"], ["Phone", "Phone no."], ["Qty", "Quantity"], ["Amount (RM)", "Amount"], ["Remarks", "Notes"], ["Tarikh", "Date"]];
    const no = [["Order no.", "Order date"], ["Customer name", "Product name"], ["Price", "Quantity"], ["Branch", "Status"], ["Phone no.", "Order no."]];
    expect(yes.map(([a, b]) => [a, b, alike(a, b) >= 0.45])).toEqual(yes.map(([a, b]) => [a, b, true]));
    expect(no.map(([a, b]) => [a, b, alike(a, b) >= 0.45])).toEqual(no.map(([a, b]) => [a, b, false]));
  });

  it("lines up the columns, and says which to check", () => {
    const pieces = combineSample().map((b) => piece(b));
    let cols = line(pieces);
    expect(cols.map((c) => c.name)).toEqual(["Order no.", "Date", "Customer", "Phone", "Qty", "Amount (RM)", "Notes"]);
    expect(cols.map((c) => pieces.map((p) => c.at[p.id] ?? null))).toEqual([[0, 0, 0], [1, 1, 1], [2, 2, 2], [3, 3, null], [4, 4, 4], [5, 5, 5], [null, null, 3]]);
    expect(cols.flatMap((c) => pieces.map((p) => !!c.guess[p.id])).filter(Boolean)).toHaveLength(4);
    expect(unused(cols, pieces)).toEqual([]);
    cols = setColumn(cols, cols[3].id, pieces[1].id, null);
    expect(unused(cols, pieces).map((u) => u.name)).toEqual(["Phone no."]);
    expect(dropPiece(cols, pieces[2].id).map((c) => c.name)).not.toContain("Notes");
    const all = lines(pieces, { totals: true, repeats: false });
    expect([all.lines.length, all.totals, all.repeats]).toEqual([14, 2, 1]);
    expect(lines(pieces, { totals: true, repeats: true }).lines).toHaveLength(13);
    expect(combinedName(pieces)).toBe("orders-combined.xlsx");
  });

  it("puts files from different years and themes on one sheet", async () => {
    const [a, b] = [await open("orders.xlsx"), await open("south.xlsx")];
    const c = combineSample()[2];
    const pieces = [piece(a), piece(b), piece(c)];
    const cols = line(pieces);
    const { lines: rows } = lines(pieces, { totals: true, repeats: false });
    const bytes = await makeLong(pieces, cols, rows, true);
    keep("combine long.xlsx", bytes);
    const made = (await readExcel(bytes, "c.xlsx", "en-GB")).sheets[0];
    const at = (r: number, name: string) => shown(made.rows[r].cells[made.cols.find((x) => x.name === name)!.c]);
    expect(made.rows).toHaveLength(12 + 5 + 5);
    expect([at(0, "From file"), at(0, "Date"), at(12, "From file"), at(12, "Date"), at(12, "Customer"), at(17, "Date"), at(17, "Amount (RM)")]).toEqual(["orders.xlsx", "05/01/2026", "south.xlsx", "8 Jan 2026", "Shop 0", "07/01/2026", "278.00"]);
    // The 1904 file's day is the same day in the new file.
    expect(made.rows[12].cells[made.cols.find((x) => x.name === "Date")!.c]!.t).toBe("2026-01-08");
    expect(at(11, "Branch")).toBe("East");
  });

  it("gives each file its own sheet, totals and all", async () => {
    const [a, b] = [await open("orders.xlsx"), await open("south.xlsx")];
    const pieces = [piece(a), piece(a, 2), piece(b), piece(combineSample()[2])];
    const bytes = await makeTabs(pieces);
    keep("combine tabs.xlsx", bytes);
    const made = await readExcel(bytes, "t.xlsx", "en-GB");
    expect(made.sheets.map((s) => s.name)).toEqual(["Orders", "Stock list", "south", "orders-city"]);
    expect(look(made.sheets[0]).at(-1)?.slice(0, 7)).toEqual(["Total", "", "", "", "78", "", "1,625.00"]);
    expect(look(made.sheets[2])[0]).toEqual(["Orders from the south"]);
    expect(labels(pieces)).toEqual(["orders.xlsx, Orders", "orders.xlsx, Stock list", "south.xlsx", "orders-city.csv"]);
  });
});

describe("compare two sheets", () => {
  const rules: Rules = { key: 0, off: new Set(), caps: true, nums: true };
  const both = (a: SheetTable, b: SheetTable, o: Partial<Rules> = {}) => {
    const cols = pairColumns(a, b);
    return { cols, ...compare(a, b, cols, { ...rules, ...o }) };
  };

  it("finds the changes, and not the ones that don't matter", () => {
    const [a, b] = compareSample().map((x) => x.sheets[0]);
    const { cols, rows, twice } = both(a, b);
    expect(guessKey(a, b, cols)).toEqual({ key: 0, unique: true });
    expect([count(rows), twice]).toEqual([{ changed: 5, new: 2, gone: 1, same: 9 }, []]);
    expect(cols.at(-1)).toEqual({ name: "Supplier", a: null, b: 5 });
    expect(rows[3].t).toBe("gone");
    const list = listOfChanges(rows, cols, 0);
    expect(list.map((c) => [shown(c.id), c.what, shown(c.before), shown(c.after)]).slice(0, 3)).toEqual([["00417", "Price (RM)", "13.50", "13.90"], ["00417", "In stock", "310", "240"], ["00533", "Row gone", "Ballpoint pens, black", ""]]);
    expect(count(both(a, b, { caps: false }).rows).changed).toBe(6);
    expect(count(both(a, b, { nums: false }).rows).changed).toBe(6);
    expect(count(both(a, b, { off: new Set([3, 4]) }).rows).changed).toBe(1);
    expect(listText(list, cols, 0).split("\n")[1]).toBe("2\t00417\tPrice (RM)\t13.50\t13.90");
  });

  it("matches columns by name, and says when a code is there twice", () => {
    const a = csv("a.csv", [["Code", "Colour", "Price"], ["A1", "Red", "5"], ["A2", "Blue", "6"]]).sheets[0];
    const b = csv("b.csv", [["Price", "Code"], ["5.00", "A1"], ["7", "A2"], ["8", "a1"]]).sheets[0];
    const { cols, rows, twice } = both(a, b, { key: 1 });
    expect(cols.map((c) => [c.name, c.a, c.b])).toEqual([["Price", 2, 0], ["Code", 0, 1], ["Colour", 1, null]]);
    expect(rows.map((r) => [r.t, r.d])).toEqual([["same", []], ["changed", [0]], ["new", []]]);
    expect(twice).toEqual([{ value: "A1", rows: [2, 4], side: "newer" }]);
  });

  it("saves a marked copy with the old values in notes", async () => {
    const was = await open("orders.xlsx");
    // The same file with a price, a branch and a row changed, saved by the Match data writer.
    const s = was.sheets[0];
    const next = await readExcel(await saveBook(was, s, [{ r: 3, c: 5, cell: { t: "9", n: 9 } }, { r: 5, c: 2, cell: { t: "City", n: null } }, { r: 9, c: 0, cell: { t: "99999", n: null } }], []), "next.xlsx", "en-GB");
    const [a, b] = [{ book: was, sheet: unmerge(s) }, { book: next, sheet: unmerge(next.sheets[0]) }];
    const { cols, rows } = both(a.sheet, b.sheet);
    expect(count(rows)).toEqual({ changed: 2, new: 1, gone: 1, same: 10 });
    const bytes = await markedFile(a, b, cols, rows);
    keep("compare marked.xlsx", bytes);
    const made = await readExcel(bytes, "m.xlsx", "en-GB");
    expect(made.sheets.map((x) => x.name)).toEqual(["Orders", "Missing rows"]);
    expect(shown(made.sheets[1].rows[0].cells[0])).toBe("00424");
    const notes = await (await JSZip.loadAsync(bytes)).file("xl/comments1.xml")!.async("string");
    expect(notes).toContain("Was: 5.00");
    expect(notes).toContain("Was empty");
    const list = await listFile(listOfChanges(rows, cols, 0), cols, 0);
    keep("compare list.xlsx", list);
    expect(look((await readExcel(list, "l.xlsx", "en-GB")).sheets[0])[1]).toEqual(["3", "00418", "Price (RM)", "5.00", "9.00"]);
    // Sheets from files that count days differently.
    const south = await open("south.xlsx");
    const c = { book: south, sheet: south.sheets[0] };
    const pair = both(a.sheet, c.sheet);
    keep("compare 1904.xlsx", await markedFile(a, c, pair.cols, pair.rows));
  });
});

describe("take rows out", () => {
  it("moves references, and nothing that only looks like one", () => {
    const map = new RowMap([3, 5, 6]);
    const at = (f: string, here = true) => eachRef(f, (s, ref) => ((s == null ? here : s.toLowerCase() === "my sheet") ? (map.ref(ref) ?? "#REF!") : ref));
    const cases: [string, string][] = [
      ["SUM(A2:A10)", "SUM(A2:A7)"],
      ["A3+A4", "#REF!+A3"],
      ["SUM(A5:A6)", "SUM(#REF!)"],
      ["$A$7*B$8", "$A$4*B$5"],
      ['IF(A7="A7",LOG10(A9),"it""s A7")', 'IF(A4="A7",LOG10(A6),"it""s A7")'],
      ["Other!A7+'My sheet'!A7", "Other!A7+'My sheet'!A4"],
      ["SUM(7:9)+SUM(B:B)+1E7", "SUM(4:6)+SUM(B:B)+1E7"],
      ["Table1[[#This Row],[A7]]*[1]Book!A7", "Table1[[#This Row],[A7]]*[1]Book!A7"],
      ["TAX_2026+A7#+ZZZ7", "TAX_2026+A4#+ZZZ7"],
      ["VLOOKUP(A8,$B$2:$D$9,2,FALSE)", "VLOOKUP(A5,$B$2:$D$6,2,FALSE)"],
      ["Jan:Mar!A7", "Jan:Mar!A7"],
    ];
    expect(cases.map(([f]) => [f, at(f)])).toEqual(cases);
    expect(moveFormula("E2*$F$2+SUM($A2:B$2)+3:3", 2, 1)).toBe("F4*$F$2+SUM($A4:C$2)+5:5");
    expect([map.list("A1:A3 B5:B6 C4"), map.ref("A3:A3"), map.ref("2:9")]).toEqual(["A1:A2 C3", null, "2:6"]);
  });

  it("keeps everything in an Excel file pointing at the right row", async () => {
    const book = await open("orders.xlsx");
    const s = book.sheets[0];
    expect(await rowGuard(book.bytes, s)).toEqual({ why: null, tables: [] });
    expect((await rowGuard(book.bytes, book.sheets[2])).tables).toEqual([{ c1: 0, c2: 4, head: 1, first: 2, last: 5, total: 6 }]);
    // Row 5 has a note, row 6 is hidden, and row 12 starts a merged cell that says East.
    const done = await removeRows(book.bytes!, s, [5, 6, 12]);
    keep("rows removed.xlsx", done.bytes);
    expect([done.lost, done.formulas]).toEqual([0, 9 + 1 + 2 + 5 + 5]);
    const made = await readExcel(done.bytes, "r.xlsx", "en-GB");
    expect(made.sheets[0].rows.map((r) => [r.r, shown(r.cells[0])])).toEqual([[2, "00417"], [3, "00418"], [4, "00419"], [5, "00422"], [6, "00423"], [7, "00424"], [8, "00425"], [9, "00426"], [10, "00428"], [11, "Total"]]);
    expect(shown(made.sheets[0].rows[8].cells[2])).toBe("East");
    const zip = await JSZip.loadAsync(done.bytes);
    const part = (p: string) => zip.file(p)!.async("string");
    const one = await part("xl/worksheets/sheet1.xml");
    for (const has of ["<f>E10*F10</f>", "<f>SUM(G2:G10)</f>", 'sqref="G2:G10"', 'sqref="C2:C10"', '<hyperlink ref="D8"']) expect([has, one.includes(has)]).toEqual([has, true]);
    expect(one).not.toContain("mergeCell");
    const two = await part("xl/worksheets/sheet2.xml");
    for (const has of ["SUM(Orders!G2:G10)", "SUM(Amounts)", "Orders!$C$2:$C$10", "Orders!D7", "SUM(Orders!E:E)/2"]) expect([has, two.includes(has)]).toEqual([has, true]);
    expect(await part("xl/workbook.xml")).toContain("Orders!$G$2:$G$10");
    expect(await part("xl/workbook.xml")).toContain('fullCalcOnLoad="1"');
    const notes = await part("xl/comments1.xml");
    expect([notes.includes("Call first"), notes.includes('ref="D7"')]).toEqual([false, true]);
    const vml = await part("xl/drawings/vmlDrawing1.vml");
    expect([...vml.matchAll(/<x:Row>(\d+)/g)].map((m) => m[1])).toEqual(["6"]);
    expect(await part("xl/charts/chart1.xml")).toContain("Orders!$E$2:$E$10");
  });

  it("moves rules the way Excel does", async () => {
    const book = await open("rules.xlsx");
    const done = await removeRows(book.bytes!, book.sheets[0], [7, 9, 12]);
    keep("rows rules.xlsx", done.bytes);
    const zip = await JSZip.loadAsync(done.bytes);
    const one = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    for (const has of ['sqref="C7"', "<formula>C7&gt;5</formula>", "<formula>COUNTIF($A$2:$A2,$A2)&gt;1</formula>", "<formula1>D7&lt;=C7</formula1>", "<xm:sqref>F17</xm:sqref>", '<brk id="9"', "<formula>D2=#REF!</formula>", 'mergeCell ref="B8:B9"', 'mergeCell ref="B10:B11"']) expect([has, one.includes(has)]).toEqual([has, true]);
    expect(one).not.toContain('sqref="E9"');
  });

  it("counts the formulas that would break", async () => {
    const book = await open("orders.xlsx");
    // The Summary sheet shows cell D9 of this one.
    const done = await removeRows(book.bytes!, book.sheets[0], [9]);
    keep("rows lost.xlsx", done.bytes);
    expect(done.lost).toBe(1);
    const table = await removeRows(book.bytes!, book.sheets[2], [3]);
    keep("rows table.xlsx", table.bytes);
    const zip = await JSZip.loadAsync(table.bytes);
    expect(await zip.file("xl/tables/table1.xml")!.async("string")).toContain('ref="A1:E5"');
  });
});

describe("split a sheet", () => {
  const plan: SplitPlan = { how: "col", col: 2, dateCol: 1, part: "month", size: 5, join: true, blank: "own" };

  it("finds the column, the groups and the total row", async () => {
    const s = unmerge((await open("orders.xlsx")).sheets[0]);
    expect([guessColumn(s), isDateColumn(s, 1), isDateColumn(s, 4)]).toEqual([2, true, false]);
    expect(isTotalRow(s.rows.at(-1)!)).toBe(true);
    const { groups, blank, totals } = groupRows(s, plan);
    // East is one merged cell over two rows, so both rows have it.
    expect(groups.map((g) => [g.name, g.rows.length, g.also])).toEqual([
      ["City", 2, []],
      ["East", 2, []],
      ["North", 4, ["North ", "north"]],
      ["South", 3, []],
      ["No branch", 1, []],
    ]);
    expect([blank, totals]).toEqual([1, 1]);
    expect(groupRows(s, { ...plan, join: false }).groups).toHaveLength(7);
    expect(groupRows(s, { ...plan, how: "date" }).groups.map((g) => [g.name, g.rows.length])).toEqual([["January 2026", 4], ["February 2026", 4], ["March 2026", 4]]);
    expect(groupRows(s, { ...plan, how: "rows" }).groups.map((g) => g.rows.length)).toEqual([5, 5, 2]);
    expect(outNames("orders.xlsx", groups, "both", false)[0]).toBe("orders City.xlsx");
    expect(hiddenLine(s)).toBe("1 hidden row and 1 hidden column (Cost)");
  });

  it("gives each file its own rows, with their looks and nothing else", async () => {
    const book = await open("orders.xlsx");
    const s = unmerge(book.sheets[0]);
    const { groups } = groupRows(s, plan);
    const files = await makeSplit(book, s, groups, outNames(book.name, groups, "both", false), false);
    files.forEach((f) => keep(`split ${f.name}`, f.bytes));
    const north = files[2];
    const made = await readExcel(north.bytes, north.name, "en-GB");
    expect(look(made.sheets[0])).toEqual([
      ["Order no.", "Date", "Branch", "Customer", "Qty", "Price (RM)", "Amount (RM)", "Cost", "Paid"],
      ["00417", "05/01/2026", "North", "Customer A", "1", "2.50", "2.50", "0", "FALSE"],
      ["00419", "19/01/2026", "North ", "Customer C", "3", "7.50", "22.50", "2.2", "FALSE"],
      ["00422", "09/02/2026", "north", "Customer A", "6", "15.00", "90.00", "5.5", "TRUE"],
      ["00425", "02/03/2026", "North", "Customer link", "9", "22.50", "202.50", "8.8", "FALSE"],
    ]);
    const zip = await JSZip.loadAsync(north.bytes);
    const all = (await Promise.all(Object.values(zip.files).map((f) => f.async("string")))).join("\n");
    for (const secret of ["South", "City", "Customer B", "Call first", "Summary", "Amounts", "SUM(", "example.com"]) expect([secret, all.includes(secret)]).toEqual([secret, false]);
    const src = await (await openSource(made))(made.sheets[0]);
    const cell = (r: number, c: number) => src.look(src.rows[r].cells[c].s);
    expect(cell(0, 0).fill).toContain('rgb="FF');
    expect(cell(0, 0).font).toContain("<b/>");
    expect(cell(2, 2).fill).toContain('rgb="FF');
    expect(cell(1, 1).fmt).toBe("dd/mm/yyyy");
    const east = await readExcel(files[1].bytes, "e.xlsx");
    expect(east.sheets[0].rows.map((r) => shown(r.cells[2]))).toEqual(["East", "East"]);
    expect(shown(east.sheets[0].rows[1].cells[8])).toBe("#N/A");
  });

  it("puts the groups on sheets of one file, and keeps a table a table", async () => {
    const book = await open("orders.xlsx");
    const s = book.sheets[2];
    const { groups } = groupRows(s, { ...plan, how: "rows", size: 2 });
    const [f] = await makeSplit(book, s, groups, outNames(book.name, groups, "both", true), true);
    keep("split tabs.xlsx", f.bytes);
    expect(f.name).toBe("orders-split.xlsx");
    expect((await readExcel(f.bytes, "x.xlsx")).sheets.map((x) => [x.name, x.rows.length])).toEqual([["Part 1", 2], ["Part 2", 2]]);
    expect((await parts(f.bytes)).filter((p) => p.includes("table"))).toHaveLength(3);
  });

  it("splits a file that counts days from 1904", async () => {
    const book = await open("south.xlsx");
    const s = book.sheets[0];
    expect(s.head.r).toBe(3);
    const { groups } = groupRows(s, { ...plan, how: "date" });
    expect(groups.map((g) => g.name)).toEqual(["January 2026"]);
    const [f] = await makeSplit(book, s, groups, ["jan.xlsx"], false);
    keep("split 1904.xlsx", f.bytes);
    expect(look((await readExcel(f.bytes, "x.xlsx")).sheets[0])[1]).toEqual(["S-200", "8 Jan 2026", "Shop 0", "2", "0"]);
  });

  it("counts formulas with no stored result", async () => {
    const zip = new JSZip();
    zip.file("xl/workbook.xml", '<workbook xmlns:r="r"><sheets><sheet name="A" r:id="r1"/></sheets></workbook>');
    zip.file("xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="r1" Type="x/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
    zip.file("xl/worksheets/sheet1.xml", '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c><c r="B1" t="inlineStr"><is><t>Sum</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>x</t></is></c><c r="B2"><f>1+1</f></c></row></sheetData></worksheet>');
    expect(bareCells((await readExcel(await zip.generateAsync({ type: "uint8array" }), "a.xlsx")).sheets[0])).toBe(1);
  });
});
