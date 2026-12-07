import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page) => {
  await page.goto("/theme-builder");
  await page.getByRole("group", { name: "Start from" }).getByRole("button", { name: /^Check my page/ }).click();
  await expect(page.getByLabel("Paste your Blade or HTML page")).toBeVisible();
};

test("Check my page: an example page lists what is wrong and what it needs", async ({ page }) => {
  await open(page);
  // No next button until there is something to carry on with.
  await expect(page.getByRole("button", { name: /^Next/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Try an example page" }).click();
  await expect(page.getByTestId("check-summary")).toContainText("ui- classes");
  await expect(page.getByText("is not in any ui.css").or(page.getByText("are not in any ui.css")).first()).toBeVisible();
  await expect(page.locator("code", { hasText: "ui-sparkle" })).toBeVisible();
  await expect(page.getByText("(charts). It isn't linked.")).toBeVisible();
  await expect(page.getByText("The page needs ui.js, but it isn't linked.")).toBeVisible();
});

test("Check my page: a page the file already covers says so, and a part of a page skips the head checks", async ({ page }) => {
  await open(page);
  await page.getByLabel("Paste your Blade or HTML page").fill(`<div class="ui-card"><button class="ui-btn ui-btn-primary">Save</button></div>`);
  await expect(page.getByText("Every class that ui.css has is styled in your file.")).toBeVisible();
  await expect(page.getByText("Nothing on this page needs ui.js.")).toBeVisible();
  await expect(page.getByText(/weren't checked/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Add what this page needs/ })).toHaveCount(0);
});

test("Check my page: a dropped file is read in the browser", async ({ page }) => {
  await open(page);
  await page.getByLabel("Choose a Blade or HTML file").setInputFiles({ name: "orders.blade.php", mimeType: "text/html", buffer: Buffer.from(`<x-pt.badge>Paid</x-pt.badge><span class="ui-badge">x</span>`) });
  await expect(page.getByTestId("check-summary")).toContainText("1 ui- class and 1 component found");
});

test("Check my page: 'Keep only what this page uses' goes to Export with a smaller file", async ({ page }) => {
  await open(page);
  await page.getByLabel("Paste your Blade or HTML page").fill(`<x-pt.button>Save</x-pt.button><span class="ui-badge">x</span>`);
  await page.getByRole("button", { name: /^Keep only what this page uses/ }).click();
  await expect(page.getByRole("heading", { name: "Components" })).toBeVisible();
  await page.waitForTimeout(300);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Download ui\.css\s*·/ }).click()]);
  const css = readFileSync((await download.path())!, "utf8");
  expect(css).toContain(".ui-badge");
  expect(css).toContain(".ui-btn");
  expect(css).toContain('"leaveOut":[');
  expect(css).not.toContain("/* Tabs ---");
});
