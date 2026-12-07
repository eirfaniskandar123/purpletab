import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const step = (page: Page, name: string) => page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: new RegExp(`${name}$`) }).click();
const exportStep = async (page: Page) => {
  await page.goto("/theme-builder");
  await step(page, "Export");
  await expect(page.getByRole("heading", { name: "Components" })).toBeVisible();
};
const save = async (page: Page, name: RegExp) => {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
  return readFileSync((await download.path())!, "utf8");
};
const GROUPS = ["Actions", "Form inputs", "Data display", "Table parts", "Charts", "Navigation", "Feedback", "Layout"];

test("Export: leaving out a group takes its parts out of the file, and the file remembers it", async ({ page }) => {
  await exportStep(page);
  const full = await save(page, /^Download ui\.css\s*·/);
  expect(full).toContain("/* Tabs ---");
  expect(full).not.toContain('"leaveOut"');

  await page.getByRole("checkbox", { name: /^Navigation/ }).uncheck();
  await page.waitForTimeout(300);
  const css = await save(page, /^Download ui\.css\s*·/);
  expect(css).toContain('"leaveOut":["navbar","nav-link","sidebar","breadcrumb","tabs","pagination","steps"]');
  expect(css).not.toContain("/* Tabs ---");
  expect(css).not.toContain("/* Steps ---");
  expect(css).toContain("/* Button ---");
  expect(css.length).toBeLessThan(full.length);
});

test("Export: one by one, and a part that another one needs stays in", async ({ page }) => {
  await exportStep(page);
  await page.getByRole("button", { name: "Choose data display one by one" }).click();
  const group = page.getByRole("group", { name: "Data display" });
  await group.getByRole("checkbox", { name: /^Progress bar/ }).uncheck();
  await expect(group.getByRole("checkbox", { name: /^Progress bar/ })).not.toBeChecked();
  // The icon is used by buttons and more, so it stays, and says why.
  const icon = group.getByRole("checkbox", { name: /^Icon/ });
  await icon.click();
  await expect(icon).toBeChecked();
  await expect(icon).toBeDisabled();
  await expect(group.getByText("needed")).toBeVisible();
  const css = await save(page, /^Download ui\.css\s*·/);
  expect(css).toContain('"leaveOut":["progress","icon"]');
  expect(css).toContain(".ui-icon");
  expect(css).not.toContain(".ui-progress");
});

test("Export: Minified gives ui.min.css and ui.min.js, and is remembered", async ({ page }) => {
  await exportStep(page);
  const readable = await save(page, /^Download ui\.css\s*·/);
  await expect(page.getByText("<link rel=\"stylesheet\" href=\"{{ asset('css/ui.css') }}\">").filter({ visible: true }).first()).toBeVisible();
  const readableJs = await save(page, /^Download ui\.js\s*·/);

  await page.getByRole("switch", { name: /^Minified/ }).check();
  await expect(page.getByText("<link rel=\"stylesheet\" href=\"{{ asset('css/ui.min.css') }}\">").filter({ visible: true }).first()).toBeVisible();
  const min = await save(page, /^Download ui\.min\.css\s*·/);
  expect(min.length).toBeLessThan(readable.length * 0.9);
  expect(min.startsWith("/*! ui.css")).toBe(true);
  // Still has its settings, so Theme Builder can open it again.
  expect(min).toContain(' *  @settings {"v":1,');
  expect(min).not.toContain("\n\n");
  const minJs = await save(page, /^Download ui\.min\.js\s*·/);
  expect(minJs.length).toBeLessThan(readableJs.length * 0.7);
  expect(minJs.startsWith("/*! ui.js")).toBe(true);
  await expect(page.getByText("<script src=\"{{ asset('js/ui.min.js') }}\" defer></script>").filter({ visible: true }).first()).toBeVisible();

  // Kept in this browser.
  await page.waitForTimeout(300);
  await page.reload();
  await step(page, "Export");
  await expect(page.getByRole("switch", { name: /^Minified/ })).toBeChecked();
  await expect(page.getByRole("button", { name: /^Download ui\.min\.css\s*·/ })).toBeVisible();
  // It isn't part of the theme, so the file is the same as before it was switched on.
  await page.getByRole("switch", { name: /^Minified/ }).uncheck();
  expect(await save(page, /^Download ui\.css\s*·/)).toBe(readable);
});

test("Export: a file without anything that needs ui.js has no script step", async ({ page }) => {
  await exportStep(page);
  await expect(page.getByRole("button", { name: /^Download ui\.js\s*·/ })).toBeVisible();
  for (const g of GROUPS) await page.getByRole("checkbox", { name: new RegExp(`^${g}`) }).uncheck();
  await expect(page.getByText("Nothing you kept needs ui.js, so there is no script to add.").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Download ui\.js\s*·/ })).toHaveCount(0);
  const css = await save(page, /^Download ui\.css\s*·/);
  expect(css).toContain("/* Colours ---");
  expect(css).not.toContain("/* Button ---");
});

test("Export: a minified ui.css opens again in Theme Builder with its picks", async ({ page }) => {
  await exportStep(page);
  await page.getByRole("checkbox", { name: /^Charts/ }).uncheck();
  await page.getByRole("switch", { name: /^Minified/ }).check();
  await page.waitForTimeout(300);
  const min = await save(page, /^Download ui\.min\.css\s*·/);

  await page.goto("/theme-builder");
  await page.getByRole("button", { name: /^Update my ui\.css/ }).click();
  await page.getByLabel("Open a ui.css or purpletab-theme.json").setInputFiles({ name: "ui.min.css", mimeType: "text/css", buffer: Buffer.from(min) });
  await page.getByRole("button", { name: /^Adjust my theme/ }).click();
  await step(page, "Export");
  await expect(page.getByRole("checkbox", { name: /^Charts/ })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: /^Navigation/ })).toBeChecked();
});

test("Export: a starting layout file with the chosen files in it", async ({ page }) => {
  await exportStep(page);
  await page.getByText("Or start from a layout file").click();
  const layout = await save(page, /^Download app\.blade\.php/);
  expect(layout).toContain("{{ asset('css/ui.css') }}");
  expect(layout).toContain("{{ asset('js/ui.js') }}");
  await page.getByRole("switch", { name: /^Minified/ }).check();
  for (const g of GROUPS) await page.getByRole("checkbox", { name: new RegExp(`^${g}`) }).uncheck();
  const small = await save(page, /^Download app\.blade\.php/);
  expect(small).toContain("{{ asset('css/ui.min.css') }}");
  expect(small).not.toContain("ui.min.js");
});
