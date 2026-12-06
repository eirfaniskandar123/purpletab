import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { PAGINATION } from "../src/lib/ui-theme/components/navigation";
import { TABLE } from "../src/lib/ui-theme/components/display-more";
import { watchErrors } from "./helpers";

const slow = expect.configure({ timeout: 20_000 });
const ex = (id: string) => TABLE.examples.find((e) => e.id === id)!.html;
const PHONE = { width: 390, height: 844 };
const WIDE = { width: 1280, height: 800 };

/** A plain page as someone would make it: Bootstrap, ui.css, the copied HTML and ui.js. extra goes after ui.css. */
async function realPage(page: Page, body: string, o: { script?: boolean; ui?: boolean; extra?: string; head?: string } = {}) {
  await page.goto("/ui.css");
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css">${o.head ?? ""}${o.ui === false ? "" : '<link rel="stylesheet" href="/ui.css">'}${o.extra ?? ""}${o.script === false ? "" : '<script src="/ui.js" defer></script>'}</head><body class="p-3">${body}</body></html>`,
    { waitUntil: "load" },
  );
}
const box = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;

test("cards: on a phone each row is a card, ui.js writes the column names and keeps the table's roles", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize(PHONE);
  // Without data-label: ui.js fills them in from the headings.
  await realPage(page, ex("cards").replace(/ data-label="[^"]*"/g, ""));
  const row = page.locator("tbody tr").first();
  await expect(row).toHaveCSS("display", "grid");
  await expect(row.locator("td").nth(1)).toHaveAttribute("data-label", "Customer");
  await expect(row.locator("td").nth(3)).toHaveAttribute("data-label", "Total");
  // The actions column has a hidden heading, so it gets no name.
  await expect(row.locator("td").last()).not.toHaveAttribute("data-label");
  await expect(page.locator("table")).toHaveAttribute("role", "table");
  await expect(row.locator("td").nth(1)).toHaveAttribute("role", "cell");
  await expect(page.getByRole("table")).toHaveCount(1);
  await expect(page.getByRole("cell", { name: "Aisyah Rahman" })).toBeVisible();
  // The title and the edit button share the top line; the header is out of sight; no box around the cards.
  const [title, edit] = [await row.locator("td").first().boundingBox(), await row.locator("td").last().boundingBox()];
  expect(Math.abs(title!.y - edit!.y)).toBeLessThan(8);
  expect(edit!.x).toBeGreaterThan(title!.x + 100);
  expect((await box(page, "thead")).width).toBeLessThanOrEqual(1);
  await expect(page.locator(".ui-table-wrap")).toHaveCSS("border-top-width", "0px");
  // The first cell is the card's title: bold, without a label, even when it has one.
  expect(await row.locator("td").first().evaluate((el) => getComputedStyle(el, "::before").content)).toBe("none");
  await expect(row.locator("td").first()).toHaveCSS("font-weight", "600");
  // The label shows beside the value.
  expect(await row.locator("td").nth(1).evaluate((el) => getComputedStyle(el, "::before").content)).toBe('"Customer"');
  expect(errors).toEqual([]);
});

test("cards: a wide table stays a table, also inside a flex row or a card", async ({ page }) => {
  await page.setViewportSize(WIDE);
  await realPage(page, `${ex("cards")}<div class="d-flex gap-3 mt-3"><div style="width: 10rem">Side</div>${ex("cards")}</div><div class="card mt-3"><div class="card-body">${ex("cards")}</div></div>`);
  for (let i = 0; i < 3; i++) {
    await expect(page.locator("tbody tr").nth(i * 3)).toHaveCSS("display", "table-row");
    // container-type mustn't shrink the box to nothing in a flex row.
    expect((await page.locator("[data-ui-mobile]").nth(i).boundingBox())!.width).toBeGreaterThan(700);
  }
});

test("scroll: on a phone the table scrolls sideways and the first column stays put", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await realPage(page, ex("scroll"));
  const wrap = page.locator(".ui-table-wrap");
  const first = page.locator("tbody tr").first().locator("td").first();
  const second = page.locator("tbody tr").first().locator("td").nth(1);
  const [a, b] = [await first.boundingBox(), await second.boundingBox()];
  expect(await wrap.evaluate((el) => el.scrollWidth > el.clientWidth + 100)).toBe(true);
  await wrap.evaluate((el) => el.scrollTo({ left: 160 }));
  await expect(wrap).toHaveAttribute("data-ui-scrolled", "");
  expect(Math.abs((await first.boundingBox())!.x - a!.x)).toBeLessThan(2);
  expect((await second.boundingBox())!.x).toBeLessThan(b!.x - 100);
});

test("columns: on a phone the less important columns fold away behind a button", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize(PHONE);
  await realPage(page, ex("columns").replace(/<td data-priority="\d">/g, "<td>"));
  const row = page.locator("tbody tr").first();
  // ui.js copies the priority from the heading to the cells.
  await expect(row.locator("td").nth(2)).toHaveAttribute("data-priority", "2");
  await expect(row.locator("td").nth(2)).toBeHidden();
  await expect(row.locator("td").nth(3)).toBeHidden();
  await expect(row.locator("td").nth(1)).toBeVisible();
  const more = row.getByRole("button", { name: "Show more: #1042" });
  await expect(more).toBeVisible();
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  const details = page.locator("tr.ui-table-details");
  await expect(details).toHaveCount(1);
  await expect(details.locator("dt")).toHaveText(["Date", "Payment", "Items"]);
  await expect(details.locator("dd").first()).toHaveText("3 Dec 2026");
  await expect(more).toHaveAttribute("aria-controls", (await details.getAttribute("id"))!);
  await more.click();
  await expect(details).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("columns: a wide table shows every column and no button", async ({ page }) => {
  await page.setViewportSize(WIDE);
  await realPage(page, ex("columns"));
  await expect(page.locator("tbody tr").first().locator("td").nth(3)).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator(".ui-table-more:visible")).toHaveCount(0);
});

test("columns: with an older ui.css, ui.js adds no button that wouldn't work", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await realPage(page, ex("columns"), { extra: "<style>:root { --ui-version: 4; }</style>" });
  await expect(page.locator("tbody tr").first().locator("td").nth(2)).toHaveAttribute("data-priority", "2");
  await page.waitForTimeout(300);
  await expect(page.locator(".ui-table-more")).toHaveCount(0);
});

test("pagination: phones show the page count instead of the numbers, and an older ui.css never shows it", async ({ page }) => {
  await page.setViewportSize(PHONE);
  const html = PAGINATION.examples[0].html;
  await realPage(page, html);
  await expect(page.getByText("Page 2 of 10")).toBeVisible();
  await expect(page.locator(".ui-page-n").first()).toBeHidden();
  // Without the 2.4 rules the count stays hidden.
  await realPage(page, html, { ui: false });
  await expect(page.getByText("Page 2 of 10")).toBeHidden();
  await page.setViewportSize(WIDE);
  await realPage(page, html);
  await expect(page.getByText("Page 2 of 10")).toBeHidden();
  await expect(page.locator(".ui-page-n").first()).toBeVisible();
});

/** Real DataTables 2 with Bootstrap 5 and Responsive, from node_modules (only the CSS is on the site). */
async function dataTablesPage(page: Page, wrapped: boolean, o: { init?: string; after?: string; bodyClass?: boolean } = {}) {
  await page.route("**/test-dt/**", (route) => route.fulfill({ path: join(process.cwd(), "node_modules", new URL(route.request().url()).pathname.replace(/^\/test-dt\//, "")) }));
  const names = ["Aisyah Rahman", "Daniel Tan", "Priya Nair", "Muhammad Hafiz", "Siti Omar", "Lim Wei Jie"];
  const rows = Array.from({ length: 24 }, (_, i) => `<tr><td>#${1060 - i}</td><td>${names[i % 6]}</td><td>${names[i % 6].split(" ")[0].toLowerCase()}@example.com</td><td>${["Paid", "Pending", "Shipped"][i % 3]}</td><td>RM ${(40 + i * 12.5).toFixed(2)}</td></tr>`).join("");
  const table = `<table id="t" class="table table-striped" style="width: 100%"><thead><tr><th>Order</th><th>Customer</th><th>Email</th><th>Status</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>`;
  const js = ["jquery/dist/jquery.min.js", "datatables.net/js/dataTables.min.js", "datatables.net-bs5/js/dataTables.bootstrap5.min.js", "datatables.net-responsive/js/dataTables.responsive.min.js", "datatables.net-responsive-bs5/js/responsive.bootstrap5.min.js"];
  await realPage(page, `${o.bodyClass ? '<script>document.body.classList.add("ui-datatables")</script>' : ""}${wrapped ? `<div class="ui-datatables">${table}</div>` : table}${o.after ?? ""}<span id="probe" style="background: var(--ui-primary); color: var(--ui-surface)"></span>${js.map((f) => `<script src="/test-dt/${f}"></script>`).join("")}<script>new DataTable("#t", ${o.init ?? "{ responsive: true, pageLength: 10 }"});</script>`, {
    script: false,
    head: '<link rel="stylesheet" href="/vendor/datatables/datatables.bootstrap5.min.css">',
  });
  await expect(page.locator(".dt-container")).toBeVisible();
  return page.locator("#probe").evaluate((el) => ({ primary: getComputedStyle(el).backgroundColor, surface: getComputedStyle(el).color }));
}

test("DataTables: inside .ui-datatables it takes the theme's look and still works", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize(WIDE);
  const ui = await dataTablesPage(page, true);
  await expect(page.locator(".page-item.active .page-link")).toHaveCSS("background-color", ui.primary);
  await expect(page.locator("thead th").first()).toHaveCSS("background-color", ui.surface);
  await expect(page.locator("table.dataTable")).toHaveCSS("border-top-left-radius", /px/);
  expect(await page.locator("table.dataTable").evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThan(4);
  // Still DataTables: search and pages.
  await page.locator(".dt-search input").fill("Priya");
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await page.locator(".dt-search input").fill("");
  await page.locator(".page-link", { hasText: "2" }).click();
  await expect(page.locator(".dt-info")).toContainText("Showing 11 to 20");
  expect(errors).toEqual([]);
});

test("DataTables: without the class nothing changes", async ({ page }) => {
  await page.setViewportSize(WIDE);
  const ui = await dataTablesPage(page, false);
  const active = await page.locator(".page-item.active .page-link").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(active).not.toBe(ui.primary);
  expect(active).toBe("rgb(13, 110, 253)");
});

test("DataTables: with the class on <body>, other Bootstrap pagination on the page stays as it is", async ({ page }) => {
  await page.setViewportSize(WIDE);
  const laravel = '<nav class="mt-4" aria-label="Laravel pages"><ul class="pagination"><li class="page-item"><a class="page-link" href="?page=1">1</a></li><li class="page-item active" aria-current="page"><span class="page-link">2</span></li></ul></nav>';
  const ui = await dataTablesPage(page, false, { bodyClass: true, after: laravel });
  // DataTables' own pages take the theme…
  await expect(page.locator(".dt-paging .page-item.active .page-link")).toHaveCSS("background-color", ui.primary);
  // …and ->links() pagination elsewhere doesn't.
  await expect(page.getByRole("navigation", { name: "Laravel pages" }).locator(".active .page-link")).toHaveCSS("background-color", "rgb(13, 110, 253)");
});

test("DataTables: with scrollX the header and body parts are one box", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await dataTablesPage(page, true, { init: "{ scrollX: true, pageLength: 10 }" });
  const [head, body] = [page.locator(".dt-scroll-head table.dataTable"), page.locator(".dt-scroll-body table.dataTable")];
  await expect(head).toHaveCSS("margin-top", "0px");
  await expect(body).toHaveCSS("border-top-width", "0px");
  const [h, b] = [(await head.boundingBox())!, (await body.boundingBox())!];
  expect(Math.abs(h.y + h.height - b.y)).toBeLessThan(2);
  expect(parseFloat(await page.locator(".dt-scroll").evaluate((el) => getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThan(4);
});

test("DataTables: on a phone, Responsive's rows open with the theme's + button", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await dataTablesPage(page, true);
  const control = page.locator("td.dtr-control").first();
  expect(await control.evaluate((el) => getComputedStyle(el, "::before").backgroundImage)).toContain("linear-gradient");
  await control.click();
  await expect(page.locator("tr.child ul.dtr-details")).toBeVisible();
  await expect(page.locator("tr.child .dtr-title").first()).toHaveCSS("font-weight", "500");
});

test("the DataTables page and the Table examples show the new looks, and Theme Builder can leave DataTables out", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize(WIDE);
  await page.goto("/components/datatables");
  await expect(page.getByRole("heading", { name: /Using DataTables/, level: 1 })).toBeVisible();
  const frame = page.frameLocator('iframe[title="Preview of DataTables with ui.css"]');
  await page.locator("#look").scrollIntoViewIfNeeded();
  await slow(frame.locator(".dt-container")).toBeVisible();
  await slow.poll(() => frame.locator(".page-item.active .page-link").evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).not.toBe("0px");
  await expect(page.getByRole("navigation", { name: "Components" }).getByRole("link", { name: /Using DataTables/ })).toHaveAttribute("aria-current", "page");

  await page.goto("/components/table#cards");
  const cards = page.frameLocator('iframe[title="Preview of Table: On phones: cards"]');
  await page.locator("#cards").scrollIntoViewIfNeeded();
  await slow.poll(() => cards.locator("tbody tr").first().evaluate((el) => getComputedStyle(el).display, null, { timeout: 5000 })).toBe("grid");

  await page.goto("/theme-builder");
  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: /Export$/ }).click();
  const box = page.getByRole("checkbox", { name: /DataTables look/ });
  await expect(box).toBeChecked();
  await box.uncheck();
  await page.waitForTimeout(400);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Download ui\.css\s*·/ }).click()]);
  const css = readFileSync((await download.path())!, "utf8");
  expect(css).toContain('"datatables":false');
  expect(css).not.toContain(".ui-datatables");
  expect(css).toContain("[data-ui-mobile");
  expect(errors).toEqual([]);
});
