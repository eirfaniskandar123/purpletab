import { describe, expect, it } from "vitest";
import { COMPONENT_ICONS } from "@/components/ui-library/component-icons";
import { componentFiles } from "./component-files";
import { UI_COMPONENTS, componentById, filesFor } from "./components";
import { iconsIn } from "./components/icons";
import { DRAWINGS, SUMMARIES } from "./overview";

describe("the components overview and sidebar", () => {
  it("every component has a drawing, a short description and a sidebar icon, and nothing else does", () => {
    const ids = UI_COMPONENTS.map((c) => c.id).sort();
    expect(Object.keys(DRAWINGS).sort()).toEqual(ids);
    expect(Object.keys(SUMMARIES).sort()).toEqual(ids);
    expect(Object.keys(COMPONENT_ICONS).sort()).toEqual(ids);
  });

  it("descriptions are one short sentence (docs/WRITING.md)", () => {
    for (const [id, s] of Object.entries(SUMMARIES)) {
      expect(s, id).toMatch(/^[A-Z].*\.$/);
      expect(s.split(/\s+/).length, id).toBeLessThanOrEqual(10);
      expect(s, id).not.toMatch(/\. [A-Z]/);
    }
  });

  it("drawings are plain shapes in the drawing classes, with a part that lifts", () => {
    for (const [id, svg] of Object.entries(DRAWINGS)) {
      expect(svg, id).toMatch(/^<(rect|line|circle|path|g) /);
      expect(svg, id).not.toMatch(/<(script|foreignObject|image|use)\b|on\w+=/i);
      for (const m of svg.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(" ")) expect(["l", "f", "a", "af", "as", "t", "ta", "tw", "dash", "hi"], `${id}: ${c}`).toContain(c);
      expect(svg, id).toContain('<g class="hi">');
    }
  });
});

describe("component files", () => {
  it("the data table lists its own file first, its parts, the shared icon file, its icons and the example", () => {
    const files = componentFiles(componentById("data-table")!);
    expect(files[0]).toMatchObject({ section: "This component", path: "resources/views/components/pt/data-table.blade.php" });
    // Parts only this component's tree uses.
    expect(files.find((f) => f.label === "table-toolbar.blade.php")?.section).toBe("Its parts");
    // icon.blade.php is used all over the library.
    const icon = files.find((f) => f.label === "icon.blade.php")!;
    expect(icon.section).toBe("Shared");
    expect(icon.others).toBeGreaterThan(20);
    const icons = files.find((f) => f.section === "Icons")!;
    expect(icons).toMatchObject({ path: "public/ui-icons.min.svg", inZip: false });
    expect(icons.icons).toContain("magnifying-glass");
    expect(icons.code).toContain('<symbol id="ui-i-magnifying-glass" viewBox="0 0 256 256" fill="currentColor" stroke="none">');
    expect(files.at(-1)).toMatchObject({ section: "Example", inZip: false });
  });

  it("for every component, the zip holds exactly its Blade files, and the icon lines name every icon they draw", () => {
    for (const c of UI_COMPONENTS) {
      const parts = filesFor(c);
      const icons = new Set([...c.examples.flatMap((e) => iconsIn(e.blade)), ...parts.flatMap((p) => [...iconsIn(p.source), ...(p.icons ?? [])])]);
      const zip = componentFiles(c).filter((f) => f.inZip).map((f) => f.path).sort();
      const want = parts.map((p) => `resources/views/components/pt/${p.id}.blade.php`).sort();
      expect(componentFiles(c).find((f) => f.section === "Icons")?.icons ?? [], c.id).toEqual([...icons].sort());
      expect(zip, c.id).toEqual(want);
      expect(new Set(zip).size, c.id).toBe(zip.length);
    }
  });

  it("a component that needs no other file has one file", () => {
    const divider = componentFiles(componentById("divider")!);
    expect(divider.filter((f) => f.inZip)).toHaveLength(1);
  });
});

describe("the icons a component page lists", () => {
  const listed = (id: string) => componentFiles(UI_COMPONENTS.find((c) => c.id === id)!).find((f) => f.section === "Icons")?.icons ?? [];
  it("leaves out names that are only in a comment", () => {
    expect(listed("button")).not.toContain("check");
    expect(listed("steps")).toContain("check");
  });
  it("includes what an example draws through another component", () => {
    expect(listed("dropdown-item")).toContain("caret-down");
    expect(listed("sparkline")).toContain("trend-up");
  });
});
