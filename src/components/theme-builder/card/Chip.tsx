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
  selected,
  onClick,
  add,
  disabled,
}: {
  id: string;
  label: string;
  value?: string;
  dot?: string;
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
      aria-expanded={add ? undefined : !!selected}
      aria-controls={add ? undefined : DETAILS_ID}
      className={cn(
        "inline-flex h-10 max-w-full items-center gap-2 rounded-lg border px-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        add ? "border-dashed border-border text-muted-foreground hover:border-primary/60 hover:text-foreground" : "bg-surface hover:border-primary/45",
        !add && (selected ? "border-primary bg-primary/10 shadow-[0_0_0_1px_var(--primary)]" : "border-border"),
      )}
    >
      {add ? <Plus className="size-4 shrink-0" aria-hidden="true" /> : dot && <span className="size-5 shrink-0 rounded-full ring-1 ring-inset ring-black/15" style={{ background: dot }} aria-hidden="true" />}
      <span className="min-w-0 truncate font-medium">{label}</span>
      {value && <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">{value}</span>}
    </button>
  );
}
