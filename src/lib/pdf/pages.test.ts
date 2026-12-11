import { degrees, PDFDocument, PageSizes } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { describePages, everyN, extractParts, normAngle, organisePages, parseRanges } from "./pages";

async function pdf(n: number, rotate = 0) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < n; i++) {
    const p = doc.addPage([PageSizes.A4[0] + i, PageSizes.A4[1]]); // widths tell the pages apart
    if (rotate) p.setRotation(degrees(rotate));
  }
  return doc.save();
}
const widths = (d: PDFDocument) => d.getPages().map((p) => Math.round(p.getWidth()) - 595);

describe("page ranges", () => {
  it("reads pages, ranges and open ends", () => {
    expect(parseRanges("1-3, 5, 8-", 10)).toEqual({ parts: [[1, 2, 3], [5], [8, 9, 10]] });
    expect(parseRanges(" -2 ; 4 to 5", 6)).toEqual({ parts: [[1, 2], [4, 5]] });
  });

  it("reads a backwards range in order", () => {
    expect(parseRanges("5-3", 6)).toEqual({ parts: [[3, 4, 5]] });
  });

  it("explains bad input", () => {
    expect(parseRanges("", 5)).toHaveProperty("error");
    expect(parseRanges("abc", 5)).toEqual({ error: '"abc" isn\'t a page or a range' });
    expect(parseRanges("0", 5)).toEqual({ error: "Pages start at 1" });
    expect(parseRanges("2-9", 5)).toEqual({ error: 'This PDF has 5 pages, so "2-9" is too far' });
  });

  it("groups every few pages and describes page lists", () => {
    expect(everyN(5, 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(everyN(3, 1)).toEqual([[1], [2], [3]]);
    expect(describePages([1, 2, 3, 5, 7, 8])).toBe("1-3, 5, 7-8");
  });
});

describe("splitting and organising", () => {
  it("makes one PDF per part", async () => {
    const outs = await extractParts(await pdf(5), [[1, 2], [5]]);
    const docs = await Promise.all(outs.map((o) => PDFDocument.load(o)));
    expect(docs.map(widths)).toEqual([[0, 1], [4]]);
  });

  it("reorders, drops and turns pages, adding to their own rotation", async () => {
    const out = await PDFDocument.load(
      await organisePages(await pdf(3, 90), [
        { from: 2, turn: 0 },
        { from: 0, turn: 90 },
        { from: 1, turn: -90 },
      ]),
    );
    expect(widths(out)).toEqual([2, 0, 1]);
    expect(out.getPages().map((p) => p.getRotation().angle)).toEqual([90, 180, 0]);
  });

  it("keeps angles between 0 and 270", () => {
    expect([normAngle(-90), normAngle(450), normAngle(360), normAngle(180)]).toEqual([270, 90, 0, 180]);
  });
});
