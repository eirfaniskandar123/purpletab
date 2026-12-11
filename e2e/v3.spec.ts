import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { BUTTON_GROUP, DROPDOWN } from "../src/lib/ui-theme/components/actions";
import { BUTTON } from "../src/lib/ui-theme/components/button";
import { BAR_CHART, COLUMN_CHART, LINE_CHART, METER_LIST, PIE_CHART, SEGMENTED_BAR, SPARKLINE } from "../src/lib/ui-theme/components/charts";
import { SELECT_MENU } from "../src/lib/ui-theme/components/forms-v2";
import type { UiComponent } from "../src/lib/ui-theme/components/types";
import { UI_RELEASE, UI_VERSION } from "../src/lib/ui-theme/versions";
import { watchErrors } from "./helpers";

const slow = expect.configure({ timeout: 20_000 });
const ex = (c: UiComponent, id: string) => c.examples.find((e) => e.id === id)!.html;

/** A plain page as someone would make it: Bootstrap, ui.css, the copied HTML, and ui.js as a file. */
async function realPage(page: Page, body: string, script = true) {
  await page.goto("/ui.css");
  await page.setContent(
    `<!doctype html><html lang="en"><head><link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css"><link rel="stylesheet" href="/ui.css">${script ? '<script src="/ui.js" defer></script>' : ""}</head><body class="p-4">${body}</body></html>`,
    { waitUntil: "load" },
  );
}

test("/ui.js is the one script, in the current version", async ({ request }) => {
  const res = await request.get("/ui.js");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("javascript");
  const js = await res.text();
  expect(js.split("\n")[0]).toContain(`ui.js · PurpleTab · version ${UI_RELEASE} ·`);
  for (const part of ["function uiCharts", "function selectMenu", "function colourField", "window.uiEnhance = uiEnhance"]) expect(js).toContain(part);
});

test("the table under a drawn chart takes no room: nothing to scroll past under the chart", async ({ page }) => {
  // A short window from the start (a page is never shorter than its window), so nothing resizes mid-test.
  await page.setViewportSize({ width: 1280, height: 300 });
  await realPage(page, ex(LINE_CHART, "one"));
  await expect(page.locator(".ui-chart-plot svg")).toBeVisible();
  await expect(page.locator(".ui-chart-table")).toHaveClass(/ui-chart-sr/);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - Math.max(innerHeight, document.querySelector("figure")!.getBoundingClientRect().bottom + scrollY))).toBeLessThan(40);
});

test("a line chart from a table: drawn, hover, keyboard, Show as table, and it redraws when the table changes", async ({ page }) => {
  const errors = watchErrors(page);
  await realPage(page, ex(LINE_CHART, "several"));
  const fig = page.locator("figure.ui-chart");
  const svg = fig.locator(".ui-chart-plot svg");
  await expect(svg).toBeVisible();
  await expect(svg).toHaveAttribute("aria-label", "Sales by channel. Use the arrow keys to read each value.");
  await expect(fig.locator(".ui-chart-legend li")).toHaveText(["Online", "In store", "Marketplace"]);
  // The table is out of sight but still there for screen readers.
  const table = fig.locator("table");
  const hidden = fig.locator(".ui-chart-table");
  await expect(hidden).toHaveClass(/ui-chart-sr/);
  await expect(page.getByRole("table")).toHaveCount(1);
  // Each line is labelled at its end.
  await expect(svg.locator("text").filter({ hasText: "8.2K" })).toHaveText("8.2KOnline");

  // Hover: one tooltip with every series.
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + 100);
  const tip = fig.locator(".ui-chart-tip");
  await expect(tip).toBeVisible();
  await expect(tip.locator(".ui-chart-tip-row")).toHaveCount(3);
  // Off the chart, but still on the page (a point outside the window gets no mouse events in every browser).
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height + 40);
  await expect(tip).toBeHidden();

  // Keyboard: Home, arrows, End; the values are read out.
  await svg.focus();
  await page.keyboard.press("Home");
  await expect(tip.locator(".ui-chart-tip-head")).toHaveText("Jan");
  await expect(tip).toContainText("RM 3,200");
  await page.keyboard.press("ArrowRight");
  await expect(tip.locator(".ui-chart-tip-head")).toHaveText("Feb");
  await expect(fig.locator("[aria-live]")).toHaveText("Feb: Online RM 3,500, In store RM 3,900, Marketplace RM 1,100");
  await page.keyboard.press("End");
  await expect(tip.locator(".ui-chart-tip-head")).toHaveText("Dec");
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();

  // Show as table, and back.
  await fig.getByRole("button", { name: "Show as table" }).click();
  await expect(hidden).not.toHaveClass(/ui-chart-sr/);
  await expect(table).toBeVisible();
  await expect(fig.locator(".ui-chart-plot")).toBeHidden();
  await fig.getByRole("button", { name: "Show as chart" }).click();
  await expect(fig.locator(".ui-chart-plot svg")).toBeVisible();
  await expect(hidden).toHaveClass(/ui-chart-sr/);

  // New numbers in the table: the chart follows.
  await page.evaluate(() => (document.querySelector("tbody tr:last-child td")!.textContent = "9900"));
  await expect(fig.locator("svg text").filter({ hasText: "9.9K" })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("ui.js takes over from an older script pasted in the page, and copes with an unknown page language", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/ui.css");
  // A 2.1 select-menu Blade file pasted its script inline; the layout now also loads ui.js (deferred, so it runs after).
  await page.setContent(
    `<!doctype html><html lang="en_US"><head><link rel="stylesheet" href="/ui.css"><script src="/ui.js" defer></script></head><body>${ex(LINE_CHART, "one")}<script>window.uiEnhance = function () {};</script></body></html>`,
    { waitUntil: "load" },
  );
  await expect(page.locator(".ui-chart-plot svg")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { uiEnhance: { version: number } }).uiEnhance.version)).toBe(UI_VERSION);
  // Loaded twice: still one chart.
  await page.addScriptTag({ url: "/ui.js" });
  await expect(page.locator(".ui-chart-plot svg")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("column and bar charts: stacked columns with a total, ranked bars with values at their ends", async ({ page }) => {
  const errors = watchErrors(page);
  await realPage(page, ex(COLUMN_CHART, "stacked") + ex(BAR_CHART, "ranked") + ex(COLUMN_CHART, "negative"));
  const [stacked, bars, negative] = [0, 1, 2].map((i) => page.locator("figure.ui-chart").nth(i));
  // 6 months × 3 series, each its own shape.
  await expect(stacked.locator(".ui-chart-plot svg path")).toHaveCount(18);
  const box = (await stacked.locator(".ui-chart-plot > svg").boundingBox())!;
  await page.mouse.move(box.x + box.width - 30, box.y + 120);
  const tip = stacked.locator(".ui-chart-tip");
  await expect(tip.locator(".ui-chart-tip-head")).toHaveText("Dec");
  await expect(tip).toContainText("648Total");

  await expect(bars.locator(".ui-chart-plot svg path")).toHaveCount(5);
  await expect(bars.locator("svg text").first()).toHaveText("Batik shirt");
  await expect(bars.locator("svg text").filter({ hasText: "182 sold" })).toHaveCount(1);
  // One series: no legend.
  await expect(bars.locator(".ui-chart-legend")).toBeHidden();

  // Below zero: the March column hangs under the zero line.
  const zero = await negative.locator("svg line").evaluateAll((ls) => ls.map((l) => (l as SVGLineElement).getAttribute("style") ?? "").findIndex((s) => s.includes("--ui-chart-axis")));
  expect(zero).toBeGreaterThanOrEqual(0);
  const axisY = Number(await negative.locator("svg line").nth(zero).getAttribute("y1"));
  const march = (await negative.locator(".ui-chart-plot svg path").nth(2).boundingBox())!;
  const svgTop = (await negative.locator(".ui-chart-plot > svg").boundingBox())!.y;
  expect(march.y - svgTop).toBeGreaterThanOrEqual(axisY - 1);
  expect(errors).toEqual([]);
});

test("single bars and columns can have their own colour, but not when there are several series", async ({ page }) => {
  const errors = watchErrors(page);
  // The stacked example with a colour on a row: it has three series, so the colour is ignored.
  const several = ex(COLUMN_CHART, "stacked").replace('<th scope="row">Jul', '<th scope="row" data-color="#ff0000">Jul');
  await realPage(page, ex(BAR_CHART, "colours") + ex(COLUMN_CHART, "colours") + several);
  const [bars, columns, stacked] = [0, 1, 2].map((i) => page.locator("figure.ui-chart").nth(i));
  const fills = (fig: typeof bars) => fig.locator(".ui-chart-plot svg path").evaluateAll((ps) => ps.map((p) => getComputedStyle(p).fill));

  await expect(bars.locator(".ui-chart-plot svg path")).toHaveCount(4);
  const bar = await fills(bars);
  expect(new Set(bar).size).toBe(4);
  expect(bar[2]).toBe("rgb(139, 92, 246)");

  // Only March and June have their own; the other four share the main colour.
  await expect(columns.locator(".ui-chart-plot svg path")).toHaveCount(6);
  const col = await fills(columns);
  expect(new Set([col[0], col[1], col[3], col[4]]).size).toBe(1);
  expect(new Set([col[0], col[2], col[5]]).size).toBe(3);

  // The tooltip's key matches the bar.
  await bars.locator(".ui-chart-plot > svg").focus();
  await page.keyboard.press("End");
  expect(await bars.locator(".ui-chart-tip-key").evaluate((k) => getComputedStyle(k).backgroundColor)).toBe(bar[3]);

  expect(await fills(stacked)).not.toContain("rgb(255, 0, 0)");
  expect(errors).toEqual([]);
});

test("dropdown arrows turn while the menu is open, and turn back when it closes", async ({ page }) => {
  const errors = watchErrors(page);
  await realPage(page, DROPDOWN.examples.find((e) => e.id === "basic")!.html + `<div style="width: 16rem; margin-top: 12rem">${SELECT_MENU.examples[0].html}</div>`);
  await page.addScriptTag({ path: "node_modules/bootstrap/dist/js/bootstrap.bundle.min.js" });
  const turned = "matrix(-1, 0, 0, -1, 0, 0)";
  const angle = (el: Element, pseudo?: string) => getComputedStyle(el, pseudo).transform.replace(/-?[\d.]+e-\d+/g, "0");

  const button = page.locator(".ui-btn-caret");
  const arrow = button.locator("svg");
  expect(await arrow.evaluate(angle)).toBe("none");
  await button.click();
  await expect.poll(() => arrow.evaluate(angle)).toBe(turned);
  await page.keyboard.press("Escape");
  await expect.poll(() => arrow.evaluate(angle)).toBe("none");

  const select = page.locator(".ui-select-button").first();
  expect(await select.evaluate(angle, "::after")).toBe("none");
  await select.click();
  await expect.poll(() => select.evaluate(angle, "::after")).toBe(turned);
  await page.keyboard.press("Escape");
  await expect.poll(() => select.evaluate(angle, "::after")).toBe("none");
  expect(errors).toEqual([]);
});

test("a button with only an icon shows its label as a tooltip, on hover and from the keyboard", async ({ page }) => {
  const errors = watchErrors(page);
  const space = (html: string) => `<div style="padding: 4rem 6rem 2rem">${html}</div>`;
  await realPage(page, space(ex(BUTTON, "icon-only")) + space(ex(BUTTON_GROUP, "toolbar")) + space(ex(DROPDOWN, "icon")));
  await page.addScriptTag({ path: "node_modules/bootstrap/dist/js/bootstrap.bundle.min.js" });
  const hint = (name: string) => page.getByRole("button", { name, exact: true }).first().evaluate((b) => {
    const s = getComputedStyle(b, "::after");
    return s.display === "none" || s.opacity === "0" ? "" : s.content.replace(/"/g, "");
  });
  const away = () => page.mouse.move(0, 0);

  await expect(page.locator(".ui-btn-icon[title]")).toHaveCount(0);
  expect(await hint("Edit")).toBe("");
  await page.getByRole("button", { name: "Edit", exact: true }).first().hover();
  await expect.poll(() => page.getByRole("button", { name: "Edit", exact: true }).first().evaluate((b) => getComputedStyle(b, "::after").opacity)).toBe("1");

  // A click doesn't leave it behind once the pointer moves away.
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await away();
  await expect.poll(() => hint("Add")).toBe("");

  // The keyboard shows it.
  await page.keyboard.press("Shift+Tab");
  await expect.poll(() => hint("More")).toBe("More");

  // In a group the buttons still join up.
  const corners = await page.locator(".ui-btn-group > .ui-btn").evaluateAll((bs) => bs.map((b) => getComputedStyle(b).borderTopLeftRadius));
  expect(corners[0]).not.toBe("0px");
  expect(corners.slice(1)).toEqual(["0px", "0px"]);

  // A button with a menu: the menu still opens, and the tooltip gets out of its way.
  const more = page.getByRole("button", { name: "More actions" });
  await more.hover();
  await expect.poll(() => hint("More actions")).toBe("More actions");
  await more.click();
  await expect(page.getByRole("link", { name: "Print" })).toBeVisible();
  await expect.poll(() => hint("More actions")).toBe("");
  expect(errors).toEqual([]);
});

test("the segmented bar and meter list work with no script, and a part too narrow hides its share", async ({ page }) => {
  await page.setViewportSize({ width: 420, height: 800 });
  await realPage(page, ex(SEGMENTED_BAR, "tall") + ex(METER_LIST, "targets"), false);
  const parts = page.locator(".ui-seg > span");
  const widths = await parts.evaluateAll((ps) => ps.map((p) => p.getBoundingClientRect().width));
  const sum = widths.reduce((a, b) => a + b, 0);
  expect(widths[0] / sum).toBeGreaterThan(0.44);
  expect(widths[0] / sum).toBeLessThan(0.48);
  // Colours in order: the first part is chart colour 1.
  expect(await parts.first().evaluate((p) => getComputedStyle(p).backgroundColor)).toBe("rgb(37, 125, 224)");
  await expect(parts.first().locator("span")).toBeVisible();
  await expect(parts.last().locator("span")).toBeHidden();
  // Meters: Kuala Lumpur is 84% of its track.
  const meter = page.getByRole("meter", { name: "Kuala Lumpur" });
  const ratio = await meter.evaluate((m) => (m.firstElementChild as HTMLElement).getBoundingClientRect().width / m.getBoundingClientRect().width);
  expect(ratio).toBeCloseTo(0.84, 2);
});

test("sparklines in a table and in stat cards", async ({ page }) => {
  const errors = watchErrors(page);
  await realPage(page, ex(SPARKLINE, "table") + ex(SPARKLINE, "stat"));
  await expect(page.locator(".ui-sparkline svg")).toHaveCount(5);
  const wide = page.locator(".ui-sparkline-wide").first();
  const card = page.locator(".ui-card").first();
  expect(Math.abs((await wide.boundingBox())!.width - ((await card.boundingBox())!.width - 2 * 20))).toBeLessThan(24);
  await expect(page.getByRole("img", { name: "Visits, from 120 to 204" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the docs: charts draw in the previews, and the page says to add ui.js", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/components/line-chart");
  await expect(page.getByRole("heading", { name: /Line chart/, level: 1 })).toBeVisible();
  await expect(page.getByText("This component needs ui.js")).toBeVisible();
  const several = page.getByRole("article", { name: "Line chart: Several lines", exact: true });
  await several.scrollIntoViewIfNeeded();
  await slow(several.frameLocator("iframe").locator(".ui-chart-plot svg")).toBeVisible();
  await expect(several.frameLocator("iframe").locator(".ui-chart-legend li")).toHaveCount(3);

  await expect(page.getByRole("navigation", { name: "Components" }).getByRole("link", { name: /Segmented bar/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Theme Builder: ui.js in the steps, and charts can be left out", async ({ page }) => {
  await page.goto("/theme-builder");
  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: /Export$/ }).click();
  await expect(page.getByRole("button", { name: /^Download ui\.js\s*·/ })).toBeVisible();
  const charts = page.getByRole("checkbox", { name: /^Charts/ });
  await expect(charts).toBeChecked();
  await charts.uncheck();
  await page.waitForTimeout(400);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Download ui\.css\s*·/ }).click()]);
  const css = readFileSync((await download.path())!, "utf8");
  expect(css).toContain('"leaveOut":["line-chart","column-chart","bar-chart","pie-chart","segmented-bar","meter-list","sparkline"]');
  expect(css).not.toContain(".ui-chart");
});

test("a pie chart: slices with shares, the tooltip, the keyboard and Show as table", async ({ page }) => {
  const errors = watchErrors(page);
  await realPage(page, ex(PIE_CHART, "colours"));
  const fig = page.locator("figure");
  await expect(fig.locator("path[data-slice]")).toHaveCount(3);
  await expect(fig.locator(".ui-chart-legend li")).toHaveText(["Paid", "Pending", "Overdue"]);
  await expect(fig.locator(".ui-chart-plot svg text")).toHaveText(["67%", "23%", "10%"]);

  const live = fig.locator('[aria-live="polite"]');
  await fig.locator(".ui-chart-plot > svg").focus();
  await page.keyboard.press("ArrowRight");
  await expect(live).toHaveText("Paid: Invoices 182, of the total 67%");
  await page.keyboard.press("End");
  await expect(live).toHaveText("Overdue: Invoices 28, of the total 10%");

  const box = (await fig.locator(".ui-chart-plot > svg").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2);
  await expect(fig.locator(".ui-chart-tip")).toContainText("Paid");

  await fig.getByRole("button", { name: "Show as table" }).click();
  await expect(fig.getByRole("table")).toBeVisible();
  await expect(fig.locator(".ui-chart-plot")).toBeHidden();
  expect(errors).toEqual([]);
});

test("component files: each file previews what it draws, and the chart example shows its result", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/components/pie-chart");
  const files = page.locator("#files");
  await files.scrollIntoViewIfNeeded();
  await slow(files.frameLocator('iframe[title="File preview: pie-chart.blade.php"]').locator("path[data-slice]")).toHaveCount(4);

  await files.getByRole("button", { name: "Route with dummy data" }).click();
  await slow(files.frameLocator('iframe[title="File preview: Route with dummy data"]').locator("path[data-slice]")).toHaveCount(3);
  await files.getByRole("button", { name: "Code", exact: true }).click();
  await expect(files.locator("pre")).toContainText("Route::get('/pie-chart-demo'");
  await expect(files.locator("pre")).toContainText("['channel' => 'In store', 'total' => 96.5],");
  // The choice of Code stays while you look through the files.
  await files.getByRole("button", { name: "pie-chart.blade.php" }).click();
  await expect(files.locator("pre")).toContainText('data-ui-chart="pie"');
  expect(errors).toEqual([]);
});

test("component files: parts and icon lines preview too, and a lone file has the switch", async ({ page }) => {
  await page.goto("/components/button");
  const files = page.locator("#files");
  await files.scrollIntoViewIfNeeded();
  await files.getByRole("button", { name: "ui-icons.min.svg" }).click();
  await slow(files.frameLocator('iframe[title="File preview: ui-icons.min.svg"]').locator("svg.ui-icon").first()).toBeVisible();

  await page.goto("/components/card");
  await files.scrollIntoViewIfNeeded();
  await expect(files.getByRole("navigation")).toHaveCount(0);
  await slow(files.frameLocator('iframe[title="File preview: card.blade.php"]').locator(".ui-card").first()).toBeVisible();
  await files.getByRole("button", { name: "Code", exact: true }).click();
  await expect(files.locator("pre")).toContainText("ui-card");
});
