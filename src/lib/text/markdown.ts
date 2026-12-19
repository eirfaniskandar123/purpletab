import MarkdownIt, { type Token } from "markdown-it";
import { type Block, DEFAULT_SETTINGS, type Doc, type Inline, type Page, plain, tidyInline, uid } from "@/lib/docs/model";

/**
 * Markdown to HTML, and to a Docs builder document. HTML typed in the text is shown as text, never run, and links can't
 * use javascript: or other unsafe addresses (markdown-it checks them).
 */
const TASK = /^\[([ xX])\][ \t]+/;

const md = new MarkdownIt({ html: false, linkify: true, breaks: false });
// "example.com" and file names like "readme.md" stay text. Only whole addresses become links.
md.linkify.set({ fuzzyLink: false, fuzzyEmail: false, fuzzyIP: false });

/** "- [ ] milk" becomes a tick box. */
md.core.ruler.after("inline", "task-list", (state) => {
  const t = state.tokens;
  for (let i = 2; i < t.length; i++) {
    if (t[i].type !== "inline" || t[i - 1].type !== "paragraph_open" || t[i - 2].type !== "list_item_open") continue;
    const first = t[i].children?.[0];
    const m = first?.type === "text" ? TASK.exec(first.content) : null;
    if (!first || !m) continue;
    first.content = first.content.slice(m[0].length);
    const box = new state.Token("task_box", "input", 0);
    box.meta = { done: m[1] !== " " };
    t[i].children!.unshift(box);
    t[i - 2].attrJoin("class", "task");
  }
});
md.renderer.rules.task_box = (tokens, i) => `<input type="checkbox" disabled${tokens[i].meta?.done ? " checked" : ""}> `;

// Pictures come from their own site, without telling it which page asked.
const image = md.renderer.rules.image!;
md.renderer.rules.image = (tokens, i, options, env, self) => {
  tokens[i].attrSet("loading", "lazy");
  tokens[i].attrSet("referrerpolicy", "no-referrer");
  return image(tokens, i, options, env, self);
};
md.renderer.rules.link_open = (tokens, i, options, env, self) => {
  if ((env as { newTab?: boolean })?.newTab && /^(https?:|mailto:)/i.test(String(tokens[i].attrGet("href") ?? ""))) {
    tokens[i].attrSet("target", "_blank");
    tokens[i].attrSet("rel", "noopener noreferrer");
  }
  return self.renderToken(tokens, i, options);
};

/** Safe HTML. With `newTab`, links open in a new tab (for the preview). */
export const markdownHtml = (text: string, opts: { newTab?: boolean } = {}): string => md.render(text, { ...opts });

/** The first heading, for the file's name and title. */
export function markdownTitle(text: string): string {
  const tokens = md.parse(text, {});
  const at = tokens.findIndex((t) => t.type === "heading_open");
  return at < 0 ? "" : plain(runs(tokens[at + 1].children ?? [])).replace(/\s+/g, " ").trim();
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A whole web page with a quiet look of its own. */
export function markdownPage(text: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(markdownTitle(text) || "Document")}</title>
<style>
body { max-width: 720px; margin: 40px auto; padding: 0 20px; font: 17px/1.65 system-ui, sans-serif; color: #1a1d23; background: #fff; }
h1, h2, h3, h4 { line-height: 1.2; margin: 1.6em 0 0.5em; }
h1 { font-size: 2.1em; margin-top: 0; }
a { color: #0b5cad; }
img { max-width: 100%; height: auto; }
pre { background: #f4f5f7; padding: 16px; border-radius: 8px; overflow: auto; }
code { font: 0.9em ui-monospace, Consolas, monospace; background: #f4f5f7; padding: 0.15em 0.35em; border-radius: 4px; }
pre code { padding: 0; background: none; }
blockquote { margin: 1.2em 0; padding: 0.1em 1.2em; border-left: 4px solid #d5d9df; color: #4b5260; }
table { border-collapse: collapse; display: block; overflow-x: auto; }
th, td { border: 1px solid #d5d9df; padding: 8px 12px; text-align: left; }
th { background: #f4f5f7; }
hr { border: 0; border-top: 1px solid #d5d9df; margin: 2em 0; }
li.task { list-style: none; margin-left: -1.4em; }
</style>
</head>
<body>
${markdownHtml(text).trim()}
</body>
</html>
`;
}

export function countWords(text: string): number {
  return (text.replace(/```[\s\S]*?(```|$)/g, " ").match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;
}

/* ---------- to a Docs builder document ---------- */

function runs(children: Token[]): Inline {
  const out: Inline = [];
  let b = 0;
  let i = 0;
  let href: string | undefined;
  const add = (text: string, code = false) => out.push({ text, ...(b > 0 && { b: true }), ...(i > 0 && { i: true }), ...(code && { code: true }), ...(href && { href }) });
  for (const t of children) {
    if (t.type === "strong_open") b++;
    else if (t.type === "strong_close") b--;
    else if (t.type === "em_open") i++;
    else if (t.type === "em_close") i--;
    else if (t.type === "link_open") href = String(t.attrGet("href") ?? "") || undefined;
    else if (t.type === "link_close") href = undefined;
    else if (t.type === "softbreak") add(" ");
    else if (t.type === "hardbreak") add("\n");
    else if (t.type === "code_inline") add(t.content, true);
    else if (t.type === "task_box") add(t.meta?.done ? "[x] " : "[ ] ");
    else if (t.type === "image") {
      const own = href;
      href ??= String(t.attrGet("src") ?? "") || undefined;
      add(t.content || "Picture");
      href = own;
    } else if (t.content) add(t.content);
  }
  return tidyInline(out);
}

/** The first big heading names the document. Each big heading starts a page; the smaller ones stay inside it. */
export function markdownToDoc(text: string): Doc {
  const tokens = md.parse(text, {});
  const pages: Page[] = [];
  const now = Date.now();
  const page = (): Page => {
    if (!pages.length) pages.push({ id: uid(), title: "", blocks: [] });
    return pages[pages.length - 1];
  };
  const put = (b: Block) => page().blocks.push(b);

  for (let n = 0; n < tokens.length; n++) {
    const t = tokens[n];
    if (t.type === "heading_open") {
      const words = runs(tokens[n + 1].children ?? []);
      if (t.tag === "h1") pages.push({ id: uid(), title: plain(words).replace(/\s+/g, " "), blocks: [] });
      else put({ id: uid(), t: t.tag === "h2" ? "h2" : "h3", text: words });
      n += 2;
    } else if (t.type === "paragraph_open") {
      put({ id: uid(), t: "p", text: runs(tokens[n + 1].children ?? []) });
      n += 2;
    } else if (t.type === "fence" || t.type === "code_block") put({ id: uid(), t: "code", code: t.content.replace(/\n$/, "") });
    else if (t.type === "hr") put({ id: uid(), t: "hr" });
    else if (t.type === "blockquote_open") {
      // Everything in the quote, one line per paragraph.
      const words: Inline = [];
      for (let depth = 1; depth; ) {
        const q = tokens[++n];
        if (q.type === "blockquote_open") depth++;
        else if (q.type === "blockquote_close") depth--;
        else if (q.type === "inline" || q.type === "fence" || q.type === "code_block") {
          if (words.length) words.push({ text: "\n" });
          words.push(...(q.type === "inline" ? runs(q.children ?? []) : [{ text: q.content.trim(), code: true }]));
        }
      }
      put({ id: uid(), t: "note", kind: "note", text: tidyInline(words) });
    } else if (t.type === "bullet_list_open" || t.type === "ordered_list_open") {
      // Lists inside a list join it. Code inside a list becomes a block of its own, and the list carries on after it.
      const kind = t.type === "bullet_list_open" ? "ul" : "ol";
      let items: Inline[] = [];
      const end = () => {
        if (items.length) put({ id: uid(), t: kind, items });
        items = [];
      };
      let fresh = true;
      for (let depth = 1; depth; ) {
        const q = tokens[++n];
        if (/_list_open$/.test(q.type)) depth++;
        else if (/_list_close$/.test(q.type)) depth--;
        else if (q.type === "list_item_open") fresh = true;
        else if (q.type === "inline") {
          const words = runs(q.children ?? []);
          if (fresh || !items.length) items.push(words);
          else items[items.length - 1] = tidyInline([...items[items.length - 1], { text: "\n" }, ...words]);
          fresh = false;
        } else if (q.type === "fence" || q.type === "code_block") {
          end();
          put({ id: uid(), t: "code", code: q.content.replace(/\n$/, "") });
        }
      }
      end();
    } else if (t.type === "table_open") {
      const rows: Inline[][] = [];
      for (; tokens[n].type !== "table_close"; n++) {
        if (tokens[n].type === "tr_open") rows.push([]);
        else if (tokens[n].type === "inline") rows[rows.length - 1].push(runs(tokens[n].children ?? []));
      }
      put({ id: uid(), t: "table", head: true, rows });
    }
  }
  for (const p of pages) if (!p.blocks.length) p.blocks.push({ id: uid(), t: "p", text: [] });
  if (!pages.length) page().blocks.push({ id: uid(), t: "p", text: [] });
  const title = pages.find((p) => p.title)?.title ?? "";
  if (!pages[0].title) pages[0].title = pages.length > 1 ? "Introduction" : title;
  return { id: uid(), title, created: now, edited: now, settings: { ...DEFAULT_SETTINGS }, pages };
}
