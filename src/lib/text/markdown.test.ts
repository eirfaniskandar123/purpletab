import { describe, expect, it } from "vitest";
import { cleanDoc, plain } from "@/lib/docs/model";
import { countWords, markdownHtml, markdownPage, markdownTitle, markdownToDoc } from "./markdown";

describe("Markdown to HTML", () => {
  it("handles headings, lists, tables, code and links", () => {
    expect(markdownHtml("# Hi *you*")).toBe("<h1>Hi <em>you</em></h1>\n");
    expect(markdownHtml("| A | B |\n| :-- | --: |\n| 1 | 2 |")).toContain('<td style="text-align:right">2</td>');
    expect(markdownHtml("```js\nlet a = 1 < 2;\n```")).toContain('<code class="language-js">let a = 1 &lt; 2;');
    expect(markdownHtml("~~old~~")).toContain("<s>old</s>");
  });
  it("turns to-do items into tick boxes that can't be changed", () => {
    const html = markdownHtml("- [x] Book the bus\n- [ ] Pack\n- not one [ ] here");
    expect(html).toContain('<li class="task"><input type="checkbox" disabled checked> Book the bus</li>');
    expect(html).toContain('<li class="task"><input type="checkbox" disabled> Pack</li>');
    expect(html).toContain("<li>not one [ ] here</li>");
  });
  it("links whole addresses, not names that look like one", () => {
    expect(markdownHtml("See https://example.com/a.")).toContain('<a href="https://example.com/a">');
    expect(markdownHtml("Open readme.md or example.com")).not.toContain("<a");
  });
  it("opens links in a new tab only in the preview", () => {
    expect(markdownHtml("[a](https://example.com)", { newTab: true })).toContain('target="_blank" rel="noopener noreferrer"');
    expect(markdownHtml("[a](https://example.com)")).not.toContain("target");
    expect(markdownHtml("[a](#top)", { newTab: true })).not.toContain("target");
  });

  it("never lets typed HTML or unsafe links through", () => {
    const bad = [
      "<script>alert(1)</script>",
      "<img src=x onerror=alert(1)>",
      "[x](javascript:alert(1))",
      "[x](JaVaScRiPt:alert(1))",
      "[x](&#106;avascript:alert(1))",
      "[x](vbscript:msgbox)",
      "[x](data:text/html;base64,PHNjcmlwdD4=)",
      "![x](javascript:alert(1))",
      '![" onerror="alert(1)](https://example.com/a.png)',
      '![x](https://example.com/a.png" onerror="alert(1))',
      '[x](https://example.com "\\" onclick=\\"alert(1)")',
      "```\"><script>alert(1)</script>\nx\n```",
      "- [ ] <svg onload=alert(1)>",
      "| <iframe src=javascript:alert(1)> |\n| --- |",
      "<https://example.com/\"onmouseover=\"alert(1)>",
    ];
    for (const t of bad) {
      const html = markdownHtml(t, { newTab: true });
      // Only these tags can come out, and only these attributes on them.
      for (const [tag, name, attrs] of html.matchAll(/<\/?([a-z0-9]+)((?:\s+[a-z-]+(?:="[^"]*")?)*)\s*>/gi)) {
        expect(["p", "a", "img", "pre", "code", "ul", "li", "input", "table", "thead", "tbody", "tr", "th", "em", "strong"], `${t} → ${tag}`).toContain(name);
        for (const [, attr, value] of attrs.matchAll(/([a-z-]+)(?:="([^"]*)")?/gi)) {
          expect(["href", "src", "alt", "title", "class", "target", "rel", "type", "disabled", "checked", "loading", "referrerpolicy"], `${t} → ${attr}`).toContain(attr);
          if (attr === "href" || attr === "src") expect(value).toMatch(/^https:\/\//);
        }
      }
      // Nothing that looks like a tag is left outside the ones checked above.
      expect(html.replace(/<\/?([a-z0-9]+)((?:\s+[a-z-]+(?:="[^"]*")?)*)\s*>/gi, "")).not.toContain("<");
    }
  });

  it("makes a whole page with a safe title", () => {
    const html = markdownPage("# A </title><script>x</script>\n\ntext");
    expect(html).toContain("<title>A &lt;/title&gt;&lt;script&gt;x&lt;/script&gt;</title>");
    expect(html).toContain("<p>text</p>");
    expect(markdownTitle("no heading")).toBe("");
  });
  it("counts words without the code", () => expect(countWords("It's two-part text.\n\n```\nlet a = 1\n```")).toBe(3));
});

describe("Markdown to a document", () => {
  const doc = markdownToDoc(
    "Before.\n\n# Trail guide\n\nFor the **group**, in *May*. See [the page](https://example.com).\n\n## The route\n\n1. Start\n2. Follow\n   - the river\n\n   ```\n   code\n   ```\n3. End\n\n> One\n>\n> Two\n\n| A | B |\n| - | - |\n| 1 | `2` |\n\n---\n\n#### Small\n\n# Second\n\n- [x] done",
  );
  it("makes a page from each big heading and names the document after the first", () => {
    expect(doc.title).toBe("Trail guide");
    expect(doc.pages.map((p) => p.title)).toEqual(["Introduction", "Trail guide", "Second"]);
  });
  it("keeps the order and kind of every part", () => {
    expect(doc.pages[1].blocks.map((b) => b.t)).toEqual(["p", "h2", "ol", "code", "ol", "note", "table", "hr", "h3"]);
    const [p, , list, , , note, table] = doc.pages[1].blocks;
    expect(p.t === "p" && p.text).toEqual([{ text: "For the " }, { text: "group", b: true }, { text: ", in " }, { text: "May", i: true }, { text: ". See " }, { text: "the page", href: "https://example.com" }, { text: "." }]);
    expect(list.t === "ol" && list.items.map(plain)).toEqual(["Start", "Follow", "the river"]);
    expect(note.t === "note" && plain(note.text)).toBe("One\nTwo");
    expect(table.t === "table" && table.rows.map((r) => r.map(plain))).toEqual([["A", "B"], ["1", "2"]]);
    const last = doc.pages[2].blocks[0];
    expect(last.t === "ul" && last.items.map(plain)).toEqual(["[x] done"]);
  });
  it("comes through the document checks unchanged", () => expect(cleanDoc(doc)).toEqual(doc));
  it("works for empty text", () => expect(markdownToDoc("").pages).toHaveLength(1));
});
