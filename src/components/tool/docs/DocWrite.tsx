"use client";

/**
 * The Write view: one page of the document, block by block. Each text block is its own contenteditable,
 * filled once from the saved runs and read back on every input, so React never fights the caret.
 * Structural changes (Enter, Backspace, turning a block into another) bump `rev`, which fills the
 * blocks again from the model and puts the caret where it should be.
 */
import {
  ArrowDown,
  ArrowUp,
  ChartColumn,
  Code2,
  Copy,
  GripVertical,
  Heading2,
  Heading3,
  ImageIcon,
  Info,
  Lightbulb,
  List,
  ListOrdered,
  Minus,
  Pencil,
  Pilcrow,
  Plus,
  Table2,
  Trash2,
  TriangleAlert,
  Workflow,
} from "lucide-react";
import { createPortal } from "react-dom";
import { createElement, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActionMenu, type MenuEntry } from "@/components/ui/action-menu";
import { numbersOf } from "@/lib/annot/annot";
import { canvasMeasure, drawFlow, type Measure as FlowMeasure, parseFlow, roughMeasure } from "@/lib/flow/flow";
import { drawDocChart, figure } from "@/lib/docs/figures";
import { BLOCK_NAMES, type Block, type BlockType, copyBlock, type Doc, freshBlock, type Inline, isText, numbering, plain, txt, uid } from "@/lib/docs/model";

import { caretAtEdge, domToRuns, placeCaret, runsToHtml, splitAtCaret, toggleCode } from "@/lib/docs/rich";
import { cn } from "@/lib/utils";

export type Focus = { id: string; at: "start" | "end" | number };

export interface WriteApi {
  doc: Doc;
  pi: number;
  cur: string | null;
  rev: number;
  setCur: (id: string | null) => void;
  /** A change from typing: the editable already shows it. */
  typed: (fn: (d: Doc) => Doc) => void;
  /** A change to the page's blocks that the editables must show: they are filled again. */
  restructure: (fn: (blocks: Block[]) => Block[], focus?: Focus | null) => void;
  setPageTitle: (t: string) => void;
  openFigure: (id: string) => void;
  /** Adds screenshots: into an empty screenshot block, or as new blocks after `after`. */
  addPictures: (files: File[], o: { into?: string; after?: string | null }) => void;
  focusRef: React.RefObject<Focus | null>;
  say: (text: string, undo?: () => void) => void;
}

const ICONS: Record<BlockType, ReactNode> = {
  p: <Pilcrow />,
  h2: <Heading2 />,
  h3: <Heading3 />,
  ul: <List />,
  ol: <ListOrdered />,
  note: <Info />,
  code: <Code2 />,
  hr: <Minus />,
  table: <Table2 />,
  shot: <ImageIcon />,
  flow: <Workflow />,
  chart: <ChartColumn />,
};
export const blockIcon = (t: BlockType) => ICONS[t];

export const INSERT: MenuEntry[] = [
  { heading: "Text" },
  { value: "p", label: "Text", icon: ICONS.p, hint: "Plain words" },
  { value: "h2", label: "Heading", icon: ICONS.h2, hint: "Shows in the contents" },
  { value: "h3", label: "Subheading", icon: ICONS.h3 },
  { value: "ul", label: "Bulleted list", icon: ICONS.ul },
  { value: "ol", label: "Numbered list", icon: ICONS.ol },
  { value: "note", label: "Note", icon: ICONS.note, hint: "A box that stands out" },
  { value: "code", label: "Code", icon: ICONS.code },
  { heading: "Pictures" },
  { value: "shot", label: "Screenshot", icon: ICONS.shot, hint: "Paste one, then number the problems" },
  { value: "flow", label: "Flowchart", icon: ICONS.flow, hint: "Write the steps as text" },
  { value: "chart", label: "Chart", icon: ICONS.chart, hint: "From numbers you paste" },
  { heading: "Other" },
  { value: "table", label: "Table", icon: ICONS.table },
  { value: "hr", label: "Divider", icon: ICONS.hr },
];

const MD: Record<string, BlockType> = { "# ": "h2", "## ": "h3", "- ": "ul", "* ": "ul", "1. ": "ol", "> ": "note", "```": "code" };
const NOTE_ICON = { note: <Info />, tip: <Lightbulb />, warn: <TriangleAlert /> };
const NOTE_LOOK = {
  note: "border-l-[#2f6fdf] bg-[#2f6fdf]/[0.07] [&>span]:text-[#2f6fdf]",
  tip: "border-l-[#13a26b] bg-[#13a26b]/[0.08] [&>span]:text-[#13a26b]",
  warn: "border-l-[#d97706] bg-[#d97706]/[0.09] [&>span]:text-[#d97706]",
};
const PH = "empty:before:pointer-events-none empty:before:text-muted-foreground/70 empty:before:content-[attr(data-ph)]";

let flowMeasure: FlowMeasure | null = null;
const fm: FlowMeasure = (t, px, f) => {
  if (typeof document === "undefined") return roughMeasure(t, px, f);
  flowMeasure ??= canvasMeasure();
  return flowMeasure(t, px, f);
};

/** A contenteditable filled once from HTML when it mounts. */
function Editable({ tag, html, plainText, ph, className, id, rich, ...rest }: { tag: string; html: string; plainText?: boolean; ph?: string; className?: string; id: string; rich?: boolean } & React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.innerHTML = html;
    // Filled only when it mounts; a new `rev` mounts a new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createElement(tag, {
    ref,
    contentEditable: plainText ? "plaintext-only" : "true",
    suppressContentEditableWarning: true,
    spellCheck: !plainText,
    "data-edit": id,
    "data-rich": rich ? "" : undefined,
    "data-ph": ph,
    className: cn("outline-none", ph && PH, className),
    ...rest,
  });
}

const para = (text: Inline = []): Block => ({ id: uid(), t: "p", text });

const emptyFix = (el: HTMLElement) => {
  if (!el.textContent && el.innerHTML === "<br>") el.innerHTML = "";
};

export function DocWrite({ api }: { api: WriteApi }) {
  const { doc, pi, cur, rev } = api;
  const page = doc.pages[pi];
  const N = useMemo(() => numbering(doc), [doc]);
  const nums = doc.settings.numbers;
  const root = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ kind: "insert" | "block" | "slash"; id: string; anchor: Element | DOMRect; filter?: string } | null>(null);

  // Put the caret where a structural change asked.
  useLayoutEffect(() => {
    const f = api.focusRef.current;
    if (!f) return;
    api.focusRef.current = null;
    const el = root.current?.querySelector<HTMLElement>(`[data-edit="${f.id}"]`);
    if (!el) return;
    const target = el.tagName === "UL" || el.tagName === "OL" ? ((f.at === "start" ? el.firstElementChild : el.lastElementChild) as HTMLElement | null) ?? el : el;
    placeCaret(target, f.at);
    target.scrollIntoView({ block: "nearest" });
  });

  const blocks = page.blocks;
  const idx = (id: string) => blocks.findIndex((b) => b.id === id);
  const setText = (id: string, text: Inline) =>
    api.typed((d) => ({ ...d, pages: d.pages.map((p, k) => (k !== pi ? p : { ...p, blocks: p.blocks.map((b) => (b.id === id && isText(b) ? { ...b, text } : b)) })) }));
  const setBlock = (id: string, fn: (b: Block) => Block) => api.typed((d) => ({ ...d, pages: d.pages.map((p, k) => (k !== pi ? p : { ...p, blocks: p.blocks.map((b) => (b.id === id ? fn(b) : b)) })) }));

  /** Turns a block into another kind, keeping its words where that makes sense. */
  const turnInto = (id: string, t: BlockType, keep: Inline = []) => {
    const nb = freshBlock(t);
    if (isText(nb)) nb.text = keep;
    if ((nb.t === "ul" || nb.t === "ol") && keep.length) nb.items = [keep];
    if (nb.t === "code" && keep.length) nb.code = plain(keep);
    const extra = t === "hr" ? [freshBlock("p")] : [];
    api.restructure((bl) => bl.flatMap((b) => (b.id === id ? [nb, ...extra] : [b])), t === "hr" ? { id: extra[0].id, at: "start" } : isText(nb) || nb.t === "ul" || nb.t === "ol" || nb.t === "code" ? { id: nb.id, at: "end" } : null);
    if (t === "table") api.focusRef.current = { id: `${nb.id}:0:0`, at: "end" };
    api.setCur(nb.id);
    if (t === "flow") setTimeout(() => api.openFigure(nb.id), 0);
    if (t === "shot") api.say("Paste a screenshot with Ctrl+V, drop one on the box, or choose a file.");
    if (t === "chart") setTimeout(() => document.querySelector<HTMLTextAreaElement>("#doc-chart-csv")?.focus(), 50);
  };

  const insertAfter = (id: string | null, t: BlockType) => {
    const nb = freshBlock(t);
    api.restructure((bl) => {
      const i = id ? bl.findIndex((b) => b.id === id) : bl.length - 1;
      return [...bl.slice(0, i + 1), nb, ...bl.slice(i + 1)];
    }, isText(nb) || nb.t === "ul" || nb.t === "ol" || nb.t === "code" ? { id: nb.id, at: "end" } : null);
    if (t === "table") api.focusRef.current = { id: `${nb.id}:0:0`, at: "end" };
    api.setCur(nb.id);
    if (t === "flow") setTimeout(() => api.openFigure(nb.id), 0);
    if (t === "shot") api.say("Paste a screenshot with Ctrl+V, drop one on the box, or choose a file.");
    if (t === "chart") setTimeout(() => document.querySelector<HTMLTextAreaElement>("#doc-chart-csv")?.focus(), 50);
  };

  const blockMenu = (b: Block): MenuEntry[] => {
    const i = idx(b.id);
    const out: MenuEntry[] = [
      { value: "up", label: "Move up", icon: <ArrowUp />, disabled: i === 0 },
      { value: "down", label: "Move down", icon: <ArrowDown />, disabled: i === blocks.length - 1 },
      { value: "dup", label: "Duplicate", icon: <Copy /> },
    ];
    if (b.t === "shot" || b.t === "flow") out.push({ value: "edit", label: b.t === "shot" ? "Edit marks and notes" : "Edit flowchart", icon: <Pencil />, disabled: b.t === "shot" && !b.pic });
    if (isText(b)) {
      out.push({ heading: "Turn into" });
      for (const t of ["p", "h2", "h3", "note"] as const) if (t !== b.t) out.push({ value: `to:${t}`, label: BLOCK_NAMES[t], icon: ICONS[t] });
    }
    out.push({ heading: " " }, { value: "del", label: "Delete", icon: <Trash2 />, danger: true });
    return out;
  };

  const onBlockMenu = (b: Block, v: string) => {
    const i = idx(b.id);
    if (v === "up" || v === "down") {
      const j = v === "up" ? i - 1 : i + 1;
      api.restructure((bl) => {
        const c = [...bl];
        [c[i], c[j]] = [c[j], c[i]];
        return c;
      });
    } else if (v === "dup") {
      const c = copyBlock(b);
      api.restructure((bl) => [...bl.slice(0, i + 1), c, ...bl.slice(i + 1)]);
      api.setCur(c.id);
    } else if (v === "edit") api.openFigure(b.id);
    else if (v.startsWith("to:") && isText(b)) turnInto(b.id, v.slice(3) as BlockType, b.text);
    else if (v === "del") {
      const before = blocks;
      api.restructure((bl) => {
        const rest = bl.filter((x) => x.id !== b.id);
        return rest.length ? rest : [freshBlock("p")];
      });
      api.setCur(null);
      api.say(`${BLOCK_NAMES[b.t]} deleted.`, () => api.restructure(() => before));
    }
  };

  /* ---------- keys ---------- */

  const textKeys = (b: Extract<Block, { text: Inline }>, e: React.KeyboardEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const i = idx(b.id);
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const parts = splitAtCaret(el);
      if (!parts) return;
      const [a, rest] = parts;
      const nb = para(rest);
      // Enter at the start of a block with words pushes it down, keeping its kind.
      if (!plain(a) && plain(rest) && b.t === "p") {
        api.restructure((bl) => [...bl.slice(0, i), para(), { ...b, text: rest }, ...bl.slice(i + 1)], { id: b.id, at: "start" });
        return;
      }
      api.restructure((bl) => [...bl.slice(0, i), { ...b, text: a }, nb, ...bl.slice(i + 1)], { id: nb.id, at: "start" });
      api.setCur(nb.id);
      return;
    }
    if (e.key === "Backspace" && caretAtEdge(el, false)) {
      const text = domToRuns(el);
      const prev = blocks[i - 1];
      if (b.t !== "p") {
        e.preventDefault();
        api.restructure((bl) => bl.map((x) => (x.id === b.id ? { id: b.id, t: "p", text } : x)), { id: b.id, at: "start" });
        return;
      }
      if (prev && isText(prev)) {
        e.preventDefault();
        const at = plain(prev.text).length;
        api.restructure((bl) => bl.flatMap((x) => (x.id === prev.id ? [{ ...prev, text: [...prev.text, ...text] }] : x.id === b.id ? [] : [x])), { id: prev.id, at });
        api.setCur(prev.id);
        return;
      }
      if (!plain(text)) {
        e.preventDefault();
        if (!prev) return api.restructure((bl) => bl, { id: "title", at: "end" });
        if (prev.t === "ul" || prev.t === "ol" || prev.t === "code") {
          api.restructure((bl) => bl.filter((x) => x.id !== b.id), { id: prev.id, at: "end" });
          api.setCur(prev.id);
        } else {
          api.restructure((bl) => bl.filter((x) => x.id !== b.id));
          api.setCur(prev.id);
        }
      }
      return;
    }
    if (e.key === "Delete" && caretAtEdge(el, true)) {
      const next = blocks[i + 1];
      if (next && isText(next)) {
        e.preventDefault();
        const text = domToRuns(el);
        api.restructure((bl) => bl.flatMap((x) => (x.id === b.id ? [{ ...b, text: [...text, ...next.text] }] : x.id === next.id ? [] : [x])), { id: b.id, at: plain(text).length });
      }
      return;
    }
    arrows(e, el, i);
  };

  const arrows = (e: React.KeyboardEvent<HTMLElement>, el: HTMLElement, i: number) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    if (e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return;
    const up = e.key === "ArrowUp";
    if (!onEdgeLine(el, up)) return;
    const list = root.current ? Array.from(root.current.querySelectorAll<HTMLElement>("[data-edit]")) : [];
    const from = list.findIndex((x) => x === el || x.contains(el) || el.contains(x));
    const to = list[from + (up ? -1 : 1)];
    if (!to || i < -1) return;
    e.preventDefault();
    const target = to.tagName === "UL" || to.tagName === "OL" ? ((up ? to.lastElementChild : to.firstElementChild) as HTMLElement | null) ?? to : to;
    placeCaret(target, up ? "end" : "start");
  };

  const listKeys = (b: Extract<Block, { t: "ul" | "ol" }>, e: React.KeyboardEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const i = idx(b.id);
    if (e.nativeEvent.isComposing) return;
    const sel = getSelection();
    const node = sel?.anchorNode ?? null;
    const li = (node instanceof Element ? node : node?.parentElement)?.closest("li");
    const items = () => Array.from(el.children).filter((x) => x.tagName === "LI").map((x) => domToRuns(x));
    if (e.key === "Enter" && !e.shiftKey && li && !li.textContent?.trim()) {
      e.preventDefault();
      const at = Array.from(el.children).indexOf(li);
      const all = items();
      const before = all.slice(0, at);
      const after = all.slice(at + 1);
      const p = freshBlock("p");
      api.restructure(
        (bl) => [...bl.slice(0, i), ...(before.length ? [{ ...b, items: before }] : []), p, ...(after.length ? [{ ...b, id: freshBlock("p").id, items: after }] : []), ...bl.slice(i + 1)],
        { id: p.id, at: "start" },
      );
      api.setCur(p.id);
      return;
    }
    if (e.key === "Backspace" && li && li === el.firstElementChild && caretAtEdge(li as HTMLElement, false)) {
      e.preventDefault();
      const all = items();
      const p = para(all[0] ?? []);
      api.restructure((bl) => [...bl.slice(0, i), p, ...(all.length > 1 ? [{ ...b, items: all.slice(1) }] : []), ...bl.slice(i + 1)], { id: p.id, at: "start" });
      api.setCur(p.id);
      return;
    }
    if (li) arrows(e, li as HTMLElement, i);
  };

  const codeKeys = (b: Extract<Block, { t: "code" }>, e: React.KeyboardEvent<HTMLElement>) => {
    const el = e.currentTarget;
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      document.execCommand("insertText", false, "  ");
      return;
    }
    // Enter on an empty last line leaves the code block.
    if (e.key === "Enter" && !e.shiftKey && caretAtEdge(el, true) && el.innerText.endsWith("\n")) {
      e.preventDefault();
      const code = el.innerText.replace(/\n+$/, "");
      const p = freshBlock("p");
      const i = idx(b.id);
      api.restructure((bl) => [...bl.slice(0, i), { ...b, code }, p, ...bl.slice(i + 1)], { id: p.id, at: "start" });
      api.setCur(p.id);
      return;
    }
    if (e.key === "Backspace" && !el.innerText.replace(/\n/g, "")) {
      e.preventDefault();
      const i = idx(b.id);
      api.restructure((bl) => bl.map((x, k) => (k === i ? { id: b.id, t: "p", text: [] } : x)), { id: b.id, at: "start" });
      return;
    }
    arrows(e, el, idx(b.id));
  };

  /* ---------- typing ---------- */

  const onTextInput = (b: Extract<Block, { text: Inline }>, el: HTMLElement) => {
    emptyFix(el);
    const raw = (el.textContent ?? "").replace(/\u00A0/g, " ");
    if (b.t === "p" && MD[raw]) {
      setMenu(null);
      return turnInto(b.id, MD[raw]);
    }
    if (b.t === "p" && /^\/\S*$/.test(raw)) {
      const r = el.getBoundingClientRect();
      setMenu({ kind: "slash", id: b.id, anchor: new DOMRect(r.left, r.top, Math.min(r.width, 320), r.height), filter: raw.slice(1) });
    } else if (menu?.kind === "slash") setMenu(null);
    setText(b.id, domToRuns(el));
  };

  /* ---------- paste ---------- */

  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
    const t = e.target instanceof Element ? e.target : null;
    const host = t?.closest<HTMLElement>("[data-edit]");
    if (files.length) {
      e.preventDefault();
      const id = t?.closest<HTMLElement>("[data-block]")?.dataset.block ?? cur;
      const b = blocks.find((x) => x.id === id);
      api.addPictures(files, b?.t === "shot" && !b.pic ? { into: b.id } : { after: id ?? null });
      return;
    }
    if (!host) return;
    const text = e.clipboardData.getData("text/plain");
    if (host.isContentEditable && host.getAttribute("contenteditable") === "plaintext-only") return;
    e.preventDefault();
    const id = host.dataset.edit!;
    // A table from a spreadsheet fills the cells from here on.
    if (id.includes(":") && text.includes("\t")) {
      const [bid, r0, c0] = id.split(":");
      const grid = text.replace(/\r?\n$/, "").split(/\r?\n/).map((l) => l.split("\t"));
      api.restructure((bl) =>
        bl.map((b) => {
          if (b.id !== bid || b.t !== "table") return b;
          const rows = b.rows.map((r) => [...r]);
          const cols = Math.max(rows[0].length, Number(c0) + Math.max(...grid.map((g) => g.length)));
          while (rows.length < Number(r0) + grid.length) rows.push([]);
          for (const r of rows) while (r.length < cols) r.push([]);
          grid.forEach((g, i) => g.forEach((v, j) => (rows[Number(r0) + i][Number(c0) + j] = txt(v.trim()))));
          return { ...b, rows };
        }),
      );
      return;
    }
    const lines = text.replace(/\r/g, "").split("\n");
    const block = blocks.find((b) => b.id === id);
    if (lines.length > 1 && block && (isText(block) || block.t === "ul" || block.t === "ol")) {
      document.execCommand("insertText", false, lines[0]);
      const rest = lines.slice(1).filter((l) => l.trim());
      if (!rest.length) return;
      const i = idx(id);
      const el = host;
      if (block.t === "ul" || block.t === "ol") {
        const items = Array.from(el.children).filter((x) => x.tagName === "LI").map((x) => domToRuns(x));
        const li = (getSelection()?.anchorNode instanceof Element ? (getSelection()!.anchorNode as Element) : getSelection()?.anchorNode?.parentElement)?.closest("li");
        const at = li ? Array.from(el.children).indexOf(li) : items.length - 1;
        const next = [...items.slice(0, at + 1), ...rest.map((l) => txt(l.replace(/^\s*([-*•]|\d+[.)])\s+/, ""))), ...items.slice(at + 1)];
        api.restructure((bl) => bl.map((x) => (x.id === id ? { ...block, items: next } : x)), { id, at: "end" });
        return;
      }
      const added = rest.map((l) => para(txt(l)));
      const text0 = domToRuns(el);
      api.restructure((bl) => [...bl.slice(0, i), { ...(block as Extract<Block, { text: Inline }>), text: text0 }, ...added, ...bl.slice(i + 1)], { id: added[added.length - 1].id, at: "end" });
      return;
    }
    document.execCommand("insertText", false, id.includes(":") ? text.replace(/\s*\n\s*/g, " ") : text);
  };

  /* ---------- drawing a block ---------- */

  const num = (id: string) => (nums ? N.heads.get(id) : undefined);
  const k = (id: string) => `${id}-${rev}`;

  const body = (b: Block): ReactNode => {
    switch (b.t) {
      case "p":
        return (
          <Editable
            key={k(b.id)}
            id={b.id}
            tag="p"
            rich
            html={runsToHtml(b.text)}
            ph={cur === b.id ? "Type, or press / for a block" : undefined}
            className="min-h-[1.6em] whitespace-pre-wrap break-words leading-relaxed"
            onInput={(e) => onTextInput(b, e.currentTarget)}
            onKeyDown={(e) => textKeys(b, e)}
          />
        );
      case "h2":
      case "h3":
        return (
          <div className={cn("flex items-baseline gap-2.5 font-semibold tracking-tight", b.t === "h2" ? "mt-5 text-[1.35rem]" : "mt-3 text-[1.1rem]")}>
            {num(b.id) && <span className="shrink-0 font-medium text-muted-foreground tabular-nums">{num(b.id)}</span>}
            <Editable key={k(b.id)} id={b.id} tag={b.t} rich html={runsToHtml(b.text)} ph={b.t === "h2" ? "Heading" : "Subheading"} className="min-w-0 flex-1 whitespace-pre-wrap break-words" onInput={(e) => onTextInput(b, e.currentTarget)} onKeyDown={(e) => textKeys(b, e)} />
          </div>
        );
      case "note":
        return (
          <div className={cn("my-1 flex gap-2.5 rounded-r-lg border-l-[3px] px-3.5 py-2.5 [&>span>svg]:size-[18px]", NOTE_LOOK[b.kind])}>
            <span className="mt-[3px] shrink-0">{NOTE_ICON[b.kind]}</span>
            <Editable key={k(b.id)} id={b.id} tag="p" rich html={runsToHtml(b.text)} ph={b.kind === "warn" ? "Something to watch out for" : "Something worth knowing"} className="min-w-0 flex-1 whitespace-pre-wrap break-words leading-relaxed" onInput={(e) => onTextInput(b, e.currentTarget)} onKeyDown={(e) => textKeys(b, e)} />
          </div>
        );
      case "ul":
      case "ol":
        return (
          <Editable
            key={k(b.id)}
            id={b.id}
            tag={b.t}
            rich
            html={b.items.map((x) => `<li>${runsToHtml(x) || "<br>"}</li>`).join("")}
            className={cn("space-y-1 pl-6 leading-relaxed [&>li]:whitespace-pre-wrap [&>li]:break-words [&>li]:pl-1", b.t === "ul" ? "list-disc" : "list-decimal")}
            onInput={(e) => {
              const el = e.currentTarget;
              const lis = Array.from(el.children).filter((x) => x.tagName === "LI");
              const items = lis.length ? lis.map((x) => domToRuns(x)) : [domToRuns(el)];
              setBlock(b.id, (x) => (x.t === "ul" || x.t === "ol" ? { ...x, items } : x));
            }}
            onKeyDown={(e) => listKeys(b, e)}
          />
        );
      case "code":
        return (
          <Editable
            key={k(b.id)}
            id={b.id}
            tag="pre"
            plainText
            html={b.code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}
            ph="Paste code"
            className="overflow-x-auto whitespace-pre rounded-lg bg-muted px-4 py-3 font-mono text-[13px] leading-relaxed [font-variant-ligatures:none]"
            onInput={(e) => {
              emptyFix(e.currentTarget);
              const code = e.currentTarget.innerText;
              setBlock(b.id, (x) => (x.t === "code" ? { ...x, code: code === "\n" ? "" : code } : x));
            }}
            onKeyDown={(e) => codeKeys(b, e)}
          />
        );
      case "hr":
        return <hr className="my-3 border-border" />;
      case "table":
        return (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[14px]">
              <tbody>
                {b.rows.map((r, ri) => (
                  <tr key={ri}>
                    {r.map((c, ci) => (
                      <Editable
                        key={`${k(b.id)}-${ri}-${ci}`}
                        id={`${b.id}:${ri}:${ci}`}
                        tag={b.head && ri === 0 ? "th" : "td"}
                        rich
                        html={runsToHtml(c)}
                        ph={b.head && ri === 0 ? "Column" : undefined}
                        className={cn("border-b border-border px-2 py-1.5 text-left align-top", b.head && ri === 0 && "bg-muted font-semibold")}
                        onInput={(e) => {
                          const v = domToRuns(e.currentTarget);
                          setBlock(b.id, (x) => (x.t === "table" ? { ...x, rows: x.rows.map((row, a) => (a !== ri ? row : row.map((cell, z) => (z === ci ? v : cell)))) } : x));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            const next = root.current?.querySelector<HTMLElement>(`[data-edit="${b.id}:${ri + 1}:${ci}"]`);
                            if (next) placeCaret(next, "end");
                          }
                        }}
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      default:
        return <FigureBlock b={b} api={api} n={N.figures.get(b.id)} />;
    }
  };

  return (
    <div
      ref={root}
      className={cn("mx-auto w-full max-w-[760px] rounded-xl border border-border bg-card px-5 py-7 text-[15px] text-foreground shadow-sm sm:px-12 sm:py-10", doc.settings.font === "serif" && "font-serif")}
      onPaste={onPaste}
      onFocus={(e) => {
        const t = e.target instanceof Element ? e.target : null;
        const id = t?.closest<HTMLElement>("[data-block]")?.dataset.block;
        if (id) api.setCur(id);
        else if (t?.closest("[data-edit=title]")) api.setCur(null);
      }}
    >
      <div className="mb-4 flex items-baseline gap-3 text-[1.75rem] font-semibold tracking-tight">
        {nums && <span className="shrink-0 text-muted-foreground tabular-nums">{pi + 1}</span>}
        <Editable
          key={`title-${page.id}-${rev}`}
          id="title"
          tag="h2"
          plainText
          html={page.title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}
          ph="Page name"
          aria-label="Page name"
          className="min-w-0 flex-1 break-words"
          onInput={(e) => {
            emptyFix(e.currentTarget);
            api.setPageTitle((e.currentTarget.textContent ?? "").replace(/\s+/g, " "));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              const first = blocks[0];
              if (first && first.t === "p" && !plain(first.text)) api.restructure((bl) => bl, { id: first.id, at: "start" });
              else {
                const p = freshBlock("p");
                api.restructure((bl) => [p, ...bl], { id: p.id, at: "start" });
              }
            } else if (e.key === "ArrowDown") {
              const next = root.current?.querySelectorAll<HTMLElement>("[data-edit]")[1];
              if (next && caretAtEdge(e.currentTarget, true)) {
                e.preventDefault();
                placeCaret(next.tagName === "UL" || next.tagName === "OL" ? ((next.firstElementChild as HTMLElement) ?? next) : next, "start");
              }
            }
          }}
        />
      </div>
      <div className="flex flex-col gap-2.5">
        {blocks.map((b) => (
          <div
            key={b.id}
            data-block={b.id}
            className={cn("group/blk relative -mx-2 rounded-md px-2", cur === b.id && "bg-muted/40")}
            onClick={(e) => {
              if (!(e.target instanceof Element) || !e.target.closest("[data-edit],button,input,textarea")) api.setCur(b.id);
            }}
          >
            <div className={cn("absolute -left-[58px] top-0.5 hidden gap-0.5 sm:flex", cur === b.id ? "opacity-100" : "opacity-0 focus-within:opacity-100 group-hover/blk:opacity-100")}>
              <button
                type="button"
                className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-4"
                aria-label="Add a block after this one"
                title="Add a block"
                onClick={(e) => setMenu({ kind: "insert", id: b.id, anchor: e.currentTarget })}
              >
                <Plus />
              </button>
              <button
                type="button"
                className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-4"
                aria-label={`${BLOCK_NAMES[b.t]}: move, change or delete`}
                title="Move, change or delete"
                onClick={(e) => setMenu({ kind: "block", id: b.id, anchor: e.currentTarget })}
              >
                <GripVertical />
              </button>
            </div>
            {cur === b.id && (
              <button
                type="button"
                className="absolute -top-3 right-1 z-10 grid size-7 place-items-center rounded-md border border-border bg-card text-muted-foreground shadow-sm sm:hidden [&_svg]:size-4"
                aria-label={`${BLOCK_NAMES[b.t]}: move, change or delete`}
                onClick={(e) => setMenu({ kind: "block", id: b.id, anchor: e.currentTarget })}
              >
                <GripVertical />
              </button>
            )}
            {body(b)}
          </div>
        ))}
      </div>
      <button
        type="button"
        className="mt-4 inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-4"
        onClick={(e) => {
          const last = blocks[blocks.length - 1];
          if (last && last.t === "p" && !plain(last.text)) return api.restructure((bl) => bl, { id: last.id, at: "end" });
          setMenu({ kind: "insert", id: last?.id ?? "", anchor: e.currentTarget });
        }}
      >
        <Plus aria-hidden="true" /> Add a block
      </button>
      <FormatBar root={root} />
      {menu && (
        <ActionMenu
          label={menu.kind === "block" ? "Block" : "Add a block"}
          anchor={menu.anchor}
          entries={menu.kind === "block" ? blockMenu(blocks.find((b) => b.id === menu.id) ?? blocks[0]) : INSERT}
          filter={menu.kind === "slash" ? menu.filter : undefined}
          width={menu.kind === "block" ? 220 : 290}
          onClose={() => setMenu(null)}
          onPick={(v) => {
            const b = blocks.find((x) => x.id === menu.id);
            if (menu.kind === "block") return b && onBlockMenu(b, v);
            if (menu.kind === "slash") return turnInto(menu.id, v as BlockType);
            insertAfter(menu.id || null, v as BlockType);
          }}
        />
      )}
    </div>
  );
}

/** Whether the caret is on the first (or last) line of an element. */
function onEdgeLine(el: HTMLElement, top: boolean): boolean {
  const s = getSelection();
  if (!s || !s.rangeCount || !s.isCollapsed) return false;
  if (!(el.textContent ?? "").trim()) return true;
  const r = s.getRangeAt(0).cloneRange();
  let rect = r.getClientRects()[0];
  if (!rect) {
    // An empty line has no box; put a marker in to measure it.
    const m = document.createElement("span");
    m.textContent = "\u200b";
    r.insertNode(m);
    rect = m.getBoundingClientRect();
    m.remove();
    el.normalize();
  }
  const box = el.getBoundingClientRect();
  const line = Number.parseFloat(getComputedStyle(el).lineHeight) || 24;
  return top ? rect.top - box.top < line * 0.8 : box.bottom - rect.bottom < line * 0.8;
}

/* ---------- figures ---------- */

function FigureBlock({ b, api, n }: { b: Extract<Block, { t: "shot" | "flow" | "chart" }>; api: WriteApi; n?: number }) {
  const serif = api.doc.settings.font === "serif";
  const cap = (
    <figcaption className="mt-2 flex items-baseline justify-center gap-1.5 text-[13px] text-muted-foreground">
      <b className="shrink-0 font-semibold text-foreground/80">Figure {n}.</b>
      <input
        aria-label={`Caption for figure ${n}`}
        placeholder="Add a caption"
        defaultValue={b.caption}
        key={`${b.id}-${api.rev}`}
        onChange={(e) => {
          const caption = e.target.value;
          api.typed((d) => ({ ...d, pages: d.pages.map((p, k) => (k !== api.pi ? p : { ...p, blocks: p.blocks.map((x) => (x.id === b.id && x.t === b.t ? { ...x, caption } : x)) })) }));
        }}
        className="min-w-0 max-w-[40ch] flex-1 bg-transparent italic outline-none placeholder:text-muted-foreground/70 focus-visible:underline"
      />
    </figcaption>
  );
  if (b.t === "shot") return <ShotFigure b={b} api={api} caption={cap} />;
  if (b.t === "flow") {
    return (
      <figure className="my-2">
        <FlowPicture b={b} onOpen={() => api.openFigure(b.id)} />
        {cap}
      </figure>
    );
  }
  return (
    <figure className="my-2">
      <ChartPicture b={b} serif={serif} onClick={() => api.setCur(b.id)} />
      {cap}
    </figure>
  );
}

function FlowPicture({ b, onOpen }: { b: Extract<Block, { t: "flow" }>; onOpen: () => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const d = useMemo(() => {
    if (!ready) return null;
    const m = parseFlow(b.flow.src);
    return m.nodes.size ? drawFlow(m, { look: b.flow.look, font: b.flow.font }, fm) : null;
  }, [ready, b.flow.src, b.flow.look, b.flow.font]);
  return (
    <button type="button" onClick={onOpen} aria-label="Edit this flowchart" className="group/fig relative block w-full overflow-hidden rounded-lg border border-transparent p-2 hover:border-border">
      {d ? (
        <div className="mx-auto rounded-md bg-white p-2 [&>svg]:h-auto [&>svg]:max-w-full" style={{ maxWidth: d.w + 16 }} dangerouslySetInnerHTML={{ __html: d.svg }} />
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">{ready ? "This flowchart is empty. Click to add steps." : ""}</p>
      )}
      <span className="absolute right-2 top-2 hidden items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground shadow-sm group-hover/fig:inline-flex [&_svg]:size-3.5">
        <Pencil aria-hidden="true" /> Edit
      </span>
    </button>
  );
}

function ChartPicture({ b, serif, onClick }: { b: Extract<Block, { t: "chart" }>; serif: boolean; onClick: () => void }) {
  const c = useMemo(() => drawDocChart(b.csv, b.kind, serif), [b.csv, b.kind, serif]);
  return (
    <button type="button" onClick={onClick} aria-label="Change this chart's numbers" className="block w-full rounded-lg border border-transparent p-2 hover:border-border">
      {c.svg ? (
        <div className="mx-auto rounded-md bg-white p-2 [&>svg]:h-auto [&>svg]:max-w-full" style={{ maxWidth: c.w + 16 }} dangerouslySetInnerHTML={{ __html: c.svg }} />
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">{c.problem}</p>
      )}
    </button>
  );
}

function ShotFigure({ b, api, caption }: { b: Extract<Block, { t: "shot" }>; api: WriteApi; caption: ReactNode }) {
  const [url, setUrl] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const serif = api.doc.settings.font === "serif";
  useEffect(() => {
    if (!b.pic || !b.marks) return setUrl(null);
    let gone = false;
    let made: string | null = null;
    void figure(b, serif).then((f) => {
      if (gone || !f) return;
      made = URL.createObjectURL(new Blob([f.bytes as BlobPart], { type: "image/png" }));
      setUrl(made);
    });
    return () => {
      gone = true;
      if (made) setTimeout(() => URL.revokeObjectURL(made!), 1000);
    };
  }, [b, serif]);

  if (!b.pic || !b.marks)
    return (
      <figure className="my-2">
        <div
          className={cn("flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground transition-colors", over && "border-primary bg-primary/5")}
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            api.addPictures(Array.from(e.dataTransfer.files), { into: b.id });
          }}
        >
          <ImageIcon className="size-6" aria-hidden="true" />
          <p>
            <b className="font-semibold text-foreground">Paste a screenshot</b> with Ctrl+V, or drop one here
          </p>
          <button type="button" className="mt-1 rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] font-medium text-foreground hover:bg-muted" onClick={() => file.current?.click()}>
            Choose a file
          </button>
          <input ref={file} type="file" accept="image/*,.heic,.heif" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (api.addPictures(Array.from(e.target.files ?? []), { into: b.id }), (e.target.value = ""))} />
        </div>
        {caption}
      </figure>
    );
  const notes = b.showNotes ? numbersOf(b.marks).filter((s) => b.marks!.notes[s.n]?.trim()) : [];
  return (
    <figure className="my-2">
      <button type="button" onClick={() => api.openFigure(b.id)} aria-label="Edit marks and notes on this screenshot" className="group/fig relative block w-full">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="mx-auto h-auto max-w-full rounded-sm border border-border" style={{ width: Math.min(b.marks.W, 1400) }} />
        ) : (
          <div className="mx-auto max-w-full animate-pulse rounded-sm bg-muted" style={{ aspectRatio: `${b.marks.W} / ${b.marks.H}`, width: Math.min(b.marks.W, 1400) }} />
        )}
        <span className="absolute right-2 top-2 hidden items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground shadow-sm group-hover/fig:inline-flex [&_svg]:size-3.5">
          <Pencil aria-hidden="true" /> Edit marks and notes
        </span>
      </button>
      {caption}
      {notes.length > 0 && (
        <ol className="mt-3 flex flex-col gap-1.5 text-left text-[14px]">
          {notes.map((s) => (
            <li key={s.n} className="flex gap-2">
              <span className="mt-px grid size-[22px] shrink-0 place-items-center rounded-full text-[12px] font-semibold" style={{ background: s.c, color: s.c === "#ffffff" ? "#111" : "#fff", boxShadow: s.c === "#ffffff" ? "inset 0 0 0 1px #0003" : undefined }}>
                {s.n}
              </span>
              <span className="min-w-0 whitespace-pre-wrap break-words">{b.marks!.notes[s.n]}</span>
            </li>
          ))}
        </ol>
      )}
    </figure>
  );
}

/* ---------- format bar ---------- */

function FormatBar({ root }: { root: React.RefObject<HTMLDivElement | null> }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const saved = useRef<Range | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onSel = () => {
      if (bar.current?.contains(document.activeElement)) return;
      const s = getSelection();
      const node = s && s.rangeCount && !s.isCollapsed ? s.anchorNode : null;
      const host = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>("[data-rich]");
      if (!host || !root.current?.contains(host)) {
        setAt(null);
        setLink(null);
        return;
      }
      const r = s!.getRangeAt(0).getBoundingClientRect();
      setAt({ x: r.left + r.width / 2, y: r.top });
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, [root]);

  if (!at) return null;
  const host = () => {
    const n = saved.current?.startContainer ?? getSelection()?.anchorNode;
    return (n instanceof Element ? n : n?.parentElement)?.closest<HTMLElement>("[data-rich]") ?? null;
  };
  const changed = (el: HTMLElement | null) => el?.dispatchEvent(new Event("input", { bubbles: true }));
  const run = (cmd: "bold" | "italic" | "code") => {
    const el = host();
    if (!el) return;
    if (cmd === "code") toggleCode(el);
    else document.execCommand(cmd);
    changed(el);
  };
  const applyLink = () => {
    const s = getSelection();
    if (saved.current && s) {
      s.removeAllRanges();
      s.addRange(saved.current);
    }
    const el = host();
    const raw = (link ?? "").trim();
    const href = !raw ? "" : /^(https?:|mailto:)/i.test(raw) ? raw : raw.includes("@") && !raw.includes("/") ? `mailto:${raw}` : `https://${raw}`;
    if (!href) document.execCommand("unlink");
    else if (/^(https?:\/\/[^\s"<>]+|mailto:[^\s"<>]+)$/i.test(href)) document.execCommand("createLink", false, href);
    changed(el);
    setLink(null);
    saved.current = null;
  };
  const btn = "grid h-8 min-w-8 place-items-center rounded-md px-1.5 text-[13px] hover:bg-muted";
  return createPortalSafe(
    <div
      ref={bar}
      role="toolbar"
      aria-label="Format"
      className="fixed z-[75] flex -translate-x-1/2 items-center gap-0.5 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg"
      style={{ left: Math.max(90, Math.min(window.innerWidth - 90, at.x)), top: Math.max(8, at.y - 46) }}
      onMouseDown={(e) => !(e.target instanceof HTMLInputElement) && e.preventDefault()}
    >
      {link === null ? (
        <>
          <button type="button" className={cn(btn, "font-bold")} aria-label="Bold" title="Bold (Ctrl+B)" onClick={() => run("bold")}>
            B
          </button>
          <button type="button" className={cn(btn, "italic")} aria-label="Italic" title="Italic (Ctrl+I)" onClick={() => run("italic")}>
            I
          </button>
          <button type="button" className={cn(btn, "font-mono")} aria-label="Code" title="Code" onClick={() => run("code")}>
            {"</>"}
          </button>
          <button
            type="button"
            className={btn}
            aria-label="Link"
            title="Link"
            onClick={() => {
              const s = getSelection();
              saved.current = s && s.rangeCount ? s.getRangeAt(0).cloneRange() : null;
              const a = (s?.anchorNode instanceof Element ? s.anchorNode : s?.anchorNode?.parentElement)?.closest("a");
              setLink(a?.getAttribute("href") ?? "");
            }}
          >
            Link
          </button>
        </>
      ) : (
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            applyLink();
          }}
        >
          <input
            autoFocus
            aria-label="Web address"
            placeholder="example.com"
            spellCheck={false}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && (setLink(null), setAt(null))}
            className="h-8 w-52 rounded-md bg-muted px-2 text-[13px] outline-none"
          />
          <button type="submit" className={cn(btn, "font-medium")}>
            {link.trim() ? "Add" : "Remove"}
          </button>
        </form>
      )}
    </div>,
  );
}

const createPortalSafe = (n: ReactNode) => (typeof document === "undefined" ? null : createPortal(n, document.body));
