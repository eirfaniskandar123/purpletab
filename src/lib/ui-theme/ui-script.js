/*! ui.js · PurpleTab · version 2.12.0 · the script for ui.css: https://purple-tab.vercel.app/components/whats-new */
// Feature number 13 (as in ui.css's --ui-version): a ui.js with a higher one takes over from this one.
// One script for every component that needs one: select menus (<select data-ui-select>), colour fields
// (data-ui-colour), charts (<table data-ui-chart>, data-ui-sparkline), tables on phones (data-ui-mobile) and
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

  const scope = root.querySelectorAll ? root : doc;
  // Charts first: a long one adds a "Rows per page" select, which gets the menu below.
  uiCharts(root);
  for (const s of scope.querySelectorAll("select[data-ui-select]:not([data-ui-ready])")) selectMenu(s);
  for (const c of scope.querySelectorAll("[data-ui-colour]:not([data-ui-ready])")) colourField(c);
  uiTables(root);
  uiDataTables(root);
}
