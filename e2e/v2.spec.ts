import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { COLOUR_FIELD, SELECT_MENU } from "../src/lib/ui-theme/components/forms-v2";
import { UI_SCRIPT } from "../src/lib/ui-theme/ui-script-text";
import { RELEASES, UI_RELEASE, UI_VERSION, versionName } from "../src/lib/ui-theme/versions";
import { watchErrors } from "./helpers";

const slow = expect.configure({ timeout: 20_000 });
const ex = (c: typeof SELECT_MENU, id: string) => c.examples.find((e) => e.id === id)!.html;

/** A plain page as someone would make it: Bootstrap, ui.css, the copied HTML and the script. */
async function realPage(page: Page, body: string) {
  await page.goto("/ui.css");
  await page.setContent(
    `<!doctype html><html><head><link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css"><link rel="stylesheet" href="/ui.css"></head><body class="p-4"><form id="f">${body}</form>${UI_SCRIPT}</body></html>`,
    { waitUntil: "load" },
  );
}

test("the select menu works in a real page with the pasted script, and the form still sends the value", async ({ page }) => {
  await realPage(page, ex(SELECT_MENU, "basic") + ex(SELECT_MENU, "search"));
  await page.evaluate(() => {
    (window as unknown as { changes: string[] }).changes = [];
    document.getElementById("status")!.addEventListener("change", (e) => (window as unknown as { changes: string[] }).changes.push((e.target as HTMLSelectElement).value));
  });
  const status = page.getByRole("button", { name: "Status Pending" });
  await expect(status).toBeVisible();
  // The real select is still there for the form, hidden from screen readers.
  await expect(page.locator("#status")).toHaveAttribute("aria-hidden", "true");

  // Mouse: open, pick.
  await status.click();
  const list = page.getByRole("listbox", { name: "Status" });
  await expect(list.getByRole("option")).toHaveText(["Paid", "Pending", "Refunded", "Failed"]);
  await expect(list.getByRole("option", { name: "Pending" })).toHaveAttribute("aria-selected", "true");
  await list.getByRole("option", { name: "Refunded" }).click();
  await expect(list).toBeHidden();
  await expect(page.getByRole("button", { name: "Status Refunded" })).toBeFocused();
  expect(await page.evaluate(() => new FormData(document.getElementById("f") as HTMLFormElement).get("status"))).toBe("refunded");

  // Keyboard: arrows and Enter, Esc gives focus back, typing a letter picks.
  await page.keyboard.press("ArrowDown");
  await expect(list).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  expect(await page.locator("#status").inputValue()).toBe("failed");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(page.getByRole("button", { name: "Status Failed" })).toBeFocused();
  await page.keyboard.press("p");
  expect(await page.locator("#status").inputValue()).toBe("paid");
  expect(await page.evaluate(() => (window as unknown as { changes: string[] }).changes)).toEqual(["refunded", "failed", "paid"]);

  // Clicking the label goes to the menu; search narrows the list.
  await page.getByText("Country", { exact: true }).click();
  const country = page.getByRole("button", { name: "Country Choose a country" });
  await expect(country).toBeFocused();
  await country.click();
  await page.getByRole("combobox", { name: "Search country" }).fill("sing");
  await expect(page.getByRole("listbox", { name: "Country" }).getByRole("option")).toHaveText(["Singapore"]);
  await page.keyboard.press("Enter");
  expect(await page.locator("#country").inputValue()).toBe("SG");
  // A click outside closes it.
  await page.getByRole("button", { name: "Country Singapore" }).click();
  await expect(page.getByRole("listbox", { name: "Country" })).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(page.getByRole("listbox", { name: "Country" })).toBeHidden();
});

test("the colour field keeps the swatch, the code and the theme colours in step", async ({ page }) => {
  await realPage(page, ex(COLOUR_FIELD, "swatches"));
  const code = page.getByLabel("Label colour", { exact: true });
  const picker = page.getByLabel("Pick label colour");
  await expect(code).toHaveValue("#16a34a");
  // The theme's success colour is the value, so its swatch is marked.
  await expect(page.locator('[data-colour="success"]').first()).toHaveAttribute("aria-pressed", "true");
  await code.fill("#0f7");
  await expect(picker).toHaveValue("#00ff77");
  await code.blur();
  await expect(code).toHaveValue("#00ff77");
  await page.getByRole("button", { name: "Primary" }).first().click();
  await expect(code).toHaveValue("#4f46e5");
  await expect(picker).toHaveValue("#4f46e5");
  await expect(page.getByRole("button", { name: "Primary" }).first()).toHaveAttribute("aria-pressed", "true");
});

test("an old ui.css: the banner, the sidebar dot, and the updated file with the same settings", async ({ page, request }) => {
  const errors = watchErrors(page);
  const old = (await (await request.get("/ui.css")).text())
    .replace(/ · version [\d.]+ ·/, " ·")
    .replace(/\s*--ui-version: \d+;[^\n]*/, "")
    .replace('"name":"Default"', '"name":"Teal shop"')
    .replace('"primary":"#4f46e5"', '"primary":"#0f766e"');
  await page.goto("/components/select-menu");
  await expect(page.getByRole("heading", { name: /Select menu/, level: 1 })).toBeVisible();
  // The preview runs the same script.
  const basic = page.getByRole("article", { name: "Select menu: Basic", exact: true });
  await basic.scrollIntoViewIfNeeded();
  await slow(basic.frameLocator("iframe").getByRole("button", { name: "Status Pending" })).toBeVisible();
  await basic.frameLocator("iframe").getByRole("button", { name: "Status Pending" }).click();
  await expect(basic.frameLocator("iframe").getByRole("option", { name: "Failed" })).toBeVisible();

  await page.getByLabel("Open a ui.css file").setInputFiles({ name: "ui.css", mimeType: "text/css", buffer: Buffer.from(old) });
  const banner = page.getByRole("status").filter({ hasText: "Your ui.css (Teal shop) is 2.0." });
  await expect(banner).toBeVisible();
  await expect(page.getByText("Your ui.css (2.0) is older than 2.1, which added the select menu.")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Components" }).getByRole("link", { name: "Select menu" }).locator('[title="Needs the updated ui.css"]')).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent("download"), banner.getByRole("button", { name: "Download the updated ui.css" }).click()]);
  const css = readFileSync((await download.path())!, "utf8");
  expect(css.split("\n")[0]).toContain(`Teal shop · version ${UI_RELEASE} ·`);
  expect(css).toContain(".ui-chart {");
  expect(css).toContain('"primary":"#0f766e"');
  expect(css).toContain(".ui-select-pop {");
  // Updated: the banner goes.
  await expect(banner).toBeHidden();
  expect(errors).toEqual([]);
});

test("What's new: the card on every page, hidden until the next version, and the page itself", async ({ page }) => {
  await page.goto("/components/button");
  const card = page.getByRole("complementary", { name: "What's new" });
  await expect(card).toContainText(`Version ${versionName(UI_VERSION)}`);
  await expect(card).toContainText("Default look is always up to date");
  // The newest release's first highlight.
  const [label, , href] = RELEASES[0].highlights![0];
  await card.getByRole("link", { name: new RegExp(`^${label}`) }).click();
  await expect(page).toHaveURL(new RegExp(`${href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  await page.getByRole("complementary", { name: "What's new" }).getByRole("button", { name: "Hide until the next version" }).click();
  await expect(page.getByRole("complementary", { name: "What's new" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("complementary", { name: "What's new" })).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "Components" });
  await nav.locator("summary", { hasText: "Get started" }).click();
  await nav.getByRole("link", { name: /What's new/ }).click();
  await expect(page.getByRole("heading", { name: "What's new", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Select menu, Colour field and utilities" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bootstrap only" })).toBeVisible();
  await expect(page.getByText("The Tailwind version of ui.css is gone")).toBeVisible();
});

test("Utilities: drawn by the real ui.css, and screen sizes switch with the width", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/components/utilities/colours");
  await expect(page.getByRole("heading", { name: "Colours", level: 1 })).toBeVisible();
  const shades = page.locator("#shades iframe").first();
  await shades.scrollIntoViewIfNeeded();
  const swatch = page.frameLocator("#shades iframe >> nth=0").locator(".ui-bg-success-500");
  await slow.poll(() => swatch.evaluate((el) => getComputedStyle(el).backgroundColor, null, { timeout: 5000 })).not.toBe("rgba(0, 0, 0, 0)");

  await page.goto("/components/utilities/screen-sizes");
  const frame = page.frameLocator('iframe[title="Screen sizes preview"]');
  const title = frame.locator("h3");
  await page.locator("#try").scrollIntoViewIfNeeded();
  const group = page.getByRole("group", { name: "Screen width" });
  await group.getByRole("button", { name: "phone" }).click();
  await slow.poll(() => title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeLessThan(20);
  await group.getByRole("button", { name: "desktop" }).click();
  await slow.poll(() => title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(30);
  expect(errors).toEqual([]);
});

test("Theme Builder: choose the utilities, see what each adds, and an old ui.css says so", async ({ page }) => {
  await page.goto("/theme-builder");
  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: /Export$/ }).click();
  const hover = page.getByRole("checkbox", { name: /Hover and focus versions/ });
  await expect(hover).toBeChecked();
  await expect(page.getByText(/^\+\d+\.\d KB$/).first()).toBeVisible();
  await hover.uncheck();
  // Without the colours, hover and focus can't be on.
  await page.getByRole("checkbox", { name: /Colour utilities/ }).uncheck();
  await expect(hover).toBeDisabled();
  await page.getByRole("checkbox", { name: /Colour utilities/ }).check();
  await page.waitForTimeout(400);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Download ui\.css\s*·/ }).click()]);
  const css = readFileSync((await download.path())!, "utf8");
  expect(css).toContain('"states":false');
  expect(css).toContain(".ui-bg-primary-600 {");
  expect(css).not.toContain("hover\\:ui-bg");

  // Opening a ui.css from before versions.
  const old = css.replace(/ · version [\d.]+ ·/, " ·").replace(/\s*--ui-version: \d+;[^\n]*/, "");
  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: /Start$/ }).click();
  await page.getByRole("button", { name: /^Update my ui\.css/ }).click();
  await page.getByLabel("Open a ui.css or purpletab-theme.json").setInputFiles({ name: "ui.css", mimeType: "text/css", buffer: Buffer.from(old) });
  await expect(page.getByText(`Version ${UI_RELEASE} is out`)).toBeVisible();
});
