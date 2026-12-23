import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import JSZip from "jszip";
import { readExcel } from "../src/lib/match/table";
import { watchErrors } from "./helpers";

const FIX = path.join(__dirname, "../src/lib/office/fixtures");
const SAMPLES = path.join(__dirname, "../public/samples");

async function saved(page: Page, button: string | RegExp = /^Download/) {
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: button }).first().click();
  const d = await wait;
  return { name: d.suggestedFilename(), bytes: new Uint8Array(await readFile(await d.path())) };
}
/** Excel refuses a file when one part isn't proper XML, so each part goes through the browser's strict reader. */
async function strict(page: Page, bytes: Uint8Array) {
  const zip = await JSZip.loadAsync(bytes);
  const parts = await Promise.all(Object.values(zip.files).filter((f) => /\.(xml|rels)$/.test(f.name)).map(async (f) => [f.name, await f.async("string")]));
  expect(parts.length).toBeGreaterThan(4);
  const bad = await page.evaluate((l) => l.filter(([, x]) => new DOMParser().parseFromString(x, "application/xml").querySelector("parsererror")).map(([n]) => n), parts);
  expect(bad).toEqual([]);
}
const book = async (bytes: Uint8Array) => (await readExcel(bytes, "x.xlsx")).sheets;
const texts = (s: Awaited<ReturnType<typeof book>>[number]) => s.all.map((r) => r.cells.map((c) => c?.t ?? ""));
const sample = (page: Page) => page.getByRole("button", { name: "Try the sample" }).click();
/** Everything stays on this site. */
function watchPlaces(page: Page) {
  const out: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (/^https?:$/.test(u.protocol) && u.hostname !== "localhost" && !/google|doubleclick|adtraffic|cloudflareinsights/.test(u.hostname)) out.push(r.url());
  });
  return out;
}

test("Split a sheet: a file for each branch, or sheets in one file", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/split-sheet");
  await sample(page);
  await expect(page.getByRole("checkbox", { name: /^Make / }).first()).toBeVisible();
  const zip = await saved(page);
  expect(zip.name).toMatch(/\.zip$/);
  const files = Object.values((await JSZip.loadAsync(zip.bytes)).files);
  expect(files.length).toBeGreaterThan(3);
  const north = files.find((f) => /North/.test(f.name))!;
  const bytes = await north.async("uint8array");
  await strict(page, bytes);
  const [s] = await book(bytes);
  const at = s.cols.findIndex((c) => c.name === "Branch");
  expect(new Set(s.rows.map((r) => r.cells[at]!.t.trim().toLowerCase()))).toEqual(new Set(["north"]));

  await page.getByRole("button", { name: "Sheets in one file", exact: true }).click();
  const one = await saved(page);
  expect(one.name).toMatch(/\.xlsx$/);
  await strict(page, one.bytes);
  expect(await book(one.bytes)).toHaveLength(files.length);
  expect(errors).toEqual([]);
});

test("Combine Excel files: different headings end up in the same columns", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/combine-excel");
  await sample(page);
  await expect(page.getByRole("region", { name: "The new sheet" }).first()).toBeVisible();
  const out = await saved(page);
  await strict(page, out.bytes);
  const [s] = await book(out.bytes);
  const col = (n: string) => s.cols.findIndex((c) => c.name === n);
  expect(col("Customer")).toBeGreaterThan(-1);
  expect(col("Customer name")).toBe(-1);
  expect(s.rows.map((r) => r.cells[col("Customer")]?.t)).toEqual(expect.arrayContaining(["Harbour Books", "Blue Door Studio", "Riverside Clinic"]));
  expect(s.rows.some((r) => r.cells.some((c) => c?.t === "Total"))).toBe(false);

  // Real files with colours and formulas.
  await page.goto("/combine-excel");
  await page.locator("input[type=file]").first().setInputFiles([path.join(FIX, "orders.xlsx"), path.join(FIX, "south.xlsx")]);
  await expect(page.getByRole("region", { name: "The new sheet" }).first()).toBeVisible();
  await strict(page, (await saved(page)).bytes);
  expect(errors).toEqual([]);
});

test("Compare two sheets: what changed, and a file that shows it", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/compare-sheets");
  await sample(page);
  const changes = page.getByRole("region", { name: "The changes" });
  await expect(changes).toContainText("A4 copy paper");
  const out = await saved(page);
  await strict(page, out.bytes);
  expect((await book(out.bytes)).length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Swap before and after" }).click();
  await expect(changes).toContainText("A4 copy paper");
  expect(errors).toEqual([]);
});

test("Clean up a sheet: fixes go into the person's own file", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/clean-up-sheet");
  await page.locator("input[type=file]").first().setInputFiles(path.join(FIX, "messy.xlsx"));
  await expect(page.getByRole("region", { name: "What to fix" })).toBeVisible();
  const before = await JSZip.loadAsync(await readFile(path.join(FIX, "messy.xlsx")));
  // One formula uses a row that would go, so the download asks first.
  await page.getByRole("button", { name: "Download clean copy" }).click();
  await expect(page.getByText("1 formula uses a row that would be removed.")).toBeVisible();
  const out = await saved(page, "Download anyway");
  await strict(page, out.bytes);
  // Everything else in the file, such as the chart, is still there.
  const names = Object.keys((await JSZip.loadAsync(out.bytes)).files);
  for (const n of Object.keys(before.files).filter((x) => /chart|drawing|theme/.test(x))) expect(names).toContain(n);

  await page.goto("/clean-up-sheet");
  await sample(page);
  await expect(page.getByRole("complementary", { name: "Save" })).toContainText(/fixed/);
  await strict(page, (await saved(page, "Download clean copy")).bytes);
  expect(errors).toEqual([]);
});

test("PDF to Excel: finds the tables, moves a column line and saves", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/pdf-to-excel");
  await sample(page);
  const list = page.getByRole("list", { name: "Tables found" });
  await expect(list.getByRole("listitem")).toHaveCount(3, { timeout: 30_000 });
  await expect(list).toContainText("Office supplies price list");
  const sheet = page.getByRole("region", { name: "The new sheet" });
  const row = (text: string) => sheet.getByRole("row").filter({ hasText: text });
  await expect(row("00532")).toContainText("Ballpoint pens, blue, medium point, with rubber grip");
  await expect(page.getByText("2 tables, 21 rows")).toBeVisible();

  // With the keyboard, then with the mouse, and back again.
  const line = page.getByRole("slider", { name: "Line between columns 1 and 2" });
  const was = await line.getAttribute("aria-valuenow");
  await line.focus();
  await page.keyboard.press("ArrowRight");
  await expect(line).not.toHaveAttribute("aria-valuenow", was!);
  await line.scrollIntoViewIfNeeded();
  const b = (await line.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + 60);
  await page.mouse.down();
  await page.mouse.move(b.x + 60, b.y + 60, { steps: 5 });
  await page.mouse.up();
  await expect(row("00417").getByRole("cell").nth(1)).toHaveText(/^00417 A4/);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(line).toHaveAttribute("aria-valuenow", was!);
  await expect(row("00417").getByRole("cell").nth(1)).toHaveText("00417");

  // Fewer columns keep the second part apart. A removed line comes back with Reset.
  await line.focus();
  await page.keyboard.press("Delete");
  await expect(page.getByText("3 tables, 21 rows")).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();

  const out = await saved(page, "Download Excel file");
  expect(out.name).toBe("price-list.xlsx");
  await strict(page, out.bytes);
  const sheets = await book(out.bytes);
  expect(sheets.map((s) => s.name)).toEqual(["Office supplies price list", "Delivery charges"]);
  expect(sheets[0].rows).toHaveLength(18);
  expect(texts(sheets[0])[1].slice(0, 3)).toEqual(["00417", "A4 copy paper, 80 g", "Ream of 500"]);
  expect(sheets[0].rows[17].cells[3]?.n).toBe(1215);

  await page.getByRole("button", { name: "All on one sheet", exact: true }).click();
  await list.getByRole("checkbox").nth(2).click();
  const one = await saved(page, "Download Excel file");
  await strict(page, one.bytes);
  expect(await book(one.bytes)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("PDF to Excel: reads a scan, and marks what to check", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watchErrors(page);
  const places = watchPlaces(page);
  await page.goto("/pdf-to-excel");
  await page.locator("input[type=file]").first().setInputFiles(path.join(SAMPLES, "price-list-scan.pdf"));
  await expect(page.getByRole("heading", { name: "This PDF is a scan" })).toBeVisible();
  await page.getByRole("button", { name: "Read 1 page" }).click();
  const sheet = page.getByRole("region", { name: "The new sheet" });
  await expect(sheet).toBeVisible({ timeout: 270_000 });
  await expect(page.getByText(/^1 table, 11 rows$/)).toBeVisible();
  // Typing over a cell, then marking its row as right.
  const box = sheet.getByRole("textbox").first();
  await box.fill("Checked by hand");
  const right = sheet.getByRole("button", { name: /^Row \d+ is right$/ });
  const n = await right.count();
  await right.first().click();
  await expect(right).toHaveCount(n - 1);
  await expect(sheet).toContainText("Checked by hand");
  const out = await saved(page, "Download Excel file");
  await strict(page, out.bytes);
  const rows = texts((await book(out.bytes))[0]);
  expect(rows).toHaveLength(12);
  expect(rows.flat()).toContain("Checked by hand");
  expect(rows.map((r) => r[0])).toEqual(["Code", "00417", "00418", "00532", "00533", "00547", "00610", "00611", "00624", "00702", "00703", "00718"]);
  expect(places).toEqual([]);
  expect(errors).toEqual([]);
});

test("PDF to Excel: nothing leaves the page until every scanned page has been read", async ({ page }) => {
  test.setTimeout(300_000);
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.load(await readFile(path.join(SAMPLES, "price-list-scan.pdf")));
  for (let i = 0; i < 2; i++) doc.addPage((await doc.copyPages(doc, [0]))[0]);
  await page.goto("/pdf-to-excel");
  await page.locator("input[type=file]").first().setInputFiles({ name: "three.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) });
  await page.getByRole("button", { name: "Read 3 pages" }).click();
  const wait = page.getByText("You can download or copy when every page has been read.");
  await expect(wait).toBeVisible({ timeout: 240_000 });
  const buttons = [page.getByRole("button", { name: "Download Excel file" }), page.getByRole("button", { name: "Copy this table" })];
  for (const b of buttons) await expect(b).toBeDisabled();
  await expect(wait).toBeHidden({ timeout: 240_000 });
  for (const b of buttons) await expect(b).toBeEnabled();
});

test("PDF to Excel: says so when a file can't be used or has no tables", async ({ page }) => {
  await page.goto("/pdf-to-excel");
  await page.locator("input[type=file]").first().setInputFiles({ name: "broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
  await expect(page.getByText(/broken\.pdf can’t be used/)).toBeVisible();
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const d = await PDFDocument.create();
  const font = await d.embedFont(StandardFonts.Helvetica);
  const p = d.addPage();
  for (let i = 0; i < 10; i++) p.drawText("A letter with plain sentences and nothing that looks like a table.", { x: 60, y: 700 - i * 16, size: 11, font });
  await page.locator("input[type=file]").first().setInputFiles({ name: "letter.pdf", mimeType: "application/pdf", buffer: Buffer.from(await d.save()) });
  await expect(page.getByRole("heading", { name: "No tables found" })).toBeVisible();
});
