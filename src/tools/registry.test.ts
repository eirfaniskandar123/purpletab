import { describe, expect, it } from "vitest";
import { CATEGORIES, LIVE_TOOLS, PLANNED_TOOLS, TOOLS, getTool } from "./registry";

describe("tool registry", () => {
  it("has unique slugs that are safe in URLs", () => {
    const slugs = TOOLS.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/);
  });

  it("puts every tool in a known category", () => {
    const ids = new Set(CATEGORIES.map((c) => c.id));
    for (const t of TOOLS) expect(ids.has(t.category)).toBe(true);
  });

  it("gives every live tool page a title and description", () => {
    for (const t of LIVE_TOOLS) {
      expect(t.title, t.slug).toBeTruthy();
      expect(t.description, t.slug).toBeTruthy();
    }
  });

  it("names the groups for what people want to do", () => {
    expect(CATEGORIES.map((c) => c.label)).toEqual(["Make smaller", "Change format", "Fix & edit", "Make graphics", "Words & text", "Video & audio", "Data & files", "For developers"]);
    expect(TOOLS.filter((t) => t.category === "code").map((t) => t.slug)).toEqual(["encode-decode", "json-formatter", "regex-tester", "jwt-decoder", "uuid-hash-generator", "time-converter", "theme-builder", "components", "icons", "color-palette", "contrast-checker", "gradient-generator", "shadow-generator", "css-effects", "type-scale", "pattern-generator", "color-blindness-check", "link-preview-image", "svg-optimizer", "image-to-base64"]);
  });

  it("only suggests live tools in Continue with", () => {
    for (const t of TOOLS) for (const n of t.next ?? []) expect(getTool(n)?.status, `${t.slug} → ${n}`).toBe("live");
  });

  it("never shows planned tools on the site", () => {
    expect(TOOLS.every((t) => t.status === "live")).toBe(true);
    expect(PLANNED_TOOLS.map((t) => t.slug).sort()).toEqual([]);
    for (const p of PLANNED_TOOLS) expect(getTool(p.slug)).toBeUndefined();
  });

  it("gives every live tool how-to steps, an About text and questions", () => {
    for (const t of LIVE_TOOLS) {
      expect(t.howTo?.length, t.slug).toBeGreaterThanOrEqual(2);
      expect(t.details?.length, t.slug).toBeGreaterThanOrEqual(2);
      expect(t.faq?.length, t.slug).toBeGreaterThanOrEqual(1);
    }
  });

  it("has a route for every custom tool and an image recipe for every image tool", async () => {
    const { existsSync, readFileSync } = await import("node:fs");
    const recipes = readFileSync("src/tools/image-tools.tsx", "utf8").split("export const IMAGE_TOOLS")[1];
    for (const t of LIVE_TOOLS) {
      if (t.kind === "image") expect(recipes.includes(`"${t.slug}":`), t.slug).toBe(true);
      else expect(existsSync(`src/app/${t.slug}/page.tsx`), t.slug).toBe(true);
    }
  });

  it("ships the current set of 119 tools", () => {
    expect(LIVE_TOOLS.map((t) => t.slug).sort()).toEqual(
      [
        "text-from-picture",
        "voice-cleanup",
        "upscale-image",
        "css-effects",
        "type-scale",
        "pattern-generator",
        "color-blindness-check",
        "link-preview-image",
        "svg-optimizer",
        "image-compare",
        "markdown-editor",
        "compress-image",
        "citation-generator",
        "bibtex-ris-converter",
        "charts-from-csv",
        "remove-personal-details",
        "journal-figure",
        "equation-editor",
        "flowchart-maker",
        "annotate-screenshot",
        "docs-builder",
        "batch-rename",
        "what-is-this-file",
        "duplicate-finder",
        "mock-data",
        "match-data",
        "combine-excel",
        "split-sheet",
        "compare-sheets",
        "clean-up-sheet",
        "pdf-to-excel",
        "csv-to-table",
        "excel-to-pdf",
        "pdf-to-text",
        "crop-pdf",
        "redact-pdf",
        "text-compare",
        "lorem-ipsum",
        "regex-tester",
        "jwt-decoder",
        "uuid-hash-generator",
        "time-converter",
        "link-cleaner",
        "utm-builder",
        "whatsapp-link",
        "email-sms-link",
        "calendar-event",
        "link-extractor",
        "fancy-text",
        "adjust-quality",
        "add-border",
        "csv-studio",
        "csv-to-json",
        "csv-to-sql",
        "json-studio",
        "json-to-typescript",
        "zip-files",
        "file-hash",
        "encrypt-file",
        "video-to-gif",
        "compress-video",
        "trim-video",
        "save-a-frame",
        "video-speed",
        "logo-on-video",
        "vertical-video",
        "subtitles",
        "screen-recorder",
        "extract-audio",
        "audio-converter",
        "resize-image",
        "crop-image",
        "convert-to-jpg",
        "convert-to-png",
        "convert-to-webp",
        "svg-to-png",
        "rotate-image",
        "remove-metadata",
        "icon-refactor",
        "theme-builder",
        "image-to-base64",
        "heic-to-jpg",
        "image-to-pdf",
        "merge-pdf",
        "compress-pdf",
        "pdf-to-jpg",
        "split-pdf",
        "organize-pdf",
        "add-page-numbers",
        "watermark-pdf",
        "protect-pdf",
        "sign-pdf",
        "word-counter",
        "case-converter",
        "text-cleaner",
        "encode-decode",
        "random-groups",
        "sample-size-calculator",
        "statistics-calculator",
        "caption-helper",
        "safe-zones",
        "thumbnail-maker",
        "carousel-maker",
        "feed-planner",
        "password-generator",
        "qr-code-generator",
        "json-formatter",
        "add-watermark",
        "blur-image",
        "photo-filters",
        "image-splitter",
        "text-on-image",
        "screenshot-mockups",
        "collage",
        "gif-maker",
        "remove-background",
        "pixel-profile-maker",
        "social-media-sizes",
        "color-palette",
        "contrast-checker",
        "gradient-generator",
        "shadow-generator",
        "icons",
        "components",
      ].sort(),
    );
  });
});
