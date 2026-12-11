import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { concatTransformationMatrix, drawObject, PageSizes, PDFDict, PDFDocument, PDFName, popGraphicsState, pushGraphicsState } from "pdf-lib";
import { watchErrors } from "./helpers";

async function textPdf(name: string, sizes: [number, number][]) {
  const doc = await PDFDocument.create();
  sizes.forEach((s, i) => doc.addPage(s).drawText(`${name} page ${i + 1}`, { x: 50, y: 700 }));
  return { name, mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}

/** A PDF with one big noisy photo stored as raw pixels, plus a line of text. */
async function photoPdf() {
  const doc = await PDFDocument.create();
  const w = 1600;
  const h = 1200;
  const px = new Uint8Array(w * h * 3);
  let seed = 7;
  for (let i = 0; i < px.length; i++) {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    px[i] = (seed >> 16) & 255;
  }
  const ref = doc.context.register(doc.context.flateStream(px, { Type: "XObject", Subtype: "Image", Width: w, Height: h, ColorSpace: "DeviceRGB", BitsPerComponent: 8 }));
  const page = doc.addPage(PageSizes.A4);
  page.node.newXObject("Photo", ref);
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(400, 0, 0, 300, 50, 400), drawObject(PDFName.of("Photo")), popGraphicsState());
  page.drawText("Searchable text", { x: 50, y: 200 });
  return { name: "photo.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}

test("Merge PDF: files join in the order you set", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/merge-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([await textPdf("a.pdf", [PageSizes.A4, PageSizes.A4]), await textPdf("b.pdf", [PageSizes.Letter])]);
  await expect(page.getByText("3 pages in total")).toBeVisible();
  await expect(page.getByLabel("Files").locator("img")).toHaveCount(2, { timeout: 20_000 });
  await page.getByRole("button", { name: "Move b.pdf earlier" }).click();
  await page.getByRole("button", { name: "Merge PDFs" }).click();
  await expect(page.getByRole("heading", { name: "Done. Your PDF is ready." })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("merged.pdf");
  const doc = await PDFDocument.load(readFileSync(await dl.path()));
  expect(doc.getPages().map((p) => Math.round(p.getWidth()))).toEqual([612, 595, 595]);
  expect(errors).toEqual([]);
});

test("Merge PDF: a file that isn't a PDF is skipped with a reason", async ({ page }) => {
  await page.goto("/merge-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([{ name: "broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("not really a pdf") }]);
  await expect(page.getByText("broken.pdf: it doesn't open as a PDF")).toBeVisible();
});

test("Compress PDF: pictures shrink and the text stays", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/compress-pdf");
  const input = await photoPdf();
  await page.locator('input[type="file"]').first().setInputFiles([input]);
  await page.getByRole("radio", { name: "Smallest" }).or(page.getByRole("button", { name: "Smallest" })).first().click();
  await page.getByRole("button", { name: "Compress PDF" }).click();
  await expect(page.getByRole("heading", { name: /^Done\. \d+% smaller\.$/ })).toBeVisible({ timeout: 60_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("photo-compressed.pdf");
  const out = readFileSync(await dl.path());
  expect(out.length).toBeLessThan(input.buffer.length / 2);
  const doc = await PDFDocument.load(out);
  expect(doc.getPageCount()).toBe(1);
  expect(out.toString("latin1")).toContain("/DCTDecode");
  expect(errors).toEqual([]);
});

test("PDF to JPG: pick pages and download them as a ZIP", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/pdf-to-jpg");
  await page.locator('input[type="file"]').first().setInputFiles([await textPdf("notes.pdf", [PageSizes.A4, PageSizes.A4, PageSizes.A4])]);
  await expect(page.getByText("3 of 3 pages picked")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel("Pages").locator("img")).toHaveCount(3, { timeout: 20_000 });
  await page.getByRole("button", { name: "Page 2", exact: true }).click();
  await expect(page.getByText("2 of 3 pages picked")).toBeVisible();
  await page.getByRole("button", { name: "Convert 2 pages" }).click();
  await expect(page.getByRole("heading", { name: "Done. Your images are ready." })).toBeVisible({ timeout: 60_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download ZIP" }).click()]);
  expect(dl.suggestedFilename()).toBe("notes-jpg.zip");
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(readFileSync(await dl.path()));
  expect(Object.keys(zip.files).sort()).toEqual(["notes-page-1.jpg", "notes-page-3.jpg"]);
  const first = await zip.file("notes-page-1.jpg")!.async("uint8array");
  expect([first[0], first[1]]).toEqual([0xff, 0xd8]);
  expect(errors).toEqual([]);
});

test("PDF section: has its own page and a navbar item", async ({ page }) => {
  await page.goto("/pdf-tools");
  await expect(page.getByRole("heading", { level: 1, name: "PDF tools" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "PDF", exact: true })).toBeVisible();
  const side = page.getByRole("complementary", { name: "PDF tools" });
  await side.getByRole("link", { name: "Merge PDF" }).click();
  await expect(page).toHaveURL(/\/merge-pdf$/);
});

/** Pages that differ in width by 1 point each, so their order can be read back. */
async function numberedPdf(name: string, n: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < n; i++) doc.addPage([595 + i, 842]).drawText(`Page ${i + 1}`, { x: 50, y: 700, size: 30 });
  return { name, mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}
const order = (d: PDFDocument) => d.getPages().map((p) => Math.round(p.getWidth()) - 594);

test("Split PDF: typed ranges become separate files in a ZIP", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/split-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([await numberedPdf("book.pdf", 6)]);
  await page.getByLabel("Page ranges").fill("1-2, 9");
  await expect(page.getByText('This PDF has 6 pages, so "9" is too far')).toBeVisible();
  await expect(page.getByRole("button", { name: "Split PDF" })).toBeDisabled();
  await page.getByLabel("Page ranges").fill("1-2, 5-");
  await expect(page.getByText("2 files")).toBeVisible();
  await page.getByRole("button", { name: "Split PDF" }).click();
  await expect(page.getByRole("heading", { name: "Done. 2 PDFs are ready." })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download ZIP" }).click()]);
  expect(dl.suggestedFilename()).toBe("book-split.zip");
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(readFileSync(await dl.path()));
  expect(Object.keys(zip.files).sort()).toEqual(["book-pages-1-2.pdf", "book-pages-5-6.pdf"]);
  const second = await PDFDocument.load(await zip.file("book-pages-5-6.pdf")!.async("uint8array"));
  expect(order(second)).toEqual([5, 6]);
  expect(errors).toEqual([]);
});

test("Organise pages: move, turn and delete, then save", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/organize-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([await numberedPdf("scan.pdf", 4)]);
  await expect(page.getByText("4 of 4 pages")).toBeVisible();
  await page.getByRole("button", { name: "Move page 3 earlier" }).click();
  await page.getByRole("button", { name: "Turn page 1 right" }).click();
  await page.getByRole("button", { name: "Delete page 4" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Delete page 4" }).click();
  await expect(page.getByText("3 of 4 pages")).toBeVisible();
  await page.getByRole("button", { name: "Save PDF" }).click();
  await expect(page.getByRole("heading", { name: "Done. Your PDF is ready." })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("scan-organised.pdf");
  const doc = await PDFDocument.load(readFileSync(await dl.path()));
  expect(order(doc)).toEqual([1, 3, 2]);
  expect(doc.getPages().map((p) => p.getRotation().angle)).toEqual([90, 0, 0]);
  expect(errors).toEqual([]);
});

/** The text on each page, read back with PDF.js. */
async function pageTexts(bytes: Uint8Array) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    out.push(c.items.map((it) => ("str" in it ? it.str : "")).join(" "));
  }
  return out;
}

test("Add page numbers: Page n of N from page 2, with a live preview", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/add-page-numbers");
  await page.locator('input[type="file"]').first().setInputFiles([await numberedPdf("thesis.pdf", 4)]);
  await expect(page.getByRole("img", { name: "The page with its number" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Top right" }).click();
  await page.getByLabel("Leave out the first page").click();
  await page.getByRole("combobox", { name: "Format" }).click();
  await page.getByRole("option", { name: "Page 1 of 3" }).click();
  await expect(page.getByText("Preview of page 2")).toBeVisible();
  await page.getByRole("button", { name: "Add page numbers" }).click();
  await expect(page.getByRole("heading", { name: "Done. Your pages are numbered." })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("thesis-numbered.pdf");
  const texts = await pageTexts(readFileSync(await dl.path()));
  expect(texts[0]).not.toContain(" of 3");
  expect(texts[1]).toContain("Page 1 of 3");
  expect(texts[3]).toContain("Page 3 of 3");
  expect(errors).toEqual([]);
});

test("Watermark PDF: text on every page, and a clear message for other scripts", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/watermark-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([await numberedPdf("offer.pdf", 2)]);
  await expect(page.getByRole("img", { name: "The first page with the watermark" })).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Watermark text").fill("草稿");
  await expect(page.getByText("Some letters can't be shown with the PDF font yet.")).toBeVisible();
  await page.getByLabel("Watermark text").fill("DRAFT COPY");
  await page.getByRole("button", { name: "Repeated" }).click();
  await page.getByRole("button", { name: "Add watermark" }).click();
  await expect(page.getByRole("heading", { name: "Done. Your watermark is on every page." })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("offer-watermarked.pdf");
  const texts = await pageTexts(readFileSync(await dl.path()));
  expect(texts).toHaveLength(2);
  for (const t of texts) expect(t).toContain("DRAFT COPY");
  expect(errors).toEqual([]);
});

test("Protect & unlock PDF: lock with a password, then unlock the same file", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/protect-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([await numberedPdf("payslip.pdf", 2)]);
  await expect(page.getByText("This PDF has no password.")).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("New password").fill("abc");
  await expect(page.getByText("Use at least 6 characters.")).toBeVisible();
  await page.getByLabel("New password").fill("tea-time-42");
  await page.getByLabel("Type it again").fill("tea-time-42");
  await page.getByRole("button", { name: "Protect PDF" }).click();
  await expect(page.getByRole("heading", { name: "Done. Your PDF is locked." })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("payslip-protected.pdf");
  const locked = readFileSync(await dl.path());
  await expect(PDFDocument.load(locked)).rejects.toThrow();

  await page.getByRole("button", { name: "Start over" }).click();
  await page.locator('input[type="file"]').first().setInputFiles([{ name: "payslip-protected.pdf", mimeType: "application/pdf", buffer: locked }]);
  await expect(page.getByText("This PDF is locked.")).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Password", { exact: true }).fill("wrong");
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(page.getByText("That password doesn't open this PDF.")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("tea-time-42");
  await page.getByRole("button", { name: "Unlock PDF" }).click();
  await expect(page.getByRole("heading", { name: "Done. Your PDF is unlocked." })).toBeVisible({ timeout: 30_000 });
  const [dl2] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl2.suggestedFilename()).toBe("payslip-protected-unlocked.pdf");
  expect((await PDFDocument.load(readFileSync(await dl2.path()))).getPageCount()).toBe(2);
  expect(errors).toEqual([]);
});

/** Names of the images drawn on each page. */
function imagesOn(doc: PDFDocument) {
  return doc.getPages().map((p) => {
    const xo = p.node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
    return xo ? xo.keys().map((k) => k.asString()) : [];
  });
}

test("Sign PDF: draw a signature and place it on page 2", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/sign-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([await numberedPdf("form.pdf", 2)]);
  await expect(page.getByRole("img", { name: "Page 1" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Sign page 1" })).toBeDisabled();
  const pad = page.getByRole("img", { name: /Signature pad/ });
  const b = (await pad.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.15, b.y + b.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + b.width * (0.15 + i * 0.05), b.y + b.height * (0.6 - Math.sin(i) * 0.25));
  await page.mouse.up();
  const sig = page.getByRole("button", { name: /^Signature\. Drag to move it/ });
  await expect(sig).toBeVisible();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByRole("img", { name: "Page 2" })).toBeVisible({ timeout: 20_000 });
  await sig.focus();
  await page.keyboard.press("ArrowUp");
  await page.getByRole("button", { name: "Sign page 2" }).click();
  await expect(page.getByRole("heading", { name: "Done. Your PDF is signed." })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("form-signed.pdf");
  const doc = await PDFDocument.load(readFileSync(await dl.path()));
  const imgs = imagesOn(doc);
  expect(imgs[0]).toHaveLength(0);
  expect(imgs[1]).toHaveLength(1);
  expect(errors).toEqual([]);
});
