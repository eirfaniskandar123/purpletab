"use client";

import { ArrowRight, Check, TriangleAlert } from "lucide-react";
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { MAX_PAGE_BYTES, checkPage, settingsFor, type PageReport } from "@/lib/ui-theme/check-page";
import { SCRIPT_MODULE_LABEL } from "@/lib/ui-theme/parts";
import { DropZone, linkBtn, readText } from "./StartParts";
import type { Builder } from "./useBuilder";

const EXAMPLE = `<!doctype html>
<html lang="en">
<head>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/css/bootstrap.min.css">
  <link rel="stylesheet" href="{{ asset('css/ui.css') }}">
</head>
<body>
  <x-pt.navbar />
  <main class="container py-4">
    <div class="ui-card">
      <h1 class="ui-text-2xl">Orders</h1>
      <span class="ui-badge ui-badge-success">Paid</span>
      <button class="ui-btn ui-btn-primary hover:ui-bg-primary-600">New order</button>
      <div class="ui-sparkle">Typo class</div>
      <div data-ui-chart="line"></div>
    </div>
  </main>
</body>
</html>
`;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Item({ ok, children }: { ok: boolean; children: ReactNode }) {
  const Icon = ok ? Check : TriangleAlert;
  return (
    <li className="flex items-start gap-2 text-[13.5px]">
      <Icon className={`mt-0.5 size-4 shrink-0 ${ok ? "text-success" : "text-warning"}`} aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

function Report({ r, b, onGo }: { r: PageReport; b: Builder; onGo: (n: number) => void }) {
  const apply = (mode: "add" | "only") => {
    b.update(settingsFor(b.settings, r, mode));
    onGo(5);
  };
  const names = (xs: string[]) => (
    <>
      {xs.slice(0, 12).map((x, i) => (
        <span key={x}>
          {i > 0 && ", "}
          <code>{x}</code>
        </span>
      ))}
      {xs.length > 12 && ` and ${xs.length - 12} more`}
    </>
  );
  const modules = r.script.modules.map((m) => SCRIPT_MODULE_LABEL[m]);
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5" aria-live="polite">
      <p className="text-[15px] font-semibold" data-testid="check-summary">
        {r.classes === 0 && r.components.length === 0
          ? "No ui- classes or components found in this page."
          : `${plural(r.classes, "ui- class", "ui- classes")}${r.components.length ? ` and ${plural(r.components.length, "component")}` : ""} found. Your theme styles ${r.styled} of the ${r.styled + r.missing.length} it knows.`}
      </p>
      <ul className="flex flex-col gap-2">
        {r.missing.length > 0 ? (
          <Item ok={false}>
            <b className="font-medium">{plural(r.missing.length, "class", "classes")} {r.missing.length === 1 ? "has" : "have"} no style in your file.</b> {names(r.missing.map((m) => m.name))}. {r.missing.length === 1 ? "It is" : "They are"} in ui.css, but your settings leave {r.missing.length === 1 ? "it" : "them"} out.
          </Item>
        ) : (
          r.classes > 0 && <Item ok>Every class that ui.css has is styled in your file.</Item>
        )}
        {r.unknown.length > 0 && (
          <Item ok={false}>
            <b className="font-medium">{plural(r.unknown.length, "class", "classes")} {r.unknown.length === 1 ? "is" : "are"} not in any ui.css.</b> {names(r.unknown)}. Check the spelling, or they may be your own.
          </Item>
        )}
        {r.script.needed ? (
          <Item ok={r.script.present !== false}>
            The page needs ui.js{modules.length ? ` (${modules.join(", ")})` : ""}.{" "}
            {r.script.present === null ? "It can't tell if it is linked from this part of a page." : r.script.present ? "It is linked." : "It isn't linked."}
          </Item>
        ) : (
          r.classes + r.components.length > 0 && <Item ok>Nothing on this page needs ui.js.</Item>
        )}
        {r.setup.map((s) => (
          <Item key={s} ok={false}>
            {s}
          </Item>
        ))}
        {r.fullPage ? (
          r.setup.length === 0 && <Item ok>The links in the page&apos;s head look right.</Item>
        ) : (
          <li className="text-[13px] text-muted-foreground">This looks like part of a page, so the links in its head weren&apos;t checked.</li>
        )}
      </ul>
      {(r.missing.length > 0 || r.classes + r.components.length > 0) && (
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <p className="text-[13px] text-muted-foreground">Then go to Export with a file that fits this page.</p>
          <div className="flex flex-wrap gap-2">
            {r.missing.length > 0 && (
              <button type="button" onClick={() => apply("add")} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90">
                Add what this page needs <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            )}
            <button type="button" onClick={() => apply("only")} className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted">
              Keep only what this page uses <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
          <p className="text-[12.5px] text-muted-foreground">Adding keeps everything in your file. Keeping only what the page uses makes the file smaller, and leaves out the rest.</p>
        </div>
      )}
    </div>
  );
}

/** The fourth way in. Paste or drop a Blade or HTML page and see what ui.css and ui.js it needs. Everything stays in the browser. */
export function CheckPage({ b, onGo, onError }: { b: Builder; onGo: (n: number) => void; onError: (e: string) => void }) {
  const [source, setSource] = useState("");
  const shown = useDeferredValue(source);
  const report = useMemo(() => (shown.trim() ? checkPage(shown, b.settings) : null), [shown, b.settings]);

  const take = (text: string) => {
    if (text.length > MAX_PAGE_BYTES) return onError("That page is too big to check here.");
    onError("");
    setSource(text);
  };
  const onFile = async (f: File) => {
    const t = await readText(f);
    if (typeof t !== "string") return onError(t.error);
    take(t);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <label htmlFor="check-page-source" className="text-[13.5px] font-medium">
            Paste your Blade or HTML page
          </label>
          <textarea
            id="check-page-source"
            value={source}
            onChange={(e) => take(e.target.value)}
            spellCheck={false}
            rows={10}
            placeholder={'<div class="ui-card">…</div>'}
            className="min-h-[200px] w-full resize-y rounded-xl border border-border bg-surface p-3 font-mono text-[12.5px] leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <DropZone compact title="Drop a page here" text="A .blade.php or .html file. It is read in your browser and never uploaded." accept=".php,.html,.htm,text/html" label="Choose a Blade or HTML file" onFile={onFile} />
      </div>
      <p className="text-[13px] text-muted-foreground">
        No page to hand?{" "}
        <button type="button" className={linkBtn} onClick={() => take(EXAMPLE)}>
          Try an example page
        </button>
        {source && (
          <>
            {" "}
            or{" "}
            <button type="button" className={linkBtn} onClick={() => setSource("")}>
              clear it
            </button>
          </>
        )}
        .
      </p>
      {report && <Report r={report} b={b} onGo={onGo} />}
    </div>
  );
}
