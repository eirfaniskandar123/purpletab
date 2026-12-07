"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Light syntax colouring for Blade, HTML and CSS. The code is escaped first, then wrapped in
 * spans in one pass, so nothing in the code itself can become markup.
 */
export function highlight(code: string): string {
  // One block per line, so a long line that wraps keeps its indent (plus two), like an editor.
  // The newlines stay in the text (hidden), so the code reads the same to tests and screen readers.
  return code
    .split("\n")
    .map((line) => {
      const n = line.match(/^ */)![0].length + 2;
      return `<span style="display:block;padding-left:${n}ch;text-indent:-${n}ch">${highlightLine(line) || " "}</span>`;
    })
    .join("<span hidden>\n</span>");
}

function highlightLine(code: string): string {
  return esc(code).replace(
    /(\{\{--[\s\S]*?--\}\}|&lt;!--[\s\S]*?--&gt;|\/\*[\s\S]*?\*\/)|(@[a-z]+\b)|(&lt;\/?)([\w.:-]+)|([\w:@.-]+)(=)("[^"]*")/gi,
    (_m, comment, directive, lt, tag, attr, eq, val) => {
      if (comment) return `<span class="text-muted-foreground">${comment}</span>`;
      if (directive) return `<span class="text-pink-300">${directive}</span>`;
      if (lt) return `${lt}<span class="text-violet-300">${tag}</span>`;
      return `<span class="text-sky-300">${attr}</span>${eq}<span class="text-emerald-300">${val}</span>`;
    },
  );
}

export function useCopy() {
  const [copied, setCopied] = useState("");
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? "" : c)), 1500);
    } catch {
      setCopied("");
    }
  };
  return { copied, copy };
}

export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const { copied, copy } = useCopy();
  return (
    <button
      type="button"
      onClick={() => copy("x", text)}
      aria-label={label}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground transition hover:border-primary/60 hover:text-foreground",
        className,
      )}
    >
      {copied ? <Check className="size-3.5 text-success" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** A code block with a title bar (usually a file path) and a copy button. */
export function CodeBox({ title, code, copyLabel, maxHeight, className }: { title?: string; code: string; copyLabel: string; maxHeight?: number; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-border bg-surface", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5">
        <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">{title}</span>
        <CopyButton text={code} label={copyLabel} />
      </div>
      <pre className="overflow-auto whitespace-pre-wrap wrap-anywhere p-4 font-mono text-[12.5px] leading-relaxed text-zinc-300" style={maxHeight ? { maxHeight } : undefined}>
        <code dangerouslySetInnerHTML={{ __html: highlight(code) }} />
      </pre>
    </div>
  );
}
