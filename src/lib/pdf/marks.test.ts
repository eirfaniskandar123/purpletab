import { inflateSync } from "node:zlib";
import { degrees, PDFArray, PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { addPageNumbers, addWatermark, FontError, numberText, type PageFrame, toPage } from "./marks";

const frame = (rotate: PageFrame["rotate"]): PageFrame => ({ x: 100, y: 50, w: 400, h: 600, rotate });

/** Where text was placed on each page: the x, y of every Tm operator in the last content stream. */
async function textSpots(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((p) => {
    const contents = p.node.lookup(PDFName.of("Contents"));
    const streams = contents instanceof PDFArray ? contents.asArray().map((r) => doc.context.lookup(r)) : [contents];
    const last = streams.at(-1) as PDFRawStream | undefined;
    if (!last) return [];
    const text = inflateSync(Buffer.from(last.contents)).toString("latin1");
    return [...text.matchAll(/(-?[\d.]+) (-?[\d.]+) Tm/g)].map((m) => [Number(m[1]), Number(m[2])]);
  });
}

async function pdf(rotate: number) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([700, 900]);
  page.setCropBox(100, 50, 400, 600);
  page.setRotation(degrees(rotate));
  doc.addPage([595, 842]);
  return doc.save();
}

describe("placing marks on the page as you see it", () => {
  it("maps the seen bottom-left corner for every rotation", () => {
    expect(toPage(frame(0), 0, 0)).toEqual({ x: 100, y: 50 });
    expect(toPage(frame(90), 0, 0)).toEqual({ x: 500, y: 50 });
    expect(toPage(frame(180), 0, 0)).toEqual({ x: 500, y: 650 });
    expect(toPage(frame(270), 0, 0)).toEqual({ x: 100, y: 650 });
  });

  it("maps the seen top-right corner for a turned page", () => {
    // Turned 90°: you see it 600 wide and 400 tall.
    expect(toPage(frame(90), 600, 400)).toEqual({ x: 100, y: 650 });
  });

  it("puts page numbers inside the crop box of turned pages", async () => {
    for (const r of [0, 90, 180, 270]) {
      const out = await addPageNumbers(await pdf(r), { position: "bottom-right", format: "n", start: 1, skipFirst: false, size: 12, color: [0, 0, 0] });
      const [spot] = (await textSpots(out))[0];
      expect(spot[0], `x at ${r}°`).toBeGreaterThan(100);
      expect(spot[0], `x at ${r}°`).toBeLessThan(500);
      expect(spot[1], `y at ${r}°`).toBeGreaterThan(50);
      expect(spot[1], `y at ${r}°`).toBeLessThan(650);
    }
  });

  it("writes numbers in each format", () => {
    expect([numberText("n", 3, 9), numberText("page-n", 3, 9), numberText("page-n-of", 3, 9), numberText("n-of", 3, 9)]).toEqual(["3", "Page 3", "Page 3 of 9", "3 / 9"]);
  });

  it("can leave the cover without a number", async () => {
    const out = await addPageNumbers(await pdf(0), { position: "bottom-center", format: "n", start: 1, skipFirst: true, size: 12, color: [0, 0, 0] });
    const spots = await textSpots(out);
    expect(spots[0]).toEqual([]);
    expect(spots[1]).toHaveLength(1);
  });

  it("watermarks every page and explains letters the font can't show", async () => {
    const out = await addWatermark(await pdf(90), { text: "DRAFT", layout: "tiled", scale: 0.6, opacity: 0.2, color: [1, 0, 0] });
    expect((await textSpots(out)).every((s) => s.length > 1)).toBe(true);
    await expect(addWatermark(await pdf(0), { text: "草稿", layout: "diagonal", scale: 0.6, opacity: 0.2, color: [1, 0, 0] })).rejects.toBeInstanceOf(FontError);
  });
});
