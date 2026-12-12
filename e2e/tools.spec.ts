import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { SVG, jpegWithExif, png, watchErrors } from "./helpers";

test("compress: two images, ZIP download", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/compress-image");
  await page.locator('input[type="file"]').first().setInputFiles([png("a.png"), png("b.png", 800, 800)]);
  await expect(page.getByText("2 images", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Compress 2 images" }).click();
  await expect(page.getByRole("heading", { name: /^Done\./ })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download all (ZIP)" }).click()]);
  expect(dl.suggestedFilename()).toBe("localtab-compress-image.zip");
  expect(errors).toEqual([]);
});

test("convert to WebP names files .webp", async ({ page }) => {
  await page.goto("/convert-to-webp");
  await page.locator('input[type="file"]').first().setInputFiles([png("photo.png")]);
  await page.getByRole("button", { name: "Convert 1 image" }).click();
  await expect(page.getByText("photo.webp", { exact: true })).toBeVisible({ timeout: 30_000 });
});

test("resize to a width keeps the ratio", async ({ page }) => {
  await page.goto("/resize-image");
  await page.locator('input[type="file"]').first().setInputFiles([png("wide.png", 1200, 800)]);
  await page.getByLabel("Width").fill("600");
  await page.getByRole("button", { name: "Resize 1 image" }).click();
  await expect(page.getByText(/600 × 400/)).toBeVisible({ timeout: 30_000 });
});

test("crop to a square, rotate, and continue into another tool", async ({ page }) => {
  await page.goto("/crop-image");
  await page.locator('input[type="file"]').first().setInputFiles([png("wide.png", 1200, 800)]);
  await page.getByRole("button", { name: "Crop 1 image" }).click();
  await expect(page.getByText(/800 × 800/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /Resize image/ }).click();
  await expect(page).toHaveURL(/\/resize-image$/);
  await expect(page.getByText("wide-cropped.png")).toBeVisible();
});

test("SVG to PNG at 4x", async ({ page }) => {
  await page.goto("/svg-to-png");
  await page.locator('input[type="file"]').first().setInputFiles([SVG]);
  await page.getByRole("button", { name: "4x" }).click();
  await page.getByRole("button", { name: "Convert 1 image" }).click();
  await expect(page.getByText(/256 × 128/)).toBeVisible({ timeout: 30_000 });
});

test("remove metadata finds camera data and removes it", async ({ page }) => {
  await page.goto("/remove-metadata");
  const jpeg = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 48;
    const x = c.getContext("2d")!;
    x.fillStyle = "#7c3aed";
    x.fillRect(0, 0, 64, 48);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  const withExif = jpegWithExif(Buffer.from(jpeg, "base64"), "PurpleCam");
  expect(withExif.includes("PurpleCam")).toBe(true);
  await page.locator('input[type="file"]').first().setInputFiles([
    { name: "photo.jpg", mimeType: "image/jpeg", buffer: withExif },
    png("clean.png", 300, 200),
  ]);
  await expect(page.getByText("Camera: PurpleCam")).toBeVisible();
  await expect(page.getByText("No hidden data found")).toBeVisible();
  await page.getByRole("button", { name: "Remove metadata from 2 images" }).click();
  await expect(page.getByText("photo-clean.jpg", { exact: true })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download photo-clean.jpg" }).click()]);
  const out = readFileSync((await dl.path())!);
  expect(out.includes("PurpleCam")).toBe(false);
  expect(out.includes("Exif")).toBe(false);
});

test("wrong file types are refused with a reason", async ({ page }) => {
  await page.goto("/svg-to-png");
  await page.locator('input[type="file"]').first().setInputFiles([png("not-svg.png", 50, 50)]);
  await expect(page.getByText(/not-svg\.png: this tool takes SVG/)).toBeVisible();
});

test("image to Base64 gives a data URI", async ({ page }) => {
  await page.goto("/image-to-base64");
  await page.locator('input[type="file"]').first().setInputFiles([png("dot.png", 8, 8)]);
  await expect(page.getByRole("heading", { name: "Data URI" })).toBeVisible();
  await expect(page.getByText(/^data:image\/png;base64,/).first()).toBeVisible();
});

test("Icon Refactor still works end to end", async ({ page }) => {
  await page.goto("/icon-refactor");
  await page.locator('input[type="file"]').first().setInputFiles([png("logo.png", 1024, 1024)]);
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Download ZIP/ }).first().click()]);
  expect(dl.suggestedFilename()).toMatch(/icons\.zip$/);
});
