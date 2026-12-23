import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { AI_GUIDE, GUIDES, type GuidePart } from "./guides";
import { getTool } from "./registry";
import { SECTIONS } from "./sections";

const all: [string, GuidePart[]][] = [...Object.entries(GUIDES), ["ai-tools", AI_GUIDE]];
const texts = (g: GuidePart) => [g.h, ...(g.p ?? []), ...(g.table ? [...g.table.head, ...g.table.rows.flat()] : []), ...(g.list ?? []), g.after ?? ""];

describe("tool guides", () => {
  it("belong to live tools", () => {
    for (const slug of Object.keys(GUIDES)) expect(getTool(slug)?.status, slug).toBe("live");
  });

  it("link only to pages that exist", () => {
    for (const [slug, parts] of all)
      for (const m of parts.flatMap(texts).join("\n").matchAll(/\]\(([^)]+)\)/g)) {
        const to = m[1].slice(1);
        expect(!!getTool(to) || SECTIONS.some((s) => s.href === m[1]), `${slug} links to ${m[1]}`).toBe(true);
        expect(to, `${slug} links to itself`).not.toBe(slug);
      }
  });

  it("have full tables and no repeated headings or rows", () => {
    for (const [slug, parts] of all) {
      expect(new Set(parts.map((p) => p.h)).size, slug).toBe(parts.length);
      for (const { h, table } of parts)
        if (table) {
          for (const r of table.rows) expect(r.length, `${slug}: ${h}`).toBe(table.head.length);
          expect(new Set(table.rows.map((r) => r[0])).size, `${slug}: ${h}`).toBe(table.rows.length);
        }
    }
  });

  it("follow the writing rules", () => {
    for (const [slug, parts] of all)
      for (const t of parts.flatMap(texts)) {
        const plain = t.replace(/\]\([^)]*\)/g, "").replace(/[[\]*`]/g, "");
        expect(plain, slug).not.toMatch(/\b(we|our|us|let's|simply|just|easily|seamless|powerful|coming soon)\b/i);
        for (const s of plain.split(/(?<=[.!?:])\s+/)) expect(s.split(/\s+/).length, `${slug}: ${s}`).toBeLessThanOrEqual(30);
      }
  });

  it("don't repeat a sentence on two pages", () => {
    const seen = new Map<string, string>();
    for (const [slug, parts] of all)
      for (const s of parts.flatMap((p) => [...(p.p ?? []), ...(p.list ?? []), p.after ?? ""]).flatMap((t) => t.split(/(?<=[.!?])\s+/)))
        if (s.split(/\s+/).length > 6) {
          expect(seen.get(s) ?? slug, s).toBe(slug);
          seen.set(s, slug);
        }
  });

  it("stay out of the pages' scripts", () => {
    const users = execSync('git grep -l --untracked "tools/guides" -- src', { encoding: "utf8" }).trim().split(/\r?\n/).filter((f) => !f.endsWith(".test.ts"));
    expect(users.sort()).toEqual(["src/app/ai-tools/page.tsx", "src/components/tool/ToolGuide.tsx"]);
    const shown = execSync('git grep -l --untracked "/ToolGuide\\"" -- src', { encoding: "utf8" }).trim().split(/\r?\n/);
    expect(shown.sort()).toEqual(["src/app/ai-tools/page.tsx", "src/components/tool/ToolPage.tsx"]);
  });
});
