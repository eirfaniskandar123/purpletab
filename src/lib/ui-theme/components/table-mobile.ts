/**
 * Table examples from ui.css 2.4: what a table does on phones (cards, scroll, fewer columns),
 * compact rows and a header that stays. The previews are phone width, where the difference shows.
 */
import { btnHtml } from "./button";
import type { UiExample } from "./types";

const ROWS: { n: string; name: string; date: string; pay: string; items: number; status: string; colour: string; total: string }[] = [
  { n: "#1042", name: "Aisyah Rahman", date: "3 Dec 2026", pay: "FPX", items: 3, status: "Paid", colour: "success", total: "RM 248.00" },
  { n: "#1041", name: "Daniel Tan", date: "3 Dec 2026", pay: "Card", items: 1, status: "Pending", colour: "secondary", total: "RM 96.50" },
  { n: "#1040", name: "Priya Nair", date: "2 Dec 2026", pay: "Card", items: 2, status: "Refunded", colour: "warning", total: "RM 120.00" },
];
const MORE = [
  { n: "#1039", name: "Muhammad Hafiz", date: "2 Dec 2026", pay: "FPX", items: 5, status: "Paid", colour: "success", total: "RM 412.90" },
  { n: "#1038", name: "Siti Omar", date: "1 Dec 2026", pay: "DuitNow QR", items: 2, status: "Paid", colour: "success", total: "RM 158.00" },
  { n: "#1037", name: "Lim Wei Jie", date: "1 Dec 2026", pay: "Card", items: 1, status: "Refunded", colour: "warning", total: "RM 59.90" },
  { n: "#1036", name: "Kavitha S", date: "30 Nov 2026", pay: "FPX", items: 4, status: "Paid", colour: "success", total: "RM 333.00" },
  { n: "#1035", name: "Farah Izzati", date: "30 Nov 2026", pay: "Card", items: 6, status: "Pending", colour: "secondary", total: "RM 1,289.00" },
];

type Col = { name: string; cell: (r: (typeof ROWS)[number]) => string; priority?: number };
const COLS: Record<string, Col> = {
  order: { name: "Order", cell: (r) => r.n },
  customer: { name: "Customer", cell: (r) => r.name },
  date: { name: "Date", cell: (r) => r.date },
  payment: { name: "Payment", cell: (r) => r.pay },
  items: { name: "Items", cell: (r) => String(r.items) },
  status: { name: "Status", cell: (r) => `<span class="ui-badge ui-badge-${r.colour}">${r.status}</span>` },
  total: { name: "Total", cell: (r) => r.total },
};
const edit = (r: (typeof ROWS)[number]) => btnHtml({ label: `Edit order ${r.n}`, icon: "pencil", iconOnly: true, variant: "ghost", size: "sm", tip: "left" });

/** A whole example table. labels: write data-label on each cell (cards); priority: data-priority on headings and cells. */
function table(o: { mode?: string; cols: string[]; rows: (typeof ROWS)[number][]; labels?: boolean; priority?: Record<string, number>; actions?: boolean; tableClass?: string; wrapStyle?: string; selected?: string }) {
  const p = (k: string) => (o.priority?.[k] ? ` data-priority="${o.priority[k]}"` : "");
  const head = [...o.cols.map((k) => `<th scope="col"${p(k)}>${COLS[k].name}</th>`), ...(o.actions ? ['<th scope="col"><span class="visually-hidden">Actions</span></th>'] : [])];
  const body = o.rows.map((r) => {
    const cells = o.cols.map((k, i) => `<td${o.labels && i > 0 ? ` data-label="${COLS[k].name}"` : ""}${p(k)}>${COLS[k].cell(r)}</td>`);
    if (o.actions) cells.push(`<td class="text-end">${edit(r)}</td>`);
    return `<tr${o.selected === r.n ? ' aria-selected="true"' : ""}>\n${cells.map((c) => `  ${c}`).join("\n")}\n</tr>`;
  });
  const t = `<div class="ui-table-wrap"${o.wrapStyle ? ` style="${o.wrapStyle}"` : ""}>\n  <table class="ui-table${o.tableClass ? ` ${o.tableClass}` : ""}">\n    <thead>\n      <tr>${head.join("")}</tr>\n    </thead>\n    <tbody>\n${body.map((b) => b.replace(/^/gm, "      ")).join("\n")}\n    </tbody>\n  </table>\n</div>`;
  return o.mode ? `<div data-ui-mobile="${o.mode}">\n${t.replace(/^/gm, "  ")}\n</div>` : t;
}

/** Phone width, where the difference shows. */
const phone = (html: string) => `<div style="max-width: 23rem; margin: 0 auto">\n${html}\n</div>`;

const bladeRows = (cells: string[]) =>
  `    @foreach ($orders as $order)\n        <tr>\n${cells.map((c) => `            ${c}`).join("\n")}\n        </tr>\n    @endforeach`;
const B = {
  order: "<td>#{{ $order->number }}</td>",
  customer: "<td>{{ $order->customer }}</td>",
  date: "<td>{{ $order->created_at->format('j M Y') }}</td>",
  payment: "<td>{{ $order->payment }}</td>",
  items: "<td>{{ $order->items_count }}</td>",
  status: '<td><x-pt.badge :color="$order->statusColor">{{ $order->status }}</x-pt.badge></td>',
  total: "<td>RM {{ $order->total }}</td>",
  edit: '<td class="text-end"><x-pt.button variant="ghost" size="sm" icon="pencil" label="Edit order {{ $order->number }}" class="ui-tooltip-left" /></td>',
};

const cards = { cols: ["order", "customer", "status", "total"], rows: ROWS, actions: true };
const wide = { cols: ["order", "customer", "date", "payment", "items", "status", "total"], rows: ROWS };
const priority = { date: 2, payment: 3, items: 3 };

export const TABLE_MOBILE: UiExample[] = [
  {
    id: "cards",
    since: 5,
    title: "On phones: cards",
    text: 'Put the table in <code>&lt;div data-ui-mobile="cards"&gt;</code>, and on phones each row becomes a card with the column names beside the values. The first cell is the card\'s title. A last cell with no heading, like an edit button, sits beside it. ui.js writes the names from the headings; without it, add <code>data-label</code> yourself as here.',
    blade: `<x-pt.table :headers="['Order', 'Customer', 'Status', 'Total', '']" mobile="cards">\n${bladeRows([B.order, B.customer, B.status, B.total, B.edit])}\n</x-pt.table>`,
    html: table({ ...cards, mode: "cards", labels: true }),
    preview: phone(table({ ...cards, mode: "cards", labels: true })),
    minHeight: 420,
  },
  {
    id: "scroll",
    since: 5,
    title: "On phones: scroll, the first column stays",
    text: 'For tables people read across, like numbers by month. With <code>data-ui-mobile="scroll"</code> it scrolls sideways, and the first column stays in place so you always know which row you\'re on.',
    blade: `<x-pt.table :headers="['Order', 'Customer', 'Date', 'Payment', 'Items', 'Status', 'Total']" mobile="scroll">\n${bladeRows([B.order, B.customer, B.date, B.payment, B.items, B.status, B.total])}\n</x-pt.table>`,
    html: table({ ...wide, mode: "scroll" }),
    preview: phone(table({ ...wide, mode: "scroll" })),
  },
  {
    id: "columns",
    since: 5,
    title: "On phones: fewer columns",
    text: 'Give the less important columns a priority. <code>data-priority="3"</code> folds away first, below 48rem, then <code>"2"</code>, below 40rem. ui.js adds a button to the first cell that shows the folded values underneath. Don\'t give the first column a priority.',
    blade: `<x-pt.table :headers="['Order', 'Customer', 'Date', 'Payment', 'Items', 'Status', 'Total']" :priority="['Date' => 2, 'Payment' => 3, 'Items' => 3]" mobile="columns">\n${bladeRows([B.order, B.customer, B.date, B.payment, B.items, B.status, B.total])}\n</x-pt.table>`,
    html: table({ ...wide, mode: "columns", priority }),
    preview: phone(table({ ...wide, mode: "columns", priority })),
  },
  {
    id: "compact",
    since: 5,
    title: "Compact rows, a header that stays",
    text: 'For long lists. <code>ui-table-compact</code> makes rows shorter, and <code>ui-table-sticky</code> keeps the header in view when the box has a height. A ticked row has <code>aria-selected="true"</code>.',
    blade: `<x-pt.table :headers="['Order', 'Customer', 'Status', 'Total']" compact height="15rem">\n${bladeRows([B.order, B.customer, B.status, B.total])}\n</x-pt.table>`,
    html: table({ cols: ["order", "customer", "status", "total"], rows: [...ROWS, ...MORE], tableClass: "ui-table-compact ui-table-sticky", wrapStyle: "max-height: 15rem", selected: "#1041" }),
  },
];
