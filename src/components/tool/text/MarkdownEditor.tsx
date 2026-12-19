"use client";

import { Bold, BookOpen, Check, ChevronDown, Code, Copy, Download, FileText, FolderOpen, Globe, Heading, Image as ImageIcon, Italic, Link as LinkIcon, List, ListChecks, ListOrdered, type LucideIcon, Minus, Quote, SquareCode, Strikethrough, Table } from "lucide-react";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Note } from "@/components/tool/creator/parts";
import { useFiles } from "@/components/tool/design/use-files";
import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { useCopy } from "@/components/ui-library/Code";
import { fileName } from "@/lib/docs/model";
import { downloadBlob } from "@/lib/image/process";
import { setTextFor } from "@/lib/store/handoff";
import { useHandoff } from "@/lib/store/use-handoff";
import { countWords, markdownHtml, markdownPage, markdownTitle } from "@/lib/text/markdown";
import { cn } from "@/lib/utils";

const KEY = "localtab:markdown";
const MAX_FILE = 5 * 1024 * 1024;

const START = `# Trail guide

A short guide for the **Saturday group**. Last checked in *May*.

## Before you go

- [x] Book the bus
- [ ] Bring two bottles of water
- [ ] Tell someone your route

> The kiosk at the mill opens at ten, so don't count on it for breakfast.

## The route

1. Start behind the car park.
2. Follow the river for 3 km.
3. Cross the old bridge and turn left.

| Part | Distance | Time |
| :--- | ---: | ---: |
| Mill to bridge | 3.0 km | 45 min |
| Bridge to hill | 1.8 km | 40 min |
| Back to the mill | 2.4 km | 35 min |

## Share your track

Save it as \`track.gpx\`, then check it:

\`\`\`js
const track = await open("track.gpx");
console.log(track.distance); // 7.2
\`\`\`

Read more at [the trail page](https://example.com/trail).
`;

type Tool = { icon: LucideIcon; name: string; keys?: string } & ({ kind: "wrap" | "line" | "put"; mark: string } | { kind: "link" | "picture" });
const TOOLS: (Tool | null)[] = [
  { icon: Heading, name: "Heading", kind: "line", mark: "## " },
  { icon: Bold, name: "Bold", keys: "Ctrl+B", kind: "wrap", mark: "**" },
  { icon: Italic, name: "Italic", keys: "Ctrl+I", kind: "wrap", mark: "*" },
  { icon: Strikethrough, name: "Crossed out", kind: "wrap", mark: "~~" },
  null,
  { icon: List, name: "List", kind: "line", mark: "- " },
  { icon: ListOrdered, name: "Numbered list", kind: "line", mark: "1. " },
  { icon: ListChecks, name: "To-do list", kind: "line", mark: "- [ ] " },
  { icon: Quote, name: "Quote", kind: "line", mark: "> " },
  null,
  { icon: LinkIcon, name: "Link", keys: "Ctrl+K", kind: "link" },
  { icon: ImageIcon, name: "Picture", kind: "picture" },
  { icon: Table, name: "Table", kind: "put", mark: "\n| Name | Amount |\n| :--- | ---: |\n| First | 10 |\n| Second | 20 |\n" },
  { icon: Code, name: "Code", kind: "wrap", mark: "`" },
  { icon: SquareCode, name: "Code block", kind: "put", mark: "\n```\ncode\n```\n" },
  { icon: Minus, name: "Line across", kind: "put", mark: "\n---\n" },
];
const byName = (name: string) => TOOLS.find((t) => t?.name === name)!;

/** Typing through insertText keeps the browser's own undo working. */
function type(a: HTMLTextAreaElement, text: string, from = a.selectionStart, to = a.selectionEnd) {
  a.focus();
  a.setSelectionRange(from, to);
  const ok = text ? document.execCommand("insertText", false, text) : document.execCommand("delete");
  if (ok) return;
  a.setRangeText(text, from, to, "end");
  a.dispatchEvent(new Event("input", { bubbles: true }));
}

function apply(a: HTMLTextAreaElement, tool: Tool) {
  const v = a.value;
  const from = a.selectionStart;
  const to = a.selectionEnd;
  const picked = v.slice(from, to);
  if (tool.kind === "wrap") {
    const m = tool.mark;
    // Already marked: take the marks away.
    if (v.slice(Math.max(0, from - m.length), from) === m && v.slice(to, to + m.length) === m) {
      type(a, picked, from - m.length, to + m.length);
      a.setSelectionRange(from - m.length, to - m.length);
      return;
    }
    const inside = picked || "text";
    type(a, m + inside + m);
    a.setSelectionRange(from + m.length, from + m.length + inside.length);
  } else if (tool.kind === "line") {
    const m = tool.mark;
    const start = v.lastIndexOf("\n", from - 1) + 1;
    const next = v.indexOf("\n", to);
    const end = next < 0 ? v.length : next;
    const lines = v.slice(start, end).split("\n");
    const has = (l: string) => (m === "1. " ? /^\d+\. /.test(l) : m === "- " ? /^- (?!\[[ xX]\] )/.test(l) : l.startsWith(m));
    const all = lines.every(has);
    const out = lines
      .map((l, i) => {
        const bare = l.replace(/^(#{1,6} |- \[[ xX]\] |- |\d+\. |> )/, "");
        return all ? bare : (m === "1. " ? `${i + 1}. ` : m) + bare;
      })
      .join("\n");
    type(a, out, start, end);
    if (lines.length > 1) a.setSelectionRange(start, start + out.length);
  } else if (tool.kind === "put") type(a, tool.mark);
  else {
    const open = tool.kind === "picture" ? "![" : "[";
    const words = picked || (tool.kind === "picture" ? "what it shows" : "link text");
    type(a, `${open}${words}](https://)`);
    const at = from + open.length + words.length + 2;
    a.setSelectionRange(at, at + 8);
  }
}

export function MarkdownEditor() {
  const router = useRouter();
  const [text, setText] = useState<string | null>(null);
  const [view, setView] = useState<"write" | "both" | "read">("both");
  const [menu, setMenu] = useState<{ kind: "save" | "copy"; at: Element } | null>(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [kept, setKept] = useState(true);
  const { copied, copy } = useCopy();
  const box = useRef<HTMLTextAreaElement>(null);
  const read = useRef<HTMLDivElement>(null);
  /** The side being scrolled by hand; the other one follows. */
  const lead = useRef<{ on: "write" | "read"; until: number } | null>(null);
  const handed = useRef(false);

  useEffect(() => {
    if (handed.current) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      setKept(false);
    }
    setText((t) => t ?? saved ?? START);
  }, []);

  useEffect(() => {
    if (text === null) return;
    const t = setTimeout(() => {
      try {
        // The example isn't worth keeping.
        if (text === START) localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, text);
        setKept(true);
      } catch {
        setKept(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [text]);

  const openText = useCallback(async ([f]: File[]) => {
    handed.current = true;
    setError("");
    if (f.size > MAX_FILE) {
      setText((t) => t ?? START);
      return setError(`${f.name} is too big. The limit is 5 MB.`);
    }
    const { decodeText } = await import("@/lib/data/csv");
    const t = decodeText(await f.arrayBuffer()).text.replace(/\r\n?/g, "\n");
    if (t.includes("\u0000")) {
      setText((x) => x ?? START);
      return setError(`${f.name} isn't a text file.`);
    }
    setText(t);
    setMsg(`Opened ${f.name}.`);
  }, []);
  const { open, input } = useFiles({ accept: ".md,.markdown,.txt,text/markdown,text/plain", onFiles: openText });
  useHandoff(openText);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(""), 5000);
    return () => clearTimeout(t);
  }, [msg]);

  const shown = useDeferredValue(text ?? "");
  const html = useMemo(() => markdownHtml(shown, { newTab: true }), [shown]);
  const words = useMemo(() => countWords(shown), [shown]);

  if (text === null) return <div className="h-[640px] animate-pulse rounded-2xl border border-border bg-card" />;

  const follow = (on: "write" | "read") => {
    const now = performance.now();
    if (lead.current && lead.current.on !== on && now < lead.current.until) return;
    lead.current = { on, until: now + 120 };
    const [x, y] = on === "write" ? [box.current, read.current] : [read.current, box.current];
    if (x && y) y.scrollTop = (x.scrollTop / Math.max(1, x.scrollHeight - x.clientHeight)) * (y.scrollHeight - y.clientHeight);
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const a = e.currentTarget;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
      const name = { b: "Bold", i: "Italic", k: "Link" }[e.key.toLowerCase()];
      if (!name) return;
      e.preventDefault();
      // Ctrl+K also opens the site's search.
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      return apply(a, byName(name));
    }
    // Enter carries a list on, and ends it on an empty item.
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || a.selectionStart !== a.selectionEnd) return;
    const start = a.value.lastIndexOf("\n", a.selectionStart - 1) + 1;
    const m = /^(\s*)(- \[[ xX]\] |[-*+] |(\d+)([.)]) |> )(.*)$/.exec(a.value.slice(start, a.selectionStart));
    if (!m) return;
    e.preventDefault();
    if (!m[5].trim()) type(a, "", start, a.selectionStart);
    else type(a, `\n${m[1]}${m[3] ? `${Number(m[3]) + 1}${m[4]} ` : m[2].replace(/\[[xX]\]/, "[ ]")}`);
  };

  const name = fileName(markdownTitle(text));
  const pick = (value: string) => {
    if (value === "save-md") downloadBlob(new Blob([text], { type: "text/markdown;charset=utf-8" }), `${name}.md`);
    else if (value === "save-html") downloadBlob(new Blob([markdownPage(text)], { type: "text/html;charset=utf-8" }), `${name}.html`);
    else void copy("menu", value === "copy-md" ? text : markdownHtml(text));
    setMenu(null);
  };

  return (
    <div className="flex flex-col gap-5">
      {input}
      <section aria-label="Editor" className="motion-enter flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={open}>
              <FolderOpen /> Open
            </Button>
            <Button aria-haspopup="menu" aria-expanded={menu?.kind === "save"} disabled={!text.trim()} onClick={(e) => setMenu(menu ? null : { kind: "save", at: e.currentTarget })}>
              <Download /> Save <ChevronDown />
            </Button>
            <Button variant="outline" aria-haspopup="menu" aria-expanded={menu?.kind === "copy"} disabled={!text.trim()} onClick={(e) => setMenu(menu ? null : { kind: "copy", at: e.currentTarget })}>
              {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"} <ChevronDown />
            </Button>
          </div>
          <Segmented
            label="Show"
            className="w-auto min-w-56"
            value={view}
            onChange={setView}
            options={[
              { value: "write", label: "Write" },
              { value: "both", label: "Both" },
              { value: "read", label: "Read" },
            ]}
          />
        </div>
        {error && (
          <div role="alert">
            <Note tone="warn">{error}</Note>
          </div>
        )}
        {view !== "read" && (
          <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-y border-border py-1.5">
            {TOOLS.map((t, i) =>
              t ? (
                <button
                  key={t.name}
                  type="button"
                  aria-label={t.name}
                  title={t.keys ? `${t.name} (${t.keys})` : t.name}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => box.current && apply(box.current, t)}
                  className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <t.icon className="size-[17px]" aria-hidden="true" />
                </button>
              ) : (
                <span key={i} aria-hidden="true" className="mx-1.5 h-5 w-px bg-border" />
              ),
            )}
          </div>
        )}
        <div className={cn("grid gap-4", view === "both" && "md:grid-cols-2")}>
          {view !== "read" && (
            <textarea
              ref={box}
              aria-label="Markdown"
              spellCheck={false}
              value={text}
              placeholder="# Start with a heading"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKey}
              onScroll={() => follow("write")}
              className={cn("w-full resize-none rounded-xl border border-border bg-background p-4 font-mono text-[14px] leading-[1.7] outline-none focus-visible:border-ring", view === "both" ? "h-[420px] md:h-[620px]" : "h-[620px]")}
            />
          )}
          {view !== "write" && (
            <div
              ref={read}
              tabIndex={0}
              role="region"
              aria-label="How it looks"
              onScroll={() => view === "both" && follow("read")}
              onClick={(e) => {
                // Links inside the text's own site would leave this page for an address that isn't there.
                const a = (e.target as Element).closest("a");
                if (a && !a.target) e.preventDefault();
              }}
              className={cn("md-view overflow-auto rounded-xl border border-border p-5", view === "both" ? "h-[420px] md:h-[620px]" : "min-h-[620px] sm:px-10 sm:py-8")}
            >
              {html ? <div className="mx-auto max-w-[720px]" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="text-sm text-muted-foreground">Start typing and it shows here.</p>}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-[13px] text-muted-foreground">
          <span className="tabular-nums">
            {words.toLocaleString("en")} {words === 1 ? "word" : "words"}, about {Math.max(1, Math.round(words / 220))} min to read
          </span>
          <span className="flex items-center gap-3">
            <span role="status">{msg || (kept ? "Kept in this browser until you clear it." : "This browser isn't keeping your text. Save it before you leave.")}</span>
            {text && (
              <button
                type="button"
                className="font-medium text-foreground underline underline-offset-4"
                onClick={() => {
                  if (view === "read") setView("both");
                  // Through the box, so Ctrl+Z brings it back.
                  if (box.current) type(box.current, "", 0, text.length);
                  else setText("");
                }}
              >
                Clear
              </button>
            )}
          </span>
        </div>
      </section>
      <section aria-label="Docs builder" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5">
        <div>
          <h2 className="font-semibold">Need pages, a contents list or a PDF?</h2>
          <p className="text-sm text-muted-foreground">Send this text to the Docs builder and carry on there. Pictures go over as links.</p>
        </div>
        <Button
          variant="outline"
          disabled={!text.trim()}
          onClick={() => {
            setTextFor("docs-builder", text);
            router.push("/docs-builder");
          }}
        >
          <BookOpen /> Open in Docs builder
        </Button>
      </section>
      {menu && (
        <ActionMenu
          anchor={menu.at}
          label={menu.kind === "save" ? "Save as" : "Copy as"}
          width={240}
          entries={
            menu.kind === "save"
              ? [
                  { value: "save-md", label: "Markdown file (.md)", icon: <FileText /> },
                  { value: "save-html", label: "Web page (.html)", icon: <Globe /> },
                ]
              : [
                  { value: "copy-md", label: "Copy Markdown", icon: <FileText /> },
                  { value: "copy-html", label: "Copy HTML", icon: <Code /> },
                ]
          }
          onPick={pick}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}
