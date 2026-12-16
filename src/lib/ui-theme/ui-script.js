/*! ui.js · LocalTab · version 2.13.0 · the script for ui.css: https://localtab.cc/components/whats-new */
// Feature number 14 (as in ui.css's --ui-version): a ui.js with a higher one takes over from this one.
// One script for every component that needs one: select menus (<select data-ui-select>), colour fields
// (data-ui-colour), date and time pickers (data-ui-date, data-ui-date-range, data-ui-time), charts (<table data-ui-chart>, data-ui-sparkline), tables on phones (data-ui-mobile) and
// data tables (data-ui-dt: menus, ticking rows, the column picker, search and sort in the browser). It only adds to what's in the
// page, so forms, old() and validation work as before, and without it everything still works plainly.
// Safe to load twice; call uiEnhance(element) again for content added later.
import { uiCharts } from "./ui-chart.js";
import { uiTables } from "./ui-table.js";
import { uiDataTables } from "./ui-data-table.js";

export function uiEnhance(root) {
  const doc = root.ownerDocument || root;
  const win = doc.defaultView || window;
  let uid = 0;
  const newId = (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 8)}${++uid}`;
  const make = (tag, cls, attrs) => {
    const el = doc.createElement(tag);
    if (cls) el.className = cls;
    for (const k of Object.keys(attrs || {})) el.setAttribute(k, attrs[k]);
    return el;
  };
  // A theme colour name (success, brand-2) or a hex code.
  const colourOf = (c) => (/^#[0-9a-f]{3,8}$/i.test(c) ? c : /^[a-z][a-z0-9-]*$/.test(c) ? `var(--ui-${c})` : "");
  const check = () => {
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "ui-select-check");
    svg.setAttribute("aria-hidden", "true");
    const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M20 6 9 17l-5-5");
    svg.appendChild(path);
    return svg;
  };

  function selectMenu(select) {
    select.setAttribute("data-ui-ready", "");
    const wrap = make("div", "ui-select");
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);
    select.classList.add("ui-select-native");
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");

    const button = make("button", "ui-input ui-select-button", { type: "button", "aria-haspopup": "listbox", "aria-expanded": "false" });
    button.id = newId("ui-select");
    for (const c of ["is-invalid", "ui-input-sm", "ui-input-lg"]) if (select.classList.contains(c)) button.classList.add(c);
    for (const a of ["aria-invalid", "aria-describedby"]) if (select.hasAttribute(a)) button.setAttribute(a, select.getAttribute(a));
    button.disabled = select.disabled;
    const label = select.id ? [...doc.querySelectorAll("label")].find((l) => l.htmlFor === select.id) : null;
    if (label) {
      if (!label.id) label.id = newId("ui-label");
      button.setAttribute("aria-labelledby", `${label.id} ${button.id}`);
      label.addEventListener("click", (e) => {
        e.preventDefault();
        button.focus();
      });
    } else if (select.hasAttribute("aria-label")) button.setAttribute("aria-label", select.getAttribute("aria-label"));
    const dot = make("span", "ui-select-dot", { "aria-hidden": "true" });
    const value = make("span", "ui-select-value");
    button.append(dot, value);
    wrap.appendChild(button);

    const pop = make("div", "ui-select-pop");
    pop.hidden = true;
    let input = null;
    if (select.hasAttribute("data-search")) {
      const box = make("div", "ui-select-search");
      const name = label ? label.textContent.trim().toLowerCase() : "the options";
      input = make("input", "", { type: "text", autocomplete: "off", spellcheck: "false", role: "combobox", "aria-autocomplete": "list", "aria-expanded": "true", "aria-label": `Search ${name}` });
      input.placeholder = "Search…";
      box.appendChild(input);
      pop.appendChild(box);
    }
    const list = make("div", "ui-select-list", { role: "listbox", id: newId("ui-list"), tabindex: "-1" });
    if (label) list.setAttribute("aria-labelledby", label.id);
    const empty = make("div", "ui-select-empty");
    empty.textContent = select.getAttribute("data-empty") || "Nothing matches.";
    empty.hidden = true;
    pop.append(list, empty);
    wrap.appendChild(pop);
    const keyTarget = input || button;
    keyTarget.setAttribute("aria-controls", list.id);

    let placeholder = "";
    const items = [];
    const heads = [];
    const addOption = (o, head) => {
      if (o.value === "") {
        placeholder = o.textContent.trim();
        return;
      }
      const el = make("div", "ui-select-option", { role: "option", id: newId("ui-select-option"), "aria-selected": "false" });
      if (o.disabled) el.setAttribute("aria-disabled", "true");
      const c = colourOf(o.getAttribute("data-dot") || "");
      if (c) {
        const d = make("span", "ui-select-dot", { "aria-hidden": "true" });
        d.style.background = c;
        el.appendChild(d);
      }
      const text = make("span", "ui-select-text");
      text.textContent = o.textContent.trim();
      el.appendChild(text);
      const note = o.getAttribute("data-note");
      if (note) {
        const n = make("span", "ui-select-note");
        n.textContent = note;
        el.appendChild(n);
      }
      el.appendChild(check());
      list.appendChild(el);
      items.push({ o, el, head });
    };
    for (const child of select.children) {
      if (child.tagName === "OPTGROUP") {
        const head = make("div", "ui-select-group", { role: "presentation" });
        head.textContent = child.label;
        list.appendChild(head);
        heads.push(head);
        for (const o of child.children) addOption(o, head);
      } else if (child.tagName === "OPTION") addOption(child, null);
    }

    const sync = () => {
      const o = select.selectedOptions[0];
      const chosen = o && o.value !== "" ? items.find((it) => it.o === o) : null;
      value.textContent = chosen ? chosen.o.textContent.trim() : placeholder;
      value.classList.toggle("is-placeholder", !chosen);
      const c = chosen ? colourOf(chosen.o.getAttribute("data-dot") || "") : "";
      dot.hidden = !c;
      dot.style.background = c;
      for (const it of items) it.el.setAttribute("aria-selected", String(it === chosen));
    };
    const shown = () => items.filter((it) => !it.el.hidden && !it.o.disabled);
    let active = -1;
    const setActive = (i) => {
      const vis = shown();
      for (const it of items) it.el.classList.remove("is-active");
      if (!vis.length) {
        active = -1;
        keyTarget.removeAttribute("aria-activedescendant");
        return;
      }
      active = Math.max(0, Math.min(i, vis.length - 1));
      const el = vis[active].el;
      el.classList.add("is-active");
      keyTarget.setAttribute("aria-activedescendant", el.id);
      // Scroll the list only, never the page.
      if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop;
      else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight;
    };
    const filter = (q) => {
      const words = q.trim().toLowerCase();
      for (const it of items) it.el.hidden = !!words && !it.o.textContent.toLowerCase().includes(words);
      for (const h of heads) h.hidden = !items.some((it) => it.head === h && !it.el.hidden);
      empty.hidden = shown().length > 0;
    };
    const outside = (e) => {
      if (!wrap.contains(e.target)) close(false);
    };
    function open() {
      if (button.disabled || !pop.hidden) return;
      pop.hidden = false;
      button.setAttribute("aria-expanded", "true");
      wrap.classList.add("is-open");
      const r = button.getBoundingClientRect();
      const below = win.innerHeight - r.bottom;
      wrap.classList.toggle("ui-select-up", below < pop.offsetHeight + 8 && r.top > below);
      if (input) {
        input.value = "";
        filter("");
        input.focus();
      }
      const vis = shown();
      const i = vis.findIndex((it) => it.o.selected);
      setActive(i >= 0 ? i : 0);
      doc.addEventListener("pointerdown", outside, true);
    }
    function close(focus) {
      if (pop.hidden) return;
      pop.hidden = true;
      button.setAttribute("aria-expanded", "false");
      wrap.classList.remove("is-open", "ui-select-up");
      keyTarget.removeAttribute("aria-activedescendant");
      doc.removeEventListener("pointerdown", outside, true);
      if (focus) button.focus();
    }
    const choose = (it) => {
      if (!it || it.o.disabled) return;
      it.o.selected = true;
      sync();
      select.dispatchEvent(new win.Event("input", { bubbles: true }));
      select.dispatchEvent(new win.Event("change", { bubbles: true }));
      close(true);
    };
    let typed = "";
    let typedAt = 0;
    const onKey = (e) => {
      const vis = shown();
      const isOpen = !pop.hidden;
      switch (e.key) {
        case "ArrowDown":
        case "ArrowUp":
          e.preventDefault();
          if (!isOpen) open();
          else setActive(active + (e.key === "ArrowDown" ? 1 : -1));
          return;
        case "Home":
        case "End":
          if (!isOpen) return;
          e.preventDefault();
          setActive(e.key === "Home" ? 0 : vis.length - 1);
          return;
        case "Enter":
        case " ":
          if (e.key === " " && e.target === input) return;
          e.preventDefault();
          if (!isOpen) open();
          else choose(vis[active]);
          return;
        case "Escape":
          if (!isOpen) return;
          e.preventDefault();
          e.stopPropagation();
          close(true);
          return;
        case "Tab":
          close(false);
          return;
      }
      // Typing jumps to an option that starts with the letters (without a search box).
      if (input || e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
      const now = Date.now();
      typed = now - typedAt > 700 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
      typedAt = now;
      const match = vis.findIndex((it) => it.o.textContent.trim().toLowerCase().startsWith(typed));
      if (match < 0) return;
      if (isOpen) setActive(match);
      else {
        vis[match].o.selected = true;
        sync();
        select.dispatchEvent(new win.Event("change", { bubbles: true }));
      }
    };
    button.addEventListener("click", () => (pop.hidden ? open() : close(true)));
    button.addEventListener("keydown", onKey);
    if (input) {
      input.addEventListener("keydown", onKey);
      input.addEventListener("input", () => {
        filter(input.value);
        setActive(0);
      });
    }
    list.addEventListener("click", (e) => {
      const el = e.target.closest(".ui-select-option");
      choose(items.find((it) => it.el === el));
    });
    list.addEventListener("pointermove", (e) => {
      const el = e.target.closest(".ui-select-option");
      const i = shown().findIndex((it) => it.el === el);
      if (i >= 0 && i !== active) setActive(i);
    });
    select.addEventListener("change", sync);
    if (select.form) select.form.addEventListener("reset", () => win.setTimeout(sync));
    sync();
  }

  function colourField(box) {
    box.setAttribute("data-ui-ready", "");
    const picker = box.querySelector('input[type="color"]');
    const code = box.querySelector('input[type="text"]');
    const swatches = [...box.querySelectorAll("[data-colour]")];
    const full = (v) => {
      const m = String(v || "").trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
      if (!m) return null;
      const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
      return `#${h.toLowerCase()}`;
    };
    // A swatch is a hex code, or a theme colour by name (read from ui.css).
    const hexOf = (c) => full(c) || full(win.getComputedStyle(box).getPropertyValue(`--ui-${c}`));
    const set = (hex, from) => {
      if (picker && from !== picker) picker.value = hex;
      if (code && from !== code) {
        code.value = hex;
        code.dispatchEvent(new win.Event("input", { bubbles: true }));
        code.dispatchEvent(new win.Event("change", { bubbles: true }));
      }
      for (const b of swatches) b.setAttribute("aria-pressed", String(hexOf(b.getAttribute("data-colour")) === hex));
    };
    for (const b of swatches) {
      b.style.background = colourOf(b.getAttribute("data-colour"));
      b.addEventListener("click", () => {
        const hex = hexOf(b.getAttribute("data-colour"));
        if (hex) set(hex, b);
      });
    }
    if (picker) picker.addEventListener("input", () => set(picker.value, picker));
    if (code) {
      code.addEventListener("input", () => {
        const hex = full(code.value);
        if (hex) set(hex, code);
      });
      code.addEventListener("blur", () => {
        const hex = full(code.value);
        if (hex) code.value = hex;
      });
      const start = full(code.value);
      if (start) {
        set(start, code);
        // Mark the swatch again once the page's CSS (where theme colours live) has loaded.
        win.setTimeout(() => set(full(code.value) || start, code));
        win.addEventListener("load", () => set(full(code.value) || start, code));
      }
    }
  }

  // ---- Date and time pickers -------------------------------------------------------------------------
  // <input type="date" data-ui-date>, <div data-ui-date-range> with two date inputs, and <input type="time"
  // data-ui-time>. The inputs stay (hidden) for the form and keep the same values: 2026-12-16 and 14:30.
  const langOf = (el) => (el.closest("[lang]") && el.closest("[lang]").getAttribute("lang")) || win.navigator.language || "en";
  const pad2 = (n) => String(n).padStart(2, "0");
  const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const dayOf = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  const plusDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const plusMonths = (d, n) => {
    const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
    return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
  };
  const icon = (d, cls) => {
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", cls || "ui-picker-icon");
    svg.setAttribute("aria-hidden", "true");
    const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
    return svg;
  };
  const ICONS = {
    calendar: "M8 2v4M16 2v4M3.5 9h17M5 4h14a1.5 1.5 0 0 1 1.5 1.5v14A1.5 1.5 0 0 1 19 21H5a1.5 1.5 0 0 1-1.5-1.5v-14A1.5 1.5 0 0 1 5 4Z",
    clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    left: "m15 18-6-6 6-6",
    right: "m9 18 6-6-6-6",
    down: "m6 9 6 6 6-6",
    plus: "M12 5v14M5 12h14",
    minus: "M5 12h14",
  };
  const fire = (input) => {
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
    input.dispatchEvent(new win.Event("change", { bubbles: true }));
  };
  // Monday or Sunday first, from the page's language.
  const firstDay = (lang) => {
    try {
      const loc = new Intl.Locale(lang);
      const info = loc.getWeekInfo ? loc.getWeekInfo() : loc.weekInfo;
      if (info) return info.firstDay % 7;
      return ["US", "CA", "MX", "BR", "JP", "KR", "TW", "HK", "PH", "IL", "IN", "ZA", "SA"].includes(loc.maximize().region) ? 0 : 1;
    } catch {
      return 1;
    }
  };
  const labelFor = (input) => (input.id ? [...doc.querySelectorAll("label")].find((l) => l.htmlFor === input.id) : null);
  // Put a panel under its field, or above when there's no room below, and keep it on screen.
  const placePop = (wrap, pop, cls) => {
    wrap.classList.remove(`${cls}-up`, `${cls}-end`);
    const r = wrap.getBoundingClientRect();
    const below = win.innerHeight - r.bottom;
    if (below < pop.offsetHeight + 8 && r.top > below) wrap.classList.add(`${cls}-up`);
    if (r.left + pop.offsetWidth > doc.documentElement.clientWidth - 8 && r.right - pop.offsetWidth >= 8) wrap.classList.add(`${cls}-end`);
  };
  const hideNative = (input) => {
    input.classList.add("ui-picker-native");
    input.tabIndex = -1;
    input.setAttribute("aria-hidden", "true");
  };

  function datePicker(box, inputs) {
    box.setAttribute("data-ui-ready", "");
    const range = inputs.length === 2;
    const [from, to] = inputs;
    const lang = langOf(from);
    const first = firstDay(lang);
    const wrap = range ? box : make("div", "ui-date");
    if (range) wrap.classList.add("ui-date");
    else {
      from.parentNode.insertBefore(wrap, from);
      wrap.appendChild(from);
    }
    for (const i of inputs) hideNative(i);
    const label = labelFor(from);
    const button = make("button", "ui-input ui-date-button", { type: "button", "aria-haspopup": "dialog", "aria-expanded": "false" });
    button.id = newId("ui-date");
    for (const c of ["is-invalid", "ui-input-sm", "ui-input-lg"]) if (from.classList.contains(c)) button.classList.add(c);
    for (const a of ["aria-invalid", "aria-describedby"]) if (from.hasAttribute(a)) button.setAttribute(a, from.getAttribute(a));
    button.disabled = from.disabled;
    const value = make("span", "ui-date-value");
    const count = make("span", "ui-date-count");
    button.append(icon(ICONS.calendar), value, count);
    wrap.appendChild(button);
    if (label) {
      if (!label.id) label.id = newId("ui-label");
      button.setAttribute("aria-labelledby", `${label.id} ${button.id}`);
      label.addEventListener("click", (e) => {
        e.preventDefault();
        button.focus();
      });
    }
    const name = label ? label.textContent.trim() : from.getAttribute("aria-label") || "Date";
    const pop = make("div", "ui-date-pop", { role: "dialog", "aria-label": name });
    pop.hidden = true;
    wrap.appendChild(pop);

    const long = new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    const full = new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const monthName = new Intl.DateTimeFormat(lang, { month: "long", year: "numeric" });
    const dayName = new Intl.DateTimeFormat(lang, { weekday: "short" });
    const dayLong = new Intl.DateTimeFormat(lang, { weekday: "long" });
    const min = dayOf(from.min) ? from.min : "";
    const max = dayOf((to || from).max) ? (to || from).max : "";
    const placeholder = from.getAttribute("placeholder") || "Pick a date";
    const daysIn = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5) + 1;

    const sync = () => {
      const a = dayOf(from.value);
      const b = range ? dayOf(to.value) : a;
      let text = a ? long.format(a) : placeholder;
      if (a && b && range && from.value !== to.value) text = long.formatRange ? long.formatRange(a, b) : `${long.format(a)} – ${long.format(b)}`;
      value.textContent = text;
      value.classList.toggle("is-placeholder", !a);
      const n = a && b && range ? daysIn(a, b) : 1;
      count.textContent = n > 1 ? `${n} days` : "";
      count.hidden = n < 2;
    };

    // While open: the focused day, the first month shown, and the first click of a range.
    let focus = null;
    let view = null;
    let picking = null;
    let hover = null;
    const months = () => (range && win.matchMedia("(min-width: 640px)").matches ? 2 : 1);
    const allowed = (iso) => (!min || iso >= min) && (!max || iso <= max);

    function draw() {
      const n = months();
      const fm = new Date(focus.getFullYear(), focus.getMonth(), 1);
      if (!view || fm < view) view = fm;
      const last = new Date(view.getFullYear(), view.getMonth() + n - 1, 1);
      if (fm > last) view = new Date(fm.getFullYear(), fm.getMonth() - n + 1, 1);
      const lo = picking ? (hover && hover < picking ? hover : picking) : from.value;
      const hi = picking ? (hover && hover > picking ? hover : picking) : range ? to.value : from.value;
      const today = isoOf(new Date());
      const focusIso = isoOf(focus);
      pop.textContent = "";
      const row = make("div", "ui-date-months");
      for (let i = 0; i < n; i++) {
        const m = new Date(view.getFullYear(), view.getMonth() + i, 1);
        const month = make("div", "ui-date-month");
        const head = make("div", "ui-date-head");
        const title = make("span", "ui-date-title", { id: newId("ui-date-title"), "aria-live": "polite" });
        title.textContent = monthName.format(m);
        if (i === 0) {
          const prev = make("button", "ui-date-nav ui-date-prev", { type: "button", "aria-label": "Previous month", "data-step": "-1" });
          prev.appendChild(icon(ICONS.left));
          head.appendChild(prev);
        }
        head.appendChild(title);
        if (i === n - 1) {
          const next = make("button", "ui-date-nav ui-date-next", { type: "button", "aria-label": "Next month", "data-step": "1" });
          next.appendChild(icon(ICONS.right));
          head.appendChild(next);
        }
        month.appendChild(head);
        const grid = make("div", "ui-date-grid", { role: "grid", "aria-labelledby": title.id });
        const start = plusDays(m, -((m.getDay() - first + 7) % 7));
        const names = make("div", "ui-date-row", { role: "row" });
        for (let d = 0; d < 7; d++) {
          const day = plusDays(start, d);
          const h = make("span", "ui-date-weekday", { role: "columnheader", "aria-label": dayLong.format(day) });
          h.textContent = dayName.format(day).slice(0, 2);
          names.appendChild(h);
        }
        grid.appendChild(names);
        const weeks = plusDays(start, 35).getMonth() === m.getMonth() ? 6 : 5;
        for (let w = 0; w < weeks; w++) {
          const r = make("div", "ui-date-row", { role: "row" });
          for (let d = 0; d < 7; d++) {
            const day = plusDays(start, w * 7 + d);
            const iso = isoOf(day);
            const out = day.getMonth() !== m.getMonth();
            const cell = make("span", "ui-date-cell", { role: "gridcell" });
            if (out && n > 1) {
              r.appendChild(cell);
              continue;
            }
            const isStart = iso === lo;
            const isEnd = iso === hi;
            const inside = range && lo && hi && iso > lo && iso < hi;
            cell.setAttribute("aria-selected", String(isStart || isEnd || !!inside));
            if (inside) cell.classList.add("is-inside");
            if (range && isStart && hi && hi !== lo) cell.classList.add("is-start");
            if (range && isEnd && lo && hi !== lo) cell.classList.add("is-end");
            const b = make("button", "ui-date-day", { type: "button", "data-day": iso, "aria-label": full.format(day), tabindex: iso === focusIso ? "0" : "-1" });
            b.textContent = String(day.getDate());
            if (out) b.classList.add("is-outside");
            if (isStart || isEnd) b.classList.add("is-chosen");
            if (iso === today) b.setAttribute("aria-current", "date");
            if (!allowed(iso)) b.disabled = true;
            cell.appendChild(b);
            r.appendChild(cell);
          }
          grid.appendChild(r);
        }
        month.appendChild(grid);
        row.appendChild(month);
      }
      pop.appendChild(row);
      const foot = make("div", "ui-date-foot");
      const note = make("span", "ui-date-note", { "aria-live": "polite" });
      if (range) {
        const a = dayOf(from.value);
        const b = dayOf(to.value);
        note.textContent = picking ? "Pick the last day, or Done for one day." : a && b && from.value !== to.value ? `${daysIn(a, b)} days` : "Pick a second day for more than one.";
      }
      const act = make("button", "ui-date-action", { type: "button" });
      act.textContent = picking ? "Done" : "Today";
      act.setAttribute(picking ? "data-done" : "data-today", "");
      if (!picking && !allowed(today)) act.disabled = true;
      foot.append(note, act);
      pop.appendChild(foot);
    }
    const focusDay = () => {
      const b = pop.querySelector(`[data-day="${isoOf(focus)}"]`);
      if (b) b.focus({ preventScroll: true });
    };
    const outside = (e) => {
      if (!wrap.contains(e.target)) close(false);
    };
    function open() {
      if (button.disabled || !pop.hidden) return;
      focus = dayOf(from.value) || new Date();
      view = null;
      picking = null;
      hover = null;
      draw();
      pop.hidden = false;
      button.setAttribute("aria-expanded", "true");
      wrap.classList.add("is-open");
      placePop(wrap, pop, "ui-date");
      focusDay();
      doc.addEventListener("pointerdown", outside, true);
    }
    function close(back) {
      if (pop.hidden) return;
      pop.hidden = true;
      picking = null;
      button.setAttribute("aria-expanded", "false");
      wrap.classList.remove("is-open", "ui-date-up", "ui-date-end");
      doc.removeEventListener("pointerdown", outside, true);
      if (back) button.focus();
    }
    const set = (a, b) => {
      const changed = from.value !== a || (range && to.value !== b);
      from.value = a;
      if (range) to.value = b;
      sync();
      if (changed) {
        fire(from);
        if (range) fire(to);
      }
    };
    const pick = (iso) => {
      if (!allowed(iso)) return;
      if (!range) {
        set(iso, iso);
        close(true);
        return;
      }
      if (!picking) {
        picking = iso;
        hover = iso;
        focus = dayOf(iso);
        set(iso, iso);
        draw();
        focusDay();
        return;
      }
      const [a, b] = iso < picking ? [iso, picking] : [picking, iso];
      set(a, b);
      close(true);
    };
    pop.addEventListener("click", (e) => {
      const step = e.target.closest("[data-step]");
      if (step) {
        const n = Number(step.getAttribute("data-step"));
        view = new Date(view.getFullYear(), view.getMonth() + n, 1);
        focus = plusMonths(focus, n);
        draw();
        pop.querySelector(n < 0 ? ".ui-date-prev" : ".ui-date-next").focus();
        return;
      }
      if (e.target.closest("[data-today]")) return pick(isoOf(new Date()));
      if (e.target.closest("[data-done]")) return close(true);
      const day = e.target.closest("[data-day]");
      if (day) pick(day.getAttribute("data-day"));
    });
    pop.addEventListener("pointerover", (e) => {
      const day = e.target.closest("[data-day]");
      if (!picking || !day || day.getAttribute("data-day") === hover) return;
      hover = day.getAttribute("data-day");
      focus = dayOf(hover);
      draw();
      focusDay();
    });
    pop.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        return close(true);
      }
      if (e.key === "Tab") {
        // Keep focus in the panel.
        const all = [...pop.querySelectorAll("button:not([disabled])")].filter((b) => b.tabIndex >= 0);
        const i = all.indexOf(doc.activeElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          all[all.length - 1].focus();
        } else if (!e.shiftKey && i === all.length - 1) {
          e.preventDefault();
          all[0].focus();
        }
        return;
      }
      if (!e.target.closest("[data-day]")) return;
      if (e.key === "Enter" || e.key === " ") return;
      const wd = (focus.getDay() - first + 7) % 7;
      const moves = {
        ArrowLeft: () => plusDays(focus, -1),
        ArrowRight: () => plusDays(focus, 1),
        ArrowUp: () => plusDays(focus, -7),
        ArrowDown: () => plusDays(focus, 7),
        PageUp: () => plusMonths(focus, e.shiftKey ? -12 : -1),
        PageDown: () => plusMonths(focus, e.shiftKey ? 12 : 1),
        Home: () => plusDays(focus, -wd),
        End: () => plusDays(focus, 6 - wd),
      };
      if (moves[e.key]) {
        e.preventDefault();
        focus = moves[e.key]();
        if (picking) hover = isoOf(focus);
        draw();
        focusDay();
      }
    });
    button.addEventListener("click", () => (pop.hidden ? open() : close(true)));
    button.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && pop.hidden) {
        e.preventDefault();
        open();
      }
    });
    for (const i of inputs) i.addEventListener("change", sync);
    if (from.form) from.form.addEventListener("reset", () => win.setTimeout(sync));
    sync();
  }

  function timePicker(input) {
    input.setAttribute("data-ui-ready", "");
    const lang = langOf(input);
    const flag = input.getAttribute("data-hour12");
    let h12 = flag === "true" || flag === "";
    if (flag === null) {
      try {
        h12 = new Intl.DateTimeFormat(lang, { hour: "numeric" }).resolvedOptions().hour12 === true;
      } catch {
        h12 = false;
      }
    }
    const step = Math.max(1, Number(input.getAttribute("data-step")) || 5);
    const quick = (input.getAttribute("data-times") || "")
      .split(",")
      .map((t) => t.trim())
      .filter((t) => /^\d{2}:\d{2}$/.test(t));
    const openOnClick = input.getAttribute("data-open") === "click";
    const wrap = make("div", "ui-time");
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    hideNative(input);
    const label = labelFor(input);
    const name = label ? label.textContent.trim() : input.getAttribute("aria-label") || "Time";
    if (label && !label.id) label.id = newId("ui-label");

    const field = make("div", "ui-input ui-time-field", { role: "group" });
    for (const c of ["is-invalid", "ui-input-sm", "ui-input-lg"]) if (input.classList.contains(c)) field.classList.add(c);
    if (openOnClick) field.classList.add("is-clickable");
    if (label) field.setAttribute("aria-labelledby", label.id);
    else field.setAttribute("aria-label", name);
    const part = (kind, cls, text) => {
      const el = make("input", cls, { type: "text", inputmode: "numeric", autocomplete: "off", role: "spinbutton", "data-part": kind, "aria-label": text });
      if (input.hasAttribute("aria-describedby")) el.setAttribute("aria-describedby", input.getAttribute("aria-describedby"));
      if (input.hasAttribute("aria-invalid")) el.setAttribute("aria-invalid", input.getAttribute("aria-invalid"));
      el.disabled = input.disabled;
      return el;
    };
    const hourBox = part("h", "ui-time-part", "Hour");
    const minuteBox = part("m", "ui-time-part", "Minute");
    const sep = make("span", "ui-time-sep", { "aria-hidden": "true" });
    sep.textContent = ":";
    const ampm = make("button", "ui-time-part ui-time-ampm", { type: "button", role: "spinbutton", "data-part": "p", "aria-label": "AM or PM" });
    const toggle = make("button", "ui-time-toggle", { type: "button", "aria-haspopup": "dialog", "aria-expanded": "false", "aria-label": `Open the counters for ${name.toLowerCase()}` });
    toggle.appendChild(icon(ICONS.down));
    ampm.disabled = toggle.disabled = input.disabled;
    field.append(icon(ICONS.clock), hourBox, sep, minuteBox);
    if (h12) field.appendChild(ampm);
    field.appendChild(toggle);
    wrap.appendChild(field);
    if (label)
      label.addEventListener("click", (e) => {
        e.preventDefault();
        hourBox.focus();
      });

    const pop = make("div", "ui-time-pop", { role: "dialog", "aria-label": name });
    pop.hidden = true;
    const counters = make("div", "ui-time-counters");
    const column = (kind, text) => {
      const col = make("div", "ui-time-col", { "data-col": kind });
      const up = make("button", "ui-time-step", { type: "button", "aria-label": `${text} up`, "data-step": kind, "data-dir": "1" });
      up.appendChild(icon(ICONS.plus));
      const box = part(kind, "ui-time-big", text);
      const down = make("button", "ui-time-step", { type: "button", "aria-label": `${text} down`, "data-step": kind, "data-dir": "-1" });
      down.appendChild(icon(ICONS.minus));
      col.append(up, box, down);
      return [col, box];
    };
    const [hourCol, bigHour] = column("h", "Hour");
    const [minuteCol, bigMinute] = column("m", "Minute");
    const bigSep = make("span", "ui-time-big-sep", { "aria-hidden": "true" });
    bigSep.textContent = ":";
    counters.append(hourCol, bigSep, minuteCol);
    const halves = make("div", "ui-time-halves", { role: "radiogroup", "aria-label": "AM or PM" });
    const am = make("button", "ui-time-half", { type: "button", role: "radio", "data-half": "am" });
    am.textContent = "AM";
    const pm = make("button", "ui-time-half", { type: "button", role: "radio", "data-half": "pm" });
    pm.textContent = "PM";
    halves.append(am, pm);
    if (h12) counters.appendChild(halves);
    pop.appendChild(counters);
    const fmt = (t) => {
      const [h, m] = t.split(":").map(Number);
      return h12 ? `${h % 12 || 12}:${pad2(m)} ${h < 12 ? "AM" : "PM"}` : t;
    };
    const chips = quick.map((t) => {
      const c = make("button", "ui-time-chip", { type: "button", "data-time": t, "aria-pressed": "false" });
      c.textContent = fmt(t);
      return c;
    });
    if (chips.length) {
      const list = make("div", "ui-time-chips");
      list.append(...chips);
      pop.appendChild(list);
    }
    const foot = make("div", "ui-time-foot");
    const now = make("button", "ui-time-now", { type: "button" });
    now.textContent = "Now";
    const done = make("button", "ui-time-done", { type: "button" });
    done.textContent = "Done";
    foot.append(now, done);
    pop.appendChild(foot);
    wrap.appendChild(pop);

    const read = () => {
      const m = /^(\d{1,2}):(\d{2})/.exec(input.value || "");
      return m ? [Math.min(23, +m[1]), Math.min(59, +m[2])] : null;
    };
    const current = () => read() || [h12 ? 12 : 0, 0];
    let typed = "";
    function sync() {
      const t = read();
      const [h, m] = current();
      const hs = t ? (h12 ? pad2(h % 12 || 12) : pad2(h)) : "--";
      const ms = t ? pad2(m) : "--";
      for (const b of [hourBox, bigHour]) {
        b.value = hs;
        b.setAttribute("aria-valuemin", h12 ? "1" : "0");
        b.setAttribute("aria-valuemax", h12 ? "12" : "23");
        if (t) b.setAttribute("aria-valuenow", String(Number(hs)));
      }
      for (const b of [minuteBox, bigMinute]) {
        b.value = ms;
        b.setAttribute("aria-valuemin", "0");
        b.setAttribute("aria-valuemax", "59");
        if (t) b.setAttribute("aria-valuenow", String(m));
      }
      ampm.textContent = h < 12 ? "AM" : "PM";
      ampm.setAttribute("aria-valuetext", ampm.textContent);
      am.setAttribute("aria-checked", String(h < 12));
      pm.setAttribute("aria-checked", String(h >= 12));
      am.tabIndex = h < 12 ? 0 : -1;
      pm.tabIndex = h >= 12 ? 0 : -1;
      for (const c of chips) c.setAttribute("aria-pressed", String(c.getAttribute("data-time") === input.value));
    }
    const write = (h, m) => {
      const v = `${pad2(((h % 24) + 24) % 24)}:${pad2(((m % 60) + 60) % 60)}`;
      if (input.value !== v) {
        input.value = v;
        fire(input);
      }
      sync();
    };
    const stepBy = (kind, d, byStep) => {
      typed = "";
      const [h, m] = current();
      if (kind === "h") write(h12 ? (((h % 12) + d + 12) % 12) + (h >= 12 ? 12 : 0) : h + d, m);
      else if (kind === "m") {
        if (!byStep) write(h, m + d);
        else {
          const next = d > 0 ? Math.floor(m / step) * step + step : Math.ceil(m / step) * step - step;
          write(h + Math.floor(next / 60), next);
        }
      } else write(h + 12, m);
    };
    const setHalf = (pmOn) => {
      const [h, m] = current();
      write((h % 12) + (pmOn ? 12 : 0), m);
    };
    // A digit typed into the hour or minute. Returns true when that part is full.
    const digit = (kind, d) => {
      const [h, m] = current();
      const buf = typed + d;
      const n = Number(buf);
      if (kind === "h") {
        const max = h12 ? 12 : 23;
        let v = n > max ? Number(d) : n;
        if (h12) {
          if (v === 0) v = 12;
          write((v % 12) + (h >= 12 ? 12 : 0), m);
        } else write(v, m);
        const isFull = buf.length >= 2 || n * 10 > max || n > max;
        typed = isFull ? "" : buf;
        return isFull;
      }
      write(h, n > 59 ? Number(d) : n);
      const isFull = buf.length >= 2 || n > 5;
      typed = isFull ? "" : buf;
      return isFull;
    };
    const order = (inPop) => (inPop ? [bigHour, bigMinute] : h12 ? [hourBox, minuteBox, ampm] : [hourBox, minuteBox]);
    const move = (el, d) => {
      const list = order(pop.contains(el));
      const next = list[list.indexOf(el) + d];
      if (next) next.focus();
    };
    const onPartKey = (e) => {
      const el = e.target;
      const kind = el.getAttribute("data-part");
      if (!kind) return;
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        stepBy(kind, e.key === "ArrowUp" ? 1 : -1, false);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        move(el, e.key === "ArrowRight" ? 1 : -1);
      } else if (/^\d$/.test(e.key) && kind !== "p") {
        e.preventDefault();
        if (digit(kind, e.key) && (kind === "h" || h12)) move(el, 1);
      } else if (/^[ap]$/i.test(e.key)) {
        e.preventDefault();
        setHalf(/p/i.test(e.key));
      } else if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        typed = "";
      }
    };
    for (const el of [hourBox, minuteBox, bigHour, bigMinute]) {
      el.addEventListener("keydown", onPartKey);
      el.addEventListener("focus", () => {
        typed = "";
      });
      // Phone keyboards often send no key code, only the text: take the last digit typed.
      el.addEventListener("input", () => {
        const d = el.value.replace(/\D/g, "").slice(-1);
        sync();
        if (d && digit(el.getAttribute("data-part"), d) && (el.getAttribute("data-part") === "h" || h12)) move(el, 1);
      });
    }
    ampm.addEventListener("keydown", onPartKey);
    ampm.addEventListener("click", (e) => {
      e.stopPropagation();
      setHalf(current()[0] < 12);
    });

    let hold = 0;
    const outside = (e) => {
      if (!wrap.contains(e.target)) close(false);
    };
    function open() {
      if (input.disabled || !pop.hidden) return;
      pop.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      wrap.classList.add("is-open");
      placePop(wrap, pop, "ui-time");
      bigHour.focus({ preventScroll: true });
      doc.addEventListener("pointerdown", outside, true);
    }
    function close(back) {
      if (pop.hidden) return;
      pop.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      wrap.classList.remove("is-open", "ui-time-up", "ui-time-end");
      doc.removeEventListener("pointerdown", outside, true);
      win.clearTimeout(hold);
      if (back) toggle.focus();
    }
    toggle.addEventListener("click", (e) => {
      e.stopPropagation();
      if (pop.hidden) open();
      else close(true);
    });
    field.addEventListener("click", (e) => {
      if (input.disabled) return;
      if (openOnClick) open();
      else if (e.target === field) hourBox.focus();
    });
    // Hold a + or − button to keep going.
    pop.addEventListener("pointerdown", (e) => {
      const b = e.target.closest("[data-step]");
      if (!b || e.button !== 0) return;
      e.preventDefault();
      const kind = b.getAttribute("data-step");
      const d = Number(b.getAttribute("data-dir"));
      stepBy(kind, d, true);
      let delay = 380;
      const go = () => {
        hold = win.setTimeout(() => {
          stepBy(kind, d, true);
          delay = Math.max(50, delay * 0.8);
          go();
        }, delay);
      };
      win.clearTimeout(hold);
      go();
    });
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) pop.addEventListener(ev, () => win.clearTimeout(hold));
    pop.addEventListener(
      "wheel",
      (e) => {
        const col = e.target.closest("[data-col]");
        if (!col || !e.deltaY) return;
        e.preventDefault();
        stepBy(col.getAttribute("data-col"), e.deltaY < 0 ? 1 : -1, true);
      },
      { passive: false },
    );
    pop.addEventListener("click", (e) => {
      const half = e.target.closest("[data-half]");
      if (half) return setHalf(half.getAttribute("data-half") === "pm");
      const chip = e.target.closest("[data-time]");
      if (chip) {
        const [h, m] = chip.getAttribute("data-time").split(":").map(Number);
        return write(h, m);
      }
      if (e.target === now) {
        const d = new Date();
        return write(d.getHours(), d.getMinutes());
      }
      if (e.target === done) close(true);
    });
    pop.addEventListener("keydown", (e) => {
      const b = e.target.closest("[data-step]");
      if (b && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        return stepBy(b.getAttribute("data-step"), Number(b.getAttribute("data-dir")), true);
      }
      if (e.target.closest("[data-half]") && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        setHalf(current()[0] < 12);
        (current()[0] < 12 ? am : pm).focus();
        return;
      }
      if (e.key === "Escape" || (e.key === "Enter" && e.target.tagName === "INPUT")) {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      }
    });
    input.addEventListener("change", sync);
    if (input.form) input.form.addEventListener("reset", () => win.setTimeout(sync));
    sync();
  }

  const scope = root.querySelectorAll ? root : doc;
  // Charts first: a long one adds a "Rows per page" select, which gets the menu below.
  uiCharts(root);
  for (const s of scope.querySelectorAll("select[data-ui-select]:not([data-ui-ready])")) selectMenu(s);
  for (const c of scope.querySelectorAll("[data-ui-colour]:not([data-ui-ready])")) colourField(c);
  for (const r of scope.querySelectorAll("[data-ui-date-range]:not([data-ui-ready])")) {
    const two = r.querySelectorAll('input[type="date"]');
    if (two.length === 2) datePicker(r, [...two]);
  }
  for (const d of scope.querySelectorAll('input[type="date"][data-ui-date]:not([data-ui-ready])')) datePicker(d, [d]);
  for (const t of scope.querySelectorAll('input[type="time"][data-ui-time]:not([data-ui-ready])')) timePicker(t);
  uiTables(root);
  uiDataTables(root);
}
