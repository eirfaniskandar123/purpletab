// Charts: <table data-ui-chart="line|column|bar|pie"> is drawn as a chart above it, and
// <span data-ui-sparkline="3,5,4,8"> as a tiny trend line. The table stays in the page: screen
// readers read it, "Show as table" shows it, and without the script it's what people see. When the
// table's numbers change (Livewire, your own code), the chart redraws itself.
// A long chart comes in pages: its table, a bar chart's bars, and the list beside a pie chart with
// data-design="list". Turn that off with data-paginate="false" (ui.css 2.12 or later, feature number 13).
export function uiCharts(root) {
  const doc = root.ownerDocument || root;
  const win = doc.defaultView || window;
  const NS = "http://www.w3.org/2000/svg";
  const lang = doc.documentElement.lang || undefined;
  // A page language the browser doesn't know (lang="en_US") falls back to the browser's own.
  const format = (options) => {
    try {
      return new win.Intl.NumberFormat(lang, options);
    } catch {
      return new win.Intl.NumberFormat(undefined, options);
    }
  };
  const nf = format({ maximumFractionDigits: 2 });
  const short = format({ notation: "compact", maximumFractionDigits: 1 });
  const round = (n) => Math.round(n * 10) / 10;
  const ctx = doc.createElement("canvas").getContext ? doc.createElement("canvas").getContext("2d") : null;

  const el = (tag, cls, parent) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (parent) parent.appendChild(n);
    return n;
  };
  const svg = (tag, attrs, parent) => {
    const n = doc.createElementNS(NS, tag);
    for (const k of Object.keys(attrs)) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const text = (parent, x, y, s, style, anchor) => {
    const t = svg("text", { x: round(x), y: round(y), style }, parent);
    if (anchor) t.setAttribute("text-anchor", anchor);
    t.textContent = s;
    return t;
  };
  // A theme colour name (success, brand-2) or a hex code; anything else is ignored.
  const colourOf = (c) => (/^#[0-9a-f]{3,8}$/i.test(c || "") ? c : /^[a-z][a-z0-9-]*$/.test(c || "") ? `var(--ui-${c})` : "");
  const parse = (s) => {
    const t = String(s).replace(/[^0-9.-]/g, "");
    const n = parseFloat(t);
    return t && Number.isFinite(n) ? n : null;
  };

  // Round numbers for the axis: 0, 2,500, 5,000 … never 0, 2,317, 4,634.
  function niceScale(lo, hi, ticks) {
    if (hi === lo) hi = lo + 1;
    const raw = (hi - lo) / ticks;
    const p = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw * 0.999);
    return { step, lo: Math.floor(lo / step + 1e-9) * step, hi: Math.ceil(hi / step - 1e-9) * step };
  }

  // A bar with its data end rounded and the baseline end square.
  function bar(x, y, w, h, r, end) {
    [x, y, w, h] = [round(x), round(y), round(w), round(h)];
    r = Math.max(0, Math.min(r, end === "right" ? h / 2 : w / 2, end === "right" ? w : h));
    if (!r || end === "none") return `M${x},${y}h${w}v${h}h${-w}Z`;
    if (end === "top") return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
    if (end === "bottom") return `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`;
    return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
  }

  function read(table) {
    const head = table.tHead && table.tHead.rows[0] ? [...table.tHead.rows[0].cells] : [];
    const rows = [...(table.tBodies[0] ? table.tBodies[0].rows : [])];
    const width = Math.max(head.length, ...rows.map((r) => r.cells.length));
    const series = [];
    for (let i = 1; i < width; i++) {
      const th = head[i];
      series.push({
        name: th ? th.textContent.trim() : `Series ${i}`,
        colour: th ? colourOf(th.getAttribute("data-color")) : "",
        values: rows.map((r) => (r.cells[i] ? parse(r.cells[i].textContent) : null)),
      });
    }
    return {
      labels: rows.map((r) => (r.cells[0] ? r.cells[0].textContent.trim() : "")),
      // One row's own colour: a pie's slice, or a single bar or column.
      rowColours: rows.map((r) => (r.cells[0] ? colourOf(r.cells[0].getAttribute("data-color")) : "")),
      // A line of text about a row, for the pie chart's list.
      rowNotes: rows.map((r) => (r.cells[0] ? r.cells[0].getAttribute("data-note") || "" : "")),
      series,
    };
  }

  function chart(table) {
    table.setAttribute("data-ui-ready", "");
    const type = ["line", "column", "bar", "pie"].includes(table.getAttribute("data-ui-chart")) ? table.getAttribute("data-ui-chart") : "line";
    const stacked = table.hasAttribute("data-stacked");
    const prefix = table.getAttribute("data-prefix") || "";
    const suffix = table.getAttribute("data-suffix") || "";
    const full = (v) => (v === null ? "No value" : `${prefix}${nf.format(v)}${suffix}`);
    const figure = table.closest("figure");
    const caption = (figure && figure.querySelector("figcaption")) || table.caption;
    const name = caption ? caption.childNodes[0].textContent.trim() || caption.textContent.trim() : "Chart";
    // An older ui.css has no styles for pages or the list design. (0: no ui.css, or not loaded yet.)
    const css = parseFloat(win.getComputedStyle(doc.documentElement).getPropertyValue("--ui-version")) || 0;
    const recent = !css || css >= 13;
    const list = recent && type === "pie" && table.getAttribute("data-design") === "list";
    // Pages: 5 rows at first, and visitors can pick another number.
    const paged = recent && table.getAttribute("data-paginate") !== "false";
    const asked = parseInt(table.getAttribute("data-per-page"), 10);
    let per = asked > 0 ? asked : 5;
    const choices = (table.hasAttribute("data-per-page-options") ? table.getAttribute("data-per-page-options") : "5,10,20")
      .split(",")
      .map((c) => parseInt(c, 10))
      .filter((c) => c > 0);
    const sizes = choices.length ? [...new Set([...choices, per])].sort((a, b) => a - b) : [];
    const smallest = Math.min(per, ...sizes);
    let page = 0;
    const pageCount = (total) => (paged ? Math.max(1, Math.ceil(total / per)) : 1);
    // The rows on the current page: from the first number up to, not including, the second.
    const span = (total) => {
      if (!paged) return [0, total];
      page = Math.max(0, Math.min(page, pageCount(total) - 1));
      return [page * per, Math.min(total, (page + 1) * per)];
    };

    const view = el("div", "ui-chart-view");
    const head = el("div", "ui-chart-head", view);
    const legend = el("ul", "ui-chart-legend", head);
    const toggle = el("button", "ui-chart-toggle", head);
    toggle.type = "button";
    toggle.textContent = "Show as table";
    const plot = el("div", "ui-chart-plot", view);
    const live = el("span", "ui-chart-sr", view);
    live.setAttribute("aria-live", "polite");
    table.parentNode.insertBefore(view, table);
    // The table goes out of sight in a box around it: a table itself never gets smaller than its
    // rows, so hiding the table directly would still leave its full height to scroll past.
    let box = table.parentNode;
    if (!box.classList || !box.classList.contains("ui-chart-table")) {
      box = el("div", "ui-chart-table");
      table.parentNode.insertBefore(box, table);
      box.appendChild(table);
    }
    box.classList.add("ui-chart-sr");
    const pager = paged ? makePager() : null;

    toggle.addEventListener("click", () => {
      const showTable = box.classList.contains("ui-chart-sr");
      box.classList.toggle("ui-chart-sr", !showTable);
      plot.hidden = showTable;
      legend.hidden = showTable || list || legend.children.length < 2;
      toggle.textContent = showTable ? "Show as chart" : "Show as table";
      draw();
    });

    // The bar under the table: rows per page (the site's select menu), where you are, and the pages.
    function makePager() {
      const nav = el("nav", "ui-chart-pages");
      nav.setAttribute("aria-label", `Pages of ${name}`);
      nav.hidden = true;
      if (sizes.length) {
        const group = el("div", "ui-chart-per", nav);
        const label = el("label", "", group);
        label.textContent = "Rows per page";
        const select = el("select", "ui-input ui-input-sm", group);
        select.id = `ui-chart-per-${Math.random().toString(36).slice(2, 8)}`;
        label.htmlFor = select.id;
        select.setAttribute("data-ui-select", "");
        for (const size of sizes) {
          const o = el("option", "", select);
          o.value = String(size);
          o.textContent = String(size);
        }
        select.value = String(per);
        select.addEventListener("change", () => {
          per = Number(select.value);
          turn(0);
        });
      }
      const count = el("span", "ui-chart-count", nav);
      const links = el("ul", "ui-pagination", nav);
      box.parentNode.insertBefore(nav, box.nextSibling);
      return { nav, count, links };
    }

    function turn(to) {
      page = to;
      draw();
    }

    function updatePager(total) {
      if (!pager) return;
      const count = pageCount(total);
      const [from, to] = span(total);
      // Only when what's on screen is split: the table, a bar chart's bars or a pie chart's list.
      pager.nav.hidden = !((plot.hidden || type === "bar" || list) && total > smallest);
      pager.count.textContent = total ? `${nf.format(from + 1)}–${nf.format(to)} of ${nf.format(total)}` : "";
      const focused = pager.links.contains(doc.activeElement) ? doc.activeElement.getAttribute("aria-label") : "";
      pager.links.replaceChildren();
      pager.links.hidden = count < 2;
      const button = (label, content, target, off) => {
        const b = el("button", "ui-page", el("li", "", pager.links));
        b.type = "button";
        b.textContent = content;
        b.setAttribute("aria-label", label);
        if (off) b.setAttribute("aria-disabled", "true");
        else b.addEventListener("click", () => turn(target));
        return b;
      };
      button("Previous page", "‹", page - 1, page === 0);
      let before = -1;
      for (let i = 0; i < count; i++) {
        // Many pages: the first, the last, and the ones around this one.
        if (count > 7 && i && i < count - 1 && Math.abs(i - page) > 1) continue;
        if (i - before > 1) el("span", "ui-page ui-page-gap", el("li", "", pager.links)).textContent = "…";
        const b = button(`Page ${i + 1}`, String(i + 1), i, false);
        if (i === page) b.setAttribute("aria-current", "page");
        before = i;
      }
      button("Next page", "›", page + 1, page === count - 1);
      // The buttons are new: keep the keyboard where it was.
      if (focused) {
        const same = [...pager.links.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === focused);
        if (same) same.focus();
      }
    }

    // Splits the table into pages while it's on screen. Out of sight, every row stays, for screen readers.
    function showRows() {
      const rows = table.tBodies[0] ? [...table.tBodies[0].rows] : [];
      const [from, to] = span(rows.length);
      const split = plot.hidden;
      rows.forEach((tr, i) => {
        if (split && (i < from || i >= to)) {
          tr.hidden = true;
          tr.setAttribute("data-ui-off", "");
        } else if (tr.hasAttribute("data-ui-off")) {
          tr.hidden = false;
          tr.removeAttribute("data-ui-off");
        }
      });
      box.style.minHeight = "";
      // A half-filled last page stays as tall as the others.
      const missing = split && pageCount(rows.length) > 1 ? per - (to - from) : 0;
      if (missing > 0 && rows[from]) box.style.minHeight = `${box.offsetHeight + missing * rows[from].offsetHeight}px`;
      updatePager(rows.length);
    }

    let width = 0;
    let pending = 0;
    let listHeight = 0;
    // Set when the arrow keys went past a bar chart's page: 1 forwards, -1 back.
    let carried = 0;
    function draw() {
      pending = 0;
      showRows();
      width = plot.clientWidth;
      if (!width || plot.hidden) return;
      const d = read(table);
      const n = d.series.length;
      const colour = (i) => d.series[i].colour || (n === 1 ? "var(--ui-primary)" : `var(--ui-chart-${(i % 8) + 1})`);
      // A bar can have its own colour, and so can a column when there's one series. With more, the
      // colour says which series it is, so row colours are ignored.
      const own = type === "bar" || (type === "column" && n === 1);
      const fill = (i, j) => (own && d.rowColours[j]) || colour(i);
      legend.replaceChildren();
      const slice = (j) => d.rowColours[j] || `var(--ui-chart-${(j % 8) + 1})`;
      const named = type === "pie" ? d.labels.map((label, j) => [label, slice(j)]) : d.series.map((s, i) => [s.name, colour(i)]);
      for (const [label, c] of named) {
        const li = el("li", "", legend);
        const key = el("span", `ui-chart-key${type === "line" ? " ui-chart-key-line" : ""}`, li);
        key.style.setProperty("--c", c);
        el("span", "", li).textContent = label;
      }
      legend.hidden = list || named.length < 2;
      plot.replaceChildren();
      if (!n || !d.labels.length) return;
      const font = win.getComputedStyle(plot).fontFamily;
      const measure = (s, size, weight) => {
        if (!ctx) return s.length * size * 0.6;
        ctx.font = `${weight || 400} ${size}px ${font}`;
        return ctx.measureText(s).width;
      };
      const W = width;
      // A bar chart in pages stays as tall as a full page.
      const slots = pageCount(d.labels.length) > 1 ? per : d.labels.length;
      const H = Number(table.getAttribute("data-height")) || (type === "bar" ? slots * 36 + 8 : 260);
      const root = svg("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", tabindex: "0", "aria-label": `${name}. Use the arrow keys to read each value.` }, plot);
      const tip = el("div", "ui-chart-tip", plot);
      tip.hidden = true;
      const small = "fill:var(--ui-muted);font-size:11.5px";
      let at = -1;

      const showTip = (title, rows, x, y, spoken) => {
        tip.replaceChildren();
        el("div", "ui-chart-tip-head", tip).textContent = title;
        for (const r of rows) {
          const row = el("div", "ui-chart-tip-row", tip);
          const key = el("span", "ui-chart-tip-key", row);
          key.style.setProperty("--c", r.colour);
          el("b", "", row).textContent = r.value;
          el("span", "", row).textContent = r.name;
        }
        tip.hidden = false;
        const left = x + 14 + tip.offsetWidth > W ? Math.max(0, x - 14 - tip.offsetWidth) : x + 14;
        tip.style.left = `${round(left)}px`;
        tip.style.top = `${round(Math.max(0, Math.min(y, H - tip.offsetHeight)))}px`;
        if (spoken) live.textContent = `${title}: ${rows.map((r) => `${r.name} ${r.value}`).join(", ")}`;
      };
      const keys = (count, show, hide, beyond) => {
        root.addEventListener("keydown", (e) => {
          const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
          if (step) {
            e.preventDefault();
            if (beyond && at >= 0 && (at + step < 0 || at + step >= count)) return void beyond(step);
            show(at < 0 ? (step > 0 ? 0 : count - 1) : Math.max(0, Math.min(count - 1, at + step)), true);
          } else if (e.key === "Home" || e.key === "End") {
            e.preventDefault();
            show(e.key === "Home" ? 0 : count - 1, true);
          } else if (e.key === "Escape") hide();
        });
        root.addEventListener("blur", hide);
      };

      if (type === "bar") {
        // Horizontal bars: names on the left, each value at the end of its bar.
        const s = d.series[0];
        const vals = s.values.map((v) => Math.max(0, v || 0));
        // This page's bars. The widths and the scale come from all of them, so pages compare.
        const [first, end] = span(d.labels.length);
        const m = end - first;
        const rowH = (H - 8) / slots;
        const nameW = Math.min(W * 0.4, 12 + Math.max(...d.labels.map((l) => measure(l, 13))));
        const valueW = 10 + Math.max(...vals.map((v) => measure(full(v), 12.5, 600)));
        const pw = Math.max(20, W - nameW - valueW);
        const max = Math.max(...vals) || 1;
        const bars = [];
        d.labels.slice(first, end).forEach((label, k) => {
          const j = first + k;
          const bh = Math.min(22, rowH - 10);
          const by = 4 + rowH * k + (rowH - bh) / 2;
          let shown = label;
          while (shown.length > 1 && measure(shown, 13) > nameW - 12) shown = shown.slice(0, -2) + "…";
          text(root, 0, by + bh / 2 + 4.5, shown, "fill:var(--ui-text);font-size:13px");
          const w = Math.max(vals[j] ? 2 : 0, (vals[j] / max) * pw);
          bars.push(svg("path", { d: bar(nameW, by, w, bh, 4, "right"), style: `fill:${fill(0, j)};transition:opacity .12s` }, root));
          text(root, nameW + w + 8, by + bh / 2 + 4.5, full(s.values[j]), "fill:var(--ui-text);font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums");
        });
        svg("line", { x1: nameW, x2: nameW, y1: 0, y2: H, style: "stroke:var(--ui-chart-axis);stroke-width:1", "shape-rendering": "crispEdges" }, root);
        const hit = svg("rect", { x: 0, y: 0, width: W, height: H, style: "fill:transparent" }, root);
        const show = (k, spoken) => {
          at = k;
          const j = first + k;
          bars.forEach((b, i) => (b.style.opacity = i === k ? "1" : ".55"));
          showTip(d.labels[j], [{ colour: fill(0, j), value: full(s.values[j]), name: s.name }], nameW + (vals[j] / max) * pw, 4 + rowH * k - 4, spoken);
        };
        const hide = () => {
          at = -1;
          bars.forEach((b) => (b.style.opacity = "1"));
          tip.hidden = true;
        };
        hit.addEventListener("pointermove", (e) => show(Math.max(0, Math.min(m - 1, Math.floor((e.clientY - root.getBoundingClientRect().top - 4) / rowH)))));
        hit.addEventListener("pointerleave", hide);
        // Past the last bar, the arrow keys go on to the next page.
        keys(m, show, hide, (step) => {
          if (page + step < 0 || page + step >= pageCount(vals.length)) return;
          carried = step;
          turn(page + step);
        });
        if (carried) {
          const k = carried > 0 ? 0 : m - 1;
          carried = 0;
          root.focus();
          show(k, true);
        }
        return;
      }

      if (list) {
        // A doughnut with the total in the middle, and the names beside it. Pointing at either one
        // lights up both.
        const s = d.series[0];
        const vals = s.values.map((v) => Math.max(0, v || 0));
        const total = vals.reduce((a, v) => a + v, 0);
        const m = d.labels.length;
        const mid = 95;
        const outer = 94;
        const inner = 64;
        const split = el("div", "ui-chart-split", plot);
        const donut = el("div", "ui-chart-donut", split);
        donut.appendChild(root);
        tip.remove();
        root.setAttribute("width", 2 * mid);
        root.setAttribute("height", 2 * mid);
        root.setAttribute("viewBox", `0 0 ${2 * mid} ${2 * mid}`);
        const middle = el("div", "ui-chart-centre", donut);
        const big = el("b", "", middle);
        const under = el("span", "", middle);
        const items = el("ul", "ui-chart-items", split);
        // The table already says all this to screen readers.
        items.setAttribute("aria-hidden", "true");
        const point = (turned, far) => [round(mid + far * Math.sin(turned * 2 * Math.PI)), round(mid - far * Math.cos(turned * 2 * Math.PI))];
        const circle = (far, way) => `M${mid},${mid - far}A${far},${far} 0 1 ${way} ${mid},${mid + far}A${far},${far} 0 1 ${way} ${mid},${mid - far}Z`;
        if (!total) svg("circle", { cx: mid, cy: mid, r: (outer + inner) / 2, style: `fill:none;stroke:var(--ui-chart-grid);stroke-width:${outer - inner}` }, root);
        let start = 0;
        const slices = vals.map((v, j) => {
          const part = total ? v / total : 0;
          const to = start + part;
          const large = part > 0.5 ? 1 : 0;
          const path = !part
            ? ""
            : part > 0.9999
              ? circle(outer, 1) + circle(inner, 0)
              : `M${point(start, outer)}A${outer},${outer} 0 ${large} 1 ${point(to, outer)}L${point(to, inner)}A${inner},${inner} 0 ${large} 0 ${point(start, inner)}Z`;
          start = to;
          return svg("path", { d: path, "data-slice": j, style: `fill:${slice(j)};stroke:var(--ui-bg);stroke-width:1.5;stroke-linejoin:round;transition:opacity .12s` }, root);
        });
        const number = (v) => {
          const long = `${prefix}${nf.format(v)}`;
          return long.length > 8 ? `${prefix}${short.format(v)}` : long;
        };
        const share = (j) => `${total ? Math.round((vals[j] / total) * 100) : 0}%`;
        let lines = [];
        const fillList = () => {
          const [from, to] = span(m);
          items.replaceChildren();
          items.style.minHeight = "";
          lines = [];
          for (let j = from; j < to; j++) {
            const li = el("li", "ui-chart-item", items);
            el("span", "ui-chart-key", li).style.setProperty("--c", slice(j));
            el("span", "", li).textContent = d.labels[j];
            el("b", "", li).textContent = full(s.values[j]);
            if (d.rowNotes[j]) el("small", "", li).textContent = d.rowNotes[j];
            // Moving, not entering: a list that turns under a resting pointer doesn't take over from the keyboard.
            li.addEventListener("pointermove", () => at !== j && mark(j));
            lines[j] = li;
          }
          // A half-filled last page stays as tall as a full one.
          if (pageCount(m) > 1) {
            if (to - from === per) listHeight = items.offsetHeight;
            else items.style.minHeight = `${listHeight}px`;
          }
        };
        const mark = (j) => {
          at = j;
          // A slice whose name is on another page turns the list to it.
          if (j >= 0 && paged && !lines[j]) {
            page = Math.floor(j / per);
            fillList();
            updatePager(m);
          }
          lines.forEach((li, i) => li.classList.toggle("is-active", i === j));
          slices.forEach((p, i) => (p.style.opacity = j < 0 || i === j ? "1" : ".35"));
          big.textContent = number(j < 0 ? total : vals[j]);
          under.textContent = j < 0 ? table.getAttribute("data-total-label") || "Total" : `${share(j)} of total`;
        };
        fillList();
        mark(-1);
        slices.forEach((p, j) => p.addEventListener("pointermove", () => at !== j && mark(j)));
        root.addEventListener("pointerleave", () => mark(-1));
        items.addEventListener("pointerleave", () => mark(-1));
        const speak = (j, spoken) => {
          mark(j);
          if (spoken) live.textContent = `${d.labels[j]}: ${full(s.values[j])}, ${share(j)} of the total`;
        };
        keys(m, speak, () => mark(-1));
        return;
      }

      if (type === "pie") {
        // Slices go clockwise from the top. Each one wide enough has its share written just outside it.
        const s = d.series[0];
        const vals = s.values.map((v) => Math.max(0, v || 0));
        const total = vals.reduce((a, v) => a + v, 0);
        const m = d.labels.length;
        const cx = W / 2;
        const cy = H / 2;
        const r = Math.max(10, Math.min(W / 2 - 42, H / 2 - 24));
        if (!total) {
          svg("circle", { cx, cy, r, style: "fill:none;stroke:var(--ui-chart-grid);stroke-width:1" }, root);
          text(root, cx, cy + 4, "No data", small, "middle");
          return;
        }
        const point = (turn, far) => [round(cx + far * Math.sin(turn * 2 * Math.PI)), round(cy - far * Math.cos(turn * 2 * Math.PI))];
        const mids = [];
        let from = 0;
        const slices = vals.map((v, j) => {
          const part = v / total;
          const to = from + part;
          mids.push(point(from + part / 2, r * 0.65));
          const path = !part
            ? ""
            : part > 0.9999
              ? `M${cx},${cy - r}A${r},${r} 0 1 1 ${cx},${cy + r}A${r},${r} 0 1 1 ${cx},${cy - r}Z`
              : `M${cx},${cy}L${point(from, r)}A${r},${r} 0 ${part > 0.5 ? 1 : 0} 1 ${point(to, r)}Z`;
          from = to;
          return svg("path", { d: path, "data-slice": j, style: `fill:${slice(j)};stroke:var(--ui-bg);stroke-width:2;stroke-linejoin:round;transition:opacity .12s` }, root);
        });
        const share = (j) => `${Math.round((vals[j] / total) * 100)}%`;
        let before = 0;
        vals.forEach((v, j) => {
          const turn = (before + v / 2) / total;
          before += v;
          if (v / total < 0.05) return;
          const [x, y] = point(turn, r + 10);
          const side = Math.sin(turn * 2 * Math.PI);
          text(root, x, y + 4.5 - Math.cos(turn * 2 * Math.PI) * 4, share(j), "fill:var(--ui-text);font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums", side > 0.25 ? "start" : side < -0.25 ? "end" : "middle");
        });
        const show = (j, spoken) => {
          at = j;
          slices.forEach((p, i) => (p.style.opacity = i === j ? "1" : ".5"));
          const rows = [
            { colour: slice(j), value: full(s.values[j]), name: s.name },
            { colour: "transparent", value: share(j), name: "of the total" },
          ];
          showTip(d.labels[j], rows, mids[j][0], mids[j][1] - 20, spoken);
        };
        const hide = () => {
          at = -1;
          slices.forEach((p) => (p.style.opacity = "1"));
          tip.hidden = true;
        };
        slices.forEach((p, j) => p.addEventListener("pointermove", () => show(j)));
        root.addEventListener("pointerleave", hide);
        keys(m, show, hide);
        return;
      }

      // Line and column charts share the axis.
      const m = d.labels.length;
      const totals = d.labels.map((_, j) => d.series.reduce((a, s) => a + Math.max(0, s.values[j] || 0), 0));
      const all = d.series.flatMap((s) => s.values).filter((v) => v !== null);
      const sc = niceScale(Math.min(0, ...(stacked ? [0] : all)), Math.max(0, ...(type === "column" && stacked ? totals : all)), H < 200 ? 3 : 4);
      const big = Math.max(Math.abs(sc.lo), Math.abs(sc.hi)) >= 10000;
      const tick = (v) => (big ? short : nf).format(v);
      const ticks = [];
      for (let v = sc.lo; v <= sc.hi + sc.step / 1000; v += sc.step) ticks.push(Math.round(v / sc.step) * sc.step);
      const last = (s) => {
        for (let j = m - 1; j >= 0; j--) if (s.values[j] !== null) return j;
        return -1;
      };
      // Lines are labelled at their end (names too when there's room and they don't collide).
      let ends = type === "line" && n <= 4 && W >= 360;
      const L = 10 + Math.max(...ticks.map((v) => measure(tick(v), 11.5)));
      const T = 8;
      const B = 26;
      const y0 = (v) => T + (H - T - B) * (1 - (v - sc.lo) / (sc.hi - sc.lo));
      const endText = d.series.map((s) => {
        const j = last(s);
        return j < 0 ? null : { y: y0(s.values[j]), value: tick(s.values[j]), name: n > 1 && W >= 520 ? s.name : "" };
      });
      if (ends) {
        const ys = endText.filter(Boolean).map((e) => e.y).sort((a, b) => a - b);
        if (ys.some((v, i) => i && v - ys[i - 1] < 15)) ends = false;
      }
      const R = ends ? 18 + Math.max(...endText.filter(Boolean).map((e) => measure(e.value, 12, 600) + (e.name ? 5 + measure(e.name, 12) : 0))) : type === "line" ? 8 : 2;
      const pw = Math.max(40, W - L - R);
      const band = pw / m;
      const x = (j) => (type === "line" ? L + (m === 1 ? pw / 2 : (j * pw) / (m - 1)) : L + band * (j + 0.5));

      for (const v of ticks) {
        svg("line", { x1: L, x2: L + pw, y1: round(y0(v)), y2: round(y0(v)), style: `stroke:var(${v === 0 ? "--ui-chart-axis" : "--ui-chart-grid"});stroke-width:1`, "shape-rendering": "crispEdges" }, root);
        text(root, L - 8, y0(v) + 4, tick(v), small, "end");
      }
      const every = Math.ceil(m / Math.max(1, Math.floor(pw / (14 + Math.max(...d.labels.map((l) => measure(l, 11.5)))))));
      d.labels.forEach((label, j) => {
        if (j % every) return;
        const anchor = type === "line" && m > 1 && j === 0 ? "start" : type === "line" && m > 1 && j === m - 1 ? "end" : "middle";
        text(root, x(j), H - 8, label, small, anchor);
      });

      const marks = svg("g", {}, root);
      const glow = svg("rect", { y: T, height: H - T - B, width: round(band), rx: 6, style: "fill:var(--ui-text);opacity:0" }, marks);
      const dots = [];
      if (type === "line") {
        d.series.forEach((s, i) => {
          let path = "";
          let open = false;
          s.values.forEach((v, j) => {
            if (v === null) return void (open = false);
            path += `${open ? "L" : "M"}${round(x(j))},${round(y0(v))}`;
            open = true;
          });
          const j = last(s);
          if (n === 1 && j >= 0) {
            const first = s.values.findIndex((v) => v !== null);
            svg("path", { d: `${path}L${round(x(j))},${round(y0(Math.max(sc.lo, 0)))}L${round(x(first))},${round(y0(Math.max(sc.lo, 0)))}Z`, style: `fill:${colour(i)};fill-opacity:.1` }, marks);
          }
          svg("path", { d: path, style: `fill:none;stroke:${colour(i)};stroke-width:2;stroke-linejoin:round;stroke-linecap:round` }, marks);
          if (j >= 0) svg("circle", { cx: round(x(j)), cy: round(y0(s.values[j])), r: 4, style: `fill:${colour(i)};stroke:var(--ui-bg);stroke-width:2` }, marks);
          if (ends && endText[i]) {
            const t = svg("text", { x: round(x(j) + 10), y: round(endText[i].y + 4), style: "font-size:12px" }, root);
            const a = svg("tspan", { style: "fill:var(--ui-text);font-weight:600" }, t);
            a.textContent = endText[i].value;
            if (endText[i].name) {
              const b = svg("tspan", { dx: 5, style: "fill:var(--ui-muted)" }, t);
              b.textContent = endText[i].name;
            }
          }
          dots.push(svg("circle", { r: 4, style: `fill:${colour(i)};stroke:var(--ui-bg);stroke-width:2;opacity:0` }, root));
        });
      } else {
        const gap = 2;
        const k = stacked ? 1 : n;
        const bw = Math.max(3, Math.min(24, (band * 0.72 - gap * (k - 1)) / k));
        d.labels.forEach((_, j) => {
          let base = 0;
          d.series.forEach((s, i) => {
            const v = s.values[j];
            if (!v || (stacked && v < 0)) return;
            const left = stacked ? x(j) - bw / 2 : x(j) - (k * bw + gap * (k - 1)) / 2 + i * (bw + gap);
            if (stacked) {
              const top = d.series.slice(i + 1).every((o) => !(o.values[j] > 0));
              const yTop = y0(base + v);
              const h = y0(base) - yTop - (base > 0 ? gap : 0);
              if (h > 0) svg("path", { d: bar(left, yTop, bw, h, 4, top ? "top" : "none"), style: `fill:${fill(i, j)}` }, marks);
              base += v;
            } else {
              const a = y0(Math.max(v, 0));
              const h = Math.abs(y0(v) - y0(0));
              svg("path", { d: bar(left, a, bw, h, 4, v > 0 ? "top" : "bottom"), style: `fill:${fill(i, j)}` }, marks);
            }
          });
        });
      }

      const cross = svg("line", { y1: T, y2: H - B, style: "stroke:var(--ui-muted);stroke-width:1;opacity:0", "shape-rendering": "crispEdges" }, root);
      const hit = svg("rect", { x: L, y: 0, width: round(pw), height: H, style: "fill:transparent" }, root);
      const show = (j, spoken) => {
        at = j;
        if (type === "line") {
          cross.setAttribute("x1", round(x(j)));
          cross.setAttribute("x2", round(x(j)));
          cross.style.opacity = ".5";
          dots.forEach((c, i) => {
            const v = d.series[i].values[j];
            c.style.opacity = v === null ? "0" : "1";
            if (v !== null) {
              c.setAttribute("cx", round(x(j)));
              c.setAttribute("cy", round(y0(v)));
            }
          });
        } else {
          glow.setAttribute("x", round(L + band * j));
          glow.style.opacity = ".05";
        }
        const rows = d.series.map((s, i) => ({ colour: fill(i, j), value: full(s.values[j]), name: s.name }));
        if (stacked && n > 1) rows.push({ colour: "transparent", value: full(totals[j]), name: "Total" });
        showTip(d.labels[j], rows, x(j), T, spoken);
      };
      const hide = () => {
        at = -1;
        cross.style.opacity = "0";
        glow.style.opacity = "0";
        dots.forEach((c) => (c.style.opacity = "0"));
        tip.hidden = true;
      };
      hit.addEventListener("pointermove", (e) => {
        const px = e.clientX - root.getBoundingClientRect().left;
        const j = type === "line" ? Math.round(((px - L) / pw) * (m - 1)) : Math.floor((px - L) / band);
        show(Math.max(0, Math.min(m - 1, j)));
      });
      hit.addEventListener("pointerleave", hide);
      keys(m, show, hide);
    }

    const later = () => {
      if (!pending) pending = win.requestAnimationFrame(draw);
    };
    if (win.ResizeObserver) new win.ResizeObserver(() => plot.clientWidth !== width && later()).observe(plot);
    else win.addEventListener("resize", later);
    if (win.MutationObserver) new win.MutationObserver(later).observe(table, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["data-color", "data-note"] });
    draw();
  }

  function sparkline(box) {
    box.setAttribute("data-ui-ready", "");
    let width = 0;
    const draw = () => {
      width = box.clientWidth;
      drawSparkline(box);
    };
    if (win.ResizeObserver) new win.ResizeObserver(() => box.clientWidth !== width && draw()).observe(box);
    draw();
  }

  function drawSparkline(box) {
    const vals = box.getAttribute("data-ui-sparkline").split(",").map(parse).filter((v) => v !== null);
    if (vals.length < 2) return;
    const W = box.clientWidth || 96;
    const H = box.clientHeight || 32;
    const p = 4;
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const x = (i) => round(p + (i * (W - 2 * p)) / (vals.length - 1));
    const y = (v) => round(p + (H - 2 * p) * (1 - (v - lo) / (hi - lo || 1)));
    const line = colourOf(box.getAttribute("data-color")) || "var(--ui-muted)";
    const root = svg("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" });
    svg("path", { d: `M${vals.map((v, i) => `${x(i)},${y(v)}`).join("L")}`, style: `fill:none;stroke:${line};stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round` }, root);
    svg("circle", { cx: x(vals.length - 1), cy: y(vals[vals.length - 1]), r: 3.5, style: "fill:var(--ui-primary);stroke:var(--ui-bg);stroke-width:2" }, root);
    box.replaceChildren(root);
  }

  const scope = root.querySelectorAll ? root : doc;
  for (const t of scope.querySelectorAll("table[data-ui-chart]:not([data-ui-ready])")) chart(t);
  for (const s of scope.querySelectorAll("[data-ui-sparkline]:not([data-ui-ready])")) sparkline(s);
}
