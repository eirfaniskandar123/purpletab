"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export const STEPS = ["Start", "Colours", "Text", "Shape", "Motion", "Export"] as const;

/** The six steps across the top. Done steps show a tick. */
export function Stepper({ step, onStep, dimFrom }: { step: number; onStep: (n: number) => void; /** Steps from here on are dimmed (after an update-only run). */ dimFrom?: number }) {
  return (
    <nav aria-label="Steps" className="mx-auto w-full max-w-[1180px] overflow-x-auto">
      <ol className="flex min-w-max items-center gap-1">
        {STEPS.map((name, i) => (
          <li key={name} className="flex flex-1 items-center gap-1">
            <button
              type="button"
              aria-current={i === step ? "step" : undefined}
              onClick={() => onStep(i)}
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-lg px-2 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                i === step ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                dimFrom !== undefined && i >= dimFrom && "opacity-50",
              )}
            >
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs", i === step ? "border-primary bg-primary text-primary-foreground" : i < step ? "border-primary/60 text-primary" : "border-border")}>
                {i < step ? <Check className="size-3.5" aria-hidden="true" /> : i + 1}
              </span>
              {name}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
