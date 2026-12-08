import { describe, expect, it } from "vitest";
import { DATA_TABLE, LOOK, ORDERS, START, ordersCode, pageNumbers, pagesHtml } from "./components/data-table";
import { DEMO_START, SAMPLE, demoHtml, followLink, pageOf } from "./data-table-demo";

const numbers = (v: Partial<typeof START> = {}) => pageOf(SAMPLE, { ...START, ...v }).rows.map((o) => o.n);

describe("the data table's working example", () => {
  it("starts on the same five orders as the code people copy, with three pages", () => {
    expect(numbers()).toEqual(ORDERS.map((o) => o.n));
    expect(DEMO_START.total).toBe(12);
    expect(demoHtml()).toContain("Showing 1–5 of 12 orders");
  });

  it("filters, searches, sorts and pages like the server", () => {
    expect(numbers({ status: ["Cancelled"] })).toEqual([1043]);
    expect(numbers({ status: [], q: "#1038" })).toEqual([1038]);
    expect(numbers({ status: [], q: "priya" })).toEqual([1050]);
    expect(numbers({ sort: "total", direction: "asc" })[0]).toBe(1037);
    expect(numbers({ page: 3 })).toHaveLength(2);
    // A page past the end (rows were deleted) falls back to the last one.
    expect(pageOf(SAMPLE, { ...START, page: 9 }).view.page).toBe(3);
  });

  it("reads where its own links go", () => {
    const view = { ...START, page: 2, q: "tan" };
    expect(followLink(view, "/orders?status[]=Paid&page=3")).toMatchObject({ status: ["Paid"], page: 3, q: "", sort: "date" });
    expect(followLink(view, "/orders?q=tan&status[]=Paid&sort=total&direction=asc")).toMatchObject({ q: "tan", sort: "total", direction: "asc", page: 1 });
    expect(followLink(view, "/orders?")).toMatchObject({ q: "", status: [], page: 1 });
  });

  it("shows page numbers with gaps, and no pager for one page", () => {
    expect(pageNumbers(1, 24)).toEqual([1, 2, 3, "…", 24]);
    expect(pageNumbers(12, 24)).toEqual([1, "…", 11, 12, 13, "…", 24]);
    expect(pageNumbers(3, 3)).toEqual([1, 2, 3]);
    expect(pagesHtml({ ...DEMO_START, page: 3 })).toContain('<span class="ui-page" aria-current="page">3</span>');
  });

  it("draws loading and no orders with nothing to page through", () => {
    for (const html of [demoHtml(LOOK, "loading"), demoHtml(LOOK, "empty")]) {
      expect(html).not.toContain("Showing");
      expect(html).not.toContain('aria-label="Pages"');
    }
    expect(demoHtml(LOOK, "loading")).toContain("ui-skeleton");
    expect(demoHtml(LOOK, "empty")).toContain("No orders yet.");
    // No filter is on, so the Status button counts none.
    expect(demoHtml(LOOK, "empty")).not.toContain("ui-dt-count");
  });

  it("changes the copied code with the layout controls", () => {
    const plain = ordersCode(LOOK);
    expect(plain.blade).toBe(DATA_TABLE.examples[0].blade);
    expect(plain.html).toBe(DATA_TABLE.examples[0].html);
    const other = ordersCode({ mobile: "columns", compact: true });
    expect(other.blade).toContain('bulk-action="/orders/bulk" mobile="columns" compact');
    expect(other.html).toContain('data-ui-mobile="columns"');
    expect(other.html).toContain("ui-table ui-table-hover ui-table-compact");
    // Fewer columns needs to know which columns matter less, in the HTML as in the Blade.
    expect(other.html).toContain('data-column="date" data-priority="2"');
    expect(other.html).toContain('data-column="status" data-priority="2"');
    expect(other.html).toContain('data-column="payment" data-priority="3"');
    expect(DATA_TABLE.source).toContain("'ui-table-compact' => $compact");
  });
});
