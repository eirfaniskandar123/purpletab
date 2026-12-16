import { fitRows } from "./draw";
import { FontBox, type PictureMeasure } from "./fonts";
import { type PagePlan, planSheet, type PrintOptions } from "./layout";
import { readCsv, readOds } from "./other";
import type { Font, Sheet, Workbook } from "./types";
import { readXlsx, SheetError } from "./xlsx";

/** Biggest spreadsheet the tool opens. */
export const MAX_SHEET_BYTES = 50 * 1024 * 1024;

export const isSheetFile = (name: string) => /\.(xlsx|xlsm|xltx|xltm|ods|csv|tsv)$/i.test(name);

/** Open a spreadsheet by its file name. */
export async function readBook(name: string, bytes: Uint8Array, locale?: string): Promise<Workbook> {
  const n = name.toLowerCase();
  if (/\.(csv|tsv|txt)$/.test(n)) return readCsv(bytes, name);
  if (n.endsWith(".ods")) return readOds(bytes, name);
  if (n.endsWith(".xlsb")) throw new SheetError("it’s a binary .xlsb workbook. Open it in Excel and save it as .xlsx first");
  if (n.endsWith(".numbers")) throw new SheetError("it’s a Numbers file. In Numbers, choose File › Export To › Excel first");
  return readXlsx(bytes, name, { locale });
}

/**
 * Row heights for every sheet, with rows the file gives no height grown to fit their wrapped text,
 * as Excel does when it opens the file. Downloads the fonts the text needs.
 */
export async function measureRows(book: Workbook, sheets: Sheet[], o: { fetchFont?: (url: string) => Promise<Uint8Array>; measurePicture?: PictureMeasure } = {}): Promise<Map<Sheet, (r: number) => number>> {
  const lib = await import("pdf-lib");
  const doc = await lib.PDFDocument.create();
  const hf = book.styles[0].font;
  function* texts(): Generator<[string, Font]> {
    for (const s of sheets) for (const row of s.rows.values()) for (const cell of row.values()) if (cell.text) yield [cell.text, book.styles[cell.s]?.font ?? hf];
  }
  const box = await FontBox.create(lib, doc, texts(), { fetcher: o.fetchFont, measurePicture: o.measurePicture });
  return new Map(sheets.map((s) => [s, fitRows(book, s, box)]));
}

/** Every page of the chosen sheets, in order. */
export function planBook(sheets: Sheet[], o: PrintOptions, rowHs: Map<Sheet, (r: number) => number>): PagePlan[] {
  return sheets.flatMap((s) => planSheet(s, o, rowHs.get(s) ?? s.rowH));
}
