import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { ICON_DATA } from "@/lib/ui-theme/icon-data";
import { UI_COMPONENTS, componentById } from "@/lib/ui-theme/components";
import { UTILITY_PAGES } from "@/lib/ui-theme/utility-pages";
import { AI_GUIDE, GUIDES } from "@/tools/guides";
import { getTool } from "@/tools/registry";
import { COMPONENT_GUIDES, UTILITY_GUIDES, type ComponentGuidePart } from "./index";

const all: [string, ComponentGuidePart[]][] = [...Object.entries(COMPONENT_GUIDES), ...Object.entries(UTILITY_GUIDES).map(([k, v]): [string, ComponentGuidePart[]] => [`utilities/${k}`, v])];
const prose = (g: ComponentGuidePart) => [...(g.p ?? []), ...(g.list ?? []), g.after ?? ""];
const texts = (g: ComponentGuidePart) => [g.h, ...prose(g), ...(g.table ? [...g.table.head, ...g.table.rows.flat()] : [])];
const sentences = (t: string) => t.split(/(?<=[.!?:])\s+/);

/** A component's options, from its own @props. */
const camel = (s: string) => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
function propsOf(id: string): Set<string> {
  const src = componentById(id)!.source;
  const at = src.indexOf("@props([");
  let depth = 0;
  let end = at + 7;
  for (; end < src.length; end++) {
    if (src[end] === "[") depth++;
    if (src[end] === "]" && --depth === 0) break;
  }
  const body = src.slice(at + 8, end).replace(/\/\/.*$/gm, "");
  const names = new Set<string>();
  let level = 0;
  for (const m of body.matchAll(/\[|\]|'([A-Za-z0-9]+)'\s*(=>)?|=>\s*'[^']*'/g)) {
    if (m[0] === "[") level++;
    else if (m[0] === "]") level--;
    else if (m[1] && level === 0) names.add(m[1]);
  }
  return names;
}
/** Plain HTML attributes the components pass on. */
const HTML = /^(id|accept|class|style|form|name|value|title|type|min|max|step|maxlength|inputmode|autocomplete|autofocus|required|onclick|onchange|aria-[a-z]+|data-[a-z-]+)$/;

/** Every <x-pt.name …> in some Blade code, with the names of its attributes. */
function tags(code: string): { tag: string; attrs: string[] }[] {
  return [...code.matchAll(/<x-pt\.([a-z-]+)((?:\s+[:@]?[A-Za-z][\w:-]*(?:="[^"]*")?)*)\s*\/?>/g)].map((m) => ({
    tag: m[1],
    attrs: [...m[2].matchAll(/\s:?([A-Za-z][\w-]*)(?:="[^"]*")?/g)].map((a) => a[1]),
  }));
}

describe("component guides", () => {
  it("cover every component", () => {
    expect(Object.keys(COMPONENT_GUIDES).sort()).toEqual(UI_COMPONENTS.map((c) => c.id).sort());
    for (const slug of Object.keys(UTILITY_GUIDES)) expect(UTILITY_PAGES.some((p) => p.slug === slug), slug).toBe(true);
  });

  it("link only to pages that exist, and not to themselves", () => {
    const fixed = ["/icons", "/theme-builder", "/components/datatables"];
    for (const [id, parts] of all)
      for (const m of parts.flatMap(texts).join("\n").matchAll(/\]\(([^)]+)\)/g)) {
        const component = /^\/components\/([a-z-]+)$/.exec(m[1]);
        expect(fixed.includes(m[1]) || (component ? !!componentById(component[1]) : getTool(m[1].slice(1))?.status === "live"), `${id} links to ${m[1]}`).toBe(true);
        expect(m[1], id).not.toBe(`/components/${id}`);
      }
  });

  it("have short headings, once each, and full tables", () => {
    for (const [id, parts] of all) {
      expect(new Set(parts.map((p) => p.h)).size, id).toBe(parts.length);
      for (const { h, table } of parts) {
        expect(h.split(" ").length, `${id}: ${h}`).toBeLessThanOrEqual(4);
        expect(h, id).not.toMatch(/options|before you start|examples|usage|accessibility/i);
        if (!table) continue;
        for (const r of table.rows) expect(r.length, `${id}: ${h}`).toBe(table.head.length);
        expect(new Set(table.rows.map((r) => r[0])).size, `${id}: ${h}`).toBe(table.rows.length);
      }
    }
  });

  it("follow the writing rules", () => {
    for (const [id, parts] of all)
      for (const t of parts.flatMap(texts)) {
        expect((t.match(/`/g) ?? []).length % 2, `${id}: ${t}`).toBe(0);
        const plain = t.replace(/\]\([^)]*\)/g, "").replace(/`[^`]*`/g, "x").replace(/[[\]*]/g, "");
        expect(plain, id).not.toMatch(/\b(we|our|us|let's|simply|just|easily|seamless|powerful|color|URL|mobile)\b/i);
        for (const s of sentences(plain)) expect(s.split(/\s+/).length, `${id}: ${s}`).toBeLessThanOrEqual(28);
      }
  });

  it("don't repeat a sentence, here or in the tool guides", () => {
    const seen = new Map<string, string>();
    for (const [id, parts] of [...all, ...Object.entries(GUIDES), ["ai-tools", AI_GUIDE] as const])
      for (const s of parts.flatMap((g) => [...(g.p ?? []), ...(g.list ?? []), g.after ?? ""]).flatMap(sentences))
        if (s.split(/\s+/).length > 6) {
          expect(seen.get(s) ?? id, s).toBe(id);
          seen.set(s, id);
        }
  });

  it("use only components, options and icons that exist", () => {
    let count = 0;
    for (const [id, parts] of all)
      for (const { code } of parts) {
        if (!code) continue;
        const found = tags(code.code);
        expect(found.length, `${id}: a tag the test can't read`).toBe((code.code.match(/<x-pt\./g) ?? []).length);
        for (const { tag, attrs } of found) {
          count++;
          expect(componentById(tag), `${id} uses x-pt.${tag}`).toBeTruthy();
          const props = propsOf(tag);
          for (const a of attrs) expect(props.has(camel(a)) || HTML.test(a), `${id}: ${a} on x-pt.${tag}`).toBe(true);
        }
        for (const m of code.code.matchAll(/(?:\sicon|x-pt\.icon name)="([a-z-]+)"/g)) expect(ICON_DATA, `${id}: icon ${m[1]}`).toHaveProperty(m[1]);
        // Every slot is closed.
        expect((code.code.match(/<x-slot:/g) ?? []).length, id).toBe((code.code.match(/<\/x-slot:/g) ?? []).length);
      }
    expect(count).toBeGreaterThan(80);
  });

  it("stay out of the pages' scripts", () => {
    const users = execSync('git grep -l --untracked "component-guides" -- src', { encoding: "utf8" }).trim().split(/\r?\n/).filter((f) => !f.endsWith(".test.ts"));
    expect(users.sort()).toEqual(["src/app/components/[id]/page.tsx", "src/app/components/utilities/[slug]/page.tsx", "src/components/site/ComponentGuide.tsx"]);
  });
});
