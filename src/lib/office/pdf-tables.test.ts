import fs from "node:fs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { readBook, shown } from "@/lib/match/table";
import { sheetNames } from "./out";
import { copyTables, doubts, findTables, joinPieces, kindsOf, linesFrom, type Piece, readRuling, readWords, recut, type Ruling, scanWords, styleOf, tablesFile, type Word, withFixes } from "./pdf-tables";

const root = process.cwd().replace(/\\/g, "/");
async function open(file: string) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(`${root}/public/samples/${file}`)), verbosity: 0, standardFontDataUrl: `${root}/node_modules/pdfjs-dist/standard_fonts/` }).promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const words = await readWords(page);
    pages.push({ words, tables: findTables(linesFrom(words), await readRuling(page, pdfjs.OPS as unknown as Record<string, number>)) });
  }
  return pages;
}
const NONE: Ruling = { H: [], V: [] };
/** Words on a grid: each row's cells start at these places. */
const grid = (rows: string[][], xs: number[], y0 = 100, step = 16): Word[] => rows.flatMap((r, i) => r.flatMap((s, c) => (s ? [{ s, x: xs[c], y: y0 + i * step, w: s.length * 5, h: 10 }] : [])));
const cells = (r: { cells: string[] }[]) => r.map((x) => x.cells);
const piece = (id: string, page: number, name: string, rows: string[][], x: number[], first = true, last = true): Piece => ({ id, page, name, x, first, last, rows: rows.map((c, i) => ({ cells: c, sure: c.map(() => 1), top: i, bottom: i + 1 })) });

describe("finding tables", () => {
  it("finds the sample's three tables, with wrapped lines in one cell", async () => {
    const [one, two] = await open("price-list.pdf");
    expect(one.tables).toHaveLength(1);
    expect(one.tables[0]).toMatchObject({ weak: false, name: "Office supplies price list" });
    const rows = cells(one.tables[0].rows);
    expect(rows[0]).toEqual(["Code", "Item", "Sold as", "Price (RM)", "In stock"]);
    expect(rows).toHaveLength(12);
    expect(rows[3]).toEqual(["00532", "Ballpoint pens, blue, medium point, with rubber grip", "Box of 50", "18.00", "112"]);
    // Without the first line, a wrapped line stays in its row.
    const [t] = one.tables;
    const wide = cells(recut(t, [t.x[0], ...t.x.slice(2)]));
    expect(wide).toHaveLength(12);
    expect(wide[3][0]).toBe("00532 Ballpoint pens, blue, medium point, with rubber grip");
    expect(two.tables.map((t) => t.how).sort()).toEqual(["lines", "space"]);
    expect(two.tables.every((t) => !t.weak)).toBe(true);
  }, 30_000);

  it("has no words to read on a scan", async () => {
    const [page] = await open("price-list-scan.pdf");
    expect(page.words).toEqual([]);
  }, 30_000);

  it("leaves ordinary paragraphs alone", () => {
    const words = Array.from({ length: 12 }, (_, i) => ({ s: "The quick brown fox jumps over the lazy dog and runs away again", x: 70, y: 100 + i * 14, w: 400, h: 11 }));
    expect(findTables(linesFrom(words), NONE)).toEqual([]);
  });

  it("uses the heading's column lines for rows drawn without any", () => {
    const words = grid([["Country", "Local", "Total"], ["Austria", "92.9", "5,821"], ["Belgium", "0", "5,906"]], [55, 155, 255], 112, 20);
    const H = [98, 118, 138, 158].map((y) => ({ y, a: 50, b: 350 }));
    const V = [50, 350].map((x) => ({ x, a: 98, b: 158 })).concat([150, 250].map((x) => ({ x, a: 98, b: 118 })));
    expect(cells(findTables(linesFrom(words), { H, V })[0].rows)).toEqual([["Country", "Local", "Total"], ["Austria", "92.9", "5,821"], ["Belgium", "0", "5,906"]]);
  });

  it("cuts the words again when a line is moved, added or removed", () => {
    const [t] = findTables(linesFrom(grid([["Code", "Item", "Price"], ["A1", "Pens", "3.20"], ["A2", "Glue", "4.10"], ["A3", "Tape", "2.90"]], [50, 150, 250])), NONE);
    expect(t.x).toHaveLength(4);
    expect(recut(t, t.x)).toBe(t.rows);
    expect(cells(recut(t, [t.x[0], t.x[1], t.x[3]]))[1]).toEqual(["A1", "Pens 3.20"]);
    expect(cells(recut(t, [t.x[0], t.x[1], 200, t.x[2] + 5, t.x[3]]))[1]).toEqual(["A1", "Pens", "", "3.20"]);
    expect(cells(recut(t, [t.x[0], 240, t.x[2] + 5, t.x[3]]))[1]).toEqual(["A1 Pens", "", "3.20"]);
  });

  it("keeps the parts of one number together in a ruled table when a line moves a little", () => {
    const words = grid([["Item", "Total"], ["Toner", ""], ["Pens", "18.00"]], [55, 155], 112, 20);
    // Some PDFs write one number in two touching parts.
    words.push({ s: "1,2", x: 155, y: 132, w: 15, h: 10 }, { s: "15.00", x: 170, y: 132, w: 25, h: 10 });
    const H = [98, 118, 138, 158].map((y) => ({ y, a: 50, b: 250 }));
    const V = [50, 150, 250].map((x) => ({ x, a: 98, b: 158 }));
    const [t] = findTables(linesFrom(words), { H, V });
    const want = [["Item", "Total"], ["Toner", "1,215.00"], ["Pens", "18.00"]];
    expect(cells(t.rows)).toEqual(want);
    expect(cells(recut(t, [50, 151, 250]))).toEqual(want);
    expect(cells(recut(t, [50, 100, 151, 250]))[1]).toEqual(["Toner", "", "1,215.00"]);
  });

  it("straightens the words of a tilted scan", () => {
    const t = 0.03;
    const word = (text: string, x: number, y: number) => ({ text, sure: 0.99, x: (x * Math.cos(t) - y * Math.sin(t)) * 2, y: (x * Math.sin(t) + y * Math.cos(t)) * 2, w: 80, h: 20, t });
    const { words, tilt } = scanWords([word("Code", 100, 100), word("Price", 500, 100), word("A1", 100, 130), word("9.60", 500, 130)], 2);
    expect(tilt).toBeCloseTo(t);
    const lines = linesFrom(words);
    expect(lines.map((l) => l.i.map((w) => w.s))).toEqual([["Code", "Price"], ["A1", "9.60"]]);
    expect(lines[0].i[0].x).toBeCloseTo(80);
  });
});

describe("from tables to a sheet", () => {
  const head = ["Code", "Item", "Price"];
  const X = [50, 100, 200, 300];
  const a = piece("1-0", 1, "Prices", [head, ["00417", "Paper", "13.90"], ["00418", "Card", "1,215.00"]], X);
  const b = piece("2-0", 2, "", [head, ["00532", "Pens", "18.00"]], X, true, false);
  const c = piece("2-1", 2, "Delivery", [["Area", "Days"], ["Johor", "2"]], [50, 100, 200], false, true);

  it("joins a table over two pages and drops the repeated headings", () => {
    const l = joinPieces([a, b, c], true);
    expect(l.map((t) => [t.name, t.rows.length, t.pages])).toEqual([["Prices", 4, [1, 2]], ["Delivery", 2, [2]]]);
    expect(l[0].rows[3]).toMatchObject({ cells: ["00532", "Pens", "18.00"], from: "2-0", at: 1 });
    expect(joinPieces([a, b, c], false)).toHaveLength(3);
    // Different columns, or something else in between, keeps them apart.
    expect(joinPieces([a, { ...b, x: [50, 100, 300] }], true)).toHaveLength(2);
    expect(joinPieces([a, { ...b, first: false }], true)).toHaveLength(2);
  });

  it("keeps a different table on the next page apart, by its headings", () => {
    const other = piece("2-0", 2, "Staff", [["No", "Name", "Phone"], ["1", "Mei", "5550117"]], X);
    expect(joinPieces([a, other], true)).toHaveLength(2);
    // The same table without its headings again.
    expect(joinPieces([a, piece("2-0", 2, "", [["00533", "Pens", "18.00"]], X)], true)[0].rows).toHaveLength(4);
  });

  it("knows numbers from codes, and commas for decimals", () => {
    const rows = [head, ["00417", "Paper", "13.90"], ["00418", "Card", "n/a"]].map((x) => ({ cells: x }));
    expect(kindsOf(rows, true)).toEqual(["Text", "Text", "Mixed"]);
    expect(kindsOf(rows, false)).toEqual(["Text", "Text", "Text"]);
    expect(styleOf([{ cells: ["1.215,00"] }, { cells: ["3,50"] }])).toBe("eu");
  });

  it("writes numbers as numbers and codes as text", async () => {
    const tables = joinPieces([a, b, c], true);
    const bytes = await tablesFile(tables, ["Prices", "Delivery"], { numbers: true, one: false });
    if (process.env.OFFICE_OUT) fs.writeFileSync(`${process.env.OFFICE_OUT}/pdf sheets.xlsx`, bytes);
    const book = await readBook(new File([bytes as BlobPart], "a.xlsx"));
    expect(book.sheets.map((s) => s.name)).toEqual(["Prices", "Delivery"]);
    expect(book.sheets[0].rows.map((r) => r.cells.map(shown))).toEqual([["00417", "Paper", "13.90"], ["00418", "Card", "1,215.00"], ["00532", "Pens", "18.00"]]);
    expect(book.sheets[0].rows[1].cells[2]?.n).toBe(1215);
    expect(book.sheets[0].rows[0].cells[0]?.n ?? null).toBeNull();
    const xml = await (await JSZip.loadAsync(bytes)).file("xl/worksheets/sheet1.xml")!.async("string");
    expect(xml).toContain('state="frozen"');
    const one = await tablesFile(tables, ["Tables"], { numbers: true, one: true });
    if (process.env.OFFICE_OUT) fs.writeFileSync(`${process.env.OFFICE_OUT}/pdf one.xlsx`, one);
    const all = (await readBook(new File([one as BlobPart], "b.xlsx"))).sheets;
    expect(all).toHaveLength(1);
    expect(all[0].all.find((r) => r.r === 6)!.cells.map(shown).slice(0, 2)).toEqual(["Area", "Days"]);
  });

  it("leaves out characters that Excel's files can't hold", async () => {
    const odd = piece("1-0", 1, "Pri\u0001ce\ufffe \ud800 & <b>", [["A\u0001", "B\ufffe"], ["\ud800x", "a & <b>"]], [0, 10, 20]);
    const bytes = await tablesFile(joinPieces([odd], true), sheetNames([odd.name]), { numbers: true, one: false });
    if (process.env.OFFICE_OUT) fs.writeFileSync(`${process.env.OFFICE_OUT}/pdf odd.xlsx`, bytes);
    const zip = await JSZip.loadAsync(bytes);
    for (const f of Object.values(zip.files).filter((x) => /\.(xml|rels)$/.test(x.name))) {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await f.async("uint8array"));
      expect(text).not.toMatch(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/);
    }
  });

  it("copies codes as text", () => {
    const { text, html } = copyTables(joinPieces([a, b], true), true);
    expect(text.split("\r\n")[1]).toBe("00417\tPaper\t13.90");
    expect(html).toContain(`mso-number-format:"\\@"'>00417`);
    expect(html).toContain("<td>1,215.00");
  });
});

describe("checking a scan", () => {
  const rows = [
    ["Code", "Item", "Note"],
    ["1", "Pens", ""],
    ["2", "", ""],
    ["3", "Tape", "new"],
    ["4", "Glue", ""],
  ].map((c, i) => ({ cells: c, sure: c.map((_, k) => (i === 3 && k === 0 ? 0.5 : 1)), top: 0, bottom: 0 }));

  it("marks unsure words, and gaps only in columns that are mostly full", () => {
    expect(doubts(rows, 0.8)).toEqual([[], [], [1], [0], []]);
  });
  it("uses a fix only while the cell is the same", () => {
    expect(withFixes(rows, { "2,1": { was: "", now: " Clips " }, "3,1": { was: "Rope", now: "x" } }).map((r) => r.cells[1])).toEqual(["Item", "Pens", "Clips", "Tape", "Glue"]);
  });
});
