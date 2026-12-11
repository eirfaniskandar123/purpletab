import { expect, test } from "@playwright/test";
import { watchErrors } from "./helpers";

test("home: the wall, the tools by group and the links", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page).toHaveTitle(/PurpleTab/);
  await expect(page.getByRole("heading", { level: 1, name: "Tools for your images. A design kit for your app." })).toBeVisible();
  await expect(page.getByRole("region", { name: "A few of the tools and components" })).toBeAttached();
  const tools = page.locator("#tools");
  await expect(tools.getByRole("heading", { level: 2, name: /^\d+ free image tools$/ })).toBeVisible();
  await expect(tools.getByRole("link", { name: /^Make smaller/ })).toHaveAttribute("href", "/tools#optimize");
  await expect(tools.getByRole("link", { name: /^HEIC to JPG/ })).toHaveAttribute("href", "/heic-to-jpg");
  await expect(tools.getByRole("link", { name: "Browse all tools" })).toHaveAttribute("href", "/tools");
  await expect(page.locator("#kit").getByRole("link", { name: /^Button/ })).toHaveAttribute("href", "/components/button");
  await expect(page.locator("#kit").getByRole("link", { name: "Browse components" })).toHaveAttribute("href", "/components");
  await expect(page.locator("#icons").getByRole("link", { name: "Browse icons" })).toHaveAttribute("href", "/icons");
  await expect(page.locator("#theme").getByRole("link", { name: "Open Theme Builder" })).toHaveAttribute("href", "/theme-builder");
  expect(errors).toEqual([]);
});

test("tools page: groups, filters and search", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/tools");
  await expect(page.getByRole("heading", { level: 1, name: "One tool for each job" })).toBeVisible();
  const grid = page.locator("#tools");
  await expect(grid.getByRole("heading", { name: /^Make smaller/ })).toBeVisible();
  await page.getByRole("button", { name: /^Change format \d+$/ }).click();
  await expect(grid.getByRole("link", { name: /Convert to WebP/ })).toBeVisible();
  await expect(grid.getByRole("link", { name: /Compress image/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^All \d+$/ }).click();
  await page.getByLabel("Search tools").fill("theme");
  await expect(grid.getByRole("link", { name: /Theme Builder/ })).toBeVisible();
  await expect(grid.getByRole("heading", { name: /^For developers/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("tools page: a link from the home page opens that group", async ({ page }) => {
  await page.goto("/");
  await page.locator("#tools").getByRole("link", { name: /^Change format/ }).click();
  await expect(page).toHaveURL(/\/tools#convert$/);
  await expect(page.locator("#tools").getByRole("link", { name: /Convert to WebP/ })).toBeVisible();
  await expect(page.locator("#tools").getByRole("link", { name: /Compress image/ })).toHaveCount(0);
});

test("home: a colour picked on the page re-themes the page but not the navbar", async ({ page }) => {
  await page.goto("/");
  const accent = page.locator(".hero h1 em");
  const before = await accent.evaluate((el) => getComputedStyle(el).color);
  const navbarColour = () => page.getByRole("banner").evaluate((el) => getComputedStyle(el).getPropertyValue("--primary").trim());
  const navbarBefore = await navbarColour();
  await page.locator(".wall").getByRole("button", { name: "Teal" }).click();
  await expect.poll(() => accent.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(45, 212, 191)");
  expect(before).not.toBe("rgb(45, 212, 191)");
  // The same colour is picked in the Theme Builder picture too.
  await expect(page.locator("#theme").getByRole("button", { name: "Teal" })).toHaveAttribute("aria-pressed", "true");
  expect(await navbarColour()).toBe(navbarBefore);
});

test("home: click an icon to copy it, and open a question", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Copy the bell icon as SVG" }).click();
  await expect(page.getByRole("status")).toContainText("Copied the bell icon");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("<svg");
  const q = page.getByRole("button", { name: "Is it free?" });
  await expect(q).toHaveAttribute("aria-expanded", "false");
  await q.click();
  await expect(q).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("There is no account, no watermark")).toBeVisible();
  // One question is open at a time, and the open one closes again on a second click.
  await expect(page.getByRole("button", { name: "Do my images get uploaded?" })).toHaveAttribute("aria-expanded", "false");
  await q.click();
  await expect(q).toHaveAttribute("aria-expanded", "false");
});

for (const width of [390, 900, 1440]) {
  test(`home: nothing hidden by the wall's clip can be tabbed to (${width}px wide)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const clipped = await page.locator(".wallw").evaluate((wall) => {
      const box = wall.getBoundingClientRect();
      return [...wall.querySelectorAll<HTMLElement>("button, a, input, [tabindex]")]
        .filter((el) => el.getClientRects().length > 0 && !el.classList.contains("sr-only"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.bottom > box.bottom + 1 || r.top < box.top - 1;
        })
        .map((el) => el.outerHTML.slice(0, 60));
    });
    expect(clipped).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test("home: Choose an image in the headline opens the picker and lists tools", async ({ page }) => {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.locator(".hero").getByRole("button", { name: "Choose an image" }).click();
  await (await chooser).setFiles([{ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") }]);
  await expect(page.getByText("What do you want to do?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Compress image" })).toBeVisible();
});

test("navbar: the Tools menu has every group, and the design kit has its own links", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("banner");
  await expect(bar.getByText("by Eirfan")).toBeVisible();
  await bar.getByRole("button", { name: "Tools", exact: true }).hover();
  for (const g of ["Make smaller", "Change format", "Fix & edit", "Make graphics", "For developers"]) await expect(bar.getByText(g, { exact: true })).toBeVisible();
  await bar.getByRole("link", { name: "Color palette" }).click();
  await expect(page).toHaveURL(/\/color-palette$/);
  // The bar's own Icons link (named with its New tag). While the Tools menu closes, its Icons link
  // is briefly still in the page too.
  const iconsLink = bar.getByRole("link", { name: "Icons New", exact: true });
  await iconsLink.click();
  await expect(page).toHaveURL(/\/icons$/);
  await expect(iconsLink).toHaveAttribute("aria-current", "page");
});

test("keyboard users can open the Tools menu", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Tools", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: /Resize image/ }).first()).toBeVisible();
});

test("Ctrl+K searches tools, components and icons", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  const box = page.getByRole("combobox", { name: "Search tools, components and icons" });
  await expect(box).toBeFocused();
  await box.fill("heic");
  await expect(page.getByRole("option", { name: /HEIC to JPG/ })).toBeVisible();
  await box.fill("modal");
  await expect(page.getByRole("option", { name: /^Pop-up \(modal\)/ }).first()).toBeVisible();
  await box.fill("trash");
  await page.getByRole("option", { name: /Search icons for “trash”/ }).click();
  await expect(page).toHaveURL(/\/icons#search=trash$/);
  // The Icons page loads its icon data first, which can take a while when tests run side by side.
  await expect(page.getByLabel("Search icons")).toHaveValue("trash", { timeout: 15_000 });
  // Escape closes it.
  await page.keyboard.press("Control+k");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Search" })).toHaveCount(0);
});

test("security headers and AdSense tags are present", async ({ page }) => {
  const res = await page.goto("/");
  const h = res!.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  await expect(page.locator('meta[name="google-adsense-account"]')).toHaveAttribute("content", "ca-pub-8626316840788846");
  const ads = await page.request.get("/ads.txt");
  expect(await ads.text()).toContain("pub-8626316840788846");
});

test("legal pages mention analytics and advertising", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: /Vercel Web Analytics/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Google AdSense/ })).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByText(/use of PurpleTab/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "4. Code you copy" })).toBeVisible();
});

test("no links to the source code or open-source claims", async ({ page }) => {
  for (const path of ["/", "/about", "/contact", "/terms"]) {
    await page.goto(path);
    await expect(page.locator('a[href*="github.com"]')).toHaveCount(0);
    await expect(page.getByText(/MIT License|open-source set of tools|is open source under/)).toHaveCount(0);
  }
});

test("phone menu lists the tools", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: /^Components/ })).toBeVisible();
  await page.getByRole("dialog").getByRole("link", { name: "Crop image" }).click();
  await expect(page).toHaveURL(/\/crop-image$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("planned tools are not shown anywhere", async ({ page }) => {
  await page.goto("/tools");
  await expect(page.locator("#tools").getByText("Soon", { exact: true })).toHaveCount(0);
  await expect(page.locator("#tools").getByText("Collage")).toHaveCount(0);
  await page.getByRole("banner").getByRole("button", { name: "Tools", exact: true }).hover();
  await expect(page.getByRole("link", { name: /Convert to WebP/ }).first()).toBeVisible();
  await expect(page.getByRole("banner").getByText("Upscale image")).toHaveCount(0);
  await expect(page.getByRole("banner").getByText("Soon", { exact: true })).toHaveCount(0);
  const res = await page.request.get("/collage");
  expect(res.status()).toBe(404);
});

test("reduced motion turns animations off", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const ms = await page.locator(".motion-page").evaluate((el) => parseFloat(getComputedStyle(el).animationDuration) * 1000);
  expect(ms).toBeLessThan(1);
});
