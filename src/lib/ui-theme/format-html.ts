/**
 * Lays out example HTML for reading and copying: one element per line, indented, like the
 * hand-written examples. It only adds a line break where a break can't change how the page
 * looks: where the code already had a space, between blocks, at the start and end of a block,
 * and between the items of a flex or grid container (a button's icon and its text). Inside text
 * (a link in a sentence) nothing moves, so the copied code renders exactly like the preview.
 */

type El = { t: "el"; tag: string; open: string; close: string; kids: Node[]; raw?: string; cls: string[] };
type Node = { t: "text"; v: string } | { t: "comment"; v: string } | El;

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
/** Kept exactly as written. */
const RAW = new Set(["pre", "textarea", "script", "style"]);
/** Block-level unless a class says otherwise. */
const BLOCK = new Set([
  "address", "article", "aside", "blockquote", "body", "details", "dialog", "div", "dl", "dd", "dt", "fieldset", "figcaption", "figure",
  "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "head", "header", "hr", "html", "legend", "li", "main", "nav", "ol", "p", "section",
  "summary", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul", "meta", "link", "title", "script", "style", "caption",
]);
const INLINE_CLASS = new Set(["d-inline", "d-inline-block", "d-inline-flex", "d-inline-grid", "inline", "inline-block", "inline-flex", "inline-grid"]);
/** Where spaces between the children are never drawn: tables, lists of options, SVG. */
const NO_SPACE_TAGS = new Set(["svg", "g", "table", "thead", "tbody", "tfoot", "tr", "select", "optgroup", "datalist", "colgroup", "html", "head"]);

/** ui.css classes that are flex or grid containers (a test keeps this in step with ui.css). */
export const UI_FLEX = [
  "ui-accordion-button", "ui-alert", "ui-auth", "ui-auth-box", "ui-avatar", "ui-avatar-group", "ui-badge", "ui-breadcrumb", "ui-btn",
  "ui-btn-block", "ui-btn-group", "ui-card", "ui-card-footer", "ui-card-header", "ui-chart", "ui-chart-centre", "ui-chart-head", "ui-chart-item", "ui-chart-items", "ui-chart-legend", "ui-chart-pages", "ui-chart-per", "ui-chart-split", "ui-chart-tip-row", "ui-chart-title", "ui-chart-view", "ui-check", "ui-colour", "ui-colour-swatches", "ui-details-row", "ui-divider", "ui-empty",
  "ui-empty-icon", "ui-field", "ui-input-addon", "ui-input-group", "ui-list", "ui-list-item", "ui-main", "ui-meters", "ui-nav-link", "ui-page",
  "ui-page-actions", "ui-page-header", "ui-table-more", "ui-chip", "ui-dt", "ui-dt-actions", "ui-dt-bulk", "ui-dt-chips", "ui-dt-count",
  "ui-dt-foot", "ui-dt-item", "ui-dt-options", "ui-dt-per", "ui-dt-toolbar", "ui-person", "ui-person-text", "ui-pager", "ui-pagination", "ui-row", "ui-row-lg", "ui-search", "ui-seg", "ui-seg-list", "ui-sidebar", "ui-spread",
  "ui-select-button", "ui-select-option", "ui-stack", "ui-stack-lg", "ui-stack-xs", "ui-stat-change", "ui-step", "ui-step-num", "ui-steps", "ui-switch", "ui-table-sort",
  "ui-tabs", "ui-tabs-pills", "ui-timeline-head", "ui-toast", "ui-toasts", "ui-tooltip",
  "ui-date-button", "ui-date-day", "ui-date-foot", "ui-date-head", "ui-date-months", "ui-date-nav", "ui-date-row", "ui-date-weekday",
  "ui-time-chips", "ui-time-col", "ui-time-counters", "ui-time-field", "ui-time-foot", "ui-time-halves", "ui-time-step", "ui-time-toggle",
];
/** Bootstrap's flex and grid containers (a test checks each against Bootstrap's CSS). */
export const BOOTSTRAP_FLEX = [
  "accordion-button", "breadcrumb", "btn-group", "btn-group-vertical", "btn-toolbar", "card", "d-flex", "d-grid", "d-inline-flex",
  "d-inline-grid", "hstack", "input-group", "input-group-text", "list-group", "modal-content", "modal-footer", "modal-header", "nav",
  "navbar", "navbar-nav", "offcanvas", "offcanvas-header", "pagination", "progress", "progress-bar", "row", "toast-header", "vstack",
];
const FLEX = new Set([...UI_FLEX, ...BOOTSTRAP_FLEX, "flex", "inline-flex", "grid", "inline-grid"]);

const MAX = 88;
const INDENT = "  ";

/** Split into text, comments and tags; quotes inside tags are respected. */
function parse(html: string): El {
  const root: El = { t: "el", tag: "#root", open: "", close: "", kids: [], cls: [] };
  const stack: El[] = [root];
  const top = () => stack[stack.length - 1];
  let i = 0;
  while (i < html.length) {
    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i);
      const stop = end < 0 ? html.length : end + 3;
      top().kids.push({ t: "comment", v: html.slice(i, stop) });
      i = stop;
      continue;
    }
    if (html[i] === "<" && /[a-zA-Z/!]/.test(html[i + 1] ?? "")) {
      let j = i + 1;
      let q = "";
      for (; j < html.length; j++) {
        const ch = html[j];
        if (q) {
          if (ch === q) q = "";
        } else if (ch === '"' || ch === "'") q = ch;
        else if (ch === ">") break;
      }
      const tag = html.slice(i, j + 1);
      i = j + 1;
      if (tag[1] === "/") {
        const name = tag.slice(2, -1).trim().toLowerCase();
        const at = stack.map((e) => e.tag).lastIndexOf(name);
        if (at > 0) {
          stack[at].close = tag;
          stack.length = at;
        }
        continue;
      }
      const name = (tag.match(/^<([a-zA-Z][\w:.-]*)/)?.[1] ?? "").toLowerCase();
      const cls = (tag.match(/\sclass="([^"]*)"/)?.[1] ?? "").split(/\s+/).filter(Boolean);
      const el: El = { t: "el", tag: name, open: tag.replace(/\s*\n\s*/g, " "), close: "", kids: [], cls };
      top().kids.push(el);
      if (tag.endsWith("/>") || VOID.has(name)) continue;
      if (RAW.has(name)) {
        const end = html.toLowerCase().indexOf(`</${name}`, i);
        const stop = end < 0 ? html.length : end;
        el.raw = html.slice(i, stop);
        const gt = html.indexOf(">", stop);
        el.close = end < 0 ? "" : html.slice(stop, gt + 1);
        i = end < 0 ? html.length : gt + 1;
        continue;
      }
      stack.push(el);
      continue;
    }
    const next = html.slice(i + 1).search(/<[a-zA-Z/!]/);
    const stop = next < 0 ? html.length : i + 1 + next;
    top().kids.push({ t: "text", v: html.slice(i, stop) });
    i = stop;
  }
  return root;
}

const isBlock = (n: Node | null) => !!n && n.t === "el" && BLOCK.has(n.tag) && !n.cls.some((c) => INLINE_CLASS.has(c));
/** Spaces between this element's children are never drawn. */
const noSpaces = (el: El) => NO_SPACE_TAGS.has(el.tag) || el.cls.some((c) => FLEX.has(c));
/** Its content is laid out in lines, so a space at the start or end of it isn't drawn. */
const blockBox = (el: El) => el.tag === "#root" || isBlock(el) || noSpaces(el);

interface Gap {
  space: boolean;
  blank: boolean;
}

/** The children without whitespace-only text, and what was between them (gaps[k] is before item k). */
function items(el: El): { list: Node[]; gaps: Gap[] } {
  const list: Node[] = [];
  const gaps: Gap[] = [{ space: false, blank: false }];
  const mark = (ws: string) => {
    const g = gaps[gaps.length - 1];
    g.space ||= ws.length > 0;
    g.blank ||= /\n[^\S\n]*\n/.test(ws);
  };
  for (const n of el.kids) {
    if (n.t !== "text") {
      list.push(n);
      gaps.push({ space: false, blank: false });
      continue;
    }
    const lead = n.v.match(/^\s*/)![0];
    const body = n.v.slice(lead.length).replace(/\s+$/, "");
    mark(lead);
    if (!body) continue;
    list.push({ t: "text", v: body.replace(/\s+/g, " ") });
    gaps.push({ space: false, blank: false });
    mark(n.v.slice(lead.length + body.length));
  }
  return { list, gaps };
}

/** Can a line break go in gap k without changing what's drawn? */
function canBreak(el: El, list: Node[], gaps: Gap[], k: number): boolean {
  if (noSpaces(el)) return true;
  const left = list[k - 1] ?? null;
  const right = list[k] ?? null;
  // Running text (a sentence with a link in it) stays on one line, to read like a sentence.
  if (left && right && !isBlock(left) && !isBlock(right) && list.some((n) => n.t === "text")) return false;
  if (gaps[k].space) return true;
  if (!blockBox(el)) return false;
  return !left || !right || isBlock(left) || isBlock(right);
}

function oneLine(n: Node): string {
  if (n.t !== "el") return n.v;
  if (n.raw !== undefined) return n.open + n.raw + n.close;
  const { list, gaps } = items(n);
  const edge = (k: number) => (gaps[k].space && !blockBox(n) ? " " : "");
  return n.open + edge(0) + list.map((c, i) => (i && gaps[i].space ? " " : "") + oneLine(c)).join("") + edge(list.length) + n.close;
}

/** The node as lines, each indented for `depth` (the first line too). */
function render(n: Node, depth: number): string[] {
  const pad = INDENT.repeat(depth);
  if (n.t !== "el" || n.raw !== undefined) return [pad + oneLine(n)];
  const { list, gaps } = items(n);
  const flat = oneLine(n);
  if (!list.length || (!list.some(isBlock) && pad.length + flat.length <= MAX)) return [pad + flat];
  const lines: string[] = [];
  let cur = pad + n.open;
  list.forEach((c, k) => {
    const sub = render(c, depth + 1);
    if (canBreak(n, list, gaps, k)) {
      lines.push(cur);
      if (gaps[k].blank && k > 0) lines.push("");
      lines.push(...sub.slice(0, -1));
      cur = sub[sub.length - 1];
      return;
    }
    const join = cur + (gaps[k].space ? " " : "") + sub[0].trimStart();
    if (sub.length === 1) cur = join;
    else {
      lines.push(join, ...sub.slice(1, -1));
      cur = sub[sub.length - 1];
    }
  });
  if (canBreak(n, list, gaps, list.length)) {
    lines.push(cur);
    cur = pad + n.close;
  } else cur += (gaps[list.length].space ? " " : "") + n.close;
  lines.push(cur);
  return lines;
}

export function formatHtml(html: string): string {
  const root = parse(html);
  const { list, gaps } = items(root);
  const out: string[] = [];
  let cur: string | null = null;
  list.forEach((c, k) => {
    const sub = render(c, 0);
    if (cur === null || canBreak(root, list, gaps, k)) {
      if (cur !== null) out.push(cur);
      if (gaps[k].blank && k > 0) out.push("");
      out.push(...sub.slice(0, -1));
      cur = sub[sub.length - 1];
      return;
    }
    const join: string = cur + (gaps[k].space ? " " : "") + sub[0];
    if (sub.length === 1) cur = join;
    else {
      out.push(join, ...sub.slice(1, -1));
      cur = sub[sub.length - 1];
    }
  });
  if (cur !== null) out.push(cur);
  return out.join("\n");
}
