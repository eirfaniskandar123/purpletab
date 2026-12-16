"use client";

import { Check, Link2 } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { CLEAN_DEFAULTS, type CleanOptions, cleanText } from "@/lib/links/clean";
import { useHandoffText } from "@/lib/store/use-handoff";
import { Card, CopyMain, QrButton, SPLIT, Toggle } from "./parts";

export function LinkCleaner() {
  const [text, setText] = useState("");
  const [o, setO] = useState<CleanOptions>(CLEAN_DEFAULTS);
  useHandoffText(setText);
  const input = useDeferredValue(text);
  const r = cleanText(input, o);
  const changed = r.links.filter((l) => l.removed.length).length;
  const onlyLink = r.links.length === 1 && input.trim() === r.links[0].from ? r.text.trim() : "";
  const firstLink = r.links[0] ? (r.links[0].removed.length ? r.links[0].to : r.links[0].from) : "";

  return (
    <div className={SPLIT}>
      <Card label="Your links">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="lc-in" className="font-semibold">
            Links or text
          </label>
          <Button variant="ghost" size="sm" disabled={!text} onClick={() => setText("")}>
            Clear
          </Button>
        </div>
        <Textarea
          id="lc-in"
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          placeholder={"Paste a link, or a whole message with links in it.\n\nhttps://example.com/page?utm_source=newsletter&fbclid=IwAR2"}
          className="min-h-56 font-sans text-[15px] leading-relaxed"
        />
        <div className="flex flex-col gap-4">
          <Toggle id="lc-unwrap" label="Open redirect links" hint="Turns Google, Facebook and other redirect links into the real address." checked={o.unwrap} onChange={(unwrap) => setO({ ...o, unwrap })} />
          <Toggle id="lc-all" label="Remove everything after ?" hint="The shortest link, but some links stop working without their settings." checked={o.all} onChange={(all) => setO({ ...o, all })} />
        </div>
      </Card>

      <Card label="Clean text">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="lc-out" className="font-semibold">
            Clean {onlyLink ? "link" : "text"}
          </label>
          {r.links.length > 0 && (
            <span className="text-xs text-muted-foreground" aria-live="polite">
              {changed} of {r.links.length} {r.links.length === 1 ? "link" : "links"} cleaned · {r.parts} {r.parts === 1 ? "part" : "parts"} removed
            </span>
          )}
        </div>
        <Textarea id="lc-out" readOnly value={r.text} placeholder="The clean text shows here as you type." className="min-h-56 bg-surface font-sans text-[15px] leading-relaxed" />
        <div className="flex flex-wrap gap-2">
          <CopyMain text={r.text} label={onlyLink ? "Copy clean link" : "Copy clean text"} />
          <QrButton text={onlyLink || firstLink} />
        </div>
        {r.links.length > 0 && (
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">What was removed</h2>
            <ul className="flex flex-col overflow-hidden rounded-xl border border-border">
              {r.links.map((l, i) => (
                <li key={i} className="flex gap-2.5 border-t border-border px-3 py-2.5 first:border-t-0">
                  {l.removed.length ? <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> : <Link2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                  <span className="flex min-w-0 flex-col gap-1">
                    <code className="font-mono text-[13px] wrap-anywhere">{l.removed.length ? l.to : l.from}</code>
                    {l.removed.length ? (
                      <span className="flex flex-wrap gap-1">
                        {l.removed.map((p) => (
                          <span key={p} className="rounded bg-muted px-1.5 font-mono text-[12px] text-muted-foreground line-through">
                            {p}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Already clean</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
}
