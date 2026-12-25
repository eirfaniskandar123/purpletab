import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { drop, pngWithBox, SVG, watchErrors } from "./helpers";

type Upload = { name: string; mimeType: string; buffer: Buffer };
const text = (name: string, mimeType: string, body: string): Upload => ({ name, mimeType, buffer: Buffer.from(body) });
const fixture = (name: string, mimeType: string): Upload => ({ name, mimeType, buffer: readFileSync(`e2e/fixtures/${name}`) });
const CSV = text("orders.csv", "text/csv", "id,total\n1,12.50\n2,9.00\n");
const JSON_FILE = text("reply.json", "application/json", '{"id":1,"name":"Ana"}');
const NOTE = text("note.txt", "text/plain", "Four words are here");

async function pdf(name: string): Promise<Upload> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 3; i++) doc.addPage([300, 400]).drawText(`Page ${i + 1}`, { x: 50, y: 300 });
  return { name, mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}

const panel = (page: Page) => page.getByRole("dialog");
/** Drops the files on the page, once it listens. */
const give = (page: Page, files: Upload[]) =>
  expect(async () => {
    await drop(page, files);
    await expect(panel(page)).toBeVisible({ timeout: 1000 });
  }).toPass();

const CASES: [string, string, () => Promise<Upload[]> | Upload[]][] = [
  ["a picture", "/pdf-tools", () => [pngWithBox("photo.png")]],
  ["an SVG", "/design-tools", () => [SVG]],
  ["two pictures", "/creator-tools", () => [pngWithBox("a.png"), pngWithBox("b.png", 300, 200)]],
  ["a PDF", "/pdf-tools", async () => [await pdf("report.pdf")]],
  ["two PDFs", "/pdf-tools", async () => [await pdf("a.pdf"), await pdf("b.pdf")]],
  ["a CSV", "/data-tools", () => [CSV]],
  ["a JSON file", "/text-tools", () => [JSON_FILE]],
  ["a text file", "/text-tools", () => [NOTE]],
  ["a video", "/media-tools", () => [fixture("clip.mp4", "video/mp4")]],
  ["a sound", "/media-tools", () => [fixture("tone.mp3", "audio/mpeg")]],
  ["any file", "/file-tools", () => [text("disk.bin", "application/octet-stream", "abc")]],
];

for (const [what, from, make] of CASES) {
  test(`every tool offered for ${what} opens with it`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = watchErrors(page);
    const files = await make();
    await page.goto(from);
    await give(page, files);
    const more = panel(page).getByRole("button", { name: /^Show all/ });
    if (await more.isVisible()) await more.click();
    const tiles = panel(page).getByRole("listitem");
    const names = await tiles.locator("b").allTextContents();
    expect(names.length).toBeGreaterThan(2);
    for (const name of names) {
      await page.goto(from);
      await give(page, files);
      if (await more.isVisible()) await more.click();
      await tiles.filter({ has: page.locator("b", { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&")}$`) }) }).getByRole("button").click();
      await expect(page, name).not.toHaveURL((u) => u.pathname === from);
      // The file is in: the tool's big drop zone is gone, or the file's text is in the box.
      await expect
        .poll(
          () =>
            page.evaluate((file) => {
              // Icon Refactor keeps its drop zone and shows the picture beside it. Compare two sheets asks for the second file.
              if (["/icon-refactor", "/compare-sheets"].includes(location.pathname)) return document.querySelector("main")!.textContent!.includes(file);
              const empty = !!document.querySelector("main .dropzone.min-h-72");
              const boxes = [...document.querySelectorAll<HTMLTextAreaElement>("main textarea:not([readonly])")];
              return !empty && (boxes.length === 0 || boxes.some((b) => b.value.trim()));
            }, files[0].name),
          { message: name, timeout: 20_000 },
        )
        .toBe(true);
      await expect(page.getByRole("main").getByRole("alert").filter({ hasText: /\S/ }), name).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
}

test("dropping anywhere on the page asks what to do, with the section's tools first", async ({ page }) => {
  await page.goto("/pdf-tools");
  await give(page, [pngWithBox("photo.png")]);
  await expect(panel(page)).toContainText("photo.png");
  await expect(panel(page)).toContainText("What do you want to do with it?");
  const first = panel(page).getByRole("listitem").first().getByRole("button");
  await expect(first).toContainText("Image to PDF");
  await expect(first).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  // Nothing was handed over, so a tool opened later starts empty.
  await page.getByRole("main").getByRole("link", { name: /^Image to PDF/ }).first().click();
  await expect(page.getByText("Drop images to turn into a PDF")).toBeVisible({ timeout: 20_000 });
});

test("shows where to drop while a file is over the page", async ({ page }) => {
  await page.goto("/pdf-tools");
  const veil = page.locator("[data-drop-here]");
  await expect(async () => {
    await page.locator("footer").first().evaluate((el) => {
      const data = new DataTransfer();
      data.items.add(new File(["x"], "a.png"));
      el.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: data }));
    });
    await expect(veil.getByText("Drop to see what you can do with it")).toBeInViewport({ timeout: 300 });
  }).toPass();
  // It goes away by itself when the file is dragged off the page.
  await expect(veil).toHaveCount(0);
});

test("mixed files and files that are too big get a plain answer", async ({ page }) => {
  await page.goto("/");
  // On the homepage the files open a folder first. Its last line leads to every tool that fits.
  const all = page.getByRole("button", { name: /^All \d+ tools for (this file|these files)$/ });
  const files = [pngWithBox("photo.png"), await pdf("report.pdf")];
  await expect(async () => {
    await drop(page, files);
    await expect(all).toBeVisible({ timeout: 1000 });
  }).toPass();
  await all.click();
  await expect(panel(page)).toContainText("Different kinds of files");
  // Text from a picture and Journal figure take pictures and PDFs together. The others take any kind of file, several at once.
  await expect(panel(page).getByRole("listitem").locator("b")).toHaveText(["Text from a picture", "Journal figure", "ZIP maker & opener", "Batch rename", "Duplicate finder"]);
  await expect(panel(page)).toContainText("Some tools take one file at a time.");
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    const f = new File(["x"], "disk.iso");
    Object.defineProperty(f, "size", { value: 3 * 1024 ** 3 });
    const e = new ClipboardEvent("paste", { bubbles: true });
    Object.defineProperty(e, "clipboardData", { value: { files: [f], types: ["Files"] } });
    window.dispatchEvent(e);
  });
  await expect(page.getByText("For disk.iso", { exact: true })).toBeVisible();
  await all.click();
  // Only the tools that read a few bytes, or stream the file, can take one this big.
  await expect(panel(page).getByRole("listitem").locator("b")).toHaveText(["What is this file?", "Batch rename", "Duplicate finder"]);
  await expect(panel(page)).toContainText("Some tools aren't listed because this file is too big for them.");
});

test("a pasted picture opens the panel, and pasted text stays in the search box", async ({ page }) => {
  await page.goto("/pdf-tools");
  const paste = (on: string) =>
    page.locator(on).first().evaluate((el) => {
      const data = new DataTransfer();
      data.items.add(new File(["x"], "shot.png", { type: "image/png" }));
      data.setData("text/plain", "hello");
      el.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, clipboardData: data }));
    });
  await expect(async () => {
    await paste("main");
    await expect(panel(page)).toContainText("shot.png", { timeout: 1000 });
  }).toPass();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await panel(page).locator("input").first().waitFor();
  await paste('[role="dialog"] input');
  await expect(page.getByText("shot.png")).toHaveCount(0);
});
