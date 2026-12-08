import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { BULK_ACTIONS, DATA_TABLE, FILTER_CHIPS, TABLE_FOOTER, TABLE_PARTS, TABLE_TOOLBAR } from "./components/data-table";
import { PAGINATION } from "./components/navigation";
import { GROUPS, UI_COMPONENTS, filesFor } from "./components";
import { uiCss } from "./css";
import { DEFAULT_UI } from "./settings";
import { RELEASES, UI_VERSION } from "./versions";

const ALL = [DATA_TABLE, ...TABLE_PARTS];
/** Every rule, with the at-rules it sits in. */
const rules = (css: string) => {
  const out: { selector: string; parents: string[] }[] = [];
  postcss.parse(css).walkRules((r) => {
    const parents: string[] = [];
    for (let p = r.parent; p && p.type !== "root"; p = p.parent) if (p.type === "atrule") parents.push(`@${(p as postcss.AtRule).name} ${(p as postcss.AtRule).params}`);
    out.push({ selector: r.selector, parents });
  });
  return out;
};

describe("data table (version 6)", () => {
  it("is version 6, and every new component says so", () => {
    expect(UI_VERSION).toBeGreaterThanOrEqual(6);
    expect(RELEASES.find((r) => r.level === 6)).toMatchObject({ version: "2.5.0", title: "Data table" });
    for (const c of ALL) expect(c.since, c.id).toBe(6);
    expect(GROUPS.find((g) => g.id === "tables")?.label).toBe("Table parts");
    expect(UI_COMPONENTS.filter((c) => c.group === "tables").map((c) => c.id)).toEqual(TABLE_PARTS.map((c) => c.id));
  });

  it("ui.css has the data table; the card layout for ticked rows sits with the phone layouts, outside any layer", () => {
    const all = rules(uiCss(DEFAULT_UI));
    for (const s of [".ui-dt", ".ui-dt-toolbar", ".ui-dt-pop", ".ui-dt-bulk", ".ui-dt-foot", ".ui-chip", ".ui-person", ".ui-table .ui-num"]) expect(all.some((r) => r.selector === s), s).toBe(true);
    const check = all.filter((r) => r.selector.includes(":has(> :first-child [data-ui-select])"));
    expect(check.length).toBeGreaterThan(3);
    for (const r of check) expect(r.parents.some((p) => p.startsWith("@layer")), r.selector).toBe(false);
    // A column hidden with the picker stays hidden in cards, also without Bootstrap.
    expect(all.some((r) => r.selector.endsWith(":is(td, th)[hidden]"))).toBe(true);
  });

  it("what ui.js and the unlayered CSS look for are data attributes", () => {
    const html = DATA_TABLE.examples[0].html;
    for (const a of ["data-ui-dt", "data-ui-toolbar", "data-ui-bulk", "data-ui-bulk-count", "data-ui-bulk-clear", "data-ui-select-all", "data-ui-select", "data-ui-columns", "data-ui-column=", "data-ui-menu", "data-ui-autosubmit", 'data-ui-mobile="cards"', 'data-column="payment"']) expect(html, a).toContain(a);
    expect(DATA_TABLE.examples[2].html).toContain('data-ui-dt="client"');
  });

  it("the Blade files keep every parameter when one changes, go back to page 1, and only echo escaped", () => {
    // Sort links keep the rest and drop the page.
    expect(DATA_TABLE.source).toContain("request()->fullUrlWithQuery(['sort' => $key, 'direction' => $sorted && $asc ? 'desc' : 'asc', 'page' => null])");
    // Searching keeps the sort (and the form has no page, so it starts at 1).
    expect(TABLE_TOOLBAR.source).toContain("@foreach (['sort', 'direction'] as $keep)");
    expect(TABLE_TOOLBAR.source).not.toContain('name="page"');
    // Rows per page joins the search form.
    expect(TABLE_FOOTER.source).toContain('form="{{ $id }}-find"');
    // Removing a chip keeps the others.
    expect(FILTER_CHIPS.source).toContain("request()->fullUrlWithQuery([$name => $rest ?: null, 'page' => null])");
    // Two separate forms per table: GET to find, POST with @csrf for bulk.
    expect(TABLE_TOOLBAR.source).toContain('<form id="{{ $id }}-find" method="get"');
    expect(BULK_ACTIONS.source).toContain('<form id="{{ $id }}-bulk" method="post"');
    expect(BULK_ACTIONS.source).toContain("@csrf");
    for (const c of ALL) expect(c.source, c.id).not.toContain("{!!");
  });

  it("the controller example only sorts by allowed columns and offers only the listed rows per page", () => {
    const u = DATA_TABLE.usage!;
    expect(u).toContain("'status.*' => ['string']");
    expect(u.indexOf("$request->validate([")).toBeLessThan(u.indexOf("$sorts[$request->query('sort')]"));
    expect(u).toContain("$sort = $sorts[$request->query('sort')] ?? 'created_at';");
    expect(u).toContain("$direction = $request->query('direction') === 'asc' ? 'asc' : 'desc';");
    expect(u).toContain("in_array((int) $request->query('per_page'), [10, 25, 50], true)");
    expect(u).toContain("->withQueryString()");
    expect(u).toContain("'ids.*' => ['integer']");
    expect(u).not.toMatch(/orderBy\(\$request/);
  });

  it("the data table lists every part it needs, and Pagination's info option is new and off only when asked", () => {
    const files = filesFor(DATA_TABLE).map((c) => c.id);
    for (const id of ["table-toolbar", "column-picker", "filter-chips", "bulk-actions", "row-check", "table-footer", "pagination", "icon"]) expect(files, id).toContain(id);
    expect(PAGINATION.source).toContain("@props(['paginator', 'info' => true])");
    expect(PAGINATION.source).toContain("@if ($full && $info)");
    expect(TABLE_FOOTER.source).toContain('<x-pt.pagination :paginator="$rows" :info="false" />');
  });
});
