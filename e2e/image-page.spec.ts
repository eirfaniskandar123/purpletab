import { expect, type Page, test } from "@playwright/test";
import { pngWithBox, watchErrors } from "./helpers";

const papers = (page: Page) => page.locator(".fp-paper:visible");
const paper = (page: Page, name: string) => papers(page).filter({ has: page.locator("b", { hasText: new RegExp(`^${name}$`) }) });
const choose = (page: Page, files: Parameters<ReturnType<Page["locator"]>["setInputFiles"]>[0]) => page.locator('main input[type="file"]').setInputFiles(files);

/** The page answers once React runs. */
async function open(page: Page) {
  await page.goto("/image-tools");
  await expect(page.locator(".fp-play").first()).toBeVisible({ timeout: 15_000 });
}

test("image page: the folder holds every tool, and its tabs keep some of them", async ({ page }) => {
  const errors = watchErrors(page);
  const html = await (await page.request.get("/image-tools")).text();
  expect(html.split('class="fp-paper"').length - 1).toBe(26);
  await open(page);
  await expect(papers(page)).toHaveCount(26);
  const tab = page.getByRole("button", { name: /^Change format/ });
  await tab.click();
  await expect(tab).toHaveAttribute("aria-pressed", "true");
  await expect(papers(page).locator("b")).toHaveText(["HEIC to JPG", "Convert to JPG", "Convert to PNG", "Convert to WebP", "SVG to PNG"]);
  await page.getByRole("button", { name: /^All/ }).click();
  await expect(papers(page)).toHaveCount(26);
  // The footer's drawings have their colours here too, without the homepage's styles.
  expect(await page.locator(".foot-paper .p-kind").first().evaluate((e) => getComputedStyle(e).fill)).not.toBe("rgb(0, 0, 0)");
  expect(errors).toEqual([]);
});

test("image page: a chosen photo stands on the papers and goes along to the tool", async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await choose(page, pngWithBox("photo.png"));
  await expect(page.getByText("Pick what to do with your photo.")).toBeVisible();
  await expect(page.getByText("photo.png")).toBeVisible();
  const pic = (name: string) => paper(page, name).locator(".fp-photo").first().evaluate((e) => getComputedStyle(e).backgroundImage);
  expect(await pic("Crop image")).toContain("blob:");
  // A PNG isn't an iPhone photo, so that paper keeps the balloon.
  expect(await pic("HEIC to JPG")).toContain("balloon");
  await page.getByRole("button", { name: /^All \d+ tools for this photo$/ }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Image to PDF/ }).or(page.getByRole("dialog").getByRole("button", { name: /^Show all/ })).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await paper(page, "Crop image").click();
  await expect(page).toHaveURL(/\/crop-image$/);
  await expect(page.getByRole("main").getByText("photo.png")).toBeVisible({ timeout: 20_000 });
  expect(errors).toEqual([]);
});

test("image page: a tool that can't open the photo opens empty, and the balloon can come back", async ({ page }) => {
  await open(page);
  await choose(page, [pngWithBox("a.png"), pngWithBox("b.png")]);
  await expect(page.getByText("Pick what to do with your 2 photos.")).toBeVisible();
  await page.getByRole("button", { name: "Use the balloon again" }).click();
  await expect(page.getByRole("button", { name: "Choose a photo" })).toBeFocused();
  await choose(page, pngWithBox("photo.png"));
  await expect(page.getByText("Pick what to do with your photo.")).toBeVisible();
  await paper(page, "SVG to PNG").click();
  await expect(page).toHaveURL(/\/svg-to-png$/);
  await expect(page.locator("main .dropzone.min-h-72")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("main").getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
});

test("image page: other files get the list of tools, and a broken picture gets a plain answer", async ({ page }) => {
  await open(page);
  await choose(page, { name: "note.txt", mimeType: "text/plain", buffer: Buffer.from("Four words are here") });
  await expect(page.getByRole("dialog")).toContainText("note.txt");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Choose a photo" })).toBeFocused();
  await choose(page, { name: "bad.png", mimeType: "image/png", buffer: Buffer.from("nope") });
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("This browser can't show that picture. Try a JPG or PNG.");
  await expect(page.getByRole("button", { name: "Choose a photo" })).toBeVisible();
});

test("image page on a phone: three papers in a row, nothing sideways, and asking for a tool opens the form", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const tops = await papers(page).evaluateAll((all) => all.slice(0, 4).map((e) => Math.round((e as HTMLElement).offsetTop + e.parentElement!.offsetTop)));
  expect(tops[2]).toBe(tops[0]);
  expect(tops[3]).toBeGreaterThan(tops[0]);
  for (const b of await page.locator(".fp-tabs button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.getByRole("button", { name: /^Missing a tool\?/ }).click();
  await expect(page.getByRole("dialog", { name: "Tool request" })).toBeInViewport();
  await expect(page.getByLabel("What should it do?")).toBeFocused();
});
