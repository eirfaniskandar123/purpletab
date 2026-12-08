/**
 * Makes the data table's preview work. The frame runs no scripts and has no server, so this page
 * listens inside it and redraws the table the way the server would.
 */
import { SORTS, chipsHtml, countHtml, infoText, pagesHtml, rowHtml, sortLink, type Order, type TableView } from "@/lib/ui-theme/components/data-table";
import { DEMO_START, SAMPLE, emptyRow, followLink, pageOf } from "@/lib/ui-theme/data-table-demo";
import { uiEnhance } from "@/lib/ui-theme/ui-script";

interface Demo {
  view: TableView;
  orders: Order[];
}
const demos = new WeakMap<Document, Demo>();
const listening = new WeakSet<Document>();

function draw(d: Document, demo: Demo) {
  const dt = d.getElementById("orders");
  const body = dt?.querySelector("tbody");
  const toolbar = dt?.querySelector("#orders-find");
  const foot = dt?.querySelector(".ui-dt-foot");
  if (!dt || !body || !toolbar || !foot) return;
  const { view, rows } = pageOf(demo.orders, demo.view);
  demo.view = view;
  const had = d.activeElement;

  // The rows go into the same tbody: ui.js watches it, and keeps hidden columns hidden.
  body.innerHTML = rows.length ? rows.map(rowHtml).join("") : emptyRow('No orders match your search or filters. <a href="/orders?">Clear search and filters</a>');

  for (const [key, label] of SORTS) {
    const th = dt.querySelector(`th[data-column="${key}"]`);
    const link = th?.querySelector("a");
    if (!th || !link) continue;
    if (view.sort === key) th.setAttribute("aria-sort", view.direction === "asc" ? "ascending" : "descending");
    else th.removeAttribute("aria-sort");
    const next = d.createElement("template");
    next.innerHTML = sortLink(key, label, view);
    const a = next.content.querySelector("a")!;
    link.setAttribute("href", a.getAttribute("href")!);
    link.innerHTML = a.innerHTML;
  }

  dt.querySelector(".ui-dt-chips")?.remove();
  toolbar.insertAdjacentHTML("afterend", chipsHtml(view));

  const search = toolbar.querySelector<HTMLInputElement>('input[name="q"]');
  if (search && search.value !== view.q) search.value = view.q;
  for (const box of toolbar.querySelectorAll<HTMLInputElement>('input[name="status[]"]')) box.checked = view.status.includes(box.value);
  const status = toolbar.querySelector('input[name="status[]"]')?.closest("details")?.querySelector("summary");
  status?.querySelector(".ui-dt-count")?.remove();
  if (view.status.length) status?.insertAdjacentHTML("beforeend", countHtml(view.status.length));

  const info = foot.querySelector(".ui-dt-info");
  if (info) info.textContent = infoText(view);
  const pages = foot.querySelector("nav");
  const inPages = pages?.contains(had);
  const rel = had?.getAttribute("rel");
  const text = had?.textContent;
  pages?.remove();
  if (view.total > view.per) foot.insertAdjacentHTML("beforeend", pagesHtml(view));
  // A page link that was pressed is gone now: keep the keyboard where it was.
  if (inPages) {
    const links = [...foot.querySelectorAll<HTMLAnchorElement>("a.ui-page")];
    (links.find((a) => (rel ? a.rel === rel : a.textContent === text)) ?? links[0])?.focus();
  }

  // New rows have new menus.
  uiEnhance(d);
}

export function wireDataTable(d: Document) {
  // The page was just put in, so the demo starts again. Loading and No orders have nothing to work.
  if (d.querySelector(".ui-dt-info")?.textContent?.startsWith("Showing")) demos.set(d, { view: DEMO_START, orders: SAMPLE });
  else demos.delete(d);
  if (listening.has(d)) return;
  listening.add(d);

  const change = (demo: Demo, next: Partial<TableView>) => {
    demo.view = { ...demo.view, page: 1, ...next };
    draw(d, demo);
  };
  const checked = (selector: string) => [...d.querySelectorAll<HTMLInputElement>(`${selector}:checked`)].map((b) => b.value);

  d.addEventListener("click", (e) => {
    const demo = demos.get(d);
    const target = e.target as Element;
    if (!demo || !target.closest) return;
    const link = target.closest('a[href^="/orders?"]');
    if (link) {
      demo.view = followLink(demo.view, link.getAttribute("href")!);
      return draw(d, demo);
    }
    const apply = target.closest('#orders-find button[type="submit"]');
    if (apply) {
      apply.closest("details")?.removeAttribute("open");
      return change(demo, { status: checked('#orders-find input[name="status[]"]') });
    }
    const bulk = target.closest<HTMLButtonElement>('#orders-bulk button[type="submit"]');
    if (bulk) {
      const ids = checked("#orders [data-ui-select]").map(Number);
      demo.orders =
        bulk.value === "delete"
          ? demo.orders.filter((o) => !ids.includes(o.n))
          : demo.orders.map((o) => (ids.includes(o.n) ? { ...o, status: "Shipped", colour: "info" } : o));
      draw(d, demo);
    }
  });
  d.addEventListener("input", (e) => {
    const demo = demos.get(d);
    const t = e.target as HTMLInputElement;
    if (demo && t.name === "q") change(demo, { q: t.value });
  });
  d.addEventListener("change", (e) => {
    const demo = demos.get(d);
    const t = e.target as HTMLSelectElement;
    if (demo && t.name === "per_page") change(demo, { per: Number(t.value) });
  });
}
