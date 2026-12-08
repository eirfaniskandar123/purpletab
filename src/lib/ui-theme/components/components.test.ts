import postcss from "postcss";
import { describe, expect, it } from "vitest";
/** The old library's 45 pages, which must keep their addresses. */
const OLD_IDS = [
  "button-group", "dropdown", "dropdown-item", "confirm-delete", "button", "modal", "card", "badge", "table", "page-header", "layout",
  "stat", "avatar", "details", "list-group", "accordion", "accordion-item", "timeline", "progress", "empty", "alert", "flash", "toast",
  "spinner", "skeleton", "tooltip", "input", "textarea", "select", "checkbox", "switch", "radio", "file", "range", "search",
  "auth-layout", "offcanvas", "divider", "navbar", "nav-link", "sidebar", "breadcrumb", "tabs", "pagination", "steps",
];
import { defaultUiCss } from "../css";
import { ICON_DATA } from "../icon-data";
import { iconsIn } from "./icons";
import { UI_COMPONENTS, componentById, filesFor } from "./index";

/** Every ui- class that ui.css defines (responsive ones as md:ui-btn-lg). */
const DEFINED = (() => {
  const out = new Set<string>();
  postcss.parse(defaultUiCss()).walkRules((r) => {
    for (const m of r.selector.matchAll(/\.((?:[a-z]+\\:)?ui-[a-z0-9-]+)/g)) out.add(m[1].replace("\\:", ":"));
  });
  return out;
})();

/** ui- class names in HTML class attributes. */
function htmlClasses(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/class="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (/^([a-z]+:)?ui-/.test(c)) out.push(c);
  return out;
}

/** Whole ui- class names written literally in a Blade file ('ui-btn-' . $x prefixes are skipped). */
function bladeClasses(src: string): string[] {
  return [...src.matchAll(/(?<![\w-])((?:[a-z]+:)?ui-[a-z0-9-]*[a-z0-9])(?![\w-]|'\s*\.)/g)].map((m) => m[1]);
}

describe("component library data", () => {
  it("has unique ids and anchors, and every component has examples, options and a file", () => {
    const ids = UI_COMPONENTS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of UI_COMPONENTS) {
      expect(c.examples.length, c.id).toBeGreaterThan(0);
      const anchors = c.examples.map((e) => e.id);
      expect(new Set(anchors).size, c.id).toBe(anchors.length);
      expect(c.tag).toBe(`x-pt.${c.id}`);
      expect(c.source, c.id).toContain("@props");
      expect(c.source, c.id).not.toContain("x-ui.");
    }
  });

  it("every ui- class used in examples and Blade files exists in ui.css", () => {
    const missing: string[] = [];
    for (const c of UI_COMPONENTS) {
      for (const e of c.examples) for (const cls of htmlClasses(e.html + (e.preview ?? ""))) if (!DEFINED.has(cls)) missing.push(`${c.id}/${e.id}: ${cls}`);
      // ui-icons.min.svg and its ui-i- symbol ids are a file and its parts, not classes.
      for (const cls of bladeClasses(c.source)) if (!DEFINED.has(cls) && !["ui-icons", "ui-i-"].includes(cls)) missing.push(`${c.id}.blade.php: ${cls}`);
    }
    expect(missing).toEqual([]);
  });

  it("every x-pt tag and icon used in an example exists", () => {
    const tags = new Set(UI_COMPONENTS.map((c) => c.tag));
    const problems: string[] = [];
    for (const c of UI_COMPONENTS) {
      for (const e of c.examples) {
        for (const m of e.blade.matchAll(/<(x-pt\.[a-z-]+)/g)) if (!tags.has(m[1])) problems.push(`${c.id}/${e.id}: ${m[1]}`);
        for (const icon of iconsIn(e.blade)) if (!ICON_DATA[icon]) problems.push(`${c.id}/${e.id}: icon ${icon}`);
        expect(e.blade, `${c.id}/${e.id}`).not.toContain("x-ui.");
      }
      for (const id of c.uses ?? []) if (!componentById(id)) problems.push(`${c.id} uses ${id}`);
    }
    expect(problems).toEqual([]);
  });

  it("keeps every component page the old library had, so links and search results still work", () => {
    const ids = new Set(UI_COMPONENTS.map((c) => c.id));
    expect(OLD_IDS).toHaveLength(45);
    expect(OLD_IDS.filter((id) => !ids.has(id))).toEqual([]);
  });

  it("a component's files include the ones it uses", () => {
    expect(filesFor(componentById("button")!).map((c) => c.id)).toEqual(["button", "icon"]);
    expect(filesFor(componentById("alert")!).map((c) => c.id)).toEqual(["alert", "icon", "button"]);
  });

  it("examples give fields labels and icon-only buttons a name", () => {
    for (const c of UI_COMPONENTS)
      for (const e of c.examples) {
        for (const m of e.html.matchAll(/<button[^>]*class="[^"]*ui-btn-icon[^"]*"[^>]*>/g)) expect(m[0], `${c.id}/${e.id}`).toContain("aria-label=");
        for (const m of e.html.matchAll(/<input[^>]*type="(?:text|email|number|date|password)"[^>]*\sid="([^"]+)"/g))expect(e.html, `${c.id}/${e.id}`).toContain(`for="${m[1]}"`);
      }
  });
});
