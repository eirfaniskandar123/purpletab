"use client";

import { useDeferredValue, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { useHandoffText } from "@/lib/store/use-handoff";
import { CLEAN_DEFAULTS, type CleanOptions, cleanText } from "@/lib/text/clean";

type Flag = Exclude<keyof CleanOptions, "blank">;

const FLAGS: { key: Flag; label: string; hint: string }[] = [
  { key: "spaces", label: "Extra spaces", hint: "Double spaces, tabs, and spaces at the start or end of a line" },
  { key: "hidden", label: "Hidden characters", hint: "Zero-width spaces and no-break spaces that copy and paste brings along" },
  { key: "joinLines", label: "Join broken lines", hint: "For text from a PDF or an email, broken in the middle of sentences" },
  { key: "straightQuotes", label: "Straight quotes", hint: "Turns “curly” quotes and ’ into plain \" and '" },
  { key: "html", label: "HTML tags", hint: "Keeps the words, drops the tags, and turns &amp; into &" },
  { key: "duplicates", label: "Repeated lines", hint: "Keeps the first copy of each line" },
  { key: "emoji", label: "Emoji", hint: "Keeps ©, ® and ™" },
];

const fmt = (n: number) => n.toLocaleString("en");

export function TextCleaner() {
  const [text, setText] = useState("");
  const [o, setO] = useState<CleanOptions>(CLEAN_DEFAULTS);
  useHandoffText(setText);
  const input = useDeferredValue(text);
  const out = cleanText(input, o);
  const removed = [...input.replace(/\r\n?/g, "\n")].length - [...out].length;

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="What to clean" className="motion-enter flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">What to clean</h2>
          <button type="button" className="text-xs font-medium text-muted-foreground hover:text-foreground" onClick={() => setO(CLEAN_DEFAULTS)}>
            Reset
          </button>
        </div>
        <div className="grid gap-x-8 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
          {FLAGS.map((f) => (
            <div key={f.key} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 flex-col gap-0.5">
                <Label htmlFor={`clean-${f.key}`}>{f.label}</Label>
                <span className="text-xs text-muted-foreground">{f.hint}</span>
              </span>
              <Switch id={`clean-${f.key}`} checked={o[f.key]} onCheckedChange={(v) => setO({ ...o, [f.key]: v })} />
            </div>
          ))}
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Blank lines</span>
            <Segmented
              label="Blank lines"
              value={o.blank}
              options={[
                { value: "keep", label: "Keep" },
                { value: "one", label: "Max one" },
                { value: "none", label: "Remove" },
              ]}
              onChange={(blank) => setO({ ...o, blank })}
            />
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-label="Your text" className="motion-enter flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="clean-in" className="font-semibold">
              Your text
            </label>
            <Button variant="ghost" size="sm" disabled={!text} onClick={() => setText("")}>
              Clear
            </Button>
          </div>
          <Textarea
            id="clean-in"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste messy text here: from a PDF, a web page, an email or a spreadsheet."
            className="min-h-72 font-sans text-[15px] leading-relaxed"
          />
        </section>
        <section aria-label="Clean text" className="motion-enter flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="clean-out" className="font-semibold">
              Clean text
            </label>
            <CopyButton text={out} label="Copy the clean text" />
          </div>
          <Textarea id="clean-out" readOnly value={out} placeholder="The clean text shows here as you type." className="min-h-72 bg-surface font-sans text-[15px] leading-relaxed" />
          <p className="text-xs text-muted-foreground" role="status" aria-live="polite">
            {!input ? "Cleaned in this tab. Nothing is uploaded." : removed > 0 ? `${fmt(removed)} ${removed === 1 ? "character" : "characters"} removed.` : "Nothing to clean with these settings."}
          </p>
        </section>
      </div>
    </div>
  );
}
