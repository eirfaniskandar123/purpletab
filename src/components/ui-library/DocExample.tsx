"use client";

import { Link2, Monitor, RotateCw, Smartphone, Tablet } from "lucide-react";
import { useMemo, useState } from "react";
import type { UiComponent, UiExample } from "@/lib/ui-theme/components";
import { LOOK, ordersCode, type TableLook } from "@/lib/ui-theme/components/data-table";
import { demoHtml, type Show } from "@/lib/ui-theme/data-table-demo";
import { exampleCode } from "@/lib/ui-theme/example-code";
import { UI_VERSION, versionName } from "@/lib/ui-theme/versions";
import { cn } from "@/lib/utils";
import { CopyButton, highlight } from "./Code";
import { wireDataTable } from "./dataTableDemo";
import { DEVICE_WIDTHS, DeviceFrame } from "./DeviceFrame";
import { LazyFrame } from "./LazyFrame";
import type { Library } from "./useLibrary";

type Width = "desktop" | "tablet" | "phone";
const WIDTHS: [Width, string, typeof Monitor][] = [
  ["desktop", "Desktop", Monitor],
  ["tablet", "Tablet", Tablet],
  ["phone", "Phone", Smartphone],
];

const tab = (on: boolean) => cn("h-7 rounded-md px-2.5 text-xs font-medium transition", on ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground");
const iconBtn = (on: boolean) =>
  cn("grid size-8 place-items-center rounded-md border transition", on ? "border-border bg-muted text-foreground" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground");

/** One of the data table's controls: a label and its choices. */
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-0.5 rounded-lg border border-border bg-surface p-0.5">
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={tab(value === v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * An example's preview and code, in one box. The toolbar has Preview and Code on the left; on the
 * right, the preview's width (desktop, tablet, phone) and Reload, or the code's language and Copy.
 * The preview stays in the page while the code shows, so it's there as it was when you switch back.
 */
export function ExampleBox({ c, e, lib }: { c: UiComponent; e: UiExample; lib: Library }) {
  const [view, setView] = useState<"preview" | "code">("preview");
  const [width, setWidth] = useState<Width>("desktop");
  const [replay, setReplay] = useState(0);
  const [look, setLook] = useState<TableLook>(LOOK);
  const [show, setShow] = useState<Show>("rows");
  const table = e.demo === "table";
  const code = useMemo(() => exampleCode(table ? { ...e, ...ordersCode(look) } : e, lib.lang), [e, table, look, lib.lang]);
  const html = useMemo(() => {
    if (e.demo === "table") return demoHtml(look, show);
    if (e.demo === "table-phone") return `<div style="max-width: 24rem; margin: 0 auto">${demoHtml()}</div>`;
    return e.preview ?? e.html;
  }, [e, look, show]);
  const lang = lib.lang === "blade" ? "Blade" : "HTML";
  const frame = <LazyFrame title={`Preview of ${c.name}: ${e.title}`} html={html} theme={{ css: lib.css, mode: lib.mode, font: lib.font }} minHeight={e.minHeight ?? 96} replay={replay} wire={e.demo ? wireDataTable : undefined} />;
  return (
    <article aria-label={`${c.name}: ${e.title}`} className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-2 py-1.5">
        <div role="group" aria-label={`${e.title}: show`} className="flex gap-0.5 rounded-lg border border-border bg-surface p-0.5">
          <button type="button" aria-pressed={view === "preview"} onClick={() => setView("preview")} className={tab(view === "preview")}>
            Preview
          </button>
          <button type="button" aria-pressed={view === "code"} onClick={() => setView("code")} className={tab(view === "code")}>
            Code
          </button>
        </div>
        {view === "preview" ? (
          <div className="ml-auto flex items-center gap-1">
            <div role="group" aria-label={`${e.title}: width`} className="hidden items-center gap-1 sm:flex">
              {WIDTHS.map(([w, label, Icon]) => (
                <button key={w} type="button" aria-pressed={width === w} aria-label={`${label} width`} title={label} onClick={() => setWidth(w)} className={iconBtn(width === w)}>
                  <Icon className="size-4" aria-hidden="true" />
                </button>
              ))}
              <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
            </div>
            <button type="button" aria-label={`Reload the preview of ${e.title}`} title="Reload" onClick={() => setReplay((n) => n + 1)} className={iconBtn(false)}>
              <RotateCw className="size-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="ml-auto flex items-center gap-1.5">
            <div role="group" aria-label="Code to show" className="flex gap-0.5 rounded-lg border border-border bg-surface p-0.5">
              {(["html", "blade"] as const).map((l) => (
                <button key={l} type="button" aria-pressed={lib.lang === l} onClick={() => lib.setLang(l)} className={tab(lib.lang === l)}>
                  {l === "html" ? "HTML" : "Blade"}
                </button>
              ))}
            </div>
            <CopyButton text={code} label={`Copy ${lang} for ${e.title}`} />
          </div>
        )}
      </div>
      {table && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-border px-3 py-2">
          <Choice
            label="On phones"
            value={look.mobile}
            options={[
              ["cards", "Cards"],
              ["scroll", "Scroll"],
              ["columns", "Fewer columns"],
            ]}
            onChange={(mobile) => {
              setLook({ ...look, mobile });
              // The three look the same on a wide screen: show the choice at phone width.
              // A small screen is already that narrow, and has no width buttons to switch back.
              if (window.matchMedia("(min-width: 640px)").matches) setWidth("phone");
            }}
          />
          <Choice
            label="Rows"
            value={look.compact ? "compact" : "roomy"}
            options={[
              ["roomy", "Roomy"],
              ["compact", "Compact"],
            ]}
            onChange={(v) => setLook({ ...look, compact: v === "compact" })}
          />
          {view === "preview" && (
            <Choice
              label="Show"
              value={show}
              options={[
                ["rows", "Rows"],
                ["loading", "Loading"],
                ["empty", "No orders"],
              ]}
              onChange={setShow}
            />
          )}
        </div>
      )}
      <div hidden={view !== "preview"} className={cn(width !== "desktop" && "bg-surface p-3 sm:p-5")}>
        <DeviceFrame width={width === "desktop" ? undefined : DEVICE_WIDTHS[width]} className={width === "desktop" ? "" : undefined}>
          {frame}
        </DeviceFrame>
        {width !== "desktop" && <p className="mt-2 text-center font-mono text-[11px] text-muted-foreground">{DEVICE_WIDTHS[width]}px wide</p>}
      </div>
      {view === "code" && (
        <pre className="max-h-[460px] overflow-auto whitespace-pre-wrap wrap-anywhere bg-surface p-4 font-mono text-[12.5px] leading-relaxed text-zinc-300">
          <code dangerouslySetInnerHTML={{ __html: highlight(code) }} />
        </pre>
      )}
    </article>
  );
}

/** One section of a component page: a heading, a sentence, and the example's preview and code. */
export function DocExample({ c, e, lib }: { c: UiComponent; e: UiExample; lib: Library }) {
  return (
    <section id={e.id} aria-labelledby={`${e.id}-h`} className="scroll-mt-20 pt-10">
      <h3 id={`${e.id}-h`} className="group flex items-center gap-2 text-lg font-semibold tracking-tight">
        {e.title}
        {e.since === UI_VERSION && <span className="rounded-full bg-primary/20 px-2 py-0.5 text-xs font-semibold tracking-normal text-accent-foreground">New in {versionName(UI_VERSION)}</span>}
        <a href={`#${e.id}`} aria-label={`Link to ${e.title}`} className="text-muted-foreground opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100">
          <Link2 className="size-4" aria-hidden="true" />
        </a>
      </h3>
      <p
        className="mb-4 mt-1 max-w-[66ch] text-muted-foreground [&_a]:text-accent-foreground [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:border [&_code]:border-border [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.85em] [&_code]:text-foreground"
        dangerouslySetInnerHTML={{ __html: e.text }}
      />
      {e.since && lib.fileVersion !== null && lib.fileVersion < e.since && (
        <p className="mb-3 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-100/90">
          Needs ui.css {versionName(e.since)} or later. Your file is {versionName(lib.fileVersion)}; the preview shows it with the updated file.
        </p>
      )}
      <ExampleBox c={c} e={e} lib={lib} />
    </section>
  );
}
