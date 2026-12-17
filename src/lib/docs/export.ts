/**
 * The document as a web page (one file, pictures inside), as Markdown with an images folder, and as a
 * Word file. Pictures come in as PNG bytes from the caller. All text is escaped for each format.
 */
import { numbersOf } from "@/lib/annot/annot";
import { type Block, type Doc, type Inline, isEmpty, numbering, outline, plain } from "./model";

export interface FigurePng {
  bytes: Uint8Array;
  /** Pixel size. */
  w: number;
  h: number;
}
export type Figures = Map<string, FigurePng>;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const xml = (s: string) => esc(s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ""));

function b64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const figName = (n: number) => `figure-${n}.png`;

/* ---------- web page ---------- */

const inlineHtml = (r: Inline) =>
  r
    .map((x) => {
      let h = esc(x.text).replace(/\n/g, "<br>");
      if (x.code) h = `<code>${h}</code>`;
      if (x.b) h = `<strong>${h}</strong>`;
      if (x.i) h = `<em>${h}</em>`;
      if (x.href) h = `<a href="${esc(x.href)}">${h}</a>`;
      return h;
    })
    .join("");

export function toHtml(doc: Doc, figs: Figures, today: string): string {
  const N = numbering(doc);
  const S = doc.settings;
  const title = doc.title.trim() || "Untitled document";
  const heads = outline(doc);
  const body: string[] = [];
  body.push(`<header><h1 class="title">${esc(title)}</h1><p class="date">${esc(today)}</p></header>`);
  if (S.contents)
    body.push(
      `<nav aria-label="Contents"><h2>Contents</h2><ol class="toc">${heads.map((h) => `<li class="l${h.level}"><a href="#s-${esc(h.id)}">${S.numbers ? `<span>${esc(h.num)}</span> ` : ""}${esc(h.text)}</a></li>`).join("")}</ol></nav>`,
    );
  doc.pages.forEach((p, i) => {
    body.push(`<section><h1 id="s-${esc(p.id)}">${S.numbers ? `<span class="n">${i + 1}</span> ` : ""}${esc(p.title.trim() || "Untitled page")}</h1>`);
    for (const b of p.blocks) body.push(blockHtml(b, N, figs, S.numbers));
    body.push("</section>");
  });
  const font = S.font === "serif" ? "Georgia, 'Times New Roman', serif" : "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
body{font:16px/1.6 ${font};color:#1a1a1a;max-width:760px;margin:40px auto;padding:0 20px}
h1,h2,h3{line-height:1.25}h1{font-size:28px;margin:56px 0 12px;padding-bottom:8px;border-bottom:1px solid #d0d5dd}
h1.title{font-size:34px;border:0;margin:0}.date{color:#5b626d;margin:4px 0 32px}
h2{font-size:21px;margin:32px 0 8px}h3{font-size:17px;margin:24px 0 6px}.n{color:#5b626d}
nav{background:#f6f7f9;border-radius:10px;padding:16px 24px;margin:0 0 24px}nav h2{margin:0 0 8px;font-size:18px}
.toc{list-style:none;padding:0;margin:0}.toc li{margin:4px 0}.toc .l1{font-weight:600}.toc .l2{padding-left:18px}.toc .l3{padding-left:36px}.toc span{color:#5b626d;margin-right:4px}
a{color:#1d5fd1}code{font:0.9em ui-monospace,Consolas,monospace;background:#eef0f3;padding:1px 4px;border-radius:4px}
pre{background:#f5f6f8;padding:12px 14px;border-radius:8px;overflow:auto}pre code{background:none;padding:0}
.note{border-left:3px solid #2f6fdf;background:#f0f4fa;padding:10px 14px;border-radius:0 8px 8px 0;margin:16px 0}.note.tip{border-color:#13a26b;background:#edf8f1}.note.warn{border-color:#d97706;background:#fff5e5}
table{border-collapse:collapse;width:100%;margin:16px 0;font-size:15px}th,td{border-bottom:1px solid #d0d5dd;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f2f4f7}
figure{margin:24px 0;text-align:center}figure img{max-width:100%;height:auto;border:1px solid #e4e7ec}figcaption{color:#5b626d;font-size:14px;font-style:italic;margin-top:6px}
.marks{text-align:left;padding-left:0;list-style:none;font-size:15px}.marks li{display:flex;gap:8px;margin:4px 0}.marks b{flex:none;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;color:#fff;font-size:12px}
hr{border:0;border-top:1px solid #d0d5dd;margin:24px 0}
</style>
</head>
<body>
${body.join("\n")}
</body>
</html>
`;
}

function blockHtml(b: Block, N: ReturnType<typeof numbering>, figs: Figures, nums: boolean): string {
  if (isEmpty(b)) return "";
  switch (b.t) {
    case "p":
      return `<p>${inlineHtml(b.text)}</p>`;
    case "h2":
    case "h3": {
      const num = nums ? N.heads.get(b.id) : "";
      return `<${b.t} id="s-${esc(b.id)}">${num ? `<span class="n">${esc(num)}</span> ` : ""}${inlineHtml(b.text)}</${b.t}>`;
    }
    case "note":
      return `<div class="note ${b.kind}">${inlineHtml(b.text)}</div>`;
    case "ul":
    case "ol":
      return `<${b.t}>${b.items
        .filter((x) => plain(x).trim())
        .map((x) => `<li>${inlineHtml(x)}</li>`)
        .join("")}</${b.t}>`;
    case "code":
      return `<pre><code>${esc(b.code)}</code></pre>`;
    case "hr":
      return "<hr>";
    case "table":
      return `<table>${b.rows.map((r, i) => `<tr>${r.map((c) => (b.head && i === 0 ? `<th>${inlineHtml(c)}</th>` : `<td>${inlineHtml(c)}</td>`)).join("")}</tr>`).join("")}</table>`;
    default: {
      const f = figs.get(b.id);
      const n = N.figures.get(b.id);
      if (!f || !n) return "";
      const cap = `<figcaption><strong>Figure ${n}.</strong> ${esc(b.caption)}</figcaption>`;
      const w = b.t === "shot" ? Math.min(f.w, 1600) : Math.round(f.w / 3);
      const notes =
        b.t === "shot" && b.showNotes && b.marks
          ? `<ol class="marks">${numbersOf(b.marks)
              .filter((s) => b.marks!.notes[s.n]?.trim())
              .map((s) => `<li><b style="background:${esc(s.c)}${s.c === "#ffffff" ? ";color:#111;box-shadow:inset 0 0 0 1px #0003" : ""}">${s.n}</b><span>${esc(b.marks!.notes[s.n])}</span></li>`)
              .join("")}</ol>`
          : "";
      return `<figure><img src="data:image/png;base64,${b64(f.bytes)}" width="${w}" alt="${esc(b.caption || `Figure ${n}`)}">${cap}${notes}</figure>`;
    }
  }
}

/* ---------- Markdown ---------- */

const mdText = (s: string) => s.replace(/([\\`*_[\]<>|])/g, "\\$1");
const inlineMd = (r: Inline) =>
  r
    .map((x) => {
      if (x.code) {
        const ticks = "`".repeat(Math.max(1, ...[...x.text.matchAll(/`+/g)].map((m) => m[0].length + 1)));
        return `${ticks}${ticks.length > 1 ? " " : ""}${x.text}${ticks.length > 1 ? " " : ""}${ticks}`;
      }
      let t = mdText(x.text).replace(/\n/g, "  \n");
      const lead = t.match(/^\s*/)![0];
      const tail = t.match(/\s*$/)![0];
      t = t.trim();
      if (!t) return lead + tail;
      if (x.b) t = `**${t}**`;
      if (x.i) t = `*${t}*`;
      if (x.href) t = `[${t}](${x.href.replace(/[()\s]/g, encodeURIComponent)})`;
      return lead + t + tail;
    })
    .join("");
/** Characters that would turn a line's start into something else. */
const lineSafe = (s: string) => s.replace(/^(\s*)([#>+-]|\d+\.)(\s)/, "$1\\$2$3");

export function toMarkdown(doc: Doc, figs: Figures): { md: string; images: { name: string; bytes: Uint8Array }[] } {
  const N = numbering(doc);
  const S = doc.settings;
  const out: string[] = [`# ${mdText(doc.title.trim() || "Untitled document")}`, ""];
  const images: { name: string; bytes: Uint8Array }[] = [];
  doc.pages.forEach((p, i) => {
    out.push(`## ${S.numbers ? `${i + 1} ` : ""}${mdText(p.title.trim() || "Untitled page")}`, "");
    for (const b of p.blocks) {
      if (isEmpty(b)) continue;
      switch (b.t) {
        case "p":
          out.push(lineSafe(inlineMd(b.text)), "");
          break;
        case "h2":
        case "h3": {
          const num = S.numbers ? N.heads.get(b.id) : "";
          out.push(`${b.t === "h2" ? "###" : "####"} ${num ? `${num} ` : ""}${inlineMd(b.text)}`, "");
          break;
        }
        case "note":
          out.push(`> **${b.kind === "tip" ? "Tip" : b.kind === "warn" ? "Warning" : "Note"}:** ${inlineMd(b.text).replace(/\n/g, "\n> ")}`, "");
          break;
        case "ul":
        case "ol":
          b.items
            .filter((x) => plain(x).trim())
            .forEach((x, k) => out.push(`${b.t === "ul" ? "-" : `${k + 1}.`} ${inlineMd(x).replace(/\n/g, "\n   ")}`));
          out.push("");
          break;
        case "code": {
          const fence = "`".repeat(Math.max(3, ...[...b.code.matchAll(/`{3,}/g)].map((m) => m[0].length + 1)));
          out.push(fence, b.code.replace(/\s+$/, ""), fence, "");
          break;
        }
        case "hr":
          out.push("---", "");
          break;
        case "table": {
          const cell = (c: Inline) => inlineMd(c).replace(/\n/g, " ") || " ";
          const rows = b.head ? b.rows : [b.rows[0].map(() => [] as Inline), ...b.rows];
          out.push(`| ${rows[0].map(cell).join(" | ")} |`, `| ${rows[0].map(() => "---").join(" | ")} |`, ...rows.slice(1).map((r) => `| ${r.map(cell).join(" | ")} |`), "");
          break;
        }
        default: {
          const f = figs.get(b.id);
          const n = N.figures.get(b.id);
          if (!f || !n) break;
          const name = figName(n);
          images.push({ name, bytes: f.bytes });
          out.push(`![${mdText(b.caption || `Figure ${n}`)}](images/${name})`, "", `*Figure ${n}.${b.caption.trim() ? ` ${mdText(b.caption.trim())}` : ""}*`, "");
          if (b.t === "shot" && b.showNotes && b.marks) {
            const notes = numbersOf(b.marks).filter((s) => b.marks!.notes[s.n]?.trim());
            if (notes.length) out.push(...notes.map((s) => `${s.n}. ${mdText(b.marks!.notes[s.n].trim())}`), "");
          }
          if (b.t === "flow") out.push("```mermaid", b.flow.src.trim(), "```", "");
        }
      }
    }
  });
  return { md: `${out.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`, images };
}

export async function markdownZip(doc: Doc, figs: Figures, name: string): Promise<Blob> {
  const { md, images } = toMarkdown(doc, figs);
  const { default: Zip } = await import("jszip");
  const zip = new Zip();
  zip.file(`${name}.md`, md);
  for (const im of images) zip.file(`images/${im.name}`, im.bytes);
  return zip.generateAsync({ type: "blob", mimeType: "application/zip" });
}

/* ---------- Word ---------- */

const PAPER_TW = { a4: [11906, 16838], letter: [12240, 15840] } as const;
const MARGIN_TW = 1134;
const NOTE_FILL: Record<string, [string, string]> = { note: ["F0F4FA", "2F6FDF"], tip: ["EDF8F1", "13A26B"], warn: ["FFF5E5", "D97706"] };

export async function toDocx(doc: Doc, figs: Figures, today: string): Promise<Blob> {
  const { default: Zip } = await import("jszip");
  const N = numbering(doc);
  const S = doc.settings;
  const font = S.font === "serif" ? "Times New Roman" : "Calibri";
  const rels: string[] = [];
  let rid = 10;
  const addRel = (type: string, target: string, external = false) => {
    const id = `rId${++rid}`;
    rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${xml(target)}"${external ? ' TargetMode="External"' : ""}/>`);
    return id;
  };
  const media: { name: string; bytes: Uint8Array }[] = [];
  const nums: string[] = [];
  let numId = 2;
  let pic = 0;

  const run = (r: { text: string; b?: boolean; i?: boolean; code?: boolean }, extra = "") => {
    const props = `${r.b ? "<w:b/>" : ""}${r.i ? "<w:i/>" : ""}${r.code ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:shd w:val="clear" w:color="auto" w:fill="EEF0F3"/>' : ""}${extra}`;
    return r.text
      .split("\n")
      .map((part, k) => `${k ? "<w:r><w:br/></w:r>" : ""}<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}<w:t xml:space="preserve">${xml(part)}</w:t></w:r>`)
      .join("");
  };
  const runs = (r: Inline, extra = "") =>
    r
      .map((x) => {
        if (!x.href) return run(x, extra);
        const id = addRel("hyperlink", x.href, true);
        return `<w:hyperlink r:id="${id}">${run(x, `${extra}<w:rStyle w:val="Hyperlink"/>`)}</w:hyperlink>`;
      })
      .join("");
  const para = (inner: string, pPr = "") => `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ""}${inner}</w:p>`;
  const style = (s: string, more = "") => `<w:pStyle w:val="${s}"/>${more}`;

  const image = (f: FigurePng, wPt: number) => {
    const name = `image${++pic}.png`;
    media.push({ name, bytes: f.bytes });
    const id = addRel("image", `media/${name}`);
    const cx = Math.round(wPt * 12700);
    const cy = Math.round(((wPt * f.h) / f.w) * 12700);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${pic}" name="Picture ${pic}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${pic}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };

  const [pw, ph] = PAPER_TW[S.paper];
  const contentPt = (pw - MARGIN_TW * 2) / 20;
  const body: string[] = [];
  if (S.cover) {
    body.push(para("", '<w:spacing w:before="3600"/>'));
    body.push(para(run({ text: doc.title.trim() || "Untitled document" }), style("Title")));
    body.push(para(run({ text: today }), style("Subtitle")));
    body.push(para('<w:r><w:br w:type="page"/></w:r>'));
  }
  if (S.contents) {
    body.push(para(run({ text: "Contents" }), style("TOCHeading")));
    // Word fills in the page numbers when the file opens (it asks first).
    const entries = outline(doc)
      .map((h) => para(run({ text: `${S.numbers ? `${h.num}  ` : ""}${h.text}` }), style(`TOC${h.level}`)))
      .join("");
    body.push(`<w:p><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r></w:p>${entries}<w:p><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>`);
  }
  doc.pages.forEach((p, i) => {
    body.push(para(run({ text: `${S.numbers ? `${i + 1}  ` : ""}${p.title.trim() || "Untitled page"}` }), style("Heading1", i > 0 || S.cover || S.contents ? "<w:pageBreakBefore/>" : "")));
    for (const b of p.blocks) {
      if (isEmpty(b)) continue;
      switch (b.t) {
        case "p":
          body.push(para(runs(b.text)));
          break;
        case "h2":
        case "h3": {
          const num = S.numbers ? N.heads.get(b.id) : "";
          body.push(para((num ? run({ text: `${num}  ` }) : "") + runs(b.text), style(b.t === "h2" ? "Heading2" : "Heading3")));
          break;
        }
        case "note": {
          const [fill, edge] = NOTE_FILL[b.kind];
          body.push(para(runs(b.text), `<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="${edge}"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="${fill}"/><w:ind w:left="200" w:right="200"/><w:spacing w:before="160" w:after="160"/>`));
          break;
        }
        case "ul":
        case "ol": {
          let id = 1;
          if (b.t === "ol") {
            id = numId++;
            nums.push(`<w:num w:numId="${id}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`);
          }
          for (const it of b.items) if (plain(it).trim()) body.push(para(runs(it), style("ListParagraph", `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${id}"/></w:numPr>`)));
          break;
        }
        case "code":
          for (const line of b.code.replace(/\s+$/, "").split("\n")) body.push(para(run({ text: line || " " }), style("Code")));
          break;
        case "hr":
          body.push(para("", '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="D0D5DD"/></w:pBdr>'));
          break;
        case "table": {
          const cols = b.rows[0]?.length ?? 1;
          const tw = Math.round((pw - MARGIN_TW * 2) / cols);
          body.push(
            `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="6" w:color="D0D5DD"/><w:bottom w:val="single" w:sz="6" w:color="D0D5DD"/><w:insideH w:val="single" w:sz="4" w:color="D0D5DD"/></w:tblBorders><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${Array.from({ length: cols }, () => `<w:gridCol w:w="${tw}"/>`).join("")}</w:tblGrid>${b.rows
              .map((r, ri) => {
                const head = b.head && ri === 0;
                return `<w:tr>${head ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${r.map((c) => `<w:tc><w:tcPr><w:tcW w:w="${tw}" w:type="dxa"/>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F4F7"/>' : ""}</w:tcPr>${para(runs(c, head ? "<w:b/>" : ""), '<w:spacing w:after="0"/>')}</w:tc>`).join("")}</w:tr>`;
              })
              .join("")}</w:tbl>`,
          );
          body.push(para(""));
          break;
        }
        default: {
          const f = figs.get(b.id);
          const n = N.figures.get(b.id);
          if (!f || !n) break;
          const wPt = Math.min(contentPt, b.t === "shot" ? f.w * 0.75 : f.w / 4);
          body.push(para(image(f, wPt), '<w:jc w:val="center"/><w:keepNext/>'));
          body.push(para(run({ text: `Figure ${n}.`, b: true }) + (b.caption.trim() ? run({ text: ` ${b.caption.trim()}` }) : ""), style("Caption")));
          if (b.t === "shot" && b.showNotes && b.marks) {
            const id = numId++;
            nums.push(`<w:num w:numId="${id}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`);
            for (const s of numbersOf(b.marks)) {
              const t = b.marks.notes[s.n]?.trim();
              if (t) body.push(para(run({ text: `${s.n}. `, b: true }) + run({ text: t }), '<w:ind w:left="360" w:hanging="360"/><w:spacing w:after="60"/>'));
            }
          }
        }
      }
    }
  });

  const footerId = S.pageNums ? addRel("footer", "footer1.xml") : "";
  const sect = `<w:sectPr>${footerId ? `<w:footerReference w:type="default" r:id="${footerId}"/>` : ""}<w:pgSz w:w="${pw}" w:h="${ph}"/><w:pgMar w:top="${MARGIN_TW}" w:right="${MARGIN_TW}" w:bottom="${MARGIN_TW}" w:left="${MARGIN_TW}" w:header="567" w:footer="567" w:gutter="0"/>${S.cover ? "<w:titlePg/>" : ""}</w:sectPr>`;
  const NS =
    'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body.join("")}${sect}</w:body></w:document>`;

  const heading = (id: string, name: string, size: number, lvl: number, before: number) =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="${before}" w:after="120"/><w:outlineLvl w:val="${lvl}"/></w:pPr><w:rPr><w:b/><w:color w:val="1A1A1A"/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/><w:sz w:val="22"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
${heading("Heading1", "heading 1", 40, 0, 0)}${heading("Heading2", "heading 2", 30, 1, 360)}${heading("Heading3", "heading 3", 25, 2, 240)}
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="200"/></w:pPr><w:rPr><w:b/><w:sz w:val="60"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:qFormat/><w:rPr><w:color w:val="5B626D"/><w:sz w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TOCHeading"><w:name w:val="TOC Heading"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:b/><w:sz w:val="40"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TOC1"><w:name w:val="toc 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${pw - MARGIN_TW * 2}"/></w:tabs><w:spacing w:before="120" w:after="40"/></w:pPr><w:rPr><w:b/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TOC2"><w:name w:val="toc 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${pw - MARGIN_TW * 2}"/></w:tabs><w:spacing w:after="40"/><w:ind w:left="360"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="TOC3"><w:name w:val="toc 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${pw - MARGIN_TW * 2}"/></w:tabs><w:spacing w:after="40"/><w:ind w:left="720"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="center"/><w:spacing w:before="80" w:after="240"/></w:pPr><w:rPr><w:i/><w:color w:val="5B626D"/><w:sz w:val="19"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F5F6F8"/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:ind w:left="120" w:right="120"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:sz w:val="19"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="60"/><w:ind w:left="720"/><w:contextualSpacing/></w:pPr></w:style>
<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="1D5FD1"/><w:u w:val="single"/></w:rPr></w:style>
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="D0D5DD"/><w:bottom w:val="single" w:sz="4" w:color="D0D5DD"/><w:insideH w:val="single" w:sz="4" w:color="D0D5DD"/></w:tblBorders></w:tblPr></w:style>
</w:styles>`;
  const lvl = (fmt: string, text: string) =>
    `<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr>${fmt === "bullet" ? '<w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol" w:hint="default"/></w:rPr>' : ""}</w:lvl>`;
  const numberingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/>${lvl("bullet", "\uF0B7")}</w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="singleLevel"/>${lvl("decimal", "%1.")}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${nums.join("")}</w:numbering>`;
  const footer = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}><w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="${pw - MARGIN_TW * 2}"/></w:tabs></w:pPr><w:r><w:rPr><w:color w:val="5B626D"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${xml(doc.title.trim())}</w:t></w:r><w:r><w:tab/></w:r><w:r><w:rPr><w:color w:val="5B626D"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="5B626D"/><w:sz w:val="18"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:color w:val="5B626D"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:color w:val="5B626D"/><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:color w:val="5B626D"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  const settings = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${S.contents ? '<w:updateFields w:val="true"/>' : ""}<w:defaultTabStop w:val="720"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>${rels.join("")}</Relationships>`;
  const iso = new Date(doc.edited).toISOString().replace(/\.\d+Z$/, "Z");
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(doc.title.trim())}</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified></cp:coreProperties>`;
  const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>${S.pageNums ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : ""}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;

  const zip = new Zip();
  zip.file("[Content_Types].xml", types);
  zip.file("_rels/.rels", rootRels);
  zip.file("docProps/core.xml", core);
  zip.file("word/document.xml", document);
  zip.file("word/styles.xml", styles);
  zip.file("word/numbering.xml", numberingXml);
  zip.file("word/settings.xml", settings);
  zip.file("word/_rels/document.xml.rels", docRels);
  if (S.pageNums) zip.file("word/footer1.xml", footer);
  for (const m of media) zip.file(`word/media/${m.name}`, m.bytes);
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
