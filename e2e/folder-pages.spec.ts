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

const PAGES: [string, string, number][] = [
  ["/image-tools", "Image tools", 26],
  ["/pdf-tools", "PDF tools", 16],
  ["/design-tools", "Design tools", 12],
  ["/creator-tools", "Creator tools", 26],
  ["/data-tools", "Excel & data tools", 16],
  ["/text-tools", "Text & code tools", 20],
  ["/file-tools", "File tools", 6],
  ["/media-tools", "Media tools", 12],
  ["/research-tools", "Research tools", 11],
  ["/ai-tools", "AI tools", 4],
];

for (const [path, title, count] of PAGES) {
  test(`${title}: every name fits, its picture shows, and the page has one bar and one footer`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 1024, height: 700 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(names(page)).toHaveCount(count);
    await expect(page.getByRole("banner")).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
    await expect(page.locator(".fp-next a")).toHaveCount(4);
    const last = names(page).last();
    await expect(async () => {
      await page.mouse.move(2, 2);
      await last.hover();
      await expect(said(page)).toHaveText(await last.innerText(), { timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    // A drawing, not the tool's icon.
    await expect(page.locator(".fp-stage .fp-icon")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1024);
    // No name runs into the next column or under the folder.
    const over = await page.evaluate(() => {
      const folder = document.querySelector(".fp-stage")!.getBoundingClientRect().left;
      return [...document.querySelectorAll<HTMLElement>(".fp-tools a")].filter((a) => a.scrollWidth > a.clientWidth || a.getBoundingClientRect().right > folder).map((a) => a.textContent);
    });
    expect(over).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test.describe("each folder on a phone", () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  for (const [path, title] of PAGES)
    test(`${title}: starts with the first name, and nothing runs off the side`, async ({ page }) => {
      await page.goto(path);
      await expect(said(page)).toHaveText(await names(page).first().innerText(), { timeout: 20_000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });
});

for (const width of [320, 360, 402])
  test(`section pages at ${width} px: the folder keeps one height and shows every description in full`, async ({ browser }) => {
    test.setTimeout(90_000);
    const context = await browser.newContext({ viewport: { width, height: 740 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    for (const id of ["image", "pdf", "design", "creator", "data", "text", "file", "media", "research", "ai"]) {
      await page.goto(`/${id}-tools`);
      await expect(page.locator(".fp-tools a[data-on]")).toHaveCount(1);
      const seen = await page.evaluate(async () => {
        const stage = document.querySelector(".fp-stage")!;
        const heights = new Set<number>();
        const picked = new Set<string>();
        const cut: string[] = [];
        const rows = [...document.querySelectorAll(".fp-tools a")];
        for (const row of rows) {
          // The folder moves with the page until it sticks, so this takes a few steps near the top.
          for (let i = 0; i < 20; i++) {
            const left = row.getBoundingClientRect().top - stage.getBoundingClientRect().bottom - 58;
            scrollBy({ top: left, behavior: "instant" });
            await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
            if (Math.abs(left) < 2) break;
          }
          const name = document.querySelector(".fp-tools a[data-on]")!.textContent!;
          const text = document.querySelector(".fp-stage-front p")!;
          picked.add(name);
          heights.add(Math.round(stage.getBoundingClientRect().height));
          if (text.scrollHeight > text.clientHeight + 1) cut.push(name);
        }
        return { heights: heights.size, cut, missed: rows.length - picked.size };
      });
      expect(seen, id).toEqual({ heights: 1, cut: [], missed: 0 });
    }
    await context.close();
  });
