"use client";

import { cn } from "@/lib/utils";

/** A row of mutually exclusive buttons. */
export function Seg<T extends string | number>({
  label,
  value,
  options,
  onChange,
  full,
  disabled,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  full?: boolean;
  disabled?: (v: T) => boolean;
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex-wrap gap-0.5 rounded-lg border border-border bg-surface p-0.5", full ? "flex" : "inline-flex")}>
      {options.map(([v, text]) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={value === v}
          disabled={disabled?.(v)}
          onClick={() => onChange(v)}
          className={cn(
            "h-7 rounded-md px-2.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
            full && "flex-1",
            value === v ? "bg-muted text-foreground shadow-[0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Hint({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-xs text-muted-foreground [&_b]:font-medium [&_b]:text-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.95em] [&_code]:text-foreground", className)}>{children}</p>;
}

export const selectCls = "h-9 min-w-0 rounded-lg border border-border bg-surface px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
