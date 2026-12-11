import { PDFDocument, PDFName, PDFNumber, PDFRawStream, PageSizes } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { compressPdf, findImages, unpredict } from "./compress";
import { mergePdfs } from "./merge";
import { openPdf, PdfOpenError } from "./open";

async function pdf(sizes: [number, number][]) {
  const doc = await PDFDocument.create();
  for (const s of sizes) doc.addPage(s).drawText("Hello", { x: 50, y: 50 });
  return doc.save();
}

/** A PDF with pictures of several kinds, drawn as raw streams. */
async function withImages() {
  const doc = await PDFDocument.create();
  const ctx = doc.context;
  const big = new Uint8Array(40_000).fill(7);
  const img = (dict: Record<string, unknown>, bytes = big) => ctx.register(ctx.stream(bytes, { Type: "XObject", Subtype: "Image", BitsPerComponent: 8, ...dict }));
  const mask = img({ Width: 400, Height: 300, ColorSpace: "DeviceGray", Filter: "FlateDecode" });
  const refs = {
    photo: img({ Width: 2000, Height: 1500, ColorSpace: "DeviceRGB", Filter: "DCTDecode", SMask: mask }),
    scan: img({ Width: 1000, Height: 1400, ColorSpace: "DeviceGray", Filter: "FlateDecode", DecodeParms: { Predictor: 15, Colors: 1, Columns: 1000, BitsPerComponent: 8 } }),
    cmyk: img({ Width: 800, Height: 600, ColorSpace: "DeviceCMYK", Filter: "DCTDecode" }),
    tiny: img({ Width: 32, Height: 32, ColorSpace: "DeviceRGB", Filter: "DCTDecode" }, new Uint8Array(500)),
    inverted: img({ Width: 800, Height: 600, ColorSpace: "DeviceRGB", Filter: "DCTDecode", Decode: [1, 0, 1, 0, 1, 0] }),
    mask,
  };
  doc.addPage(PageSizes.A4).drawText("Keep me", { x: 50, y: 50 });
  return { doc, refs };
}

describe("PDF tools", () => {
  it("merges PDFs in order and keeps each page's size", async () => {
    const out = await mergePdfs([await pdf([PageSizes.A4, PageSizes.A4]), await pdf([PageSizes.Letter])]);
    const doc = await PDFDocument.load(out, { updateMetadata: false });
    expect(doc.getPageCount()).toBe(3);
    expect(doc.getPages().map((p) => Math.round(p.getWidth()))).toEqual([595, 595, 612]);
    expect(doc.getProducer()).toBe("PurpleTab");
  });

  it("explains a file that isn't a PDF", async () => {
    await expect(openPdf(new TextEncoder().encode("not a pdf"))).rejects.toBeInstanceOf(PdfOpenError);
  });

  it("undoes PNG row filters", () => {
    // 2 × 3 grey: Sub, Up, then Paeth rows.
    const data = new Uint8Array([1, 10, 5, 2, 1, 1, 4, 0, 0]);
    expect([...unpredict(data, 2, 3, 1)]).toEqual([10, 15, 11, 16, 11, 16]);
  });

  it("finds only pictures that are safe to shrink", async () => {
    const { doc, refs } = await withImages();
    const found = await findImages(doc);
    expect(found.map((f) => f.ref.toString()).sort()).toEqual([refs.photo.toString(), refs.scan.toString()].sort());
    const scan = found.find((f) => f.ref === refs.scan)!;
    expect(scan).toMatchObject({ kind: "flate", predictor: 15, colors: 1, width: 1000 });
  });

  it("swaps in smaller pictures and leaves the rest alone", async () => {
    const { doc, refs } = await withImages();
    const input = await doc.save();
    const small = new Uint8Array(1000).fill(1);
    const r = await compressPdf(input, "balanced", { recode: async (img) => (img.kind === "jpeg" ? { bytes: small, width: 1800, height: 1350 } : null) });
    expect(r).toMatchObject({ images: 2, shrunk: 1 });
    expect(r.bytes.length).toBeLessThan(input.length);

    const out = await PDFDocument.load(r.bytes);
    const photo = out.context.lookup(refs.photo) as PDFRawStream;
    expect(photo.contents.length).toBe(1000);
    expect((photo.dict.get(PDFName.of("Width")) as PDFNumber).asNumber()).toBe(1800);
    expect(photo.dict.get(PDFName.of("SMask"))).toBe(refs.mask);
    const scan = out.context.lookup(refs.scan) as PDFRawStream;
    expect(scan.dict.get(PDFName.of("Filter"))).toBe(PDFName.of("FlateDecode"));
    expect(scan.contents.length).toBe(40_000);
  });
});
