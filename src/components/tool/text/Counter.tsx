"use client";

import { Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";

/** A number you can type into, or step with − and + (and the arrow keys). Kept between min and max. */
export function Counter({ id, label, value, onChange, min = 1, max = 100, step = 1, unit }: { id: string; label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const set = (v: number) => onChange(Math.max(min, Math.min(max, Number.isFinite(v) ? Math.round(v) : min)));
  return (
    <div className="flex h-10 w-fit items-center rounded-lg border border-input bg-background">
      <button type="button" aria-label={`${label}: ${unit ? "less" : "fewer"}`} disabled={value <= min} onClick={() => set(value - step)} className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40">
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <input
        id={id}
        inputMode="numeric"
        value={draft}
        onChange={(e) => {
          const t = e.target.value.replace(/\D/g, "");
          setDraft(t);
          const n = parseInt(t, 10);
          if (n >= min && n <= max) onChange(n);
        }}
        onBlur={() => set(parseInt(draft, 10))}
        onKeyDown={(e) => {
          if (e.key === "Enter") set(parseInt(draft, 10));
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          set(value + (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1));
        }}
        className={`h-9 bg-transparent text-[15px] tabular-nums outline-none ${unit ? "w-11 text-right" : "w-16 text-center"}`}
      />
      {unit && <span className="pl-0.5 pr-1.5 text-[13px] text-muted-foreground">{unit}</span>}
      <button type="button" aria-label={`${label}: more`} disabled={value >= max} onClick={() => set(value + step)} className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40">
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
