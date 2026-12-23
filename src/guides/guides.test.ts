import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import sitemap from "@/app/sitemap";
import { AI_GUIDE, GUIDES } from "@/tools/guides";
import { getTool } from "@/tools/registry";
import { ARTICLES, type Block, type Picture } from "./articles";
import { getGuide, GUIDE_GROUPS, GUIDE_LIST, guideHref, guidesFor, longDate } from "./list";
import { plan } from "./scan";

const words = (b: Block): string[] =>
  "p" in b ? [b.p] : "note" in b ? [b.note] : "list" in b ? b.list : "table" in b ? [b.table.label, ...b.table.head, ...b.table.rows.flat()] : "steps" in b ? b.steps.flatMap((s) => [s.h, ...s.p, s.picture?.cap ?? ""]) : "pictures" in b ? [b.cap ?? "", ...b.pictures.map((p) => p.cap ?? "")] : [];
const pictures = (b: Block): Picture[] => ("steps" in b ? b.steps.flatMap((s) => s.picture ?? []) : "pictures" in b ? b.pictures : []);
const all = Object.entries(ARTICLES).map(([slug, a]) => ({ slug, a, blocks: a.parts.flatMap((p) => p.blocks), text: [getGuide(slug)!.title, getGuide(slug)!.line, ...a.short, ...a.parts.flatMap((p) => [p.h, ...p.blocks.flatMap(words)]), a.tested] }));
const files = (pattern: string) => execSync(`git grep -l --untracked "${pattern}" -- src`, { encoding: "utf8" }).trim().split(/\r?\n/).filter((f) => !f.endsWith(".test.ts")).sort();

describe("guides", () => {
  it("have a list entry, text and live tools", () => {
    expect(Object.keys(ARTICLES)).toEqual(GUIDE_LIST.map((g) => g.slug));
    for (const g of GUIDE_LIST) {
      for (const t of [...g.tools, ...(g.also ?? []), ARTICLES[g.slug].button.tool]) expect(getTool(t)?.status, `${g.slug}: ${t}`).toBe("live");
      for (const n of ARTICLES[g.slug].next) expect(n !== g.slug && !!getGuide(n), `${g.slug} next ${n}`).toBe(true);
      expect(getTool(g.slug)).toBeUndefined();
    }
    expect(GUIDE_GROUPS.flatMap((g) => g.slugs).sort()).toEqual(GUIDE_LIST.map((g) => g.slug).sort());
    expect(guidesFor("compress-pdf").length).toBeGreaterThan(1);
    expect(longDate("2026-12-23")).toBe("23 December 2026");
  });

  it("link only to pages that exist, by the tool's own name", () => {
    for (const { slug, text } of all) {
      const g = getGuide(slug)!;
      for (const m of text.join("\n").matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
        if (m[2].startsWith("https://")) continue;
        const guide = GUIDE_LIST.find((x) => guideHref(x) === m[2]);
        expect(m[1], `${slug}: ${m[2]}`).toBe(guide ? guide.title : getTool(m[2].slice(1))?.name);
        if (!guide) expect([...g.tools, ...(g.also ?? [])], slug).toContain(m[2].slice(1));
      }
    }
  });

  it("follow the writing rules", () => {
    for (const { slug, text } of all)
      for (const t of text) {
        const plain = t.replace(/\]\([^)]*\)/g, "").replace(/[[\]*`]/g, "");
        expect(plain, slug).not.toMatch(/\b(we|our|us|let['’]s|simply|just|easily|seamless|powerful|mobile|URL|coming soon)\b/i);
        expect(plain, slug).not.toMatch(/['"]/);
        for (const s of plain.split(/(?<=[.!?:])\s+/)) expect(s.split(/\s+/).length, `${slug}: ${s}`).toBeLessThanOrEqual(30);
      }
  });

  it("don't repeat a sentence from another guide or a tool page", () => {
    const seen = new Map<string, string>();
    const sentences = (l: string[]) => l.flatMap((t) => t.split(/(?<=[.!?])\s+/)).filter((s) => s.split(/\s+/).length > 6);
    for (const [slug, parts] of [...Object.entries(GUIDES), ["ai-tools", AI_GUIDE] as const]) for (const s of sentences(parts.flatMap((p) => [...(p.p ?? []), ...(p.list ?? []), p.after ?? ""]))) seen.set(s, slug);
    for (const { slug, text } of all)
      for (const s of sentences(text)) {
        expect(seen.has(s), `${slug} and ${seen.get(s)}: ${s}`).toBe(false);
        seen.set(s, slug);
      }
  });

  it("have full tables, separate parts and pictures of the right size", async () => {
    for (const { slug, a, blocks } of all) {
      const ids = [...a.parts.map((p) => p.id), "tested", "short", "next"];
      expect(new Set(ids).size, slug).toBe(ids.length);
      for (const b of blocks)
        if ("table" in b) {
          for (const r of b.table.rows) expect(r.length, `${slug}: ${b.table.label}`).toBe(b.table.head.length);
          expect(new Set(b.table.rows.map((r) => r[0])).size).toBe(b.table.rows.length);
        }
      for (const p of blocks.flatMap(pictures))
        for (const src of p.dark ? [p.src, p.dark] : [p.src]) {
          expect(existsSync(`public${src}`), src).toBe(true);
          const { width, height } = await sharp(`public${src}`).metadata();
          expect([width, height], src).toEqual([p.w, p.h]);
        }
    }
  });

  it("stay out of the pages' scripts", () => {
    expect(files("from .*/articles[^a-z]")).toEqual(["src/app/guides/[slug]/page.tsx", "src/components/guides/GuideBody.tsx"]);
    expect(files("guides/GuideBody")).toEqual(["src/app/guides/[slug]/page.tsx"]);
  });

  it("are in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    for (const p of ["/guides", ...GUIDE_LIST.map(guideHref)]) expect(urls).toContain(p);
  });

  it("the size planner picks the lightest level that fits", () => {
    expect(plan(2, 10)).toMatchObject({ pick: "balanced", title: "Use Balanced.", line: "10 pages should come to about 1.5 MB." });
    expect(plan(10, 10).pick).toBe("light");
    expect(plan(25, 10).pick).toBe("original");
    expect(plan(1, 10).pick).toBe("smallest");
    expect(plan(1, 200)).toMatchObject({ pick: undefined, title: "Split it, or take pages out." });
    expect(plan(25, 1).line).toContain("One page like this comes to");
  });
});
