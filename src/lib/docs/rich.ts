/**
 * Text in the editor: runs (the saved form) to safe HTML, and what's in a contenteditable back to runs.
 * Only bold, italic, code and web or email links survive; everything else is read as plain text.
 */
import { type Inline, type Run, safeHref, tidyInline } from "./model";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function runsToHtml(r: Inline): string {
  return r
    .map((x) => {
      let h = esc(x.text).replace(/\n/g, "<br>");
      if (x.code) h = `<code>${h}</code>`;
      if (x.i) h = `<i>${h}</i>`;
      if (x.b) h = `<b>${h}</b>`;
      if (x.href) h = `<a href="${esc(x.href)}">${h}</a>`;
      return h;
    })
    .join("");
}

type Fmt = Omit<Run, "text">;
const BLOCKS = new Set(["DIV", "P", "LI", "H1", "H2", "H3", "H4", "BLOCKQUOTE", "PRE", "TR"]);

/** What's typed in an element, as runs. Block elements and <br> become line breaks. */
export function domToRuns(root: Node): Inline {
  const out: Run[] = [];
  const push = (text: string, f: Fmt) => text && out.push({ text, ...f });
  const walk = (n: Node, f: Fmt) => {
    if (n.nodeType === 3) return push((n.nodeValue ?? "").replace(/\u00A0/g, " "), f);
    if (n.nodeType !== 1) return;
    const e = n as HTMLElement;
    const tag = e.tagName;
    if (tag === "BR") return push("\n", f);
    if (tag === "STYLE" || tag === "SCRIPT") return;
    const g: Fmt = { ...f };
    if (tag === "B" || tag === "STRONG" || Number(e.style?.fontWeight) >= 600 || e.style?.fontWeight === "bold") g.b = true;
    if (tag === "I" || tag === "EM" || e.style?.fontStyle === "italic") g.i = true;
    if (tag === "CODE") g.code = true;
    if (tag === "A") {
      const h = safeHref(e.getAttribute("href") ?? "");
      if (h) g.href = h;
    }
    if (BLOCKS.has(tag) && out.length && !out[out.length - 1].text.endsWith("\n")) push("\n", f);
    e.childNodes.forEach((c) => walk(c, g));
  };
  root.childNodes.forEach((c) => walk(c, {}));
  // A lone trailing line break is how browsers keep an empty line open; it isn't text.
  const last = out[out.length - 1];
  if (last && last.text.endsWith("\n")) last.text = last.text.slice(0, -1);
  return tidyInline(out.filter((x) => x.text));
}

/** The caret's offset in characters from the start of an element, or null when it isn't inside. */
export function caretOffset(el: HTMLElement): number | null {
  const s = getSelection();
  if (!s || !s.rangeCount) return null;
  const r = s.getRangeAt(0);
  if (!el.contains(r.startContainer)) return null;
  const x = document.createRange();
  x.selectNodeContents(el);
  x.setEnd(r.startContainer, r.startOffset);
  return x.toString().length;
}

/** Puts the caret in an element: at the start, the end, or after so many characters. */
export function placeCaret(el: HTMLElement, at: "start" | "end" | number) {
  el.focus({ preventScroll: true });
  const s = getSelection();
  if (!s) return;
  const r = document.createRange();
  if (typeof at === "number") {
    let left = at;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode() as Text | null; t; t = w.nextNode() as Text | null) {
      if (t.length >= left) {
        r.setStart(t, left);
        r.collapse(true);
        s.removeAllRanges();
        s.addRange(r);
        return;
      }
      left -= t.length;
    }
  }
  r.selectNodeContents(el);
  r.collapse(at === "start");
  s.removeAllRanges();
  s.addRange(r);
}

/** Whether the caret is at the very start (or end) of an element, with nothing selected. */
export function caretAtEdge(el: HTMLElement, end: boolean): boolean {
  const s = getSelection();
  if (!s || !s.rangeCount || !s.isCollapsed) return false;
  const r = s.getRangeAt(0);
  if (!el.contains(r.startContainer)) return false;
  const x = document.createRange();
  x.selectNodeContents(el);
  if (end) x.setStart(r.endContainer, r.endOffset);
  else x.setEnd(r.startContainer, r.startOffset);
  return x.toString().length === 0;
}

/** Splits an element at the caret: the runs before and after it. */
export function splitAtCaret(el: HTMLElement): [Inline, Inline] | null {
  const s = getSelection();
  if (!s || !s.rangeCount) return null;
  const r = s.getRangeAt(0);
  if (!el.contains(r.startContainer)) return null;
  r.deleteContents();
  const before = document.createRange();
  before.selectNodeContents(el);
  before.setEnd(r.startContainer, r.startOffset);
  const after = document.createRange();
  after.selectNodeContents(el);
  after.setStart(r.startContainer, r.startOffset);
  const a = document.createElement("div");
  a.appendChild(before.cloneContents());
  const b = document.createElement("div");
  b.appendChild(after.cloneContents());
  return [domToRuns(a), domToRuns(b)];
}

/** Wraps the selection in <code>, or takes code off when it's all code already. */
export function toggleCode(el: HTMLElement) {
  const s = getSelection();
  if (!s || !s.rangeCount || s.isCollapsed) return;
  const r = s.getRangeAt(0);
  if (!el.contains(r.commonAncestorContainer)) return;
  const inCode = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest("code");
  const c = inCode(r.startContainer);
  if (c && c === inCode(r.endContainer)) {
    c.replaceWith(...Array.from(c.childNodes));
    return;
  }
  const frag = r.extractContents();
  frag.querySelectorAll("code").forEach((x) => x.replaceWith(...Array.from(x.childNodes)));
  const code = document.createElement("code");
  code.appendChild(frag);
  r.insertNode(code);
  s.removeAllRanges();
  const after = document.createRange();
  after.selectNodeContents(code);
  s.addRange(after);
}
