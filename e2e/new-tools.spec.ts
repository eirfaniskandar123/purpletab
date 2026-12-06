import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { png, pngWithBox, readPng, watchErrors } from "./helpers";

test("Pixel Profile Maker: draw, load a character, undo and download", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/pixel-profile-maker");
  const board = page.getByRole("img", { name: /Pixel canvas/ }).or(page.locator("canvas[aria-label^='Pixel canvas']"));
  await expect(board.first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Cat" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Bunny" }).click();
  await expect(page.getByRole("status")).toContainText("Loaded Bunny");
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();

  // Draw with mirror on, then switch to 32 × 32.
  await page.getByRole("button", { name: "Mirror drawing" }).click();
  const box = (await board.first().boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.1, box.y + box.height * 0.1);
  await page.getByRole("button", { name: "32 × 32" }).click();
  await expect(page.getByRole("status")).toContainText("32 × 32");

  await page.getByRole("button", { name: "1024 px" }).click();
  await page.getByRole("button", { name: "Round" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  expect(dl.suggestedFilename()).toBe("pixel-profile-1024-round.png");
  const img = readPng(readFileSync(await dl.path()));
  expect([img.width, img.height]).toEqual([1024, 1024]);
  expect(img.rgba[3]).toBe(0); // round: the corner is transparent
  expect(img.rgba[(512 * 1024 + 512) * 4 + 3]).toBe(255);

  // The drawing survives a reload.
  await page.reload();
  await expect(page.getByRole("button", { name: "32 × 32" })).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("Image to PDF: two pages in order", async ({ page }) => {
  await page.goto("/image-to-pdf");
  await page.locator('input[type="file"]').first().setInputFiles([png("first.png", 1200, 800), png("second.png", 600, 900)]);
  await expect(page.getByText("2 pages", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Move second.png earlier" }).click();
  await page.getByRole("button", { name: "Create PDF" }).click();
  await expect(page.getByRole("heading", { name: "Done. Your PDF is ready." })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(dl.suggestedFilename()).toBe("purpletab-images.pdf");
  const bytes = readFileSync(await dl.path());
  expect(bytes.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPageCount()).toBe(2);
  // second.png (portrait) was moved first, so page 1 is portrait and page 2 landscape (A4, auto orientation).
  const [p1, p2] = doc.getPages();
  expect(p1.getWidth()).toBeLessThan(p1.getHeight());
  expect(p2.getWidth()).toBeGreaterThan(p2.getHeight());
});

test("Add watermark: live preview and download", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/add-watermark");
  await page.locator('input[type="file"]').first().setInputFiles([png("photo.png", 1000, 700)]);
  await expect(page.getByLabel("Preview of the watermark on your first image")).toBeVisible();
  await page.getByLabel("Text", { exact: true }).fill("© PurpleTab test");
  await page.getByLabel("Repeat across the image").click();
  await page.getByRole("button", { name: "Watermark 1 image" }).click();
  await expect(page.getByRole("heading", { name: /^Done\./ })).toBeVisible({ timeout: 30_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download", exact: true }).click()]);
  expect(dl.suggestedFilename()).toBe("photo-watermarked.png");
  const before = readPng(png("photo.png", 1000, 700).buffer);
  const after = readPng(readFileSync(await dl.path()));
  expect(Buffer.compare(Buffer.from(before.rgba), Buffer.from(after.rgba))).not.toBe(0);
  expect(errors).toEqual([]);
});

test("HEIC to JPG takes iPhone photos and refuses other files with a reason", async ({ page }) => {
  await page.goto("/heic-to-jpg");
  await expect(page.getByText(/HEIC, HEIF/).first()).toBeVisible();
  const accept = await page.locator('input[type="file"]').first().getAttribute("accept");
  expect(accept).toContain(".heic");
  await page.locator('input[type="file"]').first().setInputFiles([png("not-a-heic.png", 100, 100)]);
  await expect(page.getByText(/not-a-heic\.png: this tool takes HEIC, HEIF/)).toBeVisible();

  // A damaged HEIC: the decoder must load under the site's strict CSP and fail with a clear message.
  const csp: string[] = [];
  page.on("console", (m) => /Content Security Policy/.test(m.text()) && csp.push(m.text()));
  const junk = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypheic", "latin1"), Buffer.alloc(400, 7)]);
  await page.locator('input[type="file"]').first().setInputFiles([{ name: "IMG_0001.HEIC", mimeType: "", buffer: junk }]);
  await expect(page.getByText("IMG_0001.HEIC: couldn't read this image")).toBeVisible({ timeout: 30_000 });
  expect(csp).toEqual([]);
});

test("Blur & pixelate: draw a box and download", async ({ page }) => {
  await page.goto("/blur-image");
  await page.locator('input[type="file"]').first().setInputFiles([png("street.png", 800, 600)]);
  const canvas = page.getByLabel(/Image preview\. Drag to draw a box/);
  await expect(canvas).toBeVisible();
  const b = (await canvas.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.7, b.y + b.height * 0.7, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByText("1 area hidden. Drag again to add more.")).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download", exact: true }).click()]);
  expect(dl.suggestedFilename()).toBe("street-pixelated.png");
  expect(readPng(readFileSync(await dl.path())).width).toBe(800);
});

test("Remove background: plain background becomes transparent, subject stays", async ({ page }) => {
  await page.goto("/remove-background");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("logo.png")]);
  await expect(page.getByText("#FFFFFF")).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  expect(dl.suggestedFilename()).toBe("logo-no-background.png");
  const img = readPng(readFileSync(await dl.path()));
  expect(img.rgba[3]).toBe(0);
  const mid = (150 * img.width + 200) * 4;
  expect(Array.from(img.rgba.slice(mid, mid + 4))).toEqual([220, 30, 60, 255]);
});

test("Color palette: finds the colours and opens a theme in Theme Builder", async ({ page }) => {
  await page.goto("/color-palette");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("brand.png", 400, 300, [255, 255, 255], [124, 58, 237])]);
  await expect(page.getByRole("button", { name: "Copy HEX #7C3AED" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy HEX #FFFFFF" })).toBeVisible();
  await page.getByRole("button", { name: "JSON" }).click();
  await expect(page.locator("pre")).toContainText('"hex": "#7c3aed"');
  // The purple box is the main colour, not the bigger white background.
  const card = page.locator("li").filter({ has: page.getByRole("button", { name: "Copy HEX #7C3AED" }) });
  await expect(card.getByText("Main", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Open all in Theme Builder" }).click();
  await expect(page).toHaveURL(/\/theme-builder$/);
  await expect(page.getByLabel("Theme name")).toHaveValue("From my palette");
  // It opens on the Colour step: the main colour as primary, the rest as your own colours.
  await page.locator("[id=\"chip-primary\"]").click();
  await expect(page.getByLabel("Primary colour code")).toHaveValue("#7c3aed");
  await page.locator("[id=\"chip-x:0\"]").click();
  await expect(page.getByLabel("Name of this colour")).toHaveValue("paper");
  await expect(page.getByLabel("paper colour code")).toHaveValue("#ffffff");
  // Make it the main colour: the two swap, and the hue name follows the colour.
  await page.getByRole("button", { name: "Make this the main colour" }).click();
  await page.locator("[id=\"chip-primary\"]").click();
  await expect(page.getByLabel("Primary colour code")).toHaveValue("#ffffff");
  await page.locator("[id=\"chip-x:0\"]").click();
  await expect(page.getByLabel("Name of this colour")).toHaveValue("violet");
  await expect(page.getByLabel("violet colour code")).toHaveValue("#7c3aed");
});

test("Social media sizes: make the common sizes as a ZIP", async ({ page }) => {
  await page.goto("/social-media-sizes");
  await page.locator('input[type="file"]').first().setInputFiles([png("poster.png", 1600, 1200)]);
  await page.getByRole("button", { name: "Fit (whole image)" }).click();
  await page.getByRole("button", { name: /^Create 6 sizes/ }).click();
  await expect(page.getByRole("heading", { name: "Done. 6 sizes are ready." })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("1080 × 1920 ·", { exact: false })).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download all (ZIP)" }).click()]);
  expect(dl.suggestedFilename()).toBe("poster-social-sizes.zip");
});

test("About, Contact, app manifest, offline support and share images", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { name: "About PurpleTab" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Remove background" }).first()).toBeVisible();
  await page.goto("/contact");
  await expect(page.getByRole("heading", { name: "Contact" })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "About" })).toBeVisible();

  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest.short_name).toBe("PurpleTab");
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  const sw = await page.request.get("/sw.js");
  expect(sw.status()).toBe(200);
  expect(sw.headers()["cache-control"]).toContain("no-cache");
  const og = await page.request.get("/og/remove-background");
  expect(og.headers()["content-type"]).toContain("image/png");
  await page.goto("/remove-background");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/og\/remove-background$/);
});

test("recently used tools appear on the home page", async ({ page }) => {
  await page.goto("/compress-image");
  await page.goto("/color-palette");
  await page.goto("/");
  const recent = page.getByRole("region", { name: "Recently used" }).or(page.locator("section[aria-labelledby='recent-heading']"));
  await expect(recent.first().getByRole("link", { name: "Color palette" })).toBeVisible();
  await expect(recent.first().getByRole("link", { name: "Compress image" })).toBeVisible();
  await recent.first().getByRole("button", { name: "Clear" }).click();
  await expect(page.locator("#recent-heading")).toHaveCount(0);
});

test("home drop zone offers one-image tools for a single file", async ({ page }) => {
  await page.goto("/");
  await page.locator('input[type="file"]').first().setInputFiles([pngWithBox("one.png")]);
  await expect(page.getByRole("button", { name: "Remove background" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Image to PDF" })).toBeVisible();
});
