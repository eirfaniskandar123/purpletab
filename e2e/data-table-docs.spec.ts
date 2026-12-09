import { expect, test, type Page } from "@playwright/test";
import { watchErrors } from "./helpers";

// The Orders preview on /components/data-table: everything here is clicked inside the preview frame.
const slow = expect.configure({ timeout: 20_000 });

async function open(page: Page, example = "Orders") {
  await page.goto("/components/data-table");
  const box = page.getByRole("article", { name: `Data table: ${example}` });
  await box.scrollIntoViewIfNeeded();
  const frame = page.frameLocator(`iframe[title="Preview of Data table: ${example}"]`);
  await slow(frame.locator("tbody tr")).toHaveCount(5);
  return { box, frame, rows: frame.locator("tbody tr"), info: frame.locator(".ui-dt-info"), first: frame.locator("tbody .ui-cell-id").first() };
}

test("pages, sorting, rows per page, filters and search work inside the preview", async ({ page }) => {
  // Tall enough that nothing scrolls under the page's sticky bar while the test clicks.
  await page.setViewportSize({ width: 1280, height: 1800 });
  const errors = watchErrors(page);
  const { frame, rows, info, first } = await open(page);
  await expect(first).toHaveText("#1052");
  await expect(info).toHaveText("Showing 1–5 of 12 orders");

  await frame.getByRole("link", { name: "2", exact: true }).click();
  await expect(info).toHaveText("Showing 6–10 of 12 orders");
  await frame.getByRole("link", { name: "Next page" }).click();
  await expect(info).toHaveText("Showing 11–12 of 12 orders");

  await frame.getByRole("link", { name: "Total" }).click();
  await expect(frame.locator('th[data-column="total"]')).toHaveAttribute("aria-sort", "ascending");
  await expect(first).toHaveText("#1037");

  // Rows per page is our own select menu, not the browser's list.
  await frame.getByRole("button", { name: /^Rows per page/ }).click();
  await frame.getByRole("option", { name: "25" }).click();
  await expect(rows).toHaveCount(12);
  await expect(frame.getByRole("navigation", { name: "Pages" })).toHaveCount(0);

  await frame.locator("summary", { hasText: "Status" }).click();
  await frame.getByRole("checkbox", { name: "Paid" }).uncheck();
  await frame.getByRole("checkbox", { name: "Shipped" }).uncheck();
  await frame.getByRole("checkbox", { name: "Pending" }).check();
  await frame.getByRole("button", { name: "Apply" }).click();
  await expect(rows).toHaveCount(3);
  await expect(frame.locator(".ui-dt-count")).toHaveText("1");

  await frame.getByRole("link", { name: "Clear filters" }).click();
  await expect(info).toHaveText("Showing 1–18 of 18 orders");

  const search = frame.getByRole("searchbox", { name: "Search orders" });
  await search.fill("nobody");
  await expect(frame.getByText("No orders match your search or filters.")).toBeVisible();
  // Enter would send the form, which the preview can't do.
  await search.press("Enter");
  await frame.getByRole("link", { name: "Clear search and filters" }).click();
  await expect(rows).toHaveCount(18);
  await expect(search).toHaveValue("");

  // Links that would leave the page still don't.
  await frame.getByRole("link", { name: "New order" }).click();
  await expect(rows).toHaveCount(18);
  expect(errors).toEqual([]);
});

test("the column picker and the bulk bar work, and keep working as the rows change", async ({ page }) => {
  const errors = watchErrors(page);
  const { frame, info } = await open(page);
  await frame.locator("summary", { hasText: "Columns" }).click();
  await frame.getByRole("checkbox", { name: "Payment" }).uncheck();
  await expect(frame.locator('th[data-column="payment"]')).toBeHidden();
  await frame.getByRole("link", { name: "2", exact: true }).click();
  await expect(info).toHaveText("Showing 6–10 of 12 orders");
  await expect(frame.locator("tbody .ui-cell-muted").first()).toBeHidden();

  await frame.getByRole("checkbox", { name: /^Select order/ }).first().check();
  await expect(frame.locator("[data-ui-bulk-count]")).toHaveText("1 selected");
  await frame.getByRole("button", { name: "Delete" }).click();
  await expect(info).toHaveText("Showing 6–10 of 11 orders");
  await expect(frame.locator("[data-ui-bulk]")).toBeHidden();
  await expect(frame.locator("[data-ui-toolbar]")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the controls change the layout, the state shown and the code", async ({ page }) => {
  const errors = watchErrors(page);
  const { box, frame, rows, info } = await open(page);
  const layout = frame.locator("[data-ui-mobile]");

  await box.getByRole("button", { name: "Scroll" }).click();
  await expect(layout).toHaveAttribute("data-ui-mobile", "scroll");
  await expect(box.getByRole("button", { name: "Phone width" })).toHaveAttribute("aria-pressed", "true");

  await box.getByRole("button", { name: "Fewer columns" }).click();
  await expect(layout).toHaveAttribute("data-ui-mobile", "columns");
  await expect(frame.locator('th[data-column="payment"]')).toBeHidden();
  await expect(frame.locator(".ui-table-more").first()).toBeVisible();
  // What's left fits the phone: nothing to scroll sideways.
  await expect.poll(() => frame.locator("table").evaluate((t) => t.scrollWidth - t.parentElement!.clientWidth)).toBeLessThanOrEqual(0);

  await box.getByRole("button", { name: "Compact" }).click();
  await expect(frame.locator("table")).toHaveClass(/ui-table-compact/);

  await box.getByRole("button", { name: "Loading" }).click();
  await expect(frame.locator(".ui-skeleton").first()).toBeVisible();
  await box.getByRole("button", { name: "No orders" }).click();
  await expect(frame.getByText("No orders yet.")).toBeVisible();
  await expect(info).toHaveText("0 orders");

  // Back to the orders, and the example still works.
  await box.getByRole("button", { name: "Rows", exact: true }).click();
  await expect(rows).toHaveCount(5);
  await frame.getByRole("link", { name: "Next page" }).click();
  await expect(info).toHaveText("Showing 6–10 of 12 orders");

  await box.getByRole("button", { name: "Code", exact: true }).click();
  await box.getByRole("button", { name: "Blade" }).click();
  await expect(box.locator("code")).toContainText('mobile="columns" compact');
  expect(errors).toEqual([]);
});

test("on a phone, a layout choice applies without shrinking the preview or scrolling the page sideways", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const { box, frame } = await open(page);
  const width = () => frame.locator("body").evaluate((body) => body.ownerDocument.defaultView!.innerWidth);
  const before = await width();
  await box.getByRole("button", { name: "Scroll" }).click();
  await expect(frame.locator("[data-ui-mobile]")).toHaveAttribute("data-ui-mobile", "scroll");
  expect(await width()).toBe(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("the phone example works too", async ({ page }) => {
  const errors = watchErrors(page);
  const { frame, info } = await open(page, "On a phone");
  await frame.getByRole("link", { name: "Next page" }).click();
  await expect(info).toHaveText("Showing 6–10 of 12 orders");
  expect(errors).toEqual([]);
});

test.describe("on a page of your own", () => {
  // The site's offline worker would answer for the test page.
  test.use({ serviceWorkers: "block" });

  // The previews don't send forms, so this is where rows per page is checked for real.
  test("choosing rows per page sends the table's form", async ({ page }) => {
    const html = `<!doctype html><link rel="stylesheet" href="/ui.css"><script src="/ui.js" defer></script>
<div class="ui-dt" id="orders" data-ui-dt>
  <form id="orders-find" action="/probe.html" data-ui-toolbar><input type="hidden" name="sort" value="total"></form>
  <div class="ui-dt-foot"><div class="ui-dt-per"><label for="orders-per-page">Rows per page</label>
    <select id="orders-per-page" name="per_page" form="orders-find" class="ui-input ui-input-sm" data-ui-select data-ui-autosubmit><option>10</option><option>25</option></select>
  </div></div>
</div>`;
    await page.route("**/probe.html*", (r) => r.fulfill({ contentType: "text/html", body: html }));
    await page.goto("/probe.html");
    await page.getByRole("button", { name: /^Rows per page/ }).click();
    await page.getByRole("option", { name: "25" }).click();
    await expect(page).toHaveURL(/probe\.html\?sort=total&per_page=25$/);
  });
});
