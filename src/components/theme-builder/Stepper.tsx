"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export const STEPS = ["Start", "Colour", "Text", "Shape", "Motion", "Export"] as const;

/** The six steps across the top. Done steps show a tick. */
export function Stepper({ step, onStep, dimFrom }: { step: number; onStep: (n: number) => void; /** Steps from here on are dimmed (after an update-only run). */ dimFrom?: number }) {
  return (
    <nav aria-label="Steps" className="mx-auto w-full max-w-[1180px] overflow-x-auto">
      <ol className="grid min-w-[34rem] grid-cols-6 gap-3">
        {STEPS.map((name, i) => (
          <li key={name}>
            <button
              type="button"
              aria-current={i === step ? "step" : undefined}
              onClick={() => onStep(i)}
              className={cn(
                "group flex w-full flex-col gap-2 text-left text-[13px] focus-visible:outline-none",
                i === step ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
                dimFrom !== undefined && i >= dimFrom && "opacity-50",
              )}
            >
              <span className={cn("h-[3px] w-full rounded-full group-focus-visible:ring-2 group-focus-visible:ring-ring", i === step ? "bg-primary" : i < step ? "bg-primary/55" : "bg-border")} aria-hidden="true" />
              <span className="flex items-center gap-1.5">
                {i < step ? <Check className="size-3.5 text-success" aria-hidden="true" /> : <span className="font-mono text-xs opacity-70">{i + 1}</span>}
                {name}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
