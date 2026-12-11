import { expect, test, type Page } from "@playwright/test";
import { BAR_CHART, LINE_CHART, PIE_CHART } from "../src/lib/ui-theme/components/charts";
import type { UiComponent } from "../src/lib/ui-theme/components/types";
import { watchErrors } from "./helpers";

const ex = (c: UiComponent, id: string) => c.examples.find((e) => e.id === id)!.html;

/** A plain page as someone would make it: Bootstrap, ui.css, the copied HTML, and ui.js as a file. */
async function realPage(page: Page, body: string, head = "") {
  await page.goto("/ui.css");
  await page.setContent(
    `<!doctype html><html lang="en"><head><link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css"><link rel="stylesheet" href="/ui.css">${head}<script src="/ui.js" defer></script></head><body class="p-4">${body}</body></html>`,
    { waitUntil: "load" },
  );
}

test("a chart's table comes in pages, and visitors can pick how many rows", async ({ page }) => {
  const errors = watchErrors(page);
  await realPage(page, ex(LINE_CHART, "one"));
  const fig = page.locator("figure.ui-chart");
  const rows = fig.locator("tbody tr");
  const pages = fig.locator(".ui-chart-pages");

  // While the chart shows, screen readers get every row, and there are no pages to turn.
  await expect(fig.locator("tbody tr[hidden]")).toHaveCount(0);
  await expect(pages).toBeHidden();

  await fig.getByRole("button", { name: "Show as table" }).click();
  await expect(rows.filter({ visible: true })).toHaveCount(5);
  await expect(pages).toContainText("1–5 of 12");
  const tall = (await fig.locator(".ui-chart-table").boundingBox())!.height;

  await pages.getByRole("button", { name: "Next page" }).click();
  await expect(rows.filter({ visible: true }).first()).toContainText("Jun");
  await expect(pages.getByRole("button", { name: "Next page" })).toBeFocused();
  await pages.getByRole("button", { name: "Page 3" }).click();
  await expect(rows.filter({ visible: true })).toHaveCount(2);
  // A half-filled last page stays as tall as the others.
  expect(Math.abs((await fig.locator(".ui-chart-table").boundingBox())!.height - tall)).toBeLessThan(4);

  // The site's own select menu, not the browser's.
  await pages.getByRole("button", { name: /Rows per page/ }).click();
  await page.getByRole("option", { name: "10" }).click();
  await expect(rows.filter({ visible: true })).toHaveCount(10);
  await expect(pages).toContainText("1–10 of 12");
  await pages.getByRole("button", { name: /Rows per page/ }).click();
  await page.getByRole("option", { name: "20" }).click();
  await expect(rows.filter({ visible: true })).toHaveCount(12);
  // One page: no page buttons, but the menu stays so you can go back.
  await expect(pages.locator(".ui-pagination")).toBeHidden();
  await expect(pages.getByRole("button", { name: /Rows per page/ })).toBeVisible();

  await fig.getByRole("button", { name: "Show as chart" }).click();
  await expect(fig.locator("tbody tr[hidden]")).toHaveCount(0);
  await expect(pages).toBeHidden();
  expect(errors).toEqual([]);
});

test("a long bar chart pages its bars, all on one scale", async ({ page }) => {
  const errors = watchErrors(page);
  await realPage(page, ex(BAR_CHART, "pages"));
  const fig = page.locator("figure.ui-chart");
  const bars = fig.locator(".ui-chart-plot svg path");
  const width = async (i: number) => (await bars.nth(i).boundingBox())!.width;
  const height = async () => (await fig.locator(".ui-chart-plot svg").boundingBox())!.height;

  await expect(bars).toHaveCount(5);
  const [first, full] = [await width(0), await height()];
  await fig.getByRole("button", { name: "Page 3" }).click();
  await expect(bars).toHaveCount(2);
  // Notebook sold 180 and Batik shirt 1,820: its bar is a tenth as long, though it leads its page.
  expect((await width(0)) / first).toBeCloseTo(180 / 1820, 1);
  expect(await height()).toBe(full);

  // The arrow keys go on to the next page, and back.
  await fig.getByRole("button", { name: "Page 1" }).click();
  await fig.locator(".ui-chart-plot > svg").focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown");
  await expect(fig.locator(".ui-chart-tip-head")).toHaveText("Wau kite");
  await expect(fig.locator(".ui-chart-pages")).toContainText("6–10 of 12");
  await page.keyboard.press("ArrowUp");
  await expect(fig.locator(".ui-chart-tip-head")).toHaveText("Pewter mug");
  expect(errors).toEqual([]);
});

test("the pie chart's list design: names and slices light up together", async ({ page }) => {
  const errors = watchErrors(page);
  await realPage(page, ex(PIE_CHART, "long") + ex(PIE_CHART, "notes"));
  const [long, notes] = [0, 1].map((i) => page.locator("figure.ui-chart").nth(i));
  const items = long.locator(".ui-chart-item");
  const centre = long.locator(".ui-chart-centre");
  const faded = (i: number) => long.locator(`path[data-slice="${i}"]`).evaluate((p) => (p as SVGPathElement).style.opacity);

  await expect(items).toHaveCount(5);
  await expect(long.locator("path[data-slice]")).toHaveCount(12);
  await expect(centre).toHaveText("235Staff");
  await expect(long.locator(".ui-chart-legend")).toBeHidden();

  await items.nth(1).hover();
  await expect(items.nth(1)).toHaveClass(/is-active/);
  await expect(centre).toHaveText("3515% of total");
  expect(await faded(1)).toBe("1");
  expect(await faded(0)).toBe("0.35");

  // A slice whose name is on another page turns the list to it.
  await long.locator('path[data-slice="11"]').dispatchEvent("pointermove");
  await expect(items).toHaveCount(2);
  await expect(items.filter({ hasText: "Kangar" })).toHaveClass(/is-active/);
  await expect(long.locator(".ui-chart-pages")).toContainText("11–12 of 12");

  await long.locator(".ui-chart-donut svg").focus();
  await page.keyboard.press("Home");
  await expect(items.filter({ hasText: "Kuala Lumpur" })).toHaveClass(/is-active/);

  await expect(notes.locator(".ui-chart-item small")).toHaveText(["Arrives in 3 to 5 working days", "Arrives the next working day", "Ready after 2 hours"]);
  await expect(notes.locator(".ui-chart-pages")).toBeHidden();
  expect(errors).toEqual([]);
});

test("pages can be turned off, and an older ui.css gets none", async ({ page }) => {
  const errors = watchErrors(page);
  await realPage(page, ex(BAR_CHART, "pages").replace("data-ui-chart", 'data-paginate="false" data-ui-chart'));
  await expect(page.locator(".ui-chart-plot svg path")).toHaveCount(12);
  await expect(page.locator(".ui-chart-pages")).toHaveCount(0);

  await realPage(page, ex(BAR_CHART, "pages") + ex(PIE_CHART, "long"), "<style>:root { --ui-version: 12 }</style>");
  await expect(page.locator("figure").first().locator(".ui-chart-plot svg path")).toHaveCount(12);
  await expect(page.locator(".ui-chart-pages")).toHaveCount(0);
  await expect(page.locator(".ui-chart-items")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the docs previews turn pages too", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/components/bar-chart");
  await page.locator('article[aria-label="Bar chart: A long list, in pages"]').scrollIntoViewIfNeeded();
  const frame = page.frameLocator('iframe[title="Preview of Bar chart: A long list, in pages"]');
  await expect(frame.locator(".ui-chart-plot svg path")).toHaveCount(5, { timeout: 20_000 });
  await frame.getByRole("button", { name: "Page 3" }).click();
  await expect(frame.locator(".ui-chart-plot svg path")).toHaveCount(2);
  await frame.getByRole("button", { name: /Rows per page/ }).click();
  await frame.getByRole("option", { name: "20" }).click();
  await expect(frame.locator(".ui-chart-plot svg path")).toHaveCount(12);
  expect(errors).toEqual([]);
});
