import { expect, test } from "@playwright/test";
import { watchErrors } from "./helpers";

test("a tool page shows its guide, with tables that fit a phone", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [slug, heading, cell] of [
    ["compress-pdf", "Results on three kinds of PDF", "470 KB"],
    ["csv-to-sql", "Types in each database", "NUMERIC"],
    ["merge-pdf", "What carries over", "Left out"],
  ]) {
    await page.goto(`/${slug}`);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByRole("region", { name: heading }).getByText(cell, { exact: false }).first()).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
  expect(errors).toEqual([]);
});

test("the four guides fit a phone, with working pictures and one orange button", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/guides");
  const hrefs = await page.locator('main a[href^="/guides/"]').evaluateAll((l) => l.map((a) => a.getAttribute("href")!));
  expect(new Set(hrefs).size).toBe(4);
  for (const href of hrefs) {
    await page.goto(href);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "How this was tested" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), href).toBeLessThanOrEqual(360);
    expect(await page.locator("main a.bg-cta:visible, main button.bg-cta:visible").count(), href).toBe(1);
    for (const img of await page.locator("article img:visible").all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth), { message: href }).toBeGreaterThan(0);
    }
  }
  expect(errors).toEqual([]);
});

test("the PDF guide's planner and level pictures answer to the controls", async ({ page }) => {
  await page.goto("/guides/pdf-upload-limit");
  await expect(page.getByText("Use Balanced.", { exact: true })).toBeVisible();
  const limit = page.getByRole("group", { name: "Limit" });
  await limit.getByRole("button", { name: "25 MB" }).click();
  await expect(page.getByText("It should fit as it is.")).toBeVisible();
  await limit.getByRole("button", { name: "1 MB", exact: true }).click();
  await page.locator("#guide-pages").fill("40");
  await expect(page.getByText("Split it, or take pages out.")).toBeVisible();
  await page.getByRole("group", { name: "Level to compare" }).getByRole("button", { name: "Balanced" }).click();
  await expect(page.getByAltText("The same place after Balanced")).toBeVisible();
  await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Still too big" }).click();
  await expect(page.getByRole("heading", { name: "Still too big" })).toBeInViewport();
});

test("guides open from the menu, the footer, a tool page and search", async ({ page }) => {
  await page.goto("/compress-pdf");
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("region", { name: "Section preview" }).getByRole("link", { name: /^Guides/ }).click();
  await expect(page).toHaveURL(/\/guides$/);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Guides" })).toHaveAttribute("href", "/guides");
  await page.goto("/clean-up-sheet");
  await page.getByRole("navigation", { name: "Guides with this tool" }).getByRole("link", { name: /Join monthly Excel files/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Join monthly Excel files into one sheet" })).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /Search tools/ }).fill("upload limit");
  await page.getByRole("option", { name: /Get a PDF under an upload limit/ }).click();
  await expect(page).toHaveURL(/\/guides\/pdf-upload-limit$/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("navigation", { name: "All sections" }).getByRole("link", { name: /^Guides/ }).click();
  await expect(page).toHaveURL(/\/guides$/);
});

test("the Contact page has an address to write to", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/contact");
  await expect(page.getByRole("link", { name: "hello@localtab.cc" })).toHaveAttribute("href", "mailto:hello@localtab.cc");
  await expect(page.getByRole("heading", { name: "Reporting a problem" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("no page promises something unfinished", async ({ page }) => {
  for (const path of ["/ai-tools", "/bootstrap", "/subtitles", "/gif-maker"]) {
    const html = await (await page.request.get(path)).text();
    expect(html, path).not.toMatch(/coming soon|coming later|come later|placeholder preview|>Soon</i);
  }
});

test("no empty ad boxes on the home page, section pages and tools", async ({ page }) => {
  for (const path of ["/", "/image-tools", "/pdf-tools", "/bootstrap", "/design-tools", "/creator-tools", "/data-tools", "/text-tools", "/file-tools", "/media-tools", "/research-tools", "/tools", "/merge-pdf"]) {
    // The page as served: Google's own script adds a hidden frame with the same label later.
    const html = await (await page.request.get(path)).text();
    expect(html.split('aria-label="Advertisement"').length, path).toBe(html.split('data-ad-slot="').length);
  }
});

test("the Bootstrap+ page copies the two setup lines", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/bootstrap");
  await page.getByRole("button", { name: "Copy the two lines" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('<script src="js/ui.js" defer></script>');
});

test("component pages say when to use them, on a phone too", async ({ page }) => {
  const errors = watchErrors(page);
  for (const [path, heading, text] of [
    ["/components/switch", "Saving straight away", "boolean() matters here"],
    ["/components/pie-chart", "Grouping small parts", "keeps Other at the end"],
    ["/components/utilities/hover-and-focus", "What there isn't", "No screen sizes in front."],
  ]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(page.getByText(text).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: heading, exact: true }).click();
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeInViewport();
  }
  expect(errors).toEqual([]);
});

test("code is readable in light and dark", async ({ browser }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    const context = await browser.newContext({ colorScheme });
    const page = await context.newPage();
    for (const path of ["/components/checkbox", "/icons"]) {
      await page.goto(path);
      await page.locator("pre span").first().waitFor();
      const worst = await page.evaluate(() => {
        const draw = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const light = (colour: string) => {
          draw.clearRect(0, 0, 1, 1);
          draw.fillStyle = colour;
          draw.fillRect(0, 0, 1, 1);
          const [r, g, b] = [...draw.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const back = light(getComputedStyle(document.documentElement).getPropertyValue("--surface").trim());
        return Math.min(
          ...[...document.querySelectorAll("main pre, main pre span")].map((e) => {
            const text = light(getComputedStyle(e).color);
            return (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
          }),
        );
      });
      expect(worst, `${path} in ${colorScheme}`).toBeGreaterThanOrEqual(4.5);
    }
    await context.close();
  }
});
