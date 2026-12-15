"use client";

import { ArrowUpDown } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { useHandoffText } from "@/lib/store/use-handoff";
import { CODECS, type Codec, decode, encode } from "@/lib/text/encode";
import { cn } from "@/lib/utils";

export function EncodeDecode() {
  const [text, setText] = useState("");
  const [codec, setCodec] = useState<Codec>("url");
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  useHandoffText(setText);
  const input = useDeferredValue(text);
  const res = mode === "encode" ? ({ ok: true, text: encode(input, codec) } as const) : decode(input, codec);
  const out = res.ok ? res.text : "";
  const info = CODECS.find((c) => c.id === codec)!;

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Format" className="motion-enter flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Encode or decode"
            value={mode}
            className="w-auto sm:w-64"
            options={[
              { value: "encode", label: "Encode" },
              { value: "decode", label: "Decode" },
            ]}
            onChange={setMode}
          />
          <div role="group" aria-label="Format" className="flex flex-wrap gap-2">
            {CODECS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={codec === c.id}
                onClick={() => setCodec(c.id)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-sm transition-colors",
                  codec === c.id ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-muted-foreground",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{info.hint}</p>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-stretch">
        <section aria-label="Input" className="motion-enter flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="enc-in" className="font-semibold">
              {mode === "encode" ? "Plain text" : `${info.label} to decode`}
            </label>
            <Button variant="ghost" size="sm" disabled={!text} onClick={() => setText("")}>
              Clear
            </Button>
          </div>
          <Textarea
            id="enc-in"
            value={text}
            spellCheck={mode === "encode"}
            onChange={(e) => setText(e.target.value)}
            placeholder={mode === "encode" ? "Type or paste text to encode." : `Paste ${info.label} text to decode.`}
            className={cn("min-h-64 text-[15px]", mode === "encode" ? "font-sans" : "font-mono")}
          />
        </section>
        <div className="flex items-center justify-center">
          <Button
            variant="outline"
            size="icon"
            aria-label="Swap: use the result as the input"
            disabled={!out}
            onClick={() => {
              setText(out);
              setMode(mode === "encode" ? "decode" : "encode");
            }}
          >
            <ArrowUpDown className="lg:rotate-90" />
          </Button>
        </div>
        <section aria-label="Result" className="motion-enter flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="enc-out" className="font-semibold">
              {mode === "encode" ? info.label : "Plain text"}
            </label>
            <CopyButton text={out} label="Copy the result" />
          </div>
          <Textarea
            id="enc-out"
            readOnly
            value={out}
            aria-invalid={!res.ok || undefined}
            placeholder="The result shows here as you type."
            className={cn("min-h-64 bg-surface text-[15px]", mode === "encode" ? "font-mono" : "font-sans")}
          />
          {!res.ok && input.trim() && (
            <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">{res.error}</p>
          )}
        </section>
      </div>
    </div>
  );
}
