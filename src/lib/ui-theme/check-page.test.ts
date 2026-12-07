import { describe, expect, it } from "vitest";
import { checkPage, definedClasses, pageClasses, pageComponents, settingsFor } from "./check-page";
import { uiCss } from "./css";
import { COMPONENT_IDS } from "./parts";
import { DEFAULT_UI, cleanSettings } from "./settings";

describe("pageClasses", () => {
  it("reads ui- classes from class attributes, with variants, and skips the rest", () => {
    const html = `<div class="card ui-card md:ui-btn-lg hover:ui-bg-primary-600 row">
      <p class='ui-text-muted'>x</p><span class="ui-badge-{{ $tone }} ui-pill">y</span>
      <a href="ui-not-a-class">z</a></div>`;
    expect(pageClasses(html).sort()).toEqual(["hover:ui-bg-primary-600", "md:ui-btn-lg", "ui-card", "ui-pill", "ui-text-muted"]);
  });
  it("reads @class([...]) lists", () => {
    expect(pageClasses(`<div @class(['ui-card', 'ui-card-flat' => $flat])></div>`).sort()).toEqual(["ui-card", "ui-card-flat"]);
  });
});

describe("pageComponents", () => {
  it("finds known components once, in library order, and ignores unknown tags", () => {
    const found = pageComponents(`<x-pt.button>A</x-pt.button><x-pt.alert/><x-pt.button/><x-pt.nope/><x-other.card/>`);
    expect(found).toEqual(COMPONENT_IDS.filter((id) => id === "button" || id === "alert"));
  });
});

describe("definedClasses", () => {
  it("reads plain and escaped class names", () => {
    const css = ".ui-btn{} .md\\:ui-text-2xl{} .hover\\:ui-bg-primary-600:hover{} .ui-w-1\\%{}";
    expect([...definedClasses(css)].sort()).toEqual(["hover:ui-bg-primary-600", "md:ui-text-2xl", "ui-btn", "ui-w-1%"]);
  });
});

describe("checkPage", () => {
  const theme = cleanSettings(DEFAULT_UI);

  it("is happy with a page the default file already styles", () => {
    const r = checkPage(`<button class="ui-btn ui-btn-primary">Save</button>`, theme);
    expect(r.classes).toBe(2);
    expect(r.styled).toBe(2);
    expect(r.missing).toEqual([]);
    expect(r.unknown).toEqual([]);
    expect(r.fullPage).toBe(false);
    expect(r.setup).toEqual([]);
  });

  it("calls a class no ui.css has unknown", () => {
    const r = checkPage(`<div class="ui-card ui-not-real">x</div>`, theme);
    expect(r.unknown).toEqual(["ui-not-real"]);
  });

  it("finds classes the theme's file leaves out, and says what brings them back", () => {
    const small = { ...theme, leaveOut: COMPONENT_IDS.filter((id) => id !== "button") };
    const r = checkPage(`<span class="ui-badge">x</span><button class="ui-btn">y</button>`, small);
    expect(r.missing.map((m) => m.name)).toEqual(["ui-badge"]);
    expect(r.missing[0].fix).toMatch(/^Add /);
    // The proposal puts the file back to a state that has the class.
    const next = settingsFor(small, r, "add");
    expect(uiCss({ ...small, ...next })).toContain(".ui-badge");
    // Nothing that was there is taken out.
    expect(next.leaveOut.every((id) => (small.leaveOut as string[]).includes(id))).toBe(true);
    expect(next.leaveOut.length).toBeLessThan(small.leaveOut.length);
  });

  it("asks for a utility set the theme has off", () => {
    const off = { ...theme, utilities: { ...theme.utilities, text: false, screens: false } };
    const r = checkPage(`<h1 class="ui-text-2xl md:ui-text-3xl">x</h1>`, off);
    expect(r.missing.length).toBeGreaterThan(0);
    const next = settingsFor(off, r, "add");
    expect(next.utilities.text).toBe(true);
    const css = uiCss({ ...off, ...next });
    expect(css).toContain(".ui-text-2xl");
  });

  it("'only' keeps the components the page names and what its classes need", () => {
    const html = `<x-pt.button>Save</x-pt.button><span class="ui-badge">x</span>`;
    const r = checkPage(html, theme);
    expect(r.components).toEqual(["button"]);
    const next = settingsFor(theme, r, "only");
    expect(next.leaveOut).not.toContain("button");
    expect(next.leaveOut).not.toContain("badge");
    expect(next.leaveOut.length).toBeGreaterThan(30);
    const css = uiCss({ ...theme, ...next });
    expect(css).toContain(".ui-badge");
    expect(css).toContain(".ui-btn");
    expect(css.length).toBeLessThan(uiCss(theme).length);
  });

  it("reads which parts of ui.js a page needs", () => {
    const none = checkPage(`<p class="ui-card">x</p>`, theme);
    expect(none.script.needed).toBe(false);
    const chart = checkPage(`<div data-ui-chart="line"></div>`, theme);
    expect(chart.script.needed).toBe(true);
    expect(chart.script.modules).toContain("uiCharts");
    const colour = checkPage(`<input data-ui-colour>`, theme);
    expect(colour.script.needed).toBe(true);
  });

  describe("setup of a whole page", () => {
    const boot = `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">`;
    const ui = `<link rel="stylesheet" href="{{ asset('css/ui.css') }}">`;
    const page = (head: string, body = `<div class="ui-card">x</div>`) => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;

    it("passes a good page", () => {
      const r = checkPage(page(boot + ui, `<div class="ui-card">x</div><script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>`), theme);
      expect(r.fullPage).toBe(true);
      expect(r.setup).toEqual([]);
    });
    it("finds missing Bootstrap and missing ui.css", () => {
      const r = checkPage(page(""), theme);
      expect(r.setup.join(" ")).toMatch(/Bootstrap's CSS isn't linked/);
      expect(r.setup.join(" ")).toMatch(/ui\.css isn't linked/);
    });
    it("finds ui.css before Bootstrap and both files linked", () => {
      expect(checkPage(page(ui + boot), theme).setup.join(" ")).toMatch(/comes before Bootstrap/);
      expect(checkPage(page(boot + ui + `<link rel="stylesheet" href="css/ui.min.css">`), theme).setup.join(" ")).toMatch(/Both ui\.css and ui\.min\.css/);
    });
    it("finds data-bs- without Bootstrap's script, and a missing ui.js", () => {
      const r = checkPage(page(boot + ui, `<button data-bs-toggle="modal" class="ui-btn"></button><div data-ui-chart="line"></div>`), theme);
      expect(r.setup.join(" ")).toMatch(/Bootstrap's script/);
      expect(r.setup.join(" ")).toMatch(/needs ui\.js/);
      expect(r.script.present).toBe(false);
    });
    it("sees ui.js when it is linked", () => {
      const r = checkPage(page(boot + ui + `<script src="js/ui.min.js" defer></script>`, `<div data-ui-chart="line"></div>`), theme);
      expect(r.script.present).toBe(true);
      expect(r.setup.join(" ")).not.toMatch(/needs ui\.js/);
    });
  });
});
