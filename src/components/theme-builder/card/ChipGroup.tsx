import type { ReactNode } from "react";

/** A titled row of chips. The note is one short line under the title. */
export function ChipGroup({ title, note, accent, children }: { title: string; note?: string; /** Colours it for what is new, like your own colours. */ accent?: boolean; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline gap-x-2.5">
        <h3 className={accent ? "text-[13.5px] font-semibold text-success" : "text-[13.5px] font-semibold"}>{title}</h3>
        {note && <p className="text-[13px] text-muted-foreground">{note}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}
