"use client";

import { Search } from "lucide-react";
import { openSiteSearch } from "./SiteSearch";

/** A big search field that opens the site search (Ctrl K). */
export function SearchField({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={openSiteSearch}
      className="mx-auto flex h-12 w-full max-w-lg items-center gap-2.5 rounded-xl border border-border bg-card px-4 text-left text-[15px] text-muted-foreground hover:border-muted-foreground"
    >
      <Search className="size-4.5" aria-hidden="true" />
      <span className="flex-1">{label}</span>
      <kbd className="hidden rounded border border-border bg-muted px-1.5 font-mono text-[11px] sm:inline">Ctrl K</kbd>
    </button>
  );
}
