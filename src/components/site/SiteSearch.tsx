"use client";

import { ArrowRight, Blocks, BookOpen, Search, Smile } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GUIDE_LIST, guideHref } from "@/guides/list";
import { cn } from "@/lib/utils";
import { LIVE_TOOLS, toolHref } from "@/tools/registry";

const OPEN_EVENT = "purpletab:search";

/** Open the site search from anywhere (the component library's search button uses this). */
export function openSiteSearch() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

interface Entry {
  label: string;
  sub: string;
  href: string;
  kind: "Tools" | "Guides" | "Components" | "Icons";
  /** Extra words to match. */
  words?: string;
}

type ComponentIndex = { label: string; sub: string; href: string; example: boolean }[];
let componentIndex: Promise<ComponentIndex> | null = null;
/** The component list is big, so it loads the first time someone searches. */
function loadComponents(): Promise<ComponentIndex> {
  componentIndex ??= Promise.all([import("@/lib/ui-theme/components"), import("@/lib/ui-theme/utility-pages")]).then(([{ UI_COMPONENTS, GROUPS }, { UTILITY_PAGES, utilityHref }]) => [
    ...UI_COMPONENTS.flatMap((c) => [
      { label: c.name, sub: GROUPS.find((g) => g.id === c.group)?.label ?? "Component", href: `/components/${c.id}`, example: false },
      ...c.examples.map((e) => ({ label: `${c.name}: ${e.title}`, sub: "Example", href: `/components/${c.id}#${e.id}`, example: true })),
    ]),
    { label: "Utilities", sub: "Colour shades, text sizes, corners, shadows, md:", href: "/components/utilities", example: false },
    ...UTILITY_PAGES.map((p) => ({ label: `Utilities: ${p.title}`, sub: p.sample, href: utilityHref(p.slug), example: false })),
    { label: "What's new", sub: "ui.css versions", href: "/components/whats-new", example: false },
    { label: "Using DataTables", sub: "DataTables (jQuery) in your theme", href: "/components/datatables", example: false },
    { label: "Add ui.css", sub: "Set up the components in Laravel and Bootstrap", href: "/components/install", example: false },
    { label: "Class suggestions in VS Code", sub: "Autocomplete for ui- classes in Blade and HTML", href: "/components/install#editor", example: false },
  ]);
  return componentIndex;
}

const TOOL_ENTRIES: Entry[] = LIVE_TOOLS.map((t) => ({ label: t.name, sub: t.short, href: toolHref(t), kind: "Tools", words: t.slug }));
const GUIDE_ENTRIES: Entry[] = GUIDE_LIST.map((g) => ({ label: g.title, sub: g.line, href: guideHref(g), kind: "Guides", words: `${g.slug} guide` }));

/**
 * Ctrl+K (or the search button): tools, guides, components and their examples, and a way into the icons.
 * The homepage has a big search field of its own, so it leaves the button out.
 */
export function SiteSearch({ button = true }: { button?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hl, setHl] = useState(0);
  const [components, setComponents] = useState<ComponentIndex>([]);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    const show = () => {
      opener.current = document.activeElement;
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, show);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => input.current?.focus(), 0);
    loadComponents().then(setComponents, () => setComponents([]));
  }, [open]);

  const results = useMemo(() => {
    const f = q.trim().toLowerCase();
    const match = (e: { label: string; sub: string; words?: string }) => `${e.label} ${e.words ?? ""}`.toLowerCase().includes(f) || (f.length > 2 && e.sub.toLowerCase().includes(f));
    // Names that start with what was typed first, then a word in them, then the rest; whole components before their examples.
    const rank = (c: { label: string; example: boolean }) => {
      const l = c.label.toLowerCase();
      return (l.startsWith(f) ? 0 : new RegExp(`\\b${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(l) ? 2 : 4) + (c.example ? 1 : 0);
    };
    const found = components.filter((c) => (f ? match(c) : !c.example));
    const ranked = f ? found.map((c, i) => [rank(c), i, c] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , c]) => c) : found;
    const comps: Entry[] = ranked.map((c) => ({ label: c.label, sub: c.sub, href: c.href, kind: "Components" }));
    const tools = TOOL_ENTRIES.filter((t) => !f || match(t));
    const guides = GUIDE_ENTRIES.filter((g) => f && match(g));
    const icons: Entry[] = f ? [{ label: `Search icons for “${q.trim()}”`, sub: "1,500+ icons", href: `/icons#search=${encodeURIComponent(q.trim())}`, kind: "Icons" }] : [];
    return [...tools.slice(0, f ? 8 : 6), ...guides, ...comps.slice(0, f ? 8 : 6), ...icons];
  }, [q, components]);

  const close = () => {
    setOpen(false);
    setQ("");
    setHl(0);
    (opener.current as HTMLElement | null)?.focus?.();
  };
  const go = (href: string) => {
    setOpen(false);
    setQ("");
    setHl(0);
    router.push(href);
  };

  const dialog = open && (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/60 px-4 pt-[12vh] motion-safe:animate-[fade-in-kf_.15s_ease-out]" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label="Search" className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl motion-safe:animate-[pop-in_.18s_cubic-bezier(.2,.8,.2,1)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 text-muted-foreground" aria-hidden="true" />
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setHl(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") close();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setHl((h) => Math.min(results.length - 1, h + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setHl((h) => Math.max(0, h - 1));
              }
              if (e.key === "Enter" && results[hl]) go(results[hl].href);
            }}
            placeholder="Search tools, components and icons"
            aria-label="Search tools, components and icons"
            role="combobox"
            aria-expanded="true"
            aria-controls="site-search-results"
            aria-activedescendant={results[hl] ? `site-search-${hl}` : undefined}
            autoComplete="off"
            className="h-13 flex-1 bg-transparent text-base outline-none"
          />
          <kbd className="rounded border border-border px-1.5 font-mono text-[11px] text-muted-foreground">Esc</kbd>
        </div>
        <ul id="site-search-results" role="listbox" aria-label="Results" className="max-h-[52vh] overflow-y-auto p-2">
          {results.map((r, i) => (
            <li key={r.href} role="presentation">
              {(i === 0 || results[i - 1].kind !== r.kind) && <p className="px-3 pt-2 pb-1 text-[11.5px] font-semibold tracking-wide text-muted-foreground uppercase">{r.kind}</p>}
              <button
                id={`site-search-${i}`}
                role="option"
                aria-selected={i === hl}
                type="button"
                onClick={() => go(r.href)}
                onMouseEnter={() => setHl(i)}
                className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm", i === hl && "bg-muted")}
              >
                {r.kind === "Components" ? <Blocks className="size-4 shrink-0 text-primary" aria-hidden="true" /> : r.kind === "Guides" ? <BookOpen className="size-4 shrink-0 text-primary" aria-hidden="true" /> : r.kind === "Icons" ? <Smile className="size-4 shrink-0 text-primary" aria-hidden="true" /> : <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                <span className="min-w-0 truncate">{r.label}</span>
                <span className="ml-auto max-w-[45%] shrink-0 truncate text-xs text-muted-foreground">{r.sub}</span>
              </button>
            </li>
          ))}
          {!results.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">Nothing matches “{q}”. Try “pdf”, “button” or “trash”.</li>}
        </ul>
      </div>
    </div>
  );

  return (
    <>
      {button && <button
        type="button"
        onClick={() => {
          opener.current = document.activeElement;
          setOpen(true);
        }}
        aria-label="Open search (Ctrl K)"
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-[13.5px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground lg:min-w-52 lg:pr-2 lg:pl-3"
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="hidden lg:inline">Search…</span>
        <kbd className="ml-auto hidden rounded border border-border bg-muted px-1.5 font-mono text-[11px] lg:inline">Ctrl K</kbd>
      </button>}
      {/* On body: the header's backdrop blur would otherwise pin "fixed" to the header. */}
      {dialog && createPortal(dialog, document.body)}
    </>
  );
}
