import { expect, type Page, test } from "@playwright/test";
import { drop, pngWithBox, watchErrors } from "./helpers";

const names = (page: Page) => page.locator(".fp-tools a");
const said = (page: Page) => page.locator(".fp-stage-front b");

/** Once React runs, a name that is pointed at shows its picture. */
async function open(page: Page) {
  await page.goto("/image-tools");
  await expect(async () => {
    await page.mouse.move(2, 2);
    await page.getByRole("link", { name: "Crop image" }).hover();
    await expect(said(page)).toHaveText("Crop image", { timeout: 1000 });
  }).toPass({ timeout: 20_000 });
}

test("image page: every tool by name, and pointing at one shows what it does", async ({ page }) => {
  const errors = watchErrors(page);
  const html = await (await page.request.get("/image-tools")).text();
  expect(html.split("data-slug=").length - 1).toBe(26);
  await open(page);
  await expect(names(page)).toHaveCount(26);
  await expect(page.locator(".fp-tools h2")).toHaveText(["Make smaller", "Change format", "Fix & edit", "Make graphics"]);
  await expect(page.locator(".fp-stage .fp-art svg").first()).toBeVisible();
  await page.getByRole("link", { name: "GIF maker" }).hover();
  await expect(said(page)).toHaveText("GIF maker");
  await page.mouse.move(2, 2);
  await expect(said(page)).toHaveText("One photo, 26 tools");
  // The keyboard shows them too.
  await page.getByRole("link", { name: "Resize image" }).focus();
  await page.keyboard.press("Tab");
  await expect(said(page)).toHaveText("Crop image");
  // The footer's drawings have their colours here too, without the homepage's styles.
  expect(await page.locator(".foot-paper .p-kind").first().evaluate((e) => getComputedStyle(e).fill)).not.toBe("rgb(0, 0, 0)");
  expect(errors).toEqual([]);
});

test("image page: no button for a photo, and a dropped one gets the tools that open it", async ({ page }) => {
  await open(page);
  await expect(page.locator('main input[type="file"]')).toHaveCount(0);
  await drop(page, [pngWithBox("photo.png")]);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("photo.png");
  await dialog.getByRole("button", { name: /^Compress image/ }).click();
  await expect(page).toHaveURL(/\/compress-image$/);
  await expect(page.getByRole("main").getByText("photo.png").first()).toBeVisible({ timeout: 20_000 });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  test("image page: the photo stays at the top, scrolling picks the name, and a tap opens the tool", async ({ page }) => {
    await page.goto("/image-tools");
    await expect(said(page)).toHaveText("Compress image", { timeout: 20_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    for (const a of await names(page).all()) expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.evaluate(() => scrollTo({ top: 700, behavior: "instant" }));
    await expect(said(page)).not.toHaveText("Compress image");
    const picked = page.locator(".fp-tools a[data-on]");
    await expect(said(page)).toHaveText(await picked.innerText());
    await expect(page.locator(".fp-stage-front")).toBeInViewport();
    const href = await picked.getAttribute("href");
    await picked.tap();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
  });
});
