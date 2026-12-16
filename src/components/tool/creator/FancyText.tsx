"use client";

import { Check, Copy } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useCopy } from "@/components/ui-library/Code";
import { Input } from "@/components/ui/input";
import { FANCY_STYLES } from "@/lib/text/fancy";
import { Card, Note } from "./parts";

export function FancyText() {
  const [text, setText] = useState("");
  const input = useDeferredValue(text);
  const shown = input || "Type something";
  const { copied, copy } = useCopy();

  return (
    <div className="flex flex-col gap-4">
      <Card label="Your text">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="ft-in" className="font-semibold">
            Your text
          </label>
          {text && <span className="text-xs text-muted-foreground">{[...text].length} characters</span>}
        </div>
        <Input id="ft-in" value={text} onChange={(e) => setText(e.target.value)} placeholder="Handmade candles, open Saturday" className="h-12 text-lg" autoComplete="off" />
        <Note>These are special characters, not a font. Screen readers may read them letter by letter, and search can&apos;t find them, so keep your name and key words plain. Letters with accents stay as they are.</Note>
      </Card>

      <Card label="Styles">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Pick a style</h2>
          <span className="text-xs text-muted-foreground">Copy one, then paste it anywhere</span>
        </div>
        <ul className="flex flex-col overflow-hidden rounded-xl border border-border">
          {FANCY_STYLES.map((s) => {
            const out = s.make(shown);
            const done = copied === s.id;
            return (
              <li key={s.id} className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">
                    {s.name}
                    {s.note && ` · ${s.note}`}
                  </span>
                  <p className={`text-[19px] leading-snug wrap-anywhere ${input ? "" : "text-muted-foreground"}`}>{out}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Copy ${s.name}`}
                  disabled={!input}
                  onClick={() => copy(s.id, s.make(input))}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[13px] font-medium transition-colors hover:bg-muted disabled:opacity-50"
                >
                  {done ? <Check className="size-4 text-success" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                  {done ? "Copied" : "Copy"}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
