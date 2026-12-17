/**
 * CSV to table: a clean table for a paper, as Word (HTML on the clipboard), LaTeX, Markdown or HTML.
 * Number columns are rounded and lined up on the right; p values can be written the APA way.
 */
import { DELIMITER_NAMES, type Delimiter, detectDelimiter, parseRows } from "./csv";

export type Look = "three" | "grid" | "plain";
export type Decimals = "keep" | 0 | 1 | 2 | 3;
export type TableFormat = "word" | "latex" | "md" | "html";

export interface TableOptions {
  header: boolean;
  decimals: Decimals;
  /** p values as .004 and < .001. */
  apa: boolean;
  thousands: boolean;
  look: Look;
  /** "Table 1. Outcomes after eight weeks": the label and the title are split for APA. */
  caption: string;
  note: string;
}

export interface TableModel {
  head: string[];
  rows: string[][];
  /** Which columns hold numbers, so they line up on the right. */
  numeric: boolean[];
  /** Which header cells are a p, set in italics as APA asks. */
  italic: boolean[];
  delimiter: Delimiter;
  width: number;
}

const MINUS = "−";
const NUMBER = /^[-−+]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?%?$/;
const P_HEAD = /^(p|p[\s-]?value|sig\.?)$/i;

export const isNumber = (s: string) => NUMBER.test(s.trim()) && /\d/.test(s);

function formatNumber(raw: string, o: TableOptions, isP: boolean): string {
  const s = raw.trim();
  const pct = s.endsWith("%") ? "%" : "";
  const plain = s.replace(/,/g, "").replace(MINUS, "-").replace("%", "");
  const x = Number(plain);
  if (!Number.isFinite(x)) return s;
  if (isP && o.apa && !pct && x >= 0 && x <= 1) return x < 0.001 ? "< .001" : x.toFixed(3).replace(/^0/, "");
  let out = o.decimals === "keep" ? plain.replace(/^\+/, "") : x.toFixed(o.decimals);
  if (/^-0(\.0+)?$/.test(out)) out = out.slice(1);
  if (o.thousands) {
    const [whole, frac] = out.split(".");
    out = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (frac != null ? `.${frac}` : "");
  }
  return out.replace(/^-/, MINUS) + pct;
}

export function buildTable(text: string, o: TableOptions): TableModel {
  const delimiter = detectDelimiter(text);
  const all = parseRows(text, delimiter).filter((r) => r.some((c) => c.trim()));
  const width = Math.max(0, ...all.map((r) => r.length));
  const pad = (r: string[]) => Array.from({ length: width }, (_, j) => (r[j] ?? "").trim());
  const head = o.header && all.length ? pad(all[0]) : [];
  const body = (o.header ? all.slice(1) : all).map(pad);
  const numeric = Array.from({ length: width }, (_, j) => body.some((r) => r[j]) && body.every((r) => !r[j] || isNumber(r[j])));
  const isP = Array.from({ length: width }, (_, j) => P_HEAD.test(head[j] ?? ""));
  const rows = body.map((r) => r.map((c, j) => (numeric[j] && c ? formatNumber(c, o, isP[j]) : c)));
  return { head, rows, numeric, italic: isP.map((p, j) => p && head[j].length === 1), delimiter, width };
}

export const delimiterName = (d: Delimiter) => DELIMITER_NAMES[d].toLowerCase();

/** "Table 1. Outcomes" → ["Table 1", "Outcomes"]; a caption without a label is all title. */
export function splitCaption(caption: string): [string, string] {
  const m = /^(Table\s+[\w.-]+?)\.?\s+(.+)$/i.exec(caption.trim());
  return m ? [m[1], m[2]] : ["", caption.trim()];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function texEsc(s: string) {
  return s
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/([&%$#_{}])/g, "\\$1")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}")
    .replace(/−/g, () => "$-$")
    .replace(/</g, () => "$<$")
    .replace(/>/g, () => "$>$");
}

const texLabel = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30)
    .replace(/-$/, "") || "results";

export function toLatex(m: TableModel, o: TableOptions): string {
  const [, title] = splitCaption(o.caption);
  const align = m.numeric.map((n, j) => (j > 0 && n ? "r" : "l"));
  const spec = o.look === "grid" ? `|${align.join("|")}|` : align.join("");
  const rule = (k: "top" | "mid" | "bottom") => (o.look === "three" ? [`    \\${k}rule`] : o.look === "grid" ? ["    \\hline"] : []);
  const line = (r: string[]) => `    ${r.join(" & ")} \\\\`;
  return [
    ...(o.look === "three" ? ["% Needs \\usepackage{booktabs} in your preamble"] : []),
    "\\begin{table}[htbp]",
    "  \\centering",
    ...(title ? [`  \\caption{${texEsc(title)}}`, `  \\label{tab:${texLabel(title)}}`] : []),
    `  \\begin{tabular}{${spec}}`,
    ...rule("top"),
    ...(m.head.length ? [line(m.head.map((c, j) => (m.italic[j] ? `\\textit{${texEsc(c)}}` : texEsc(c)))), ...rule("mid")] : []),
    ...m.rows.flatMap((r, i) => [line(r.map(texEsc)), ...(o.look === "grid" && i < m.rows.length - 1 ? ["    \\hline"] : [])]),
    ...rule("bottom"),
    "  \\end{tabular}",
    ...(o.note ? [`  \\par\\smallskip{\\footnotesize\\textit{Note.} ${texEsc(o.note)}}`] : []),
    "\\end{table}",
    "",
  ].join("\n");
}

export function toMarkdown(m: TableModel, o: TableOptions): string {
  const [label, title] = splitCaption(o.caption);
  const mdCell = (s: string) => s.replace(/\|/g, "\\|");
  const head = (m.head.length ? m.head : m.numeric.map((_, j) => `Column ${j + 1}`)).map((c, j) => (m.italic[j] ? `*${mdCell(c)}*` : mdCell(c)));
  const rows = m.rows.map((r) => r.map(mdCell));
  const w = head.map((_, j) => Math.max(3, ...[head, ...rows].map((r) => [...(r[j] ?? "")].length)));
  const fit = (s: string, j: number) => (m.numeric[j] ? s.padStart(w[j] + s.length - [...s].length) : s.padEnd(w[j] + s.length - [...s].length));
  const line = (r: string[]) => `| ${r.map(fit).join(" | ")} |`;
  return [
    ...(title || label ? [`**${[label, title].filter(Boolean).join(". ")}**`, ""] : []),
    line(head),
    `| ${w.map((x, j) => (m.numeric[j] ? `${"-".repeat(x - 1)}:` : "-".repeat(x))).join(" | ")} |`,
    ...rows.map(line),
    ...(o.note ? ["", `*Note.* ${o.note}`] : []),
    "",
  ].join("\n");
}

export function toHtml(m: TableModel, o: TableOptions): string {
  const [label, title] = splitCaption(o.caption);
  const right = (j: number) => (m.numeric[j] ? ' style="text-align:right"' : "");
  const headCell = (c: string, j: number) => `<th${right(j)}>${m.italic[j] ? `<em>${esc(c)}</em>` : esc(c)}</th>`;
  return [
    "<table>",
    ...(title || label ? [`  <caption>${label ? `<strong>${esc(label)}</strong><br>` : ""}${title ? `<em>${esc(title)}</em>` : ""}</caption>`] : []),
    ...(m.head.length ? ["  <thead>", `    <tr>${m.head.map(headCell).join("")}</tr>`, "  </thead>"] : []),
    "  <tbody>",
    ...m.rows.map((r) => `    <tr>${r.map((c, j) => `<td${right(j)}>${esc(c)}</td>`).join("")}</tr>`),
    "  </tbody>",
    "</table>",
    ...(o.note ? [`<p><em>Note.</em> ${esc(o.note)}</p>`] : []),
    "",
  ].join("\n");
}

/** For the clipboard: Word and Google Docs paste this as a real table, lines and all. */
export function toWordHtml(m: TableModel, o: TableOptions): string {
  const [label, title] = splitCaption(o.caption);
  const thick = "1.5pt solid windowtext";
  const thin = "0.75pt solid windowtext";
  const cell = (tag: "td" | "th", c: string, j: number, border: string, italic = false) =>
    `<${tag} style="padding:2pt 7pt;font-weight:normal;${m.numeric[j] ? "text-align:right;" : "text-align:left;"}${border}">${italic ? `<i>${esc(c)}</i>` : esc(c)}</${tag}>`;
  const all = o.look === "grid" ? `border:${thin};` : "";
  const head = m.head.length ? `<tr>${m.head.map((c, j) => cell("th", c, j, o.look === "three" ? `border-top:${thick};border-bottom:${thin};` : all, m.italic[j])).join("")}</tr>` : "";
  const last = m.rows.length - 1;
  const body = m.rows
    .map((r, i) => `<tr>${r.map((c, j) => cell("td", c, j, o.look === "three" ? `${i === last ? `border-bottom:${thick};` : ""}${!m.head.length && i === 0 ? `border-top:${thick};` : ""}` : all)).join("")}</tr>`)
    .join("");
  return [
    `<div style="font-family:'Times New Roman',serif;font-size:12pt">`,
    label ? `<p style="margin:0"><b>${esc(label)}</b></p>` : "",
    title ? `<p style="margin:0 0 6pt"><i>${esc(title)}</i></p>` : "",
    `<table style="border-collapse:collapse">${head}${body}</table>`,
    o.note ? `<p style="margin:6pt 0 0;font-size:11pt"><i>Note.</i> ${esc(o.note)}</p>` : "",
    "</div>",
  ].join("");
}

/** The same table as tab-separated text, for apps that only take plain text. */
export const toTabs = (m: TableModel) => [...(m.head.length ? [m.head] : []), ...m.rows].map((r) => r.join("\t")).join("\n");

export function tableText(m: TableModel, o: TableOptions, f: Exclude<TableFormat, "word">): string {
  return f === "latex" ? toLatex(m, o) : f === "md" ? toMarkdown(m, o) : toHtml(m, o);
}
