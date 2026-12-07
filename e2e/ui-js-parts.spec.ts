import { expect, test, type Page } from "@playwright/test";
import { UI_COMPONENTS } from "../src/lib/ui-theme/components";
import { SCRIPT_MODULES, buildScript, type ScriptModule } from "../src/lib/ui-theme/ui-script-parts";
import { UI_JS } from "../src/lib/ui-theme/ui-script-text";

/** Every example that needs ui.js (select menus, colour fields, charts, tables on phones, data tables), on one page. */
const EXAMPLES = UI_COMPONENTS.flatMap((c) => c.examples.filter((e) => e.html.includes("data-ui-")).map((e) => `<div data-ex="${c.id}/${e.id}">${e.html}</div>`)).join("\n");

/** What each module puts in the page when it runs. */
const MARKS: Record<ScriptModule, string> = { uiCharts: ".ui-chart svg", uiTables: "[data-label]", uiDataTables: "tr[aria-selected]" };

interface Result {
  html: string;
  marks: Record<ScriptModule, number>;
}

/** Run a version of ui.js on a fresh page and give what the page looks like afterwards. */
async function run(page: Page, js: string): Promise<Result> {
  await page.goto("/ui.css");
  await page.setContent(`<!doctype html><html data-bs-theme="light"><head><link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css"><link rel="stylesheet" href="/ui.css"></head><body style="width:900px">${EXAMPLES}</body></html>`, { waitUntil: "load" });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addScriptTag({ content: js });
  await page.waitForTimeout(600);
  expect(errors).toEqual([]);
  // The script gives some elements random ids. Number them in order so two runs can be compared.
  return page.evaluate((marks) => {
    let html = document.body.innerHTML;
    [...document.querySelectorAll("[id^='ui-']")].forEach((el, i) => {
      html = html.split(el.id).join(`ui-id-${i}`);
    });
    return { html, marks: Object.fromEntries(Object.entries(marks).map(([k, sel]) => [k, document.querySelectorAll(sel).length])) as Record<ScriptModule, number> };
  }, MARKS);
}

test("the example page has examples for every part of ui.js", () => {
  for (const attr of ["data-ui-chart", "data-ui-sparkline", "data-ui-mobile", "data-ui-dt", "data-ui-select", "data-ui-colour"]) expect(EXAMPLES, attr).toContain(attr);
});

test("ui.min.js does exactly what ui.js does", async ({ page }) => {
  test.setTimeout(60_000);
  const full = await run(page, UI_JS);
  expect(full.html).toContain("data-ui-ready");
  expect((await run(page, buildScript(SCRIPT_MODULES, true))).html).toBe(full.html);
  expect((await run(page, buildScript(SCRIPT_MODULES, false))).html).toBe(full.html);
});

test("a module that is left out stays plain, and the others still work", async ({ page }) => {
  test.setTimeout(60_000);
  // The page with no script at all. Some examples already have these marks in their code, so a module counts as run when it adds more.
  const base = await run(page, "/* no script */");
  const full = await run(page, UI_JS);
  for (const m of SCRIPT_MODULES) expect(full.marks[m], m).toBeGreaterThan(base.marks[m]);
  for (const minified of [false, true]) {
    for (const keep of [[], ["uiCharts"], ["uiTables", "uiDataTables"], ["uiDataTables"]] as ScriptModule[][]) {
      const part = await run(page, buildScript(keep, minified));
      const label = `${keep.join(",") || "none"}${minified ? " (minified)" : ""}`;
      // The select menus and colour fields (the core) are always there.
      expect(part.html, label).toContain("data-ui-ready");
      for (const m of SCRIPT_MODULES) expect(part.marks[m], `${label}: ${m}`).toBe(keep.includes(m) ? full.marks[m] : base.marks[m]);
    }
  }
});
