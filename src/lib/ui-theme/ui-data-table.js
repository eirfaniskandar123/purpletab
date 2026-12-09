// Data tables (data-ui-dt): what plain HTML can't do by itself.
// - Menus (<details data-ui-menu>): one open at a time, closed with Escape or a click elsewhere, and
//   kept on screen: over a table that scrolls, the menu is placed as position: fixed.
// - Ticking rows (input[data-ui-select]; the same attribute on a <select> is a select menu): select all ([data-ui-select-all], half-ticked for some), the
//   ticked rows get aria-selected, and the bulk bar ([data-ui-bulk]) shows the count instead of the toolbar.
// - The column picker ([data-ui-columns]): hides columns (th[data-column]) and remembers it per table.
// - select[data-ui-autosubmit] sends its form when it changes (rows per page).
// - data-ui-dt="client": search ([data-ui-search]) and sort (button[data-ui-sort]) the rows in the page.
export function uiDataTables(root) {
  const doc = root.ownerDocument || root;
  const win = doc.defaultView || window;
  const scope = root.querySelectorAll ? root : doc;
  const NS = "http://www.w3.org/2000/svg";
  const ICONS = { both: ["m7 15 5 5 5-5", "m7 9 5-5 5 5"], asc: ["m5 12 7-7 7 7", "M12 19V5"], desc: ["M12 5v14", "m19 12-7 7-7-7"] };
  const store = {
    get: (k) => {
      try {
        return win.localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    set: (k, v) => {
      try {
        win.localStorage.setItem(k, v);
      } catch {
        /* storage blocked: the choice lasts for this page */
      }
    },
  };

  // Menus. Once per document: close on Escape and on a click outside.
  const openMenus = () => [...doc.querySelectorAll("details[data-ui-menu][open]")];
  if (!doc.__uiMenus) {
    doc.__uiMenus = true;
    doc.addEventListener("click", (e) => {
      for (const d of openMenus()) if (!d.contains(e.target)) d.open = false;
    });
    doc.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      for (const d of openMenus()) {
        const inside = d.contains(doc.activeElement);
        d.open = false;
        if (inside) d.querySelector("summary").focus();
      }
    });
  }
  // Returns true when the menu is placed as fixed (over a table that scrolls).
  function place(d) {
    const pop = d.querySelector(".ui-dt-pop, :scope > div");
    const summary = d.querySelector("summary");
    if (!pop || !summary) return false;
    pop.style.position = pop.style.top = pop.style.left = pop.style.right = pop.style.bottom = "";
    // Only when something around it would cut it off (a table that scrolls).
    let clipped = false;
    for (let p = d.parentElement; p && p !== doc.body; p = p.parentElement) {
      const o = win.getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(o.overflowX + o.overflowY)) clipped = true;
    }
    if (!clipped) return false;
    const s = summary.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const end = d.classList.contains("ui-dt-menu-end") || win.getComputedStyle(pop).right === "0px";
    let left = end ? s.right - w : s.left;
    left = Math.max(8, Math.min(left, win.innerWidth - w - 8));
    const below = s.bottom + 4 + h <= win.innerHeight - 8 || s.top - 4 - h < 8;
    const top = below ? s.bottom + 4 : s.top - 4 - h;
    Object.assign(pop.style, { position: "fixed", top: `${top}px`, left: `${left}px`, right: "auto", bottom: "auto" });
    // Something around it (a container query box) can be what "fixed" is measured from: correct for it.
    const r = pop.getBoundingClientRect();
    if (Math.abs(r.left - left) > 0.5 || Math.abs(r.top - top) > 0.5) Object.assign(pop.style, { left: `${2 * left - r.left}px`, top: `${2 * top - r.top}px` });
    return true;
  }
  function menu(d) {
    d.setAttribute("data-ui-ready", "");
    const close = () => (d.open = false);
    d.addEventListener("toggle", () => {
      if (!d.open) {
        win.removeEventListener("scroll", close, true);
        win.removeEventListener("resize", close);
        return;
      }
      for (const other of openMenus()) if (other !== d && !other.contains(d)) other.open = false;
      if (!place(d)) return;
      // A fixed menu would drift away from its button: close it when the page moves instead.
      win.addEventListener("scroll", close, { capture: true, passive: true, once: true });
      win.addEventListener("resize", close, { once: true });
    });
  }

  function table(dt) {
    dt.setAttribute("data-ui-ready", "");
    const tbl = dt.querySelector("table");
    const toolbar = dt.querySelector("[data-ui-toolbar]");
    const bulk = dt.querySelector("[data-ui-bulk]");
    const count = bulk && bulk.querySelector("[data-ui-bulk-count]");
    const clear = bulk && bulk.querySelector("[data-ui-bulk-clear]");
    const all = dt.querySelector("[data-ui-select-all]");
    const client = dt.getAttribute("data-ui-dt") === "client";
    const rows = () => (tbl ? [...tbl.tBodies].flatMap((b) => [...b.rows]).filter((r) => !r.classList.contains("ui-table-details")) : []);
    const boxes = () => rows().map((r) => r.querySelector("input[data-ui-select]")).filter(Boolean);
    let observer = null;

    function ticks() {
      const list = boxes();
      for (const b of list) b.closest("tr").setAttribute("aria-selected", String(b.checked));
      const shown = list.filter((b) => !b.closest("tr").hidden);
      const n = list.filter((b) => b.checked).length;
      if (all) {
        all.checked = shown.length > 0 && shown.every((b) => b.checked);
        all.indeterminate = !all.checked && shown.some((b) => b.checked);
      }
      if (bulk) {
        bulk.hidden = n === 0;
        if (toolbar) toolbar.hidden = n > 0;
        if (count) count.textContent = `${n} selected`;
        if (clear) clear.hidden = false;
      }
    }
    dt.addEventListener("change", (e) => {
      const t = e.target;
      if (t.matches("[data-ui-select-all]")) {
        // Only the rows a search leaves in view.
        for (const b of boxes()) if (!b.closest("tr").hidden) b.checked = t.checked;
        ticks();
      } else if (t.matches("input[data-ui-select]")) ticks();
      else if (t.matches("select[data-ui-autosubmit]") && t.form) {
        if (t.form.requestSubmit) t.form.requestSubmit();
        else t.form.submit();
      }
    });
    if (clear)
      clear.addEventListener("click", () => {
        for (const b of boxes()) b.checked = false;
        ticks();
        if (all) all.focus();
      });

    // The column picker.
    const picker = dt.querySelector("[data-ui-columns]");
    const key = `ui-columns:${dt.id || "table"}:${win.location.pathname}`;
    function columns() {
      if (!picker || !tbl) return;
      const hidden = new Set([...picker.querySelectorAll("[data-ui-column]")].filter((c) => !c.checked).map((c) => c.getAttribute("data-ui-column")));
      const heads = tbl.tHead ? [...tbl.tHead.rows[tbl.tHead.rows.length - 1].cells] : [];
      const index = [];
      let col = 0;
      for (const th of heads) {
        if (hidden.has(th.getAttribute("data-column"))) index.push(col);
        th.hidden = hidden.has(th.getAttribute("data-column"));
        col += th.colSpan || 1;
      }
      for (const tr of rows()) {
        let c = 0;
        for (const td of tr.cells) {
          if ((td.colSpan || 1) === 1) td.hidden = index.includes(c);
          c += td.colSpan || 1;
        }
      }
    }
    if (picker) {
      picker.hidden = false;
      let saved = [];
      try {
        saved = JSON.parse(store.get(key) || "[]");
      } catch {
        saved = [];
      }
      for (const c of picker.querySelectorAll("[data-ui-column]")) if (saved.includes(c.getAttribute("data-ui-column"))) c.checked = false;
      picker.addEventListener("change", () => {
        store.set(key, JSON.stringify([...picker.querySelectorAll("[data-ui-column]")].filter((c) => !c.checked).map((c) => c.getAttribute("data-ui-column"))));
        columns();
        if (observer) observer.takeRecords();
      });
    }

    // Search and sort in the browser.
    let empty = null;
    function search() {
      const input = dt.querySelector("[data-ui-search]");
      const q = input ? input.value.trim().toLowerCase() : "";
      let shown = 0;
      for (const tr of rows()) {
        if (tr === empty) continue;
        tr.hidden = q !== "" && !tr.textContent.toLowerCase().includes(q);
        if (!tr.hidden) shown++;
      }
      if (!shown && q && tbl && tbl.tBodies[0]) {
        if (!empty) {
          empty = doc.createElement("tr");
          const td = doc.createElement("td");
          td.className = "ui-table-empty";
          empty.appendChild(td);
        }
        empty.cells[0].colSpan = tbl.tHead ? tbl.tHead.rows[0].cells.length : 1;
        empty.cells[0].textContent = `Nothing matches “${input.value.trim()}”.`;
        tbl.tBodies[0].appendChild(empty);
      } else if (empty) empty.remove();
      ticks();
    }
    const icon = (th, state) => {
      const btn = th.querySelector("[data-ui-sort]");
      const old = btn && btn.querySelector("svg");
      if (!old) return;
      const s = doc.createElementNS(NS, "svg");
      for (const a of old.getAttributeNames()) s.setAttribute(a, old.getAttribute(a));
      for (const d of ICONS[state]) {
        const p = doc.createElementNS(NS, "path");
        p.setAttribute("d", d);
        s.appendChild(p);
      }
      old.replaceWith(s);
    };
    function sort(th) {
      const heads = [...th.parentElement.cells];
      const col = heads.indexOf(th);
      const asc = th.getAttribute("aria-sort") !== "ascending";
      const numeric = th.querySelector("[data-ui-sort]").getAttribute("data-ui-sort") === "number";
      const value = (tr) => {
        const td = tr.cells[col];
        const raw = td ? td.getAttribute("data-sort-value") ?? td.textContent.trim() : "";
        if (!numeric) return raw.toLowerCase();
        const n = parseFloat(raw.replace(/[^0-9.-]/g, ""));
        return Number.isFinite(n) ? n : -Infinity;
      };
      const body = tbl.tBodies[0];
      const list = rows().filter((r) => r !== empty);
      list.sort((a, b) => {
        const [x, y] = [value(a), value(b)];
        return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1);
      });
      for (const tr of list) body.appendChild(tr);
      if (empty && empty.parentNode) body.appendChild(empty);
      for (const h of heads) {
        if (h === th || !h.hasAttribute("aria-sort")) continue;
        h.removeAttribute("aria-sort");
        icon(h, "both");
      }
      th.setAttribute("aria-sort", asc ? "ascending" : "descending");
      icon(th, asc ? "asc" : "desc");
    }
    if (client && tbl) {
      const form = dt.querySelector("[data-ui-toolbar]");
      if (form) form.addEventListener("submit", (e) => e.preventDefault());
      const input = dt.querySelector("[data-ui-search]");
      if (input) input.addEventListener("input", search);
      dt.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-ui-sort]");
        if (btn && dt.contains(btn)) sort(btn.closest("th"));
      });
    }

    ticks();
    columns();
    // Rows added later (your own code) get the same.
    if (tbl && win.MutationObserver) {
      observer = new win.MutationObserver(() => {
        ticks();
        columns();
        observer.takeRecords();
      });
      for (const b of tbl.tBodies) observer.observe(b, { childList: true });
    }
  }

  for (const d of scope.querySelectorAll("details[data-ui-menu]:not([data-ui-ready])")) menu(d);
  for (const dt of scope.querySelectorAll("[data-ui-dt]:not([data-ui-ready])")) table(dt);
}
