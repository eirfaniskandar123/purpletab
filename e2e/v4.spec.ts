import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { pick, watchErrors } from "./helpers";

const slow = expect.configure({ timeout: 20_000 });
const bg = (page: Page, sel: string) => page.locator(sel).evaluate((el) => getComputedStyle(el).backgroundImage);

/** A plain page with Bootstrap and the default ui.css. */
async function realPage(page: Page, body: string) {
  await page.goto("/ui.css");
  await page.setContent(`<!doctype html><html lang="en"><head><link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css"><link rel="stylesheet" href="/ui.css"></head><body class="p-4">${body}</body></html>`, { waitUntil: "load" });
}

test("gradients on a real page: the theme gradient, the building blocks, gradient text and screen sizes", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await realPage(
    page,
    `<div id="theme" class="ui-bg-gradient">Sale</div>
     <h1 id="text" class="ui-text-gradient">Big sale</h1>
     <div id="two" class="ui-bg-linear-to-r ui-from-primary ui-to-danger" style="height:40px">
       <div id="inner" class="ui-bg-linear-to-r" style="height:20px"></div>
     </div>
     <div id="three" class="ui-bg-linear-45 ui-from-success ui-from-25% ui-via-white ui-to-black" style="height:40px"></div>
     <div id="radial" class="ui-bg-radial ui-from-primary" style="height:40px"></div>
     <div id="screens" class="ui-bg-linear-to-b md:ui-bg-linear-to-r ui-from-primary ui-to-white" style="height:40px"></div>`,
  );
  // The theme gradient: the main colour (#4f46e5) at 135°.
  expect(await bg(page, "#theme")).toMatch(/^linear-gradient\(135deg(?: in oklab)?, rgb\(79, 70, 229\)/);
  const text = await page.locator("#text").evaluate((el) => ({ color: getComputedStyle(el).color, clip: getComputedStyle(el).backgroundClip }));
  expect(text).toEqual({ color: "rgba(0, 0, 0, 0)", clip: "text" });

  expect(await bg(page, "#two")).toMatch(/^linear-gradient\(to right(?: in oklab)?, rgb\(79, 70, 229\) 0%, rgb\(220, 38, 38\) 100%\)$/);
  // A gradient inside a gradient doesn't take the outer one's colours.
  expect(await bg(page, "#inner")).toMatch(/rgba\(0, 0, 0, 0\) 0%, rgba\(0, 0, 0, 0\) 100%\)$/);
  expect(await bg(page, "#three")).toMatch(/^linear-gradient\(45deg(?: in oklab)?, rgb\(22, 163, 74\) 25%, rgb\(255, 255, 255\) 50%, rgb\(0, 0, 0\) 100%\)$/);
  // With only a from colour it fades to transparent.
  expect(await bg(page, "#radial")).toMatch(/^radial-gradient\((?:in oklab, )?rgb\(79, 70, 229\) 0%, rgba\(0, 0, 0, 0\) 100%\)$/);

  expect(await bg(page, "#screens")).toContain("to right");
  await page.setViewportSize({ width: 500, height: 800 });
  await expect.poll(() => bg(page, "#screens")).not.toContain("to right");
});

test("the Utilities page shows the gradients, and Theme Builder sets the theme gradient", async ({ page }) => {
  const errors = watchErrors(page);
  // A link from when the utilities were one page opens the page the section moved to.
  await page.goto("/components/utilities#gradients");
  await expect(page).toHaveURL(/\/components\/utilities\/gradients$/);
  await expect(page.getByRole("heading", { name: "Gradients", level: 1 })).toBeVisible();
  const frame = page.frameLocator('iframe[title="Theme gradient"]');
  await page.locator("#theme-gradient").scrollIntoViewIfNeeded();
  await slow.poll(() => frame.locator(".ui-bg-gradient").evaluate((el) => getComputedStyle(el).backgroundImage, null, { timeout: 5000 })).toContain("linear-gradient");
  await expect(page.getByRole("navigation", { name: "Components" }).getByRole("link", { name: "Gradients" })).toBeVisible();

  await page.goto("/theme-builder");
  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: /Colour$/ }).click();
  await page.locator("#chip-gradient").click();
  await expect(page.getByRole("img", { name: "Your theme gradient" })).toBeVisible();
  await pick(page, "Gradient to", "Success 600");
  await page.getByRole("group", { name: "Gradient direction" }).getByRole("button", { name: "→" }).click();
  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: /Export$/ }).click();
  await expect(page.getByRole("checkbox", { name: /Gradient building blocks/ })).toBeChecked();
  await page.waitForTimeout(400);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Download ui\.css\s*·/ }).click()]);
  const css = readFileSync((await download.path())!, "utf8");
  expect(css).toContain('"gradient":{"from":"primary","via":"","to":"success-600","angle":90}');
  expect(css).toContain("--ui-gradient-angle: 90deg;");
  expect(css).toContain("var(--ui-primary), var(--ui-success-600));");
  expect(errors).toEqual([]);
});

test("the components sidebar: groups open and close, the page you're on is open and in view, and opened groups stay open", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto("/components/sparkline");
  const nav = page.getByRole("navigation", { name: "Components" });
  const inView = async (name: string) => {
    const link = nav.getByRole("link", { name, exact: true });
    const [l, n] = await Promise.all([link.boundingBox(), nav.boundingBox()]);
    return !!l && !!n && l.y >= n.y && l.y + l.height <= n.y + n.height;
  };
  // Only the page's own group is open, and the page is marked and in view.
  await expect(nav.getByRole("link", { name: "Sparkline", exact: true })).toHaveAttribute("aria-current", "page");
  await expect.poll(() => inView("Sparkline")).toBe(true);
  await expect(nav.getByRole("link", { name: "Button", exact: true })).toBeHidden();
  // Open another group: it stays open on the next page.
  await nav.locator("summary", { hasText: "Actions" }).click();
  await expect(nav.getByRole("link", { name: "Button", exact: true })).toBeVisible();
  await nav.getByRole("link", { name: "Meter list", exact: true }).click();
  await expect(page).toHaveURL(/\/components\/meter-list$/);
  await expect(page.getByRole("heading", { name: /Meter list/, level: 1 })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Button", exact: true })).toBeVisible();
  await expect.poll(() => inView("Meter list")).toBe(true);
  // The filter opens every group with a match.
  await nav.getByRole("searchbox", { name: "Filter components" }).fill("chip");
  await expect(nav.getByRole("link", { name: /^Filter chips/ })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Meter list", exact: true })).toHaveCount(0);
  await nav.getByRole("searchbox", { name: "Filter components" }).fill("");

  // Phones: the drawer opens at the page you're on.
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole("button", { name: "All components" }).click();
  const drawer = page.getByRole("dialog", { name: "Components" });
  const link = drawer.getByRole("link", { name: "Meter list", exact: true });
  await expect(link).toBeVisible();
  const [l, d] = await Promise.all([link.boundingBox(), drawer.boundingBox()]);
  expect(l!.y).toBeGreaterThanOrEqual(d!.y);
  expect(l!.y + l!.height).toBeLessThanOrEqual(d!.y + d!.height);
});

test("the components page explains class suggestions in VS Code, with settings that are valid JSON", async ({ page }) => {
  // The old address moves to the Add ui.css page.
  await page.goto("/components#editor");
  await expect(page).toHaveURL(/\/components\/install#editor$/);
  const section = page.locator("#editor");
  await expect(section.getByRole("heading", { name: "Class suggestions in VS Code" })).toBeVisible();
  await expect(section.getByRole("link", { name: "VS Code Marketplace" })).toHaveAttribute("href", /itemName=ecmel\.vscode-html-css$/);
  const settings = JSON.parse(await section.locator("pre").innerText());
  expect(settings["css.enabledLanguages"]).toEqual(["html", "blade"]);
  expect(settings["css.styleSheets"]).toEqual(["public/css/ui.css"]);
  await expect(page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Class suggestions in VS Code" })).toBeVisible();
});

test("each utility has its own page: the overview lists them, the sidebar marks the one you're on, and Next goes on", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/components/utilities");
  const cards = page.locator("#pages li a");
  await expect(cards).toHaveCount(6);
  await cards.filter({ hasText: "Corners and shadows" }).click();
  await expect(page).toHaveURL(/\/components\/utilities\/corners-and-shadows$/);
  await expect(page.getByRole("heading", { name: "Corners and shadows", level: 1 })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Components" });
  await expect(nav.getByRole("link", { name: "Corners and shadows" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("navigation", { name: "On this page" }).getByRole("link")).toHaveText(["Corners", "Shadows", "Classes"]);
  // Only this page's examples are here.
  await expect(page.locator('iframe[title="Text sizes"]')).toHaveCount(0);
  await page.getByRole("navigation", { name: "More utilities" }).getByRole("link", { name: /Next/ }).click();
  await expect(page).toHaveURL(/\/components\/utilities\/screen-sizes$/);
  // Old one-page links still land on the right page.
  await page.goto("/components/utilities#shape");
  await expect(page).toHaveURL(/\/components\/utilities\/corners-and-shadows$/);
  expect(errors).toEqual([]);
});
