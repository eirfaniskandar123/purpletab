"use client";

import { Check, Download, Image as ImageIcon, Plus, Search, WandSparkles, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Seg } from "@/components/theme-builder/controls";
import { ANY_COLOUR, ColourButton } from "@/components/ui/colour-picker";
import { CopyButton, highlight } from "@/components/ui-library/Code";
import { LazyFrame } from "@/components/ui-library/LazyFrame";
import type { Library } from "@/components/ui-library/useLibrary";
import { downloadBlob } from "@/lib/image/process";
import { COLORS, SIZES, STROKES, buttonCode, iconCode, searchIcons, svgFile, type Icon, type IconColor, type IconFormat, type IconStyle } from "@/lib/icons/library";
import { makerSvg, svgToPng, DEFAULT_MAKER } from "@/lib/icons/maker";
import { WEIGHT_LABELS } from "@/lib/icons/phosphor";
import { PHOSPHOR_LIBRARY, PHOSPHOR_WEIGHTS, type PhosphorWeight } from "@/lib/icons/phosphor-meta";
import { ICON_LIBRARY } from "@/lib/icons/meta";
import { add, isTicked, openFile, startPicks, toggle, type Picks } from "@/lib/icons/picks";
import { SPRITE_FILE, SPRITE_LIMIT } from "@/lib/icons/sprite";
import { formatHtml } from "@/lib/ui-theme/format-html";
import { cn } from "@/lib/utils";
import { countText, plainButton, primaryButton, useFile } from "./IconSet";
import { IconSvg } from "./shared";

const PAGE = 240;
const FORMATS: [IconFormat, string][] = [
  ["html", "HTML"],
  ["blade", "Blade"],
  ["svg", "SVG file"],
];
const COLOR_CLASS: Record<(typeof COLORS)[number], string> = {
  text: "text-foreground",
  primary: "text-primary",
  success: "text-emerald-400",
  danger: "text-red-400",
  muted: "text-muted-foreground",
};
const COLOR_NAME: Record<(typeof COLORS)[number], string> = { text: "Text", primary: "Primary", success: "Success", danger: "Danger", muted: "Muted" };

export type IconSet = "lucide" | "phosphor";
export interface LibraryPrefs extends IconStyle {
  format: IconFormat;
  /** Which icons are shown. Phosphor has no stroke: its weight is the choice. */
  iconSet: IconSet;
  weight: PhosphorWeight;
}

/** Wide screens show the icon's details beside the grid; phones open them in a sheet. */
const WIDE = "(min-width: 1024px)";
function useWide() {
  return useSyncExternalStore(
    (on) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", on);
      return () => mq.removeEventListener("change", on);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

/** Any number: typed text is kept as typed, and used once it's a number above zero. */
function Free({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    setText((t) => (Number(t) === value ? t : String(value)));
  }, [value]);
  return (
    <input
      type="number"
      step="any"
      min="0"
      aria-label={label}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (n > 0) onChange(n);
      }}
      className="h-8 w-16 rounded-lg border border-border bg-surface px-2 text-xs text-foreground focus-visible:border-primary focus-visible:outline-none"
    />
  );
}

function Code({ code }: { code: string }) {
  return (
    <pre className="max-h-72 overflow-auto whitespace-pre-wrap wrap-anywhere bg-surface px-3 py-2.5 font-mono text-[12px] leading-relaxed text-zinc-300">
      <code dangerouslySetInnerHTML={{ __html: highlight(code) }} />
    </pre>
  );
}

export function IconLibrary({
  icons,
  all,
  prefs,
  setPrefs,
  selected,
  select,
  lib,
  openInMaker,
  seed,
  picks,
  setPicks,
  builtIn,
  getFile,
  picking,
}: {
  /** The icons shown in the grid: Lucide, or one weight of Phosphor. */
  icons: Icon[];
  /** Every icon loaded, for the ticked ones (they can be of either set and any weight). */
  all: Icon[];
  prefs: LibraryPrefs;
  setPrefs: (p: Partial<LibraryPrefs>) => void;
  selected: Icon;
  select: (name: string) => void;
  lib: Library;
  openInMaker: (name: string) => void;
  seed?: { q: string } | null;
  picks: Picks;
  setPicks: (p: Picks) => void;
  /** The icons the components draw by themselves. */
  builtIn: string[];
  getFile: () => void;
  /** Ticking icons for your file. Without it, this is the plain library. */
  picking: boolean;
}) {
  const ticked = useMemo(() => new Set(picks.names), [picks.names]);
  const { size: fileSize, count } = useFile(picks, all);
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const read = async (file: File) => {
    const opened = file.size > SPRITE_LIMIT ? null : openFile(await file.text());
    if (!opened) return setMessage({ bad: true, text: `${file.name} isn't an icon file. Choose your ${SPRITE_FILE}.` });
    setPicks(opened);
    setMessage({ bad: false, text: `Read ${file.name}. Its ${opened.names.length === 1 ? "icon is" : `${opened.names.length} icons are`} ticked. Tick more to add them.` });
  };
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (seed) setQuery(seed.q);
  }, [seed]);
  const [category, setCategory] = useState<string | null>(null);
  const phosphor = prefs.iconSet === "phosphor";
  useEffect(() => {
    setCategory(null);
    setLimit(PAGE);
  }, [prefs.iconSet]);
  const [limit, setLimit] = useState(PAGE);
  const [sheet, setSheet] = useState(false);
  const wide = useWide();
  const opener = useRef<HTMLElement | null>(null);
  const closeSheet = () => {
    setSheet(false);
    opener.current?.focus();
  };
  const q = useDeferredValue(query);
  const found = useMemo(() => searchIcons(icons, q, category), [icons, q, category]);
  const shown = found.slice(0, limit);
  const searchRef = useRef<HTMLInputElement>(null);
  // The search bar's height (it wraps on narrower screens), so the details panel sits just below it.
  const barRef = useRef<HTMLDivElement>(null);
  const [barHeight, setBarHeight] = useState(120);
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBarHeight(Math.ceil(el.getBoundingClientRect().height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const closeRef = useRef<HTMLButtonElement>(null);

  // "/" jumps to the search box; Escape closes the sheet on phones.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement | null)?.tagName ?? "")) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape" && document.querySelector('[role="dialog"][aria-modal="true"]')) closeSheet();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!sheet) return;
    closeRef.current?.focus();
    // The page behind the sheet stays still.
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = was;
    };
  }, [sheet]);
  useEffect(() => {
    if (wide) setSheet(false);
  }, [wide]);

  const pick = (name: string, from: HTMLElement) => {
    select(name);
    opener.current = from;
    if (!wide) setSheet(true);
  };

  const style: IconStyle = {
    size: prefs.size,
    stroke: prefs.stroke,
    color: prefs.color,
  };
  const code = prefs.format === "blade" ? iconCode(selected, prefs.format, style) : formatHtml(iconCode(selected, prefs.format, style));
  const btnFormat = prefs.format === "svg" ? "html" : prefs.format;
  const btnCode = btnFormat === "blade" ? buttonCode(selected, btnFormat, prefs.stroke) : formatHtml(buttonCode(selected, btnFormat, prefs.stroke));
  const own = prefs.color.startsWith("#") ? prefs.color : "";
  const pngColor = own || { text: "#18181b", muted: "#71717a", primary: lib.theme.settings.colors.primary, success: lib.theme.settings.colors.success, danger: lib.theme.settings.colors.danger }[prefs.color as (typeof COLORS)[number]];
  const savePng = async () => {
    const svg = selected.fill
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" fill="${pngColor}">${selected.inner}</svg>`
      : makerSvg(
      {
        ...DEFAULT_MAKER,
        icon: selected.name,
        shape: "none",
        scale: 100,
        fg: pngColor,
        stroke: prefs.stroke,
      },
      selected.inner,
      256,
      { forFile: true },
    );
    downloadBlob(await svgToPng(svg, 256), `${selected.name}.png`);
  };
  const demoIcon = selected.fill
    ? `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${selected.inner}</svg>`
    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${prefs.stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${selected.inner}</svg>`;
  const demo = `<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:14px">
<button type="button" class="ui-btn">${demoIcon}Add to cart</button>
<button type="button" class="ui-btn ui-btn-outline">Checkout${demoIcon}</button>
<button type="button" class="ui-btn ui-btn-icon" aria-label="Open cart" title="Open cart">${demoIcon}</button>
</div>`;

  const panel = (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-3">
        <h2 className="min-w-0 truncate font-mono text-[15px] font-semibold">{selected.name}</h2>
        <div className="flex items-center gap-1.5">
          {picking && (
            <button type="button" aria-pressed={isTicked(ticked, selected)} onClick={() => setPicks(toggle(picks, selected))} className={cn(plainButton, "h-7 px-2 text-xs aria-pressed:border-primary aria-pressed:bg-accent")}>
              {isTicked(ticked, selected) && <Check className="size-3.5" aria-hidden="true" />}
              {isTicked(ticked, selected) ? "Ticked" : "Tick it"}
            </button>
          )}
          <CopyButton text={selected.name} label={`Copy the name ${selected.name}`} />
          <button
            ref={closeRef}
            type="button"
            onClick={closeSheet}
            aria-label="Close"
            className={cn("grid size-7 place-items-center rounded-md text-muted-foreground hover:text-foreground", wide && "hidden")}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-b border-border p-3.5">
        <div className="grid grid-cols-2 gap-2">
          <div className="relative grid aspect-4/3 place-items-center rounded-xl bg-white text-zinc-900">
            <IconSvg icon={selected} size={56} stroke={prefs.stroke} />
            <small className="absolute bottom-1.5 left-2 font-mono text-[10.5px] text-zinc-400">light</small>
          </div>
          <div className="relative grid aspect-4/3 place-items-center rounded-xl bg-[#0f0e14] text-zinc-100 ring-1 ring-border ring-inset">
            <IconSvg icon={selected} size={56} stroke={prefs.stroke} />
            <small className="absolute bottom-1.5 left-2 font-mono text-[10.5px] text-zinc-400">dark</small>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3.5">
          {[16, 20, 24, 32, 48].map((s) => (
            <div key={s} className="flex flex-col items-center gap-1">
              <IconSvg icon={selected} size={s} stroke={prefs.stroke} />
              <small className="font-mono text-[10.5px] text-muted-foreground">{s}</small>
            </div>
          ))}
        </div>
        {selected.aliases.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Also called <span className="font-mono text-foreground">{selected.aliases.join(", ")}</span>.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2.5 border-b border-border p-3.5">
        <h3 className="flex items-baseline justify-between gap-2 text-[13px] font-semibold">
          Copy
          <small className="font-normal text-muted-foreground">
            {prefs.size}px · {selected.fill ? `${WEIGHT_LABELS[prefs.weight].toLowerCase()} weight` : `stroke ${prefs.stroke}`}
          </small>
        </h3>
        <div className="overflow-hidden rounded-xl border border-border">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-1.5 py-1">
            <div role="group" aria-label="Code for" className="flex gap-0.5">
              {FORMATS.map(([f, label]) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={prefs.format === f}
                  onClick={() => setPrefs({ format: f })}
                  className={cn("h-7 rounded-md px-2 text-xs font-medium whitespace-nowrap", prefs.format === f ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {label}
                </button>
              ))}
            </div>
            <CopyButton text={code} label={`Copy ${selected.name} as ${FORMATS.find(([f]) => f === prefs.format)![1]}`} />
          </div>
          <Code code={code} />
        </div>
        <p className="text-xs text-muted-foreground">
          {prefs.format === "blade" ? (
            <>
              Draws from your {SPRITE_FILE}, which needs this icon. Export icons makes the file. Hidden from screen readers by default. If the icon is the only thing that says what it means, add{" "}
              <code className="font-mono text-foreground">label=&quot;…&quot;</code>.
            </>
          ) : prefs.format === "svg" ? (
            <>An SVG file to save. It uses the text colour where it&apos;s shown (black when opened on its own).</>
          ) : (
            <>
              Decorative icons keep <code className="font-mono text-foreground">aria-hidden=&quot;true&quot;</code>. If the icon stands alone, give its button an{" "}
              <code className="font-mono text-foreground">aria-label</code>.{prefs.format === "html" && ` Needs ui.css, and this icon in your ${SPRITE_FILE}.`}
            </>
          )}
        </p>
      </div>

      <div className="flex flex-col gap-2.5 border-b border-border p-3.5">
        <h3 className="flex items-baseline justify-between gap-2 text-[13px] font-semibold">
          In a button <small className="font-normal text-muted-foreground">{lib.theme.label}</small>
        </h3>
        <div className="overflow-hidden rounded-xl border border-border">
          <LazyFrame title={`${selected.name} in buttons`} html={demo} theme={{ css: lib.css, mode: "light", font: lib.font }} minHeight={66} />
        </div>
        <div className="overflow-hidden rounded-xl border border-border">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-3 py-1">
            <span className="text-[11.5px] text-muted-foreground">{btnFormat === "blade" ? "Blade" : "HTML"}</span>
            <CopyButton text={btnCode} label={`Copy the buttons with ${selected.name}`} />
          </div>
          <Code code={btnCode} />
        </div>
        <p className="text-xs text-muted-foreground">
          A button with only an icon needs a <code className="font-mono text-foreground">label</code>. Screen readers read it out, and it shows as a tooltip.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 p-3.5">
        <button
          type="button"
          onClick={() => downloadBlob(new Blob([svgFile(selected, style)], { type: "image/svg+xml" }), `${selected.name}.svg`)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[13px] font-medium hover:border-primary/60"
        >
          <Download className="size-4" aria-hidden="true" /> SVG
        </button>
        <button type="button" onClick={savePng} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[13px] font-medium hover:border-primary/60">
          <ImageIcon className="size-4" aria-hidden="true" /> PNG
        </button>
        {!selected.fill && (
          <button
            type="button"
            onClick={() => openInMaker(selected.name)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-[13px] font-semibold text-primary-foreground hover:opacity-90"
          >
            <WandSparkles className="size-4" aria-hidden="true" /> Open in Icon maker
          </button>
        )}
      </div>
    </>
  );

  return (
    <section aria-label="Icon library" className="flex flex-col">
      {/* Pinned to the very top (the site header scrolls away), with a solid background so icons don't show through. */}
      <div ref={barRef} className="sticky top-0 z-20 -mx-1 flex flex-col gap-2.5 border-b border-border bg-background px-1 py-2.5 max-sm:static max-sm:z-auto">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            Icons <Seg label="Icon set" value={prefs.iconSet} options={[["lucide", "Lucide"], ["phosphor", "Phosphor"]] as [IconSet, string][]} onChange={(iconSet) => setPrefs({ iconSet })} />
          </span>
          <label className="relative min-w-0 flex-[1_1_280px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE);
              }}
              placeholder="Search icons, for example cart, delete or upload"
              aria-label="Search icons"
              autoComplete="off"
              className="h-10 w-full rounded-lg border border-border bg-card pr-10 pl-9 text-[14.5px] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
            <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-border bg-muted px-1.5 font-mono text-[11px] text-muted-foreground max-sm:hidden">
              /
            </kbd>
          </label>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            Size <Seg label="Icon size" value={prefs.size} options={SIZES.map((s) => [s as number, String(s)])} onChange={(size) => setPrefs({ size })} />
            <Free label="Any size in pixels" value={prefs.size} onChange={(size) => setPrefs({ size })} />
          </span>
          {phosphor ? (
            <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              Weight <Seg label="Icon weight" value={prefs.weight} options={PHOSPHOR_WEIGHTS.map((w) => [w, WEIGHT_LABELS[w]])} onChange={(weight) => setPrefs({ weight })} />
            </span>
          ) : (
            <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              Stroke <Seg label="Stroke width" value={prefs.stroke} options={STROKES.map((s) => [s as number, String(s)])} onChange={(stroke) => setPrefs({ stroke })} />
              <Free label="Any stroke width" value={prefs.stroke} onChange={(stroke) => setPrefs({ stroke })} />
            </span>
          )}
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            Colour <Seg label="Icon colour" value={prefs.color} options={COLORS.map((c) => [c as IconColor, COLOR_NAME[c]])} onChange={(color) => setPrefs({ color })} />
            <ColourButton
              value={own || "#6d28d9"}
              onChange={(hex) => setPrefs({ color: hex as IconColor })}
              label="Your own colour"
              swatches={(["primary", "success", "warning", "danger", "info"] as const).map((n) => ({ name: n, hex: lib.theme.settings.colors[n] }))}
              swatchesTitle="Theme colours"
              className={cn("grid size-8 cursor-pointer place-items-center rounded-lg border focus-visible:outline-2 focus-visible:outline-primary", own ? "border-primary ring-1 ring-primary" : "border-border")}
              style={{ background: own || ANY_COLOUR }}
            >
              {!own && <Plus className="size-4 text-white drop-shadow-[0_0_2px_rgb(0_0_0/.8)]" aria-hidden="true" />}
            </ColourButton>
          </span>
        </div>
        <div role="group" aria-label="Categories" className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {[null, ...(phosphor ? PHOSPHOR_LIBRARY.categories : ICON_LIBRARY.categories)].map((c) => (
            <button
              key={c ?? "all"}
              type="button"
              aria-pressed={category === c}
              onClick={() => {
                setCategory(c);
                setLimit(PAGE);
              }}
              className={cn(
                "h-7.5 shrink-0 rounded-full border px-3 text-[13px] transition",
                category === c ? "border-foreground bg-foreground font-medium text-background" : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {c ?? "All"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid items-start gap-6 pt-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-muted-foreground tabular-nums" aria-live="polite">
              {found.length === icons.length ? `${icons.length.toLocaleString()} icons` : `${found.length.toLocaleString()} of ${icons.length.toLocaleString()} icons`}
            </p>
            <div className={cn("flex flex-wrap gap-1.5", !picking && "hidden")}>
              <button type="button" onClick={() => setPicks(add(picks, builtIn))} className={plainButton}>
                Tick the icons components use
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} className={plainButton}>
                Open my icon file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".svg,image/svg+xml"
                aria-label="Your icon file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void read(file);
                }}
              />
              <button
                type="button"
                onClick={() => {
                  setPicks(startPicks([]));
                  setMessage(null);
                }}
                className={plainButton}
              >
                Clear
              </button>
            </div>
          </div>
          {picking && message && (
            <p role={message.bad ? "alert" : "status"} className={cn("mb-2.5 text-[13px]", message.bad ? "text-amber-300" : "text-emerald-400")}>
              {message.text}
            </p>
          )}
          {found.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-muted-foreground">
              <b className="text-foreground">No icons match “{query}”.</b>
              <br />
              Try a simpler word, like{" "}
              {["user", "arrow", "file"].map((w, i) => (
                <span key={w}>
                  {i > 0 && ", "}
                  <button type="button" className="text-primary underline underline-offset-2" onClick={() => setQuery(w)}>
                    {w}
                  </button>
                </span>
              ))}
              {category && (
                <>
                  , or{" "}
                  <button type="button" className="text-primary underline underline-offset-2" onClick={() => setCategory(null)}>
                    search all categories
                  </button>
                </>
              )}
              .
            </div>
          ) : (
            <ul style={own ? { color: own } : undefined} className={cn("grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1.5 max-sm:grid-cols-[repeat(auto-fill,minmax(80px,1fr))]", !own && COLOR_CLASS[prefs.color as (typeof COLORS)[number]])}>
              {shown.map((icon) => {
                const on = picking && isTicked(ticked, icon);
                return (
                  <li key={icon.name} className="relative [contain-intrinsic-size:96px_92px] [content-visibility:auto]">
                    <button
                      type="button"
                      aria-pressed={icon.name === selected.name}
                      title={icon.name}
                      onClick={(e) => pick(icon.name, e.currentTarget)}
                      className={cn(
                        "group flex aspect-[1/0.92] w-full flex-col items-center justify-center gap-2 rounded-xl border bg-card px-1.5 py-2 hover:border-border hover:bg-muted aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:shadow-[0_0_0_1px_var(--primary)]",
                        on ? "border-primary/45" : "border-transparent",
                      )}
                    >
                      <IconSvg icon={icon} size={Math.min(prefs.size, 48)} stroke={prefs.stroke} className="transition-transform duration-150 group-hover:scale-110 motion-reduce:transition-none" />
                      <span className="max-w-full truncate text-[11px] text-muted-foreground">{icon.base ?? icon.name}</span>
                    </button>
                    {picking && (
                      <button
                        type="button"
                        aria-label={`Tick ${icon.name}`}
                        aria-pressed={on}
                        onClick={() => setPicks(toggle(picks, icon))}
                        className={cn("absolute top-1.5 right-1.5 grid size-5.5 place-items-center rounded-md border", on ? "border-primary bg-primary text-primary-foreground" : "border-zinc-600 text-transparent hover:border-primary")}
                      >
                        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {found.length > limit && (
            <div className="mt-4 flex justify-center">
              <button type="button" onClick={() => setLimit((l) => l + 480)} className="h-9 rounded-lg border border-border bg-card px-4 text-sm font-medium hover:border-primary/60">
                Show more ({(found.length - limit).toLocaleString()} left)
              </button>
            </div>
          )}
        </div>

        {wide ? (
          <aside
            aria-label={`Icon: ${selected.name}`}
            style={{ top: barHeight + 16, maxHeight: `calc(100vh - ${barHeight + 32}px)` }}
            className="sticky min-w-0 overflow-y-auto rounded-2xl border border-border bg-card"
          >
            {panel}
          </aside>
        ) : (
          sheet &&
          createPortal(
            // On body: the page's entrance animation leaves a transform that would pin "fixed" to the page instead of the screen.
            <>
              <div className="fixed inset-0 z-[60] bg-black/55 motion-safe:animate-[fade-in-kf_.2s_ease-out]" onClick={closeSheet} aria-hidden="true" />
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Icon: ${selected.name}`}
                className="fixed inset-x-0 bottom-0 z-[61] max-h-[85vh] overflow-y-auto overscroll-contain rounded-t-2xl border border-b-0 border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-30px_60px_-10px_rgb(0_0_0/.8)] motion-safe:animate-[enter-up_.3s_cubic-bezier(.2,.8,.2,1)]"
              >
                {panel}
              </div>
            </>,
            document.body,
          )
        )}
      </div>

      {picking && (
      <div className="sticky bottom-3 z-10 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/45 bg-card px-4 py-3 shadow-[0_10px_40px_-10px_rgb(0_0_0/.8)]">
        <p role="status" aria-label="Your icons" className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
          <b className="font-semibold tabular-nums">{countText(count)}</b>
          <span className="text-[13px] text-muted-foreground tabular-nums">File size {fileSize}</span>
        </p>
        <button type="button" onClick={getFile} disabled={!count && !picks.others.length} className={primaryButton}>
          Get these icons
        </button>
      </div>
      )}
    </section>
  );
}
