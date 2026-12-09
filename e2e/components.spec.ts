import { expect, test, type Page } from "@playwright/test";
import { pick, watchErrors } from "./helpers";

/** The background colour of the first element matching `selector` in an example's preview. */
/** Preview frames load lazily and can be slow when many tests run at once. */
const slow = expect.configure({ timeout: 20_000 });

const previewBg = async (page: Page, article: string, selector: string) => {
  // Previews only load near the screen.
  const box = page.getByRole("article", { name: article, exact: true });
  await box.scrollIntoViewIfNeeded();
  return box
    .frameLocator("iframe")
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor, null, { timeout: 5000 });
};

test("the component library: index, search, and a component's page", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = watchErrors(page);
  await page.goto("/components");
  await expect(page.getByRole("heading", { name: "Components", level: 1 })).toBeVisible();
  // The overview: Theme Builder, then a card with a drawing for every component.
  await expect(page.getByRole("main").getByRole("link", { name: /^Theme Builder/ })).toHaveAttribute("href", "/theme-builder");
  await expect(page.locator('a[href^="/components/"] .pt-draw svg')).toHaveCount(64);
  await expect(page.getByRole("main").getByRole("link", { name: /^Data table/ })).toContainText("Search, filters, sorting and bulk actions.");
  // Ctrl+K search finds components and their examples.
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search tools, components and icons" }).fill("tab");
  await page.getByRole("dialog", { name: "Search" }).getByRole("option", { name: /^Tabs/ }).first().click();
  await slow(page).toHaveURL(/\/components\/tabs$/);
  await expect(page.getByRole("heading", { name: "Tabs", level: 1 })).toBeVisible();

  await page.goto("/components/input");
  await expect(page.getByRole("heading", { name: "Text field", level: 1 })).toBeVisible();
  const example = page.getByRole("article", { name: "Text field: With an error" });
  await expect(example.frameLocator("iframe").locator(".ui-input.is-invalid")).toBeVisible();
  // Preview first; the code is one click away, HTML first, Blade one more.
  await example.getByRole("button", { name: "Code", exact: true }).click();
  const codeToShow = example.getByRole("group", { name: "Code to show" });
  await expect(codeToShow.getByRole("button")).toHaveText(["HTML", "Blade"]);
  await expect(example.locator("pre code")).toContainText('class="ui-input is-invalid"');
  await codeToShow.getByRole("button", { name: "Blade" }).click();
  await expect(example.locator("pre code")).toContainText("<x-pt.input");
  await example.getByRole("button", { name: /^Copy Blade/ }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("<x-pt.input");
  // The choice is remembered for every example.
  const basic = page.getByRole("article", { name: "Text field: Basic" });
  await basic.getByRole("button", { name: "Code", exact: true }).click();
  await expect(basic.locator("pre code")).toContainText('<x-pt.input');
  await basic.getByRole("group", { name: "Code to show" }).getByRole("button", { name: "HTML" }).click();
  await expect(basic.locator("pre code")).toContainText('class="ui-input"');
  // Back to the preview: it's still there, the same height (it stays in the page while the code shows).
  const frame = basic.locator("iframe");
  await basic.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(frame).toBeVisible();
  await expect.poll(() => frame.evaluate((f: HTMLIFrameElement) => f.contentDocument?.querySelectorAll(".ui-input").length ?? 0)).toBeGreaterThan(0);
  // Tablet and phone widths, and Reload.
  await basic.getByRole("button", { name: "Phone width" }).click();
  await expect(basic.getByText("375px wide")).toBeVisible();
  await expect.poll(() => frame.evaluate((f: HTMLIFrameElement) => f.contentWindow?.innerWidth)).toBe(375);
  await basic.getByRole("button", { name: /^Reload the preview/ }).click();
  await expect.poll(() => frame.evaluate((f: HTMLIFrameElement) => f.contentDocument?.querySelectorAll(".ui-input").length ?? 0)).toBeGreaterThan(0);
  await basic.getByRole("button", { name: "Desktop width" }).click();
  await expect(page.getByRole("heading", { name: "Options" })).toBeVisible();
  await expect(page.getByText("resources/views/components/pt/input.blade.php").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Before you start" })).toBeVisible();
  await expect(page.getByRole("link", { name: "ui.css (default look)" })).toHaveAttribute("href", "/ui.css");
  // The default look, until you open your own ui.css. No saved themes are offered here.
  await expect(page.getByRole("button", { name: "Use my ui.css…" })).toBeVisible();
  await expect(page.getByLabel("Theme for the examples")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Next/ })).toHaveAttribute("href", "/components/textarea");
  expect(errors).toEqual([]);
});

test("every old component page still exists", async ({ request }) => {
  for (const id of ["modal", "confirm-delete", "pagination", "layout", "auth-layout", "tooltip", "steps"]) expect((await request.get(`/components/${id}`)).status(), id).toBe(200);
});

test("examples follow dark mode", async ({ page }) => {
  await page.goto("/components/button");
  const article = "Button: Colours";
  await slow.poll(() => previewBg(page, article, ".ui-btn")).toBe("rgb(79, 70, 229)");
  await page.getByRole("group", { name: "Light or dark examples" }).getByRole("button", { name: "Dark" }).click();
  await expect.poll(() => page.getByRole("article", { name: article, exact: true }).frameLocator("iframe").locator("html").getAttribute("data-bs-theme", { timeout: 2000 })).toBe("dark");
});

test("Use my ui.css shows the examples in that file's theme, in this tab only", async ({ page, context, request }) => {
  const css = await (await request.get("/ui.css")).text();
  const mine = css.replace('"name":"Default"', '"name":"Teal shop"').replace('"primary":"#4f46e5"', '"primary":"#0f766e"');
  await page.goto("/components/badge");
  // A file without settings is turned down with a message.
  await page.getByLabel("Open a ui.css file").setInputFiles({ name: "other.css", mimeType: "text/css", buffer: Buffer.from("body { color: red }") });
  await expect(page.getByText("That file has no Theme Builder settings.")).toBeVisible();
  await page.getByLabel("Open a ui.css file").setInputFiles({ name: "ui.css", mimeType: "text/css", buffer: Buffer.from(mine) });
  await expect(page.getByLabel("Theme for the examples")).toHaveText("Teal shop");
  // It stays while you move between pages in this tab…
  await page.goto("/components/button");
  await slow.poll(() => previewBg(page, "Button: Colours", ".ui-btn")).toBe("rgb(15, 118, 110)");
  // …the default look is one pick away…
  await pick(page, "Theme for the examples", "Default look");
  await slow.poll(() => previewBg(page, "Button: Colours", ".ui-btn")).toBe("rgb(79, 70, 229)");
  await pick(page, "Theme for the examples", "Teal shop");
  await slow.poll(() => previewBg(page, "Button: Colours", ".ui-btn")).toBe("rgb(15, 118, 110)");
  // …and it isn't saved as a theme: Theme Builder doesn't list it, and a new tab starts on the default look.
  expect(await page.evaluate(() => localStorage.getItem("purpletab:ui-themes"))).toBeNull();
  const other = await context.newPage();
  await other.goto("/components/button");
  await expect(other.getByRole("button", { name: "Use my ui.css…" })).toBeVisible();
  await other.close();
  // Stop using it: back to the default look.
  await pick(page, "Theme for the examples", "Stop using Teal shop");
  await expect(page.getByRole("button", { name: "Use my ui.css…" })).toBeVisible();
  await slow.poll(() => previewBg(page, "Button: Colours", ".ui-btn")).toBe("rgb(79, 70, 229)");
});

test("the button playground: sizes by screen width and forced states", async ({ page }) => {
  await page.goto("/components/button");
  const frame = page.frameLocator('iframe[title="Playground preview"]');
  const btn = frame.locator(".ui-btn");
  await expect.poll(() => btn.evaluate((el) => el.getBoundingClientRect().height)).toBe(32);
  await page.getByRole("group", { name: "Preview width" }).getByRole("button", { name: "tablet" }).click();
  await expect.poll(() => btn.evaluate((el) => el.getBoundingClientRect().height)).toBe(46);
  await page.getByRole("group", { name: "Code to show" }).getByRole("button", { name: "Blade" }).click();
  await pick(page, "Show the state", "focus");
  await expect.poll(() => btn.evaluate((el) => getComputedStyle(el).boxShadow)).toContain("0px 0px 0px 4px");
  await expect(page.locator("#playground pre code")).toContainText('<x-pt.button size="sm" size-md="lg" icon="check">Save order</x-pt.button>');
});

test("Bootstrap only: no Tailwind file or switch, and a ui.css from the old Tailwind file still opens", async ({ page, request }) => {
  const errors = watchErrors(page);
  expect((await request.get("/ui-tailwind.css")).status()).toBe(404);
  const old = (await (await request.get("/ui.css")).text())
    .replace(/^\/\*! ui\.css · Default · version [\d.]+ ·/, "/*! ui.css (Tailwind v4) · Wind shop · version 6 ·")
    .replace('"name":"Default"', '"name":"Wind shop"')
    .replace('"breakpointPreset":"bootstrap"', '"breakpointPreset":"tailwind"')
    .replace(/"breakpoints":\{[^}]*\}/, '"breakpoints":{"sm":640,"md":768,"lg":1024,"xl":1280,"xxl":1536}');
  expect(old).toMatch(/^\/\*! ui\.css \(Tailwind v4\) · Wind shop · version 6 ·/);
  expect(old).toContain('"breakpointPreset":"tailwind"');

  await page.goto("/components/button");
  await expect(page.getByRole("group", { name: "Framework" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "ui.css (default look)" })).toHaveAttribute("href", "/ui.css");
  await page.getByLabel("Open a ui.css file").setInputFiles({ name: "ui.css", mimeType: "text/css", buffer: Buffer.from(old) });
  await expect(page.getByLabel("Theme for the examples")).toHaveText("Wind shop");
  // Its settings are read; nothing says it's out of date (it's feature number 6).
  await expect(page.getByRole("status").filter({ hasText: "Download the updated ui.css" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("full-screen layouts don't make their preview grow forever", async ({ page }) => {
  for (const [path, article] of [
    ["/components/layout", "Page layout: A page"],
    ["/components/auth-layout", "Login page layout: Log in"],
  ]) {
    await page.goto(path);
    const box = page.getByRole("article", { name: article, exact: true });
    await box.scrollIntoViewIfNeeded();
    const frame = box.locator("iframe");
    await slow(box.frameLocator("iframe").locator(".ui-card")).toBeVisible();
    const height = () => frame.evaluate((f) => f.getBoundingClientRect().height);
    await page.waitForTimeout(500);
    const first = await height();
    await page.waitForTimeout(1000);
    expect(await height(), path).toBe(first);
    expect(first, path).toBeLessThan(700);
  }
});
