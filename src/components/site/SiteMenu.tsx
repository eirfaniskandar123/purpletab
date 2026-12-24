"use client";

import { BookOpen, Menu } from "lucide-react";
import Link from "next/link";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { GUIDES_HREF, GUIDES_LINE } from "@/guides/list";
import { AI_HREF, AI_ICON, AI_SHORT, AI_TOOLS } from "@/tools/ai-tools";
import { barSections, hasPage, liveItemsOf, moreSections, type Section } from "@/tools/sections";

/** Where a section's link goes: its page, or its first tool until it has a page. */
export const sectionLink = (s: Section) => (hasPage(s) ? s.href : (liveItemsOf(s)[0]?.href ?? s.href));

/** The menu, in the same order as the bar: the main sections, AI tools, the rest, then the guides. */
function menuRows() {
  const row = (s: Section) => ({ name: s.name, href: sectionLink(s), icon: s.icon, line: `${s.line} ${liveItemsOf(s).length} tools.` });
  return [...barSections().map(row), { name: "AI tools", href: AI_HREF, icon: AI_ICON, line: `${AI_SHORT} ${AI_TOOLS.length} tools.` }, ...moreSections().map(row), { name: "Guides", href: GUIDES_HREF, icon: BookOpen, line: GUIDES_LINE }];
}

/** The Menu button, and the panel with every section that it opens. */
export function SiteMenu({ className }: { className?: string }) {
  return (
    <Sheet>
      <SheetTrigger className={className} aria-label="Open menu">
        <Menu className="size-4" aria-hidden="true" /> <span>Menu</span>
      </SheetTrigger>
      <SheetContent>
        <SheetTitle>Sections</SheetTitle>
        <nav aria-label="All sections" className="flex flex-col gap-2 pt-2">
          {menuRows().map((r) => (
            <SheetClose asChild key={r.name}>
              <Link href={r.href} className="flex items-start gap-3 rounded-xl bg-muted p-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-card">
                  <r.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <b className="block font-semibold">{r.name}</b>
                  <span className="text-[13px] text-muted-foreground">{r.line}</span>
                </span>
              </Link>
            </SheetClose>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
