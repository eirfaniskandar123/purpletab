import { expect, test, type Page } from "@playwright/test";
import { DATA_TABLE } from "../src/lib/ui-theme/components/data-table";
import { watchErrors } from "./helpers";

const slow = expect.configure({ timeout: 20_000 });
const ORDERS = DATA_TABLE.examples.find((e) => e.id === "orders")!.html;
const CLIENT = DATA_TABLE.examples.find((e) => e.id === "client")!.html;
const PHONE = { width: 390, height: 844 };
const WIDE = { width: 1280, height: 800 };

/** A plain page as someone would make it: Bootstrap, ui.css, the copied HTML and ui.js. */
async function realPage(page: Page, body: string) {
  await page.goto("/ui.css");
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css"><link rel="stylesheet" href="/ui.css"><script src="/ui.js" defer></script></head><body class="p-3">${body}</body></html>`,
    { waitUntil: "load" },
  );
  // Nothing here should leave the page.
  await page.evaluate(() => document.addEventListener("submit", (e) => e.preventDefault(), true));
}

test("ticking rows: the bulk bar counts them and takes the toolbar's place; select all is half-ticked for some", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize(WIDE);
  await realPage(page, ORDERS);
  const toolbar = page.locator("[data-ui-toolbar]");
  const bulk = page.locator("[data-ui-bulk]");
  await expect(bulk).toBeHidden();
  await expect(toolbar).toBeVisible();
  await page.getByRole("checkbox", { name: "Select order #1052" }).check();
  await page.getByRole("checkbox", { name: "Select order #1049" }).check();
  await expect(bulk).toBeVisible();
  await expect(toolbar).toBeHidden();
  await expect(page.locator("[data-ui-bulk-count]")).toHaveText("2 selected");
  await expect(page.locator('tbody tr[aria-selected="true"]')).toHaveCount(2);
  const all = page.getByRole("checkbox", { name: "Select all orders on this page" });
  expect(await all.evaluate((el) => (el as HTMLInputElement).indeterminate)).toBe(true);
  await all.check();
  await expect(page.locator("[data-ui-bulk-count]")).toHaveText("5 selected");
  await bulk.getByRole("button", { name: "Clear" }).click();
  await expect(bulk).toBeHidden();
  await expect(page.locator('tbody tr[aria-selected="true"]')).toHaveCount(0);
  // The row tick boxes belong to the bulk form, so its buttons send them.
  expect(await page.locator("[data-ui-select]").first().evaluate((el) => (el as HTMLInputElement).form?.id)).toBe("orders-bulk");
  expect(errors).toEqual([]);
});

test("menus: one open at a time, closed by Escape and a click elsewhere, and the last row's menu sits over the table", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await realPage(page, ORDERS);
  const status = page.locator("details", { has: page.locator("summary", { hasText: "Status" }) });
  await status.locator("summary").click();
  await expect(status).toHaveAttribute("open", "");
  const last = page.locator("tbody tr").last();
  await last.scrollIntoViewIfNeeded();
  await last.locator('summary[aria-label="Actions for order #1045"]').click();
  // Opening the row menu closed the Status menu.
  await expect(status).not.toHaveAttribute("open", "");
  const edit = last.locator("a", { hasText: "Edit" });
  await expect(edit).toBeVisible();
  const box = (await edit.boundingBox())!;
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("a")?.textContent?.trim(), [box.x + box.width / 2, box.y + box.height / 2])).toBe("Edit");
  await page.keyboard.press("Escape");
  await expect(last.locator("details")).not.toHaveAttribute("open", "");
  await expect(last.locator('summary[aria-label="Actions for order #1045"]')).toBeFocused();
  await status.locator("summary").click();
  await page.locator("h1, body").first().click({ position: { x: 5, y: 5 } });
  await expect(status).not.toHaveAttribute("open", "");
});

test("the column picker shows with ui.js, hides a column, and remembers it", async ({ page }) => {
  await page.setViewportSize(WIDE);
  await realPage(page, ORDERS);
  const picker = page.locator("[data-ui-columns]");
  await expect(picker).toBeVisible();
  await picker.locator("summary").click();
  await page.getByRole("checkbox", { name: "Payment" }).uncheck();
  await expect(page.locator('th[data-column="payment"]')).toBeHidden();
  await expect(page.locator("tbody tr").first().getByText("FPX")).toBeHidden();
  expect(await page.evaluate(() => Object.keys(localStorage).find((k) => k.startsWith("ui-columns:orders")))).toBeTruthy();
});

test("on a phone each order is a card: tick box, number and menu on the top line, the rest labelled", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize(PHONE);
  await realPage(page, ORDERS);
  const row = page.locator("tbody tr").first();
  await expect(row).toHaveCSS("display", "grid");
  const [tick, title, menu] = await Promise.all([row.locator("td").first().boundingBox(), row.locator("td").nth(1).boundingBox(), row.locator("td").last().boundingBox()]);
  expect(Math.abs(tick!.y - title!.y)).toBeLessThan(12);
  expect(Math.abs(menu!.y - title!.y)).toBeLessThan(12);
  expect(title!.x).toBeGreaterThan(tick!.x);
  expect(menu!.x).toBeGreaterThan(title!.x + 100);
  await expect(row.locator("td").nth(1)).toHaveCSS("font-weight", "600");
  expect(await row.locator('td[data-label="Total"]').evaluate((el) => getComputedStyle(el, "::before").content)).toBe('"Total"');
  // The page itself doesn't scroll sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("client: a small table searches as you type and sorts numbers as numbers", async ({ page }) => {
  await page.setViewportSize(WIDE);
  await realPage(page, CLIENT);
  const names = page.locator("tbody tr:not([hidden]) .ui-person-text b");
  await expect(names).toHaveCount(4);
  await page.getByRole("searchbox", { name: "Search the team" }).fill("pack");
  await expect(names).toHaveText(["Daniel Tan", "Muhammad Hafiz"]);
  await page.getByRole("searchbox", { name: "Search the team" }).fill("nobody");
  await expect(page.locator("tbody")).toContainText("Nothing matches “nobody”.");
  await page.getByRole("searchbox", { name: "Search the team" }).fill("");
  const sort = page.getByRole("button", { name: /Orders packed/ });
  await sort.click();
  await expect(names).toHaveText(["Priya Nair", "Aisyah Rahman", "Muhammad Hafiz", "Daniel Tan"]);
  await expect(page.locator("th", { has: sort })).toHaveAttribute("aria-sort", "ascending");
  await sort.click();
  await expect(names.first()).toHaveText("Daniel Tan");
  await expect(page.locator("th", { has: sort })).toHaveAttribute("aria-sort", "descending");
});

test("the Data table page and the Table parts group", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize(WIDE);
  await page.goto("/components/data-table");
  await expect(page.getByRole("heading", { name: /Data table/, level: 1 })).toBeVisible();
  const frame = page.frameLocator('iframe[title="Preview of Data table: Orders"]');
  await slow(frame.locator("[data-ui-columns]")).toBeVisible();
  await frame.getByRole("checkbox", { name: "Select order #1052" }).check();
  await expect(frame.locator("[data-ui-bulk-count]")).toHaveText("1 selected");
  const nav = page.getByRole("navigation", { name: "Components" });
  await expect(nav.getByText("Table parts")).toBeVisible();
  await nav.locator("summary", { hasText: "Table parts" }).click();
  await nav.getByRole("link", { name: /Table toolbar/ }).click();
  await expect(page.getByRole("heading", { name: /Table toolbar/, level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test("with tick boxes, fewer columns puts its button in the first real cell, and scroll keeps the tick box and the number in place", async ({ page }) => {
  await page.setViewportSize(PHONE);
  // The copied HTML already says which columns matter less (data-priority).
  await realPage(page, ORDERS.replace('data-ui-mobile="cards"', 'data-ui-mobile="columns"'));
  const row = page.locator("tbody tr").first();
  const more = row.getByRole("button", { name: "Show more: #1052" });
  await expect(more).toBeVisible();
  expect(await more.evaluate((el) => (el.parentElement as HTMLTableCellElement).cellIndex)).toBe(1);
  await more.click();
  await expect(page.locator("tr.ui-table-details dt")).toHaveText(["Date", "Status", "Payment"]);

  await realPage(page, ORDERS.replace('data-ui-mobile="cards"', 'data-ui-mobile="scroll"'));
  const wrap = page.locator(".ui-table-wrap");
  const [tick, number] = [page.locator("tbody tr").first().locator("td").first(), page.locator("tbody tr").first().locator("td").nth(1)];
  const [a, b] = [(await tick.boundingBox())!, (await number.boundingBox())!];
  await wrap.evaluate((el) => el.scrollTo({ left: 200 }));
  await expect(wrap).toHaveAttribute("data-ui-scrolled", "");
  expect(Math.abs((await tick.boundingBox())!.x - a.x)).toBeLessThan(2);
  expect(Math.abs((await number.boundingBox())!.x - b.x)).toBeLessThan(2);
});
