import { expect, test, type Page } from "@playwright/test";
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
  expect(dl.suggestedFilename()).toBe("localtab-images.pdf");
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
  await page.getByLabel("Text", { exact: true }).fill("© LocalTab test");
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

/** An orange ball on a busy background of many colours, as base64 PNG: Plain background can't do this one. */
function ballPng(page: Page): Promise<string> {
  return page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 600;
    const x = c.getContext("2d")!;
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 400; i++) {
      x.fillStyle = `hsl(${r() * 360} 45% ${35 + r() * 40}%)`;
      x.fillRect(r() * 800, r() * 600, 20 + r() * 90, 20 + r() * 90);
    }
    const g = x.createRadialGradient(360, 250, 20, 400, 300, 170);
    g.addColorStop(0, "#ffb36b");
    g.addColorStop(1, "#d9480f");
    x.fillStyle = g;
    x.beginPath();
    x.arc(400, 300, 160, 0, 7);
    x.fill();
    return c.toDataURL("image/png").split(",")[1];
  });
}

test("Remove background: Auto (AI) cuts out a photo, Compare shows before and after, the brush touches up", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/remove-background");
  const data = await ballPng(page);
  await page.locator('input[type="file"]').first().setInputFiles({ name: "ball.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") });
  await expect(page.getByRole("button", { name: "Auto (AI)" })).toHaveAttribute("aria-pressed", "true");
  const download = page.getByRole("button", { name: "Download PNG" });
  await expect(download).toBeEnabled({ timeout: 90_000 });

  const save = async () => {
    const [dl] = await Promise.all([page.waitForEvent("download"), download.click()]);
    expect(dl.suggestedFilename()).toBe("ball-no-background.png");
    return readPng(readFileSync(await dl.path()));
  };
  const alpha = (img: { width: number; rgba: Uint8Array }, x: number, y: number) => img.rgba[(y * img.width + x) * 4 + 3];
  const first = await save();
  expect(alpha(first, 400, 300)).toBeGreaterThan(200);
  expect(alpha(first, 10, 10)).toBeLessThan(30);
  expect(alpha(first, 790, 590)).toBeLessThan(30);

  // Compare: a slider over the preview, with the original on one side.
  const compare = page.getByRole("button", { name: "Compare" });
  await compare.click();
  const knob = page.getByRole("slider", { name: "Before and after" });
  await expect(knob).toHaveAttribute("aria-valuenow", "50");
  await knob.press("ArrowLeft");
  await expect(knob).toHaveAttribute("aria-valuenow", "45");
  // Dragging past the edge of the image doesn't make the preview scroll sideways.
  const stage = page.locator("section[aria-label='Preview'] canvas").first().locator("../..");
  const noSideScroll = () => stage.evaluate((el) => el.scrollWidth <= el.clientWidth);
  const kb = (await knob.boundingBox())!;
  await page.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2);
  await page.mouse.down();
  await page.mouse.move(kb.x + 900, kb.y, { steps: 6 });
  await page.mouse.up();
  await expect(knob).toHaveAttribute("aria-valuenow", "100");
  expect(await noSideScroll()).toBe(true);
  await page.getByRole("button", { name: "Comparing" }).click();
  await expect(knob).toBeHidden();

  // Erase the middle of the ball, then undo it.
  await page.getByRole("button", { name: "Erase" }).click();
  const box = (await page.getByLabel("Preview of your image").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  // A stroke that runs off the image doesn't either.
  await page.mouse.move(box.x + box.width - 5, box.y + 5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 300, box.y + 5, { steps: 6 });
  expect(await noSideScroll()).toBe(true);
  await page.mouse.up();
  await page.getByRole("button", { name: "Undo" }).click();
  const erased = await save();
  expect(alpha(erased, 400, 300)).toBe(0);
  await page.getByRole("button", { name: "Undo" }).click();
  expect(alpha(await save(), 400, 300)).toBeGreaterThan(200);
  await expect(page.getByRole("button", { name: "Redo" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test.describe("Remove background on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a swipe over the image scrolls instead of painting, until you pick a tool", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/remove-background");
    await page.locator('input[type="file"]').first().setInputFiles({ name: "ball.png", mimeType: "image/png", buffer: Buffer.from(await ballPng(page), "base64") });
    await expect(page.getByRole("button", { name: "Download PNG" })).toBeEnabled({ timeout: 90_000 });
    const preview = page.getByLabel("Preview of your image");
    await preview.scrollIntoViewIfNeeded();
    const cdp = await page.context().newCDPSession(page);
    const swipe = async () => {
      const b = (await preview.boundingBox())!;
      const x = b.x + b.width / 2;
      const y = b.y + b.height * 0.7;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      // At a finger's pace, and still before lifting it: an instant swipe looks like a fling, and the next tap would only stop it.
      for (let k = 1; k <= 6; k++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - k * 25 }] });
        await page.waitForTimeout(30);
      }
      await page.waitForTimeout(150);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const undo = page.getByRole("button", { name: "Undo" });
    await swipe();
    await expect(undo).toBeDisabled();
    // After picking Erase, the same swipe paints.
    await page.getByRole("button", { name: "Erase" }).tap();
    await expect(preview.locator("..")).toHaveClass(/touch-none/);
    await swipe();
    await expect(undo).toBeEnabled();
  });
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
  await expect(page.getByRole("heading", { name: "About LocalTab" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Remove background" }).first()).toBeVisible();
  await page.goto("/contact");
  await expect(page.getByRole("heading", { name: "Contact" })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "About" })).toBeVisible();

  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest.short_name).toBe("LocalTab");
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  const sw = await page.request.get("/sw.js");
  expect(sw.status()).toBe(200);
  expect(sw.headers()["cache-control"]).toContain("no-cache");
  const og = await page.request.get("/og/remove-background.png");
  expect(og.headers()["content-type"]).toContain("image/png");
  await page.goto("/remove-background");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/og\/remove-background\.png$/);
});
