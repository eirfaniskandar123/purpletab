"use client";

import { useDeferredValue, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { useHandoffText } from "@/lib/store/use-handoff";
import { countText, formatMinutes } from "@/lib/text/count";

const fmt = (n: number) => n.toLocaleString("en");

export function WordCounter() {
  const [text, setText] = useState("");
  useHandoffText(setText);
  const s = countText(useDeferredValue(text));
  const stats: [string, string][] = [
    ["Words", fmt(s.words)],
    ["Characters", fmt(s.characters)],
    ["Without spaces", fmt(s.charactersNoSpaces)],
    ["Sentences", fmt(s.sentences)],
    ["Paragraphs", fmt(s.paragraphs)],
    ["Reading time", formatMinutes(s.readingMinutes)],
    ["Speaking time", formatMinutes(s.speakingMinutes)],
    ["Lines", fmt(s.lines)],
  ];
  return (
    <div className="flex flex-wrap items-start gap-6">
      <section aria-label="Your text" className="motion-enter flex min-w-0 flex-[999_1_520px] flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="wc-text" className="font-semibold">
            Your text
          </label>
          <Button variant="ghost" size="sm" disabled={!text} onClick={() => setText("")}>
            Clear
          </Button>
        </div>
        <Textarea id="wc-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste your text here." className="min-h-80 font-sans text-[15px] leading-relaxed" />
        <p className="text-xs text-muted-foreground">Counted as you type. Your text stays in this tab.</p>
      </section>

      <aside aria-label="Counts" className="motion-enter flex min-w-0 flex-[1_1_300px] flex-col gap-4">
        <dl className="grid grid-cols-2 gap-2">
          {stats.map(([k, v], i) => (
            <div key={k} className={i === 0 ? "col-span-2 rounded-2xl border border-border bg-card p-4" : "rounded-xl border border-border bg-card p-3"}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className={i === 0 ? "text-4xl font-semibold tabular-nums tracking-tight" : "text-xl font-semibold tabular-nums"} aria-live={i === 0 ? "polite" : undefined}>
                {v}
              </dd>
            </div>
          ))}
        </dl>
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold">Most used words</h3>
          {s.topWords.length ? (
            <ol className="mt-2 flex flex-col gap-1.5">
              {s.topWords.map((w) => (
                <li key={w.word} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{w.word}</span>
                  <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${(w.count / s.topWords[0].count) * 100}%` }} />
                  </span>
                  <span className="w-6 text-right font-mono text-xs text-muted-foreground">{w.count}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">Words you use more than once show here.</p>
          )}
        </div>
      </aside>
    </div>
  );
}
