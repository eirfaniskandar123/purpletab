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
