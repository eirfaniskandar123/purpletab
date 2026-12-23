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
