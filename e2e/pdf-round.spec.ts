import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { readFileSync } from "node:fs";
import { PageSizes, PDFDocument, StandardFonts } from "pdf-lib";
import { watchErrors } from "./helpers";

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

/** A letter with a heading, a paragraph over three lines, and a page number on each page. */
async function letterPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const lines = [
    ["Dear Maria Santos,", "Thank you for your order. We will send the desk and the chair", "next week. Call 012-345 6789 or write to maria@example.com", "if anything changes."],
    ["Your invoice is below.", "Total due: RM 1,250.00"],
  ];
  lines.forEach((page, i) => {
    const p = doc.addPage(PageSizes.A4);
    p.drawText("Northwind Office Supplies", { x: 72, y: 780, size: 10, font });
    page.forEach((t, k) => p.drawText(t, { x: 72, y: 700 - k * 16, size: 12, font }));
    p.drawText(String(i + 1), { x: 290, y: 40, size: 10, font });
  });
  return { name: "letter.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}

test("PDF to text: paragraphs without headers or page numbers, and a .txt download", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/pdf-to-text");
  await page.locator('input[type="file"]').first().setInputFiles([await letterPdf()]);
  const box = page.getByLabel("Text from the PDF");
  await expect(box).toHaveValue(/Thank you for your order\. We will send the desk and the chair next week\./, { timeout: 30_000 });
  await expect(box).not.toHaveValue(/Northwind Office Supplies/);
  await page.getByRole("button", { name: "Keep the layout" }).click();
  await expect(box).toHaveValue(/the chair\n/);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download .txt" }).click()]);
  expect(dl.suggestedFilename()).toBe("letter.txt");
  expect(readFileSync(await dl.path(), "utf8")).toContain("Total due: RM 1,250.00");
  expect(errors).toEqual([]);
});

test("Crop & resize: a typed crop sets the crop box on every page", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/crop-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([await letterPdf()]);
  await expect(page.getByRole("img", { name: "Page 1" })).toBeVisible({ timeout: 30_000 });
  await page.locator("#crop-top").fill("20");
  await page.locator("#crop-top").press("Enter");
  await page.getByRole("button", { name: "Crop PDF" }).click();
  await expect(page.getByRole("heading", { name: /^Done\. Cropped 2 pages\.$/ })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("letter-cropped.pdf");
  const doc = await PDFDocument.load(readFileSync(await dl.path()));
  const crop = doc.getPage(0).getCropBox();
  expect(Math.round(crop.height)).toBe(Math.round(PageSizes.A4[1] - (20 * 72) / 25.4));
  expect(errors).toEqual([]);
});

test("Redact PDF: found emails and phone numbers are gone from the file", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/redact-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([await letterPdf()]);
  await page.getByRole("button", { name: "Emails" }).click();
  await page.getByRole("button", { name: "Phone numbers" }).click();
  await page.getByLabel("Text to find").fill("maria santos");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Remove maria@example\.com on page 1/ })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Redact PDF" }).click();
  await expect(page.getByRole("heading", { name: "Done. The marked parts are gone." })).toBeVisible({ timeout: 60_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download redacted PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("letter-redacted.pdf");
  const texts = await pageTexts(readFileSync(await dl.path()));
  expect(texts).toHaveLength(2);
  // Page 1 had marks, so it's a picture now. Page 2 had none and keeps its text.
  expect(texts[0]).not.toMatch(/maria|6789|Maria/);
  expect(texts[1]).toContain("Total due");
  expect(errors).toEqual([]);
});

/** A small workbook: a wide Sales sheet set to fit 1 page wide in landscape, and a Notes sheet. */
async function workbook() {
  const zip = new JSZip();
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const rel = (id: string, type: string, target: string) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`;
  zip.file("_rels/.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel("rId1", "officeDocument", "xl/workbook.xml")}</Relationships>`);
  zip.file("xl/workbook.xml", `<?xml version="1.0"?><workbook ${ns}><sheets><sheet name="Sales" sheetId="1" r:id="rId1"/><sheet name="Notes" sheetId="2" r:id="rId2"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel("rId1", "worksheet", "worksheets/sheet1.xml")}${rel("rId2", "worksheet", "worksheets/sheet2.xml")}</Relationships>`);
  const cols = Array.from({ length: 20 }, (_, c) => String.fromCharCode(65 + c));
  const rows = Array.from({ length: 30 }, (_, r) => `<row r="${r + 1}">${cols.map((L, c) => (r === 0 ? `<c r="${L}1" t="inlineStr"><is><t>Month ${c + 1}</t></is></c>` : `<c r="${L}${r + 1}"><v>${r * 100 + c}</v></c>`)).join("")}</row>`).join("");
  zip.file("xl/worksheets/sheet1.xml", `<?xml version="1.0"?><worksheet ${ns}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetData>${rows}</sheetData><pageSetup orientation="landscape" fitToHeight="0"/></worksheet>`);
  zip.file("xl/worksheets/sheet2.xml", `<?xml version="1.0"?><worksheet ${ns}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Checked by the finance team</t></is></c></row></sheetData></worksheet>`);
  return { name: "Budget 2027.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from(await zip.generateAsync({ type: "uint8array" })) };
}

test("Excel to PDF: follows the file's fit to page width, and prints chosen sheets", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/excel-to-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([await workbook()]);
  const summary = page.getByRole("region", { name: "Preview" }).locator("p[aria-live]");
  await expect(summary).toContainText("2 pages", { timeout: 30_000 });
  await expect(page.getByText("Sales: landscape, fit to 1 page wide")).toBeVisible();
  await expect(page.getByRole("img", { name: /Sales, page 1 of 1/ })).toBeVisible({ timeout: 30_000 });

  // At actual size in portrait the 20 columns no longer fit across one page.
  await page.getByRole("radio", { name: /Actual size/ }).click();
  await page.getByRole("button", { name: "Portrait" }).click();
  await expect(summary).toContainText(/[3-9] pages/);
  await page.getByRole("radio", { name: /As set in the file/ }).click();
  await page.getByRole("button", { name: "As in the file" }).first().click();

  await page.getByRole("button", { name: "Chosen sheets" }).click();
  await page.getByRole("button", { name: "Notes", pressed: true }).click();
  await expect(summary).toContainText("1 page");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("Budget 2027 - Sales.pdf");
  const bytes = readFileSync(await dl.path());
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPageCount()).toBe(1);
  expect(doc.getPage(0).getWidth()).toBeGreaterThan(doc.getPage(0).getHeight());
  const [text] = await pageTexts(bytes);
  expect(text).toContain("Month 20");
  expect(text).toContain("Page 1 of 1");
  await expect(page.getByRole("heading", { name: "Done. Your PDF is ready." })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Excel to PDF: old .xls files get a plain reason", async ({ page }) => {
  await page.goto("/excel-to-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([{ name: "old.xls", mimeType: "application/vnd.ms-excel", buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0]) }]);
  await expect(page.getByText("old.xls: it’s an older .xls file. Open it in Excel and save it as .xlsx first")).toBeVisible();
});
