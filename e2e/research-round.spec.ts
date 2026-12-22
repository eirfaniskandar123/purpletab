import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import JSZip from "jszip";
import { PDFDocument, rgb } from "pdf-lib";
import sharp from "sharp";
import { parseCsv } from "../src/lib/data/csv";
import { fromTables, readExcel, saveBook } from "../src/lib/match/table";
import { pick, watchErrors } from "./helpers";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
// A missing button fails soon, not at the end of the test.
test.use({ actionTimeout: 15_000 });
const tab =(page: Page, name: string) => page.getByRole("button", { name, exact: true });
const open = (page: Page, files: { name: string; mimeType: string; buffer: Buffer } | { name: string; mimeType: string; buffer: Buffer }[]) => page.locator('input[type="file"]').first().setInputFiles(files);

/** Everything saved by one press. */
async function saves(page: Page, button: string | RegExp, count = 1) {
  const got: { name: string; bytes: Buffer }[] = [];
  const all = new Promise<void>((ok) =>
    page.on("download", async (d) => {
      got.push({ name: d.suggestedFilename(), bytes: await readFile(await d.path()) });
      if (got.length === count) ok();
    }),
  );
  await page.getByRole("button", { name: button }).click();
  await all;
  page.removeAllListeners("download");
  return got.sort((a, b) => b.name.localeCompare(a.name));
}

test("Remove personal details: the sample, a missed name, and both files", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/remove-personal-details");
  await page.getByRole("button", { name: "Try the sample" }).click();
  await expect(page.getByText("4 of 13", { exact: true })).toBeVisible();

  // The suggestion is one press, and the count follows.
  await page.getByRole("button", { name: /^Date of birth: remove the column/ }).click();
  await expect(page.getByText("1 of 13", { exact: true })).toBeVisible();

  // Kak Ros isn't in the name column, so a person has to cover her.
  await tab(page, "Comments").click();
  await expect(page.getByRole("button", { name: "Farid, covered" })).toBeVisible();
  await page.getByRole("button", { name: "Ros.", exact: true }).click();
  await expect(page.getByRole("button", { name: "Ros., covered" })).toBeVisible();

  const [shared, key] = await saves(page, "Download both files", 2);
  expect([shared.name, key.name]).toEqual(["sleep-study-shared.csv", "sleep-study-key-private.csv"]);
  const text = shared.bytes.toString("utf8");
  for (const word of ["Aina", "Farid", "Ros.", "@example.com", "555", "-00-", "1995", "2026-09-03"]) expect(text, word).not.toContain(word);
  expect(text).toContain("Kak [removed]");
  const out = parseCsv(text.replace(/^\ufeff/, ""));
  expect(out.headers).toEqual(["Name", "Postcode", "State", "Sex", "Visit date", "Score", "Comments"]);
  // Aina came twice: one code, and the days between her visits are kept.
  const [first, last] = [out.rows[0], out.rows[13]];
  expect(first[0]).toMatch(/^P\d\d$/);
  expect(last[0]).toBe(first[0]);
  expect((Date.parse(last[4]) - Date.parse(first[4])) / 864e5).toBe(28);
  const keys = parseCsv(key.bytes.toString("utf8").replace(/^\ufeff/, ""));
  expect(keys.rows.find((r) => r.includes(first[0]))!.join()).toContain("Aina Sofea");

  const [list] = await saves(page, "List of what changed");
  expect(list.name).toBe("sleep-study-changes.txt");
  expect(list.bytes.toString("utf8")).not.toMatch(/Aina|Farid|P0\d/);
  expect(errors).toEqual([]);
});

test("Remove personal details: an Excel file with 5,000 comments, and nothing left behind in the new one", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const people = Array.from({ length: 5000 }, (_, i) => [`Person${i} Hidden${i}`, `p${i}@mail.test`, 30 + (i % 9), `Hidden${i} said the room was cold on day ${i % 7}, and wrote to p${i}@mail.test about it.`]);
  const book = fromTables("clinic.xlsx", [
    ["Visits", [["Full name", "Email", "Age", "Remarks"], ...people]],
    ["Staff only", [["Secret"], ["TOPSECRET"]]],
  ]);
  const buffer = Buffer.from(await saveBook(book, book.sheets[0], [], []));
  await page.goto("/remove-personal-details");
  await open(page, { name: "clinic.xlsx", mimeType: XLSX, buffer });
  await expect(page.getByText("5,000 rows · 4 columns")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("The other sheet is left out.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Read all, 10,000 words covered/ })).toBeVisible({ timeout: 20_000 });

  // Pressing a word has to stay quick on a long file.
  await tab(page, "Comments").click();
  await expect(page.getByText("1 to 50 of 5,000")).toBeVisible();
  const cold = page.getByRole("button", { name: "cold", exact: true }).first();
  const t0 = Date.now();
  await cold.click();
  await expect(page.getByRole("button", { name: "cold, covered" }).first()).toBeVisible();
  expect(Date.now() - t0).toBeLessThan(3000);
  await page.getByRole("button", { name: "Cover it everywhere" }).click();
  await expect(page.getByRole("button", { name: "cold, covered" })).toHaveCount(50, { timeout: 15_000 });

  const [shared, key] = await saves(page, "Download both files", 2);
  expect(shared.name).toBe("clinic-shared.xlsx");
  expect(key.name).toBe("clinic-key-private.xlsx");
  const zip = await JSZip.loadAsync(shared.bytes);
  const inside = (await Promise.all(Object.values(zip.files).filter((f) => !f.dir).map((f) => f.async("string")))).join("\n");
  expect(inside).not.toMatch(/Hidden\d|Person\d|mail\.test|TOPSECRET|Staff only|cold/);
  const rows = (await readExcel(new Uint8Array(shared.bytes), "x.xlsx")).sheets[0].all;
  expect(rows).toHaveLength(5001);
  expect(errors).toEqual([]);
});

test("Remove personal details: says no to a file with only headings", async ({ page }) => {
  await page.goto("/remove-personal-details");
  await open(page, { name: "notes.csv", mimeType: "text/csv", buffer: Buffer.from("Only a heading\n") });
  await expect(page.getByRole("alert").filter({ hasText: "notes.csv" })).toBeVisible();
});

/** The pixels of a saved picture, as red, green and blue. */
const pixels = async (b: Buffer) => {
  const { data, info } = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height, ch: info.channels };
};

test("Journal figure: the sample's checks, the marker, and TIFF and PNG with the right size and dpi", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/journal-figure");
  await page.getByRole("button", { name: "Try the sample" }).click();
  await expect(page.getByRole("heading", { name: "1 thing to fix" })).toBeVisible();
  await expect(page.getByText("screenshot.jpg has 640 pixels")).toBeVisible();
  await expect(page.getByText("The marked letter prints at 8.6 pt.")).toBeVisible();

  // Smaller pictures mean smaller letters, and the marker goes with its picture.
  const row = page.getByRole("group", { name: "In a row" });
  await row.getByRole("button", { name: "4" }).click();
  await expect(page.getByText("The marked one prints at 4.1 pt, and 7 pt is the least.")).toBeVisible();
  await row.getByRole("button", { name: "2" }).click();
  await page.getByRole("button", { name: "Move growth.png earlier" }).click();
  await expect(page.getByText("The marked letter prints at 8.6 pt.")).toBeVisible();
  await page.getByRole("button", { name: "Move cells.png earlier" }).click();

  await tab(page, "Up close").click();
  const marker = page.getByRole("slider", { name: /^Letter marker/ });
  await marker.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("-");
  await expect(page.getByText("pt in print")).toHaveText("6.3 pt in print");
  await expect(page.getByRole("heading", { name: "2 things to fix" })).toBeVisible();

  await tab(page, "Photos").click();
  await expect(page.getByText("2244 × 1695 pixels at 300 dpi.")).toBeVisible();
  const [tiff] = await saves(page, "Download the figure");
  expect(tiff.name).toBe("figure-1.tif");
  await tab(page, "PNG").click();
  const [png] = await saves(page, "Download the figure");
  for (const f of [tiff, png]) {
    const m = await sharp(f.bytes).metadata();
    expect([m.width, m.height, Math.round(m.density!), m.channels]).toEqual([2244, 1695, 300, 3]);
  }
  const [a, b] = [await pixels(tiff.bytes), await pixels(png.bytes)];
  expect(a.data.equals(b.data)).toBe(true);
  // The first picture is the dark one, and there's white between the pictures.
  expect(a.data[(200 * a.w + 300) * 3]).toBeLessThan(120);
  expect(a.data[(200 * a.w + Math.round(a.w / 2)) * 3]).toBe(255);
  expect(errors).toEqual([]);
});

test("Journal figure: my own pictures, a PDF that stays a drawing, and no joins in a smooth picture", async ({ page }) => {
  const errors = watchErrors(page);
  // Light to dark from top to bottom: a join between two strips would show as a jump.
  const [w, h] = [2600, 1950];
  const raw = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) raw.fill(Math.round((255 * y) / h), y * w * 3, (y + 1) * w * 3);
  const smooth = { name: "smooth.png", mimeType: "image/png", buffer: await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer() };
  const doc = await PDFDocument.create();
  const p = doc.addPage([400, 300]);
  p.drawRectangle({ x: 100, y: 75, width: 200, height: 150, color: rgb(0.9, 0.1, 0.1) });
  doc.addPage([400, 300]);
  const chart = { name: "chart.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
  const tif = { name: "scan.tif", mimeType: "image/tiff", buffer: await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).resize(20).tiff().toBuffer() };

  await page.goto("/journal-figure");
  await open(page, [smooth, chart, tif]);
  await expect(page.getByText("scan.tif is a TIFF")).toBeVisible();
  await expect(page.getByText("chart.pdf has 2 pages. Only the first one is used.")).toBeVisible();
  await expect(page.getByText("The letters in your pictures aren’t checked yet.")).toBeVisible();
  await pick(page, "Where it’s going", "Another journal");
  await tab(page, "PNG").click();
  await expect(page.getByText("1417 × 514 pixels at 300 dpi.")).toBeVisible();
  const [png] = await saves(page, "Download the figure");
  const a = await pixels(png.bytes);
  let jump = 0;
  for (let y = 60; y < a.h; y++) jump = Math.max(jump, Math.abs(a.data[(y * a.w + 300) * 3] - a.data[((y - 1) * a.w + 300) * 3]));
  expect(jump).toBeLessThan(3);

  await tab(page, "PDF").click();
  const [pdf] = await saves(page, "Download the figure");
  const made = await PDFDocument.load(pdf.bytes);
  const size = made.getPage(0).getSize();
  expect(size.width).toBeCloseTo((120 * 72) / 25.4, 1);

  // Opened again by the site, the PDF looks like the PNG.
  await page.goto("/journal-figure");
  await open(page, { name: "figure-1.pdf", mimeType: "application/pdf", buffer: pdf.bytes });
  await pick(page, "Where it’s going", "Another journal");
  await tab(page, "PNG").click();
  const [again] = await saves(page, "Download the figure");
  const b = await pixels(again.bytes);
  expect([b.w, b.h]).toEqual([a.w, a.h]);
  let sum = 0;
  for (let i = 0; i < a.data.length; i++) sum += Math.abs(a.data[i] - b.data[i]);
  expect(sum / a.data.length).toBeLessThan(2);
  const red = (Math.round(a.h / 2) * a.w + Math.round(a.w * 0.76)) * 3;
  expect([...b.data.subarray(red, red + 3)].map((v) => Math.round(v / 25.5) / 10)).toEqual([0.9, 0.1, 0.1]);
  expect(errors).toEqual([]);
});

test("Journal figure: a full page at 1000 dpi, and stopping it", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/journal-figure");
  await page.getByRole("button", { name: "Try the sample" }).click();
  await tab(page, "Drawings").click();
  await expect(page.getByText("7480 × 5650 pixels at 1000 dpi.")).toBeVisible();
  await page.getByRole("button", { name: "Download the figure" }).click();
  await page.getByRole("button", { name: /%, stop$/ }).click();
  await expect(page.getByRole("button", { name: "Download the figure" })).toBeEnabled();
  const [f] = await saves(page, "Download the figure");
  const m = await sharp(f.bytes).metadata();
  expect([m.width, m.height, Math.round(m.density!)]).toEqual([7480, 5650, 1000]);
  await expect(page.getByText(/^Saved figure-1\.tif/)).toBeVisible();
  // Reads all the way to the end.
  await sharp(f.bytes).resize(200).toBuffer();
  expect(errors).toEqual([]);
});
