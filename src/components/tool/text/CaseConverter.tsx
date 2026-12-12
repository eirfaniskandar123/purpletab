"use client";

import { useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { useHandoffText } from "@/lib/store/use-handoff";
import { CASES, type CaseId, convertCase } from "@/lib/text/case";
import { cn } from "@/lib/utils";

export function CaseConverter() {
  const [text, setText] = useState("");
  useHandoffText(setText);
  const [to, setTo] = useState<CaseId>("title");
  const out = convertCase(text, to);
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Change to" className="motion-enter flex flex-wrap gap-2">
        {CASES.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={to === c.id}
            onClick={() => setTo(c.id)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-sm transition-colors",
              to === c.id ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-muted-foreground",
              ["camel", "pascal", "snake", "kebab", "constant", "dot"].includes(c.id) && "font-mono text-[13px]",
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-label="Your text" className="motion-enter flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="case-in" className="font-semibold">
              Your text
            </label>
            <Button variant="ghost" size="sm" disabled={!text} onClick={() => setText("")}>
              Clear
            </Button>
          </div>
          <Textarea id="case-in" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste text, or names like userId and user_id." className="min-h-64 font-sans text-[15px]" />
        </section>
        <section aria-label="Result" className="motion-enter flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="case-out" className="font-semibold">
              {CASES.find((c) => c.id === to)!.label}
            </label>
            <CopyButton text={out} label="Copy the result" />
          </div>
          <Textarea id="case-out" readOnly value={out} placeholder={CASES.find((c) => c.id === to)!.example} className="min-h-64 bg-surface font-sans text-[15px]" />
        </section>
      </div>
    </div>
  );
}
