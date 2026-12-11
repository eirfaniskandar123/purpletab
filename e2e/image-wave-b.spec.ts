import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { pngWithBox, readPng, watchErrors } from "./helpers";

test("Crop image: a circle has transparent corners", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/crop-image");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("card.png", 600, 400)]);
  await page.getByRole("button", { name: "Circle" }).click();
  await page.getByRole("button", { name: "Crop 1 image" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download card-cropped.png" }).click({ timeout: 30_000 })]);
  const img = readPng(readFileSync(await dl.path()));
  expect([img.width, img.height]).toEqual([400, 400]);
  expect(img.rgba[3]).toBe(0); // top-left corner cut away
  expect(img.rgba[(200 * 400 + 200) * 4 + 3]).toBe(255); // the middle stays
  expect(errors).toEqual([]);
});

test("Photo filters: black and white on every image", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/photo-filters");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("red.png", 300, 200)]);
  await expect(page.getByLabel("Preview of the filter on your first image")).toBeVisible();
  await page.getByRole("group", { name: "Look" }).getByRole("button", { name: "Black & white" }).click();
  await page.getByRole("button", { name: "Apply filter to 1 image" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download red-filtered.png" }).click({ timeout: 30_000 })]);
  const { rgba, width } = readPng(readFileSync(await dl.path()));
  const i = (100 * width + 150) * 4; // inside the red box
  expect(rgba[i]).toBe(rgba[i + 1]);
  expect(rgba[i + 1]).toBe(rgba[i + 2]);
  expect(errors).toEqual([]);
});

test("Image splitter: 3 × 3 square tiles in a zip, numbered for posting", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/image-splitter");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("view.png", 1200, 900)]);
  await expect(page.getByRole("status").filter({ hasText: "tiles" })).toHaveText("9 tiles of 300 × 300 pixels. The dimmed edges are cut off.");
  await page.getByRole("button", { name: "Posting order" }).click();
  await expect(page.getByRole("list", { name: "Tiles" }).getByRole("listitem").first()).toHaveText("9");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download 9 tiles" }).click()]);
  expect(dl.suggestedFilename()).toBe("view-3x3.zip");
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(readFileSync(await dl.path()));
  const names = Object.keys(zip.files).sort();
  expect(names).toEqual(Array.from({ length: 9 }, (_, i) => `view-${i + 1}.png`));
  const first = readPng(await zip.file("view-1.png")!.async("nodebuffer"));
  expect([first.width, first.height]).toEqual([300, 300]);
  expect(errors).toEqual([]);
});

test("Text on image: draws white meme text at full size", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/text-on-image");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("dark.png", 800, 600, [30, 30, 30], [60, 60, 60])]);
  await expect(page.getByLabel(/Preview of your image with text/)).toBeVisible();
  await page.getByRole("textbox", { name: "Text 1" }).fill("hello there");
  await page.getByRole("button", { name: "Text 2", exact: true }).click();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("group", { name: "Texts" }).getByRole("button")).toHaveCount(1);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download", exact: true }).click()]);
  expect(dl.suggestedFilename()).toBe("dark-text.png");
  const { width, height, rgba } = readPng(readFileSync(await dl.path()));
  expect([width, height]).toEqual([800, 600]);
  let white = 0;
  let whiteLow = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (rgba[i] < 240 || rgba[i + 1] < 240 || rgba[i + 2] < 240) continue;
      if (y < height * 0.3) white++;
      else whiteLow++;
    }
  expect(white).toBeGreaterThan(500); // the top text is there
  expect(whiteLow).toBe(0); // the bottom text was removed
  expect(errors).toEqual([]);
});

test("Screenshot mockups: browser frame size, then a transparent phone", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/screenshot-mockups");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("app.png", 800, 400)]);
  await expect(page.getByLabel("Preview of the mockup")).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  expect(dl.suggestedFilename()).toBe("app-mockup.png");
  const browser = readPng(readFileSync(await dl.path()));
  expect([browser.width, browser.height]).toEqual([928, 564]); // 36 px bar, 8% space round 800 × 436
  expect(browser.rgba[3]).toBe(255);

  await page.getByRole("button", { name: "Phone" }).click();
  await page.getByRole("button", { name: "Transparent" }).click();
  const [dl2] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  const phone = readPng(readFileSync(await dl2.path()));
  expect(phone.rgba[3]).toBe(0);
  expect(errors).toEqual([]);
});
