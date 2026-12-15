"use client";

import { useDeferredValue, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { useHandoffText } from "@/lib/store/use-handoff";
import { countText, formatMinutes } from "@/lib/text/count";
import { cn } from "@/lib/utils";

const fmt = (n: number) => n.toLocaleString("en");

export function WordCounter() {
  const [text, setText] = useState("");
  useHandoffText(setText);
  const s = countText(useDeferredValue(text));
  const [limit, setLimit] = useState("");
  const [unit, setUnit] = useState<"words" | "characters">("words");
  const max = Math.floor(Number(limit));
  const used = unit === "words" ? s.words : s.characters;
  const left = max > 0 ? max - used : null;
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
        <section aria-label="Word or character limit" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="wc-limit" className="text-sm font-semibold">
              Limit
            </label>
            <Input
              id="wc-limit"
              inputMode="numeric"
              value={limit}
              onChange={(e) => setLimit(e.target.value.replace(/[^\d]/g, "").slice(0, 7))}
              placeholder="None"
              className="h-9 w-28 text-right tabular-nums"
            />
          </div>
          <Segmented
            label="Count the limit in"
            value={unit}
            options={[
              { value: "words", label: "Words" },
              { value: "characters", label: "Characters" },
            ]}
            onChange={setUnit}
          />
          {left === null ? (
            <p className="text-xs text-muted-foreground">Set a limit, like 500 words for an essay or 280 characters for a post.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className={cn("h-full rounded-full transition-[width] duration-300", left < 0 ? "bg-red-500" : "bg-foreground")} style={{ width: `${Math.min(100, (used / max) * 100)}%` }} />
              </div>
              <p className={cn("text-sm font-medium tabular-nums", left < 0 && "text-red-600 dark:text-red-300")} aria-live="polite">
                {left >= 0 ? `${fmt(left)} ${left === 1 ? unit.slice(0, -1) : unit} left` : `${fmt(-left)} ${left === -1 ? unit.slice(0, -1) : unit} over the limit`}
              </p>
            </div>
          )}
        </section>
        <section aria-label="Readability" className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold">Readability</h3>
          {s.readability ? (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xl font-semibold">{s.readability.label}</span>
                <span className="text-xs tabular-nums text-muted-foreground">Reading ease {s.readability.ease} / 100</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div className="h-full rounded-full bg-foreground" style={{ width: `${s.readability.ease}%` }} />
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                <dt className="text-muted-foreground">School grade</dt>
                <dd className="text-right tabular-nums">{s.readability.grade}</dd>
                <dt className="text-muted-foreground">Words a sentence</dt>
                <dd className="text-right tabular-nums">{s.readability.wordsPerSentence}</dd>
                <dt className="text-muted-foreground">Long sentences</dt>
                <dd className={cn("text-right tabular-nums", s.readability.longSentences > 0 && "font-semibold")}>{s.readability.longSentences}</dd>
              </dl>
              <p className="text-xs text-muted-foreground">
                {s.readability.longSentences > 0 ? "Long sentences have over 25 words. Splitting them makes text easier to read." : "Aim for 60 or more for most readers."} Scores are for English.
              </p>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">Write a few English sentences (20 words or more) to see how easy they are to read.</p>
          )}
        </section>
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
