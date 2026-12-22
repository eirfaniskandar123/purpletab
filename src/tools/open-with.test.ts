import { describe, expect, it } from "vitest";
import { describeFiles, kindOf, openWith } from "./open-with";

const file = (name: string, type = "", size = 1000) => {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};
const slugs = (files: File[], section?: Parameters<typeof openWith>[1]) => openWith(files, section).tools.map((t) => t.slug);
const ANY = ["zip-files", "file-hash", "encrypt-file", "batch-rename", "what-is-this-file", "duplicate-finder"];
const MANY_ANY = ["zip-files", "batch-rename", "duplicate-finder"];
const MB = 1024 * 1024;

describe("which tools can open a file", () => {
  it("goes by the name when the browser gives no type or an odd one", () => {
    expect(kindOf(file("IMG_1.HEIC"))).toBe("image");
    expect(kindOf(file("scan.PDF"))).toBe("pdf");
    // Windows with Excel installed says this for a CSV, and for an old workbook.
    expect(kindOf(file("a.csv", "application/vnd.ms-excel"))).toBe("csv");
    expect(kindOf(file("a.xls", "application/vnd.ms-excel"))).toBe("other");
    expect(kindOf(file("Book1.XLSX"))).toBe("sheet");
    expect(kindOf(file("Saved page.HTML", "text/html"))).toBe("html");
    expect(kindOf(file("a.mkv"))).toBe("video");
    expect(kindOf(file("voice.ogg", "video/ogg"))).toBe("audio");
    expect(kindOf(file("report.pdf.locked"))).toBe("locked");
    expect(kindOf(file("README"))).toBe("other");
    expect(kindOf(file("library.bib", "text/plain"))).toBe("refs");
    expect(kindOf(file("export.RIS"))).toBe("refs");
    expect(kindOf(file("Design review.localtab-doc"))).toBe("doc");
  });

  it("puts the likeliest tool first and the any-file tools last", () => {
    expect(slugs([file("a.jpg", "image/jpeg")])[0]).toBe("compress-image");
    expect(slugs([file("a.heic")])[0]).toBe("heic-to-jpg");
    expect(slugs([file("a.svg", "image/svg+xml")])[0]).toBe("svg-to-png");
    expect(slugs([file("a.pdf")])[0]).toBe("compress-pdf");
    expect(slugs([file("a.csv")])).toEqual(["csv-studio", "clean-up-sheet", "csv-to-json", "match-data", "combine-excel", "excel-to-pdf", "statistics-calculator", "csv-to-sql", "split-sheet", "compare-sheets", "csv-to-table", "remove-personal-details", "charts-from-csv", ...ANY]);
    expect(slugs([file("Q4 sales.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")])).toEqual(["excel-to-pdf", "clean-up-sheet", "combine-excel", "split-sheet", "compare-sheets", "match-data", "remove-personal-details", ...ANY]);
    expect(slugs([file("data.xlsx"), file("list.xlsx")])).toEqual(["combine-excel", "compare-sheets", "match-data", ...MANY_ANY]);
    for (const s of ["combine-excel", "split-sheet", "compare-sheets", "clean-up-sheet"]) expect(slugs([file("budget.ods")])).not.toContain(s);
    expect(slugs([file("a.pdf")])).toContain("pdf-to-excel");
    expect(slugs([file("budget.ods")])).not.toContain("match-data");
    expect(slugs([file("budget.ods")])).not.toContain("remove-personal-details");
    expect(slugs([file("cells.png", "image/png"), file("growth.png", "image/png")])).toContain("journal-figure");
    expect(slugs([file("budget.ods")])[0]).toBe("excel-to-pdf");
    expect(slugs([file("a.json")])).toEqual(["json-studio", "json-formatter", "json-to-typescript", ...ANY]);
    expect(slugs([file("a.mp4")]).slice(0, 11)).toEqual(["compress-video", "trim-video", "video-to-gif", "extract-audio", "save-a-frame", "subtitles", "video-speed", "vertical-video", "logo-on-video", "voice-cleanup", "safe-zones"]);
    expect(slugs([file("a.mp3")])).toEqual(["audio-converter", "voice-cleanup", "trim-video", ...ANY]);
    expect(slugs([file("a.zip")])[0]).toBe("zip-files");
    expect(slugs([file("refs.bib")]).slice(0, 2)).toEqual(["bibtex-ris-converter", "citation-generator"]);
    expect(slugs([file("a.pdf.locked")])[0]).toBe("encrypt-file");
    expect(slugs([file("review.localtab-doc")])[0]).toBe("docs-builder");
    expect(slugs([file("shot.png", "image/png")])).toContain("annotate-screenshot");
    expect(slugs([file("notice.jpg", "image/jpeg"), file("scan.jpg", "image/jpeg")])).toContain("text-from-picture");
    expect(slugs([file("small.png", "image/png")])).toContain("upscale-image");
    // A file nothing here opens: first find out what it is.
    expect(slugs([file("a.docx")])).toEqual(["what-is-this-file", ...ANY.filter((s) => s !== "what-is-this-file")]);
  });

  it("puts the section's own tools first", () => {
    expect(slugs([file("a.jpg", "image/jpeg")], "pdf")[0]).toBe("image-to-pdf");
    expect(slugs([file("a.jpg", "image/jpeg")], "design").slice(0, 2).sort()).toEqual(["color-palette", "icon-refactor"]);
    expect(slugs([file("a.json")], "text")[0]).toBe("json-formatter");
    expect(slugs([file("a.pdf")], "file").slice(0, ANY.length + 1)).toEqual([...ANY, "compress-pdf"]);
  });

  it("doesn't offer to convert a file to the type it already has", () => {
    expect(slugs([file("a.png", "image/png")])).not.toContain("convert-to-png");
    expect(slugs([file("a.png", "image/png"), file("b.webp", "image/webp")])).toContain("convert-to-png");
  });

  it("offers several files only to tools that take several", () => {
    const pdfs = openWith([file("a.pdf"), file("b.pdf")]);
    expect(pdfs.tools.map((t) => t.slug)).toEqual(["compress-pdf", "merge-pdf", "text-from-picture", "journal-figure", ...MANY_ANY]);
    expect(pdfs.oneOnly).toBe(true);
    expect(slugs([file("a.jpg", "image/jpeg"), file("b.pdf")])).toEqual(MANY_ANY);
    expect(describeFiles([file("a.jpg", "image/jpeg"), file("b.pdf")])).toBe("Different kinds of files");
  });

  it("leaves out tools that can't take a file this big, and says so", () => {
    const big = openWith([file("a.jpg", "image/jpeg", 60 * MB)]);
    expect(big.tools.map((t) => t.slug)).toEqual(ANY);
    expect(big.tooBig).toBe(true);
    // Only the tools that read a few bytes, or stream the file, take one this big.
    expect(openWith([file("disk.iso", "", 3000 * MB)]).tools.map((t) => t.slug)).toEqual(["what-is-this-file", "batch-rename", "duplicate-finder"]);
    // One photo that's too big doesn't stop the others.
    expect(slugs([file("a.jpg", "image/jpeg", 60 * MB), file("b.jpg", "image/jpeg")])).toContain("compress-image");
  });
});
