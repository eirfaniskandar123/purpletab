"use client";

import { ChevronRight, Menu, Search } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { hasPage, inSentence, liveItemsOf, type Section, sectionById, type SectionId } from "@/tools/sections";

const itemCls = (on: boolean) =>
  cn("flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[14px] transition-colors", on ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground");

/** The section's sidebar, like the Components page: a filter, Overview, and groups that fold. */
function SectionNav({ s, current }: { s: Section; current: string }) {
  const [filter, setFilter] = useState("");
  const home = s.groups.find((g) => g.items.some((i) => i.href === current))?.name;
  const [opened, setOpened] = useState<string[]>([home ?? s.groups[0].name]);
  const f = filter.trim().toLowerCase();
  const groups = s.groups.map((g) => ({ ...g, items: f ? g.items.filter((i) => i.name.toLowerCase().includes(f)) : g.items })).filter((g) => g.items.length);
  return (
    <div className="flex flex-col gap-0.5">
      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={`Filter ${s.id === "bootstrap" ? "Bootstrap+" : inSentence(s)}`}
          aria-label={`Filter ${s.title}`}
          className="h-9 w-full rounded-lg border border-border bg-card pl-8 pr-2 text-sm"
        />
      </label>
      {!f && hasPage(s) && (
        <Link href={s.href} aria-current={current === s.href ? "page" : undefined} className={cn(itemCls(current === s.href), "font-medium text-foreground")}>
          <s.icon className="size-4 shrink-0" aria-hidden="true" />
          Overview
          <span className="ml-auto font-mono text-[11px] font-normal text-muted-foreground">{liveItemsOf(s).length}</span>
        </Link>
      )}
      <hr className="mx-1 my-2 border-border" />
      {groups.map((g) => {
        const open = !!f || opened.includes(g.name);
        // Read the new state now: React may run the update later, when the event's currentTarget is already null.
        const onToggle = (e: React.SyntheticEvent<HTMLDetailsElement>) => {
          const now = e.currentTarget.open;
          if (f || now === open) return;
          setOpened((o) => (now ? (o.includes(g.name) ? o : [...o, g.name]) : o.filter((n) => n !== g.name)));
        };
        return (
          <details key={g.name} open={open} className="group/nav" onToggle={onToggle}>
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground group-open/nav:text-foreground [&::-webkit-details-marker]:hidden">
              <ChevronRight className="size-3.5 shrink-0 transition-transform group-open/nav:rotate-90" aria-hidden="true" />
              {g.name}
              <span className="ml-auto font-mono text-[11px] font-normal text-muted-foreground">{g.items.length}</span>
            </summary>
            <ul className="mb-2 ml-[15px] mt-0.5 flex flex-col gap-px border-l border-border pl-2.5">
              {g.items.map((i) => (
                <li key={i.name}>
                  {i.live ? (
                    <Link href={i.href} aria-current={i.href === current ? "page" : undefined} className={itemCls(i.href === current)}>
                      <i.icon className="size-4 shrink-0" aria-hidden="true" />
                      {i.name}
                    </Link>
                  ) : (
                    <span className="flex items-center gap-2.5 px-2 py-1.5 text-[14px] text-muted-foreground/70" title="Coming soon">
                      <i.icon className="size-4 shrink-0" aria-hidden="true" />
                      {i.name}
                      <span className="ml-auto text-[11px]">Soon</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </details>
        );
      })}
      {f && !groups.length && <p className="px-2 py-1.5 text-sm text-muted-foreground">Nothing matches “{filter.trim()}”.</p>}
    </div>
  );
}

/** A section's page or tool, with its sidebar beside it (a drawer on smaller screens). */
export function SectionLayout({ section, current, children }: { section: SectionId; current: string; children: ReactNode }) {
  const s = sectionById(section)!;
  return (
    <div className="mx-auto grid max-w-7xl lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside aria-label={s.title} className="sticky top-0 hidden max-h-dvh self-start overflow-y-auto border-r border-border px-3 pb-10 pt-6 lg:block">
        <SectionNav s={s} current={current} />
      </aside>
      <div className="min-w-0">
        <div className="px-4 pt-5 sm:px-6 lg:hidden">
          <Sheet>
            <SheetTrigger className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium">
              <Menu className="size-4" aria-hidden="true" /> {s.title}
            </SheetTrigger>
            <SheetContent>
              <SheetTitle>{s.title}</SheetTitle>
              <SectionNav s={s} current={current} />
            </SheetContent>
          </Sheet>
        </div>
        {children}
      </div>
    </div>
  );
}
