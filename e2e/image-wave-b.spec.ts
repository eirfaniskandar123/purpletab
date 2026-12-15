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
  await expect(page.getByLabel("Preview of the filter on red.png")).toBeVisible();
  await page.getByRole("group", { name: "Look" }).getByRole("button", { name: "Black & white" }).click();
  await page.getByRole("button", { name: "Apply filter to 1 image" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download red-filtered.png" }).click({ timeout: 30_000 })]);
  const { rgba, width } = readPng(readFileSync(await dl.path()));
  const i = (100 * width + 150) * 4; // inside the red box
  expect(rgba[i]).toBe(rgba[i + 1]);
  expect(rgba[i + 1]).toBe(rgba[i + 2]);
  expect(errors).toEqual([]);
});

test("Image splitter: 3 × 3 tiles in the profile grid shape, numbered for posting", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/image-splitter");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("view.png", 1200, 900)]);
  await expect(page.getByRole("status").filter({ hasText: "tiles" })).toHaveText("9 tiles of 225 × 300 pixels. The dimmed edges are cut off.");
  await page.getByRole("button", { name: "Posting order" }).click();
  await expect(page.getByRole("list", { name: "Tiles" }).getByRole("listitem").first()).toHaveText("9");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download 9 tiles" }).click()]);
  expect(dl.suggestedFilename()).toBe("view-3x3.zip");
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(readFileSync(await dl.path()));
  const names = Object.keys(zip.files).sort();
  expect(names).toEqual(Array.from({ length: 9 }, (_, i) => `view-${i + 1}.png`));
  const first = readPng(await zip.file("view-1.png")!.async("nodebuffer"));
  expect([first.width, first.height]).toEqual([225, 300]);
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

/** Width and height from a JPG's frame header. */
function jpegSize(b: Buffer) {
  for (let i = 2; i < b.length; ) {
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xc2) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

test("Collage: 3 photos in a 9:16 story", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/collage");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("a.png", 600, 400), pngWithBox("b.png", 400, 600), pngWithBox("c.png", 500, 500)]);
  await expect(page.getByRole("button", { name: "1 big and 2 small" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "9:16" }).click();
  await page.getByRole("button", { name: "Move a.png later" }).click();
  await expect(page.getByRole("list", { name: "Images in order" }).getByRole("listitem").first()).toContainText("b.png");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download collage" }).click()]);
  expect(dl.suggestedFilename()).toBe("collage.jpg");
  expect(jpegSize(readFileSync(await dl.path()))).toEqual({ width: 1125, height: 2000 });
  expect(errors).toEqual([]);
});

test("GIF maker: 3 pictures become a looping GIF", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/gif-maker");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("1.png", 1200, 800), pngWithBox("2.png", 1200, 800, [0, 0, 0]), pngWithBox("3.png", 800, 800)]);
  await expect(page.getByText("3 frames, 0.5 s each.")).toBeVisible();
  await page.getByRole("button", { name: "Make GIF" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download GIF" }).click({ timeout: 30_000 })]);
  const gif = readFileSync(await dl.path());
  expect(gif.subarray(0, 6).toString("latin1")).toBe("GIF89a");
  expect([gif.readUInt16LE(6), gif.readUInt16LE(8)]).toEqual([480, 320]);
  expect(gif.includes(Buffer.from("NETSCAPE2.0"))).toBe(true);
  await expect(page.getByRole("img", { name: "Your finished GIF" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Add border: pads a wide photo to a square, then rounds the corners", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/add-border");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("wide.png", 300, 200)]);
  await expect(page.getByLabel("Preview of the border on wide.png")).toBeVisible();
  // The preview compares with and without the frame.
  await expect(page.getByRole("group", { name: "Compare wide.png with and without the border" }).getByRole("slider", { name: "Before and after" })).toBeVisible();
  await page.getByRole("button", { name: "Make it square" }).click();
  await page.getByRole("button", { name: "Border colour #000000" }).click();
  const save = async () => {
    await page.getByRole("button", { name: "Add border to 1 image" }).click();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download wide-border.png" }).click({ timeout: 30_000 })]);
    return readPng(readFileSync(await dl.path()));
  };
  // 5% of the shorter side (10 px) on every side, then the short sides filled out to a square.
  const square = await save();
  expect([square.width, square.height]).toEqual([320, 320]);
  expect(Array.from(square.rgba.slice(0, 4))).toEqual([0, 0, 0, 255]);
  const mid = (160 * 320 + 160) * 4;
  expect(Array.from(square.rgba.slice(mid, mid + 4))).toEqual([220, 30, 60, 255]);

  // Rounded corners leave the outside see-through.
  await page.getByRole("button", { name: "Change settings" }).click();
  const round = page.getByRole("slider", { name: "Roundness" });
  await round.focus();
  for (let k = 0; k < 10; k++) await round.press("ArrowRight");
  await expect(page.getByText("The corners outside become see-through")).toBeVisible();
  const rounded = await save();
  expect(rounded.rgba[3]).toBe(0);
  expect(rounded.rgba[mid + 3]).toBe(255);
  // The photo (at 10, 60) gets round corners too, so the frame follows them: just inside its corner is frame, not photo.
  const nook = (62 * 320 + 12) * 4;
  expect(Array.from(rounded.rgba.slice(nook, nook + 4))).toEqual([0, 0, 0, 255]);
  // The result screen lines the photo up inside its frame to compare.
  await expect(page.getByRole("group", { name: "Compare wide-border.png before and after" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Adjust quality: auto fix stretches a dull photo, and sharpening shows in the preview", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/adjust-quality");
  // A grey photo with a slightly lighter box: flat, dull light.
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("dull.png", 400, 300, [110, 110, 110], [150, 150, 150])]);
  await expect(page.getByLabel("Before: dull.png")).toBeVisible();
  await expect(page.getByRole("switch", { name: "Auto fix light" })).toBeChecked();
  // The After side differs from the Before side.
  const changed = () =>
    page.evaluate(() => {
      const [b, a] = ['canvas[aria-label="Before: dull.png"]', 'canvas[aria-label="After: dull.png"]'].map((q) => {
        const c = document.querySelector<HTMLCanvasElement>(q)!;
        return c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
      });
      let diff = 0;
      for (let i = 0; i < b.length; i += 4) diff += Math.abs(b[i] - a[i]);
      return diff;
    });
  await expect.poll(changed).toBeGreaterThan(0);
  // Close up shows the middle at full size, still compared.
  await page.getByRole("button", { name: "Close up" }).click();
  await expect.poll(changed).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Fix 1 image" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download dull-fixed.png" }).click({ timeout: 30_000 })]);
  const { rgba, width } = readPng(readFileSync(await dl.path()));
  const at = (x: number, y: number) => rgba[(y * width + x) * 4];
  // The gap between the box and the background is much bigger than the 40 it was.
  expect(at(200, 150) - at(20, 20)).toBeGreaterThan(80);
  expect(errors).toEqual([]);
});

test("Adjust quality: with several photos you pick which one the preview shows", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/adjust-quality");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("one.png", 300, 200), pngWithBox("two.png", 200, 300, [90, 90, 90])]);
  await expect(page.getByLabel("Before: one.png")).toBeVisible();
  await expect(page.getByText("one.png · 1 of 2")).toBeVisible();
  // Click the second photo in the list.
  await page.getByRole("button", { name: "Preview two.png" }).click();
  await expect(page.getByLabel("Before: two.png")).toBeVisible();
  await expect(page.getByRole("button", { name: "Preview two.png" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Previewing")).toBeVisible();
  // Or step with the arrows.
  await page.getByRole("button", { name: "Next image" }).click();
  await expect(page.getByLabel("Before: one.png")).toBeVisible();
  // The result screen compares each photo too.
  await page.getByRole("button", { name: "Fix 2 images" }).click();
  await expect(page.getByRole("group", { name: "Compare one-fixed.png before and after" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Next image" }).click();
  await expect(page.getByRole("group", { name: "Compare two-fixed.png before and after" })).toBeVisible();
  expect(errors).toEqual([]);
});
