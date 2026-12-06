"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A small heading over a part of the details. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-[13px] font-medium text-muted-foreground">{title}</h4>
      {children}
    </section>
  );
}

/** The big square at the top of the details: a colour (background) or a glyph (children). */
export function Lead({ children, background, className }: { children?: ReactNode; background?: string; className?: string }) {
  return (
    <span className={cn("grid size-[46px] shrink-0 place-items-center overflow-hidden rounded-[13px] bg-muted text-xl font-semibold text-foreground ring-1 ring-inset ring-white/15", className)} style={background ? { background } : undefined} aria-hidden="true">
      {children}
    </span>
  );
}

/** One option in a list: a sample, a name and what it does. */
export function Choice({ selected, onClick, lead, title, desc, titleStyle }: { selected: boolean; onClick: () => void; lead?: ReactNode; title: string; desc?: string; titleStyle?: React.CSSProperties }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn("flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", selected ? "border-primary bg-primary/10 shadow-[0_0_0_1px_var(--primary)]" : "border-border bg-card hover:border-primary/45")}
    >
      {lead}
      <span className="flex min-w-0 flex-col">
        <b className="text-[15px] font-semibold" style={titleStyle}>
          {title}
        </b>
        {desc && <span className="text-[13px] text-muted-foreground">{desc}</span>}
      </span>
    </button>
  );
}
