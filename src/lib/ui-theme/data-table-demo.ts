/**
 * The data table's example, working: what a Laravel page does with its address (search, filter,
 * sort, page), done here on a few sample orders. For the preview only; the code people copy is
 * the plain table in components/data-table.ts.
 */
import { LOOK, ORDERS, START, ordersHtml, rowHtml, type Order, type TableLook, type TableView } from "./components/data-table";

/** What the Show control draws: the orders, the wait for them, or a shop with none yet. */
export type Show = "rows" | "loading" | "empty";

type Extra = [n: number, name: string, date: string, status: "Paid" | "Shipped" | "Pending" | "Refunded" | "Cancelled", pay: string, total: string];
const COLOUR = { Paid: "success", Shipped: "info", Pending: "warning", Refunded: "secondary", Cancelled: "danger" } as const;
const more: Extra[] = [
  [1050, "Priya Nair", "2 Dec 2026", "Pending", "FPX", "RM 74.00"],
  [1047, "Lim Wei Jie", "1 Dec 2026", "Refunded", "Card", "RM 320.00"],
  [1046, "Nurul Ain", "30 Nov 2026", "Pending", "DuitNow QR", "RM 55.90"],
  [1044, "Kumar Raj", "29 Nov 2026", "Shipped", "FPX", "RM 189.00"],
  [1043, "Aina Sofea", "29 Nov 2026", "Cancelled", "Card", "RM 42.00"],
  [1042, "Chong Mei Ling", "28 Nov 2026", "Paid", "FPX", "RM 612.40"],
  [1041, "Amir Hakim", "27 Nov 2026", "Shipped", "Card", "RM 128.00"],
  [1040, "Grace Wong", "27 Nov 2026", "Paid", "DuitNow QR", "RM 87.50"],
  [1039, "Ravi Kumar", "26 Nov 2026", "Pending", "FPX", "RM 210.00"],
  [1038, "Hana Yusof", "25 Nov 2026", "Shipped", "FPX", "RM 949.00"],
  [1037, "Jason Lee", "24 Nov 2026", "Paid", "Card", "RM 36.00"],
  [1036, "Zulaikha Idris", "24 Nov 2026", "Refunded", "FPX", "RM 265.00"],
  [1035, "Arif Fahmi", "23 Nov 2026", "Paid", "DuitNow QR", "RM 118.80"],
];
export const SAMPLE: Order[] = [
  ...ORDERS,
  ...more.map(([n, name, date, status, pay, total]) => ({ n, name, email: `${name.toLowerCase().replace(/ /g, ".")}@example.com`, date, status, colour: COLOUR[status], pay, total })),
];

const sortValue: Record<TableView["sort"], (o: Order) => number> = {
  number: (o) => o.n,
  date: (o) => Date.parse(o.date),
  total: (o) => Number(o.total.replace(/[^0-9.]/g, "")),
};

/** The orders this view shows, and the view with its count filled in and its page in range. */
export function pageOf(orders: Order[], v: TableView): { view: TableView; rows: Order[] } {
  const q = v.q.trim().toLowerCase().replace(/^#/, "");
  const found = orders
    .filter((o) => !v.status.length || v.status.includes(o.status))
    .filter((o) => !q || String(o.n).includes(q) || o.name.toLowerCase().includes(q))
    .sort((a, b) => (sortValue[v.sort](a) - sortValue[v.sort](b) || a.n - b.n) * (v.direction === "asc" ? 1 : -1));
  const page = Math.min(Math.max(1, v.page), Math.max(1, Math.ceil(found.length / v.per)));
  return { view: { ...v, page, total: found.length }, rows: found.slice((page - 1) * v.per, page * v.per) };
}

/** The view an example link asks for (a heading, a page number, a chip or Clear filters). */
export function followLink(v: TableView, link: string): TableView {
  const p = new URLSearchParams(link.slice(link.indexOf("?") + 1));
  const sort = p.get("sort");
  const direction = p.get("direction");
  return {
    ...v,
    q: p.get("q") ?? "",
    status: p.getAll("status[]"),
    sort: sort === "number" || sort === "date" || sort === "total" ? sort : v.sort,
    direction: direction === "asc" || direction === "desc" ? direction : v.direction,
    page: Number(p.get("page")) || 1,
  };
}

export const DEMO_START: TableView = pageOf(SAMPLE, START).view;

/** The row that stands in when there's nothing to list, like x-pt.data-table's. */
export const emptyRow = (message: string) => `<tr><td colspan="8" class="ui-table-empty">${message}</td></tr>`;

const bar = (width: string) => `<span class="ui-skeleton" style="width: ${width}; display: inline-block"></span>`;
const loadingRow = [
  "<tr>",
  `<td class="ui-cell-check"><label class="ui-check"><input type="checkbox" disabled data-ui-select><span class="visually-hidden">Loading</span></label></td>`,
  `<td>${bar("3rem")}</td>`,
  `<td data-label="Customer">${bar("9rem")}</td>`,
  `<td data-label="Date">${bar("5rem")}</td>`,
  `<td data-label="Status">${bar("3.5rem")}</td>`,
  `<td data-label="Payment">${bar("3rem")}</td>`,
  `<td data-label="Total" class="ui-num">${bar("4.5rem")}</td>`,
  `<td class="ui-cell-actions">${bar("1.25rem")}</td>`,
  "</tr>",
].join("");

/** The preview of the Orders example. */
export function demoHtml(look: TableLook = LOOK, show: Show = "rows"): string {
  if (show === "empty") return ordersHtml([emptyRow("No orders yet.")], { ...START, status: [], total: 0 }, look);
  const { view, rows } = pageOf(SAMPLE, START);
  if (show === "rows") return ordersHtml(rows.map(rowHtml), view, look);
  return ordersHtml(Array.from({ length: view.per }, () => loadingRow), view, look)
    .replace("<tbody>", '<tbody aria-busy="true">')
    .replace(/<p class="ui-dt-info">[^<]*<\/p>/, '<p class="ui-dt-info">Loading orders…</p>')
    .replace(/\s*<nav aria-label="Pages">[\s\S]*?<\/nav>/, "");
}
