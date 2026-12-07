"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ToolBadge } from "@/components/site/ToolBadge";
import { ToolTile } from "@/components/site/ToolTile";
import { stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { CATEGORIES, TOOLS, toolHref, type Category } from "@/tools/registry";

/** Every tool, grouped by what you want to do, with tabs and a search. A link like /tools#convert opens that group. */
export function ToolLibrary() {
  const [cat, setCat] = useState<Category | "all">("all");
  const [q, setQ] = useState("");

  useEffect(() => {
    const id = window.location.hash.slice(1);
    const found = CATEGORIES.find((c) => c.id === id);
    if (found) setCat(found.id);
  }, []);

  const groups = useMemo(() => {
    const s = q.trim().toLowerCase();
    return CATEGORIES.filter((c) => cat === "all" || c.id === cat)
      .map((c) => ({ ...c, tools: TOOLS.filter((t) => t.category === c.id && (!s || `${t.name} ${t.short} ${t.slug}`.toLowerCase().includes(s))) }))
      .filter((g) => g.tools.length);
  }, [cat, q]);

  const tabs: { id: Category | "all"; label: string; count: number }[] = [
    { id: "all", label: "All", count: TOOLS.length },
    ...CATEGORIES.map((c) => ({ id: c.id, label: c.label, count: TOOLS.filter((t) => t.category === c.id).length })),
  ];

  return (
    <section id="tools" aria-labelledby="tools-heading" className="reveal scroll-mt-6 border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-16 sm:px-6">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[12.5px] font-medium tracking-wide text-primary uppercase">Every tool</p>
          <h1 id="tools-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">
            One tool for each job
          </h1>
          <p className="max-w-[62ch] text-muted-foreground">Grouped by what you want to do. Each tool opens with sensible settings, so most jobs take two clicks.</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Filter by group" className="flex max-w-full flex-wrap gap-1 rounded-xl border border-border bg-card p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={cat === t.id}
                onClick={() => setCat(t.id)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13.5px] font-medium transition-[background-color,color,box-shadow] duration-200 ease-smooth active:scale-[0.97]",
                  cat === t.id ? "bg-muted text-foreground shadow-[0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
                <span className="font-mono text-[11px] text-muted-foreground">{t.count}</span>
              </button>
            ))}
          </div>
          <label className="flex h-10 w-full max-w-xs items-center gap-2 rounded-lg border border-border bg-card px-3 text-muted-foreground focus-within:outline-2 focus-within:outline-ring">
            <Search aria-hidden="true" className="size-4" />
            <input
              type="search"
              aria-label="Search tools"
              placeholder="Find a tool, like “heic”"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
        </div>

        {groups.length ? (
          <div className="flex flex-col gap-8">
            {groups.map((g) => (
              <div key={g.id} className="flex flex-col gap-3">
                <h3 className="flex flex-wrap items-baseline gap-x-2.5 text-[17px] font-semibold">
                  {g.label}
                  <small className="text-[13px] font-normal text-muted-foreground">{g.blurb}</small>
                </h3>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
                  {g.tools.map((t, i) => (
                    <li key={t.slug} className="motion-enter" style={stagger(i)}>
                      <Link href={toolHref(t)} className="motion-lift group flex h-full gap-3 rounded-xl border border-border bg-card p-3.5">
                        <ToolTile icon={t.icon} size="sm" className="transition-transform duration-300 ease-smooth group-hover:-rotate-6 group-hover:scale-110" />
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="flex flex-wrap items-center gap-1.5 text-[14.5px] font-semibold">
                            {t.name}
                            <ToolBadge tool={t} className="h-4.5 text-[10.5px]" />
                          </span>
                          <span className="text-[13px] leading-snug text-muted-foreground">{t.short}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">
            No tool matches &ldquo;{q}&rdquo;. Try &ldquo;jpg&rdquo;, &ldquo;pdf&rdquo; or &ldquo;background&rdquo;.
          </p>
        )}
      </div>
    </section>
  );
}
