"use client";

import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export const chipId = (key: string) => `chip-${key}`;
export const DETAILS_ID = "theme-details";

/**
 * One setting in the card, as a button. Clicking it slides its details in on the right.
 * `dot` is a colour or a CSS background (a gradient), shown as a round swatch.
 */
export function Chip({
  id,
  label,
  value,
  dot,
  lead,
  selected,
  onClick,
  add,
  disabled,
}: {
  id: string;
  label: string;
  value?: string;
  dot?: string;
  /** Your own glyph in place of the dot. */
  lead?: React.ReactNode;
  selected?: boolean;
  onClick: () => void;
  /** An "add" chip opens nothing, so it has no expanded state. */
  add?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      id={chipId(id)}
      onClick={onClick}
      disabled={disabled}
      aria-expanded={add && selected === undefined ? undefined : !!selected}
      aria-controls={add && selected === undefined ? undefined : DETAILS_ID}
      className={cn(
        "inline-flex h-9 max-w-full items-center gap-2 rounded-full border pl-2 pr-3.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        add ? "border-dashed border-border pl-3 text-muted-foreground hover:border-primary/60 hover:text-foreground" : "bg-surface hover:border-primary/45",
        selected ? "border-primary bg-primary/10 shadow-[0_0_0_1px_var(--primary)]" : !add && "border-border",
      )}
    >
      {add ? <Plus className="size-4 shrink-0" aria-hidden="true" /> : lead ? <span className="grid size-[26px] shrink-0 place-items-center rounded-lg bg-muted text-[12.5px] font-semibold text-foreground">{lead}</span> : dot && <span className="size-5 shrink-0 rounded-full ring-1 ring-inset ring-black/15" style={{ background: dot }} aria-hidden="true" />}
      <span className="min-w-0 truncate font-medium">{label}</span>
      {value && <span className="min-w-0 truncate text-xs text-muted-foreground">{value}</span>}
    </button>
  );
}
