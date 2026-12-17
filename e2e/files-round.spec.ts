import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { readFileSync } from "node:fs";
import { PageSizes, PDFDocument, StandardFonts } from "pdf-lib";
import { watchErrors } from "./helpers";

const text = (name: string, body: string, mimeType = "text/plain") => ({ name, mimeType, buffer: Buffer.from(body) });
/** The 8-byte PNG marker and a 2×1 IHDR: enough for the file type check. */
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 2, 0, 0, 0, 1, 8, 6, 0, 0, 0, 0, 0, 0, 0]);

async function onePagePdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage(PageSizes.A4).drawText("Call 012-345 6789", { x: 72, y: 700, size: 12, font });
  return { name: "letter.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}

test("Batch rename: a pattern renames the files in order, as a ZIP and as a script", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/batch-rename");
  await page.locator('input[type="file"]').first().setInputFiles([text("IMG_9.TXT", "a"), text("notes: draft.txt", "b"), text("IMG_10.txt", "c")]);
  const pattern = page.locator("#rn-pattern");
  await pattern.fill("Trip [Number]");
  const names = page.getByRole("region", { name: "New names" }).locator("tbody tr td:nth-child(3) span:first-child");
  await expect(names).toHaveText(["Trip 01.txt", "Trip 02.txt", "Trip 03.txt"]);
  await page.getByRole("button", { name: "001", exact: true }).click();
  await expect(names).toHaveText(["Trip 001.txt", "Trip 002.txt", "Trip 003.txt"]);
  await page.getByRole("button", { name: "01", exact: true }).click();
  await page.getByRole("button", { name: "Name", exact: true }).click();
  // Sorted by name the way people read numbers: 9 before 10.
  await expect(page.getByRole("region", { name: "New names" }).locator("tbody tr td:nth-child(2)")).toHaveText(["IMG_9.TXT", "IMG_10.txt", "notes: draft.txt"]);
  await expect(names).toHaveText(["Trip 01.txt", "Trip 02.txt", "Trip 03.txt"]);

  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download renamed files" }).click()]);
  expect(dl.suggestedFilename()).toBe("renamed files.zip");
  const zip = await JSZip.loadAsync(readFileSync(await dl.path()));
  expect(Object.keys(zip.files).sort()).toEqual(["Trip 01.txt", "Trip 02.txt", "Trip 03.txt"]);
  expect(await zip.file("Trip 03.txt")!.async("string")).toBe("b");

  await page.getByRole("button", { name: "Rename on my computer instead" }).click();
  await expect(page.getByLabel("The script")).toContainText("Rename-Item -LiteralPath 'IMG_9.TXT' -NewName 'Trip 01.txt'");
  await page.getByRole("button", { name: "Mac and Linux" }).click();
  await expect(page.getByLabel("The script")).toContainText("mv -n -- 'IMG_9.TXT' 'Trip 01.txt'");
  const [sh] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download the script" }).click()]);
  expect(sh.suggestedFilename()).toBe("rename-files.sh");
  expect(errors).toEqual([]);
});

test("What is this file?: a PNG named .jpg, and a program named like a PDF", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/what-is-this-file");
  await page.locator('input[type="file"]').first().setInputFiles([{ name: "photo.jpg", mimeType: "image/jpeg", buffer: PNG }]);
  await expect(page.getByRole("heading", { name: "This is a PNG picture" })).toBeVisible();
  await expect(page.getByText("The name says .jpg", { exact: true })).toBeVisible();
  await expect(page.getByRole("table", { name: /first 64 bytes/ })).toContainText("89");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save as photo.png" }).click()]);
  expect(dl.suggestedFilename()).toBe("photo.png");

  await page.getByRole("button", { name: "Other file" }).click();
  const exe = Buffer.alloc(256);
  exe.write("MZ", 0, "latin1");
  await page.locator('input[type="file"]').first().setInputFiles([{ name: "invoice.pdf", mimeType: "application/pdf", buffer: exe }]);
  await expect(page.getByRole("heading", { name: "This is a Windows program" })).toBeVisible();
  await expect(page.getByText("A program named like a document")).toBeVisible();
  await expect(page.getByText(/the name ends in \.pdf to look like a document/)).toBeVisible();
  // Never offer to save a program with its real name.
  await expect(page.getByRole("button", { name: /^Save as/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Duplicate finder: same contents are found whatever the name, and the extras left out of the ZIP", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/duplicate-finder");
  await page.locator('input[type="file"]').first().setInputFiles([text("report.txt", "hello"), text("report copy.txt", "hello"), text("other.txt", "world"), text("empty.txt", "")]);
  const found = page.getByRole("region", { name: "Duplicates" });
  await expect(found).toContainText("1group", { timeout: 20_000 });
  await expect(found).toContainText("1extra copy");
  await expect(found).toContainText("report copy.txt");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download without the extra copies" }).click()]);
  expect(dl.suggestedFilename()).toBe("without duplicates.zip");
  const zip = await JSZip.loadAsync(readFileSync(await dl.path()));
  expect(Object.keys(zip.files).sort()).toEqual(["empty.txt", "other.txt", "report.txt"]);
  const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save the list as CSV" }).click()]);
  expect(readFileSync(await csv.path(), "utf8")).toContain("report copy.txt");
  expect(errors).toEqual([]);
});

test("Mock data: the same seed gives the same rows, as JSON and SQL", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/mock-data");
  await expect(page.getByRole("region", { name: "Your data" }).locator("tbody tr")).toHaveCount(6);
  await page.getByRole("button", { name: "JSON" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download people.json" }).click()]);
  const rows = JSON.parse(readFileSync(await dl.path(), "utf8"));
  expect(rows).toHaveLength(100);
  expect(rows[0].email).toMatch(/@example\.(com|org|net)$/);
  expect(Object.keys(rows[0])).toEqual(["id", "first_name", "last_name", "email", "phone", "city", "country", "signed_up", "plan", "active"]);

  await page.getByRole("button", { name: "Malaysia" }).click();
  await expect(page.getByRole("region", { name: "Your data" }).locator("tbody")).toContainText("Malaysia");
  await page.getByRole("button", { name: "SQL" }).click();
  await expect(page.getByLabel("The start of the file")).toContainText("INSERT INTO people (id, first_name");
  expect(errors).toEqual([]);
});

test("CSV to table: rounds, writes p values the APA way, and copies a real table for Word", async ({ page, context }) => {
  const errors = watchErrors(page);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/csv-to-table");
  const preview = page.getByRole("figure", { name: "Preview" });
  await expect(preview).toContainText("< .001");
  await expect(preview).toContainText("−0.34");
  await expect(preview).toContainText("8,120.95");
  await page.getByRole("button", { name: "Copy for Word" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const html = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    return (await item.getType("text/html")).text();
  });
  expect(html).toContain("<table");
  expect(html).toContain("1.5pt solid");

  await page.getByRole("button", { name: "LaTeX" }).click();
  await expect(page.getByLabel("The table as LaTeX")).toContainText("\\toprule");
  await page.getByRole("button", { name: "Markdown" }).click();
  await expect(page.getByLabel("The table as Markdown")).toContainText("**Table 1. Outcomes after eight weeks**");
  expect(errors).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("Redact and Crop let a finger scroll past the page, and draw only when asked", async ({ page }) => {
    await page.goto("/redact-pdf");
    await page.locator('input[type="file"]').first().setInputFiles([await onePagePdf()]);
    const stage = page.getByLabel(/^Page 1\. Drag to draw a box/);
    await expect(stage).toBeVisible({ timeout: 30_000 });
    await expect(stage).not.toHaveClass(/touch-none/);
    await page.getByRole("button", { name: "Draw a box" }).click();
    await expect(stage).toHaveClass(/touch-none/);
    await expect(page.getByRole("button", { name: "Done drawing" })).toHaveAttribute("aria-pressed", "true");

    await page.goto("/crop-pdf");
    await page.locator('input[type="file"]').first().setInputFiles([await onePagePdf()]);
    await expect(page.getByRole("img", { name: "Page 1" })).toBeVisible({ timeout: 30_000 });
    expect(await page.locator(".touch-none").count()).toBeGreaterThan(0);
    // Only the handles hold the finger; the page box itself still scrolls.
    expect(await page.locator(".touch-none").evaluateAll((els) => els.every((e) => e.classList.contains("size-8")))).toBe(true);
  });
});
