"use client";

import { RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { lorem, type LoremFormat, type LoremKind, loremOut, type LoremWords } from "@/lib/text/lorem";
import { Card, CopyMain, Field, Toggle } from "../creator/parts";
import { Counter } from "./Counter";

const START_COUNT: Record<LoremKind, number> = { paragraphs: 3, sentences: 5, words: 50 };
const MAX: Record<LoremKind, number> = { paragraphs: 100, sentences: 500, words: 10000 };

export function LoremIpsum() {
  const [kind, setKind] = useState<LoremKind>("paragraphs");
  const [count, setCount] = useState(3);
  const [words, setWords] = useState<LoremWords>("latin");
  const [format, setFormat] = useState<LoremFormat>("plain");
  const [heading, setHeading] = useState(false);
  const [start, setStart] = useState(true);
  // The same text until you press New text, so the preview doesn't jump while you change the format.
  const [seed, setSeed] = useState(7);

  const paras = useMemo(() => lorem({ kind, count, words, start, seed }), [kind, count, words, start, seed]);
  const text = loremOut(paras, format, heading && format !== "plain");
  const wordCount = paras.join(" ").split(/\s+/).filter(Boolean).length;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <Card label="Options">
        <Field label="Make">
          <Segmented
            label="Make"
            value={kind}
            onChange={(k) => {
              setKind(k);
              setCount(START_COUNT[k]);
            }}
            options={[
              { value: "paragraphs", label: "Paragraphs" },
              { value: "sentences", label: "Sentences" },
              { value: "words", label: "Words" },
            ]}
          />
        </Field>
        <Field id="lorem-n" label="How many">
          <Counter id="lorem-n" label="How many" value={count} onChange={setCount} min={1} max={MAX[kind]} />
        </Field>
        <Field label="Words" hint={words === "english" ? "Real English words in nonsense order, so layouts show real word lengths." : "The classic filler designers have used for decades."}>
          <Segmented
            label="Words"
            value={words}
            onChange={setWords}
            options={[
              { value: "latin", label: "Classic Latin" },
              { value: "english", label: "English-like" },
            ]}
          />
        </Field>
        <Field label="Format">
          <Segmented
            label="Format"
            value={format}
            onChange={setFormat}
            options={[
              { value: "plain", label: "Plain" },
              { value: "html", label: "HTML" },
              { value: "markdown", label: "Markdown" },
            ]}
          />
        </Field>
        {format !== "plain" && <Toggle id="lorem-h" label="Add a heading" checked={heading} onChange={setHeading} />}
        <Toggle id="lorem-start" label="Start with “Lorem ipsum dolor sit amet”" checked={start} onChange={setStart} />
        <div className="flex flex-wrap gap-2">
          <CopyMain text={text} label="Copy text" done="Copied the text" />
          <Button variant="outline" size="lg" onClick={() => setSeed(Math.floor(Math.random() * 1e6) + 1)}>
            <RefreshCw aria-hidden="true" />
            New text
          </Button>
        </div>
      </Card>
      <Card label="Preview">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold">Preview</h2>
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {wordCount.toLocaleString()} words · {text.length.toLocaleString()} characters
          </span>
        </div>
        {format === "plain" ? (
          <div className="flex max-h-[40rem] flex-col gap-3 overflow-auto text-[15px] leading-relaxed">
            {paras.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        ) : (
          <pre className="max-h-[40rem] overflow-auto whitespace-pre-wrap rounded-xl bg-surface p-4 font-mono text-[13px] leading-relaxed wrap-anywhere">{text}</pre>
        )}
      </Card>
    </div>
  );
}
