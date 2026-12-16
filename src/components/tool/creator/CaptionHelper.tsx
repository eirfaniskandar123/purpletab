"use client";

import { Undo2 } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
import { beforeMore, countFor, graphemes, hashtags, keepBlankLines, moveTagsToEnd, PLATFORMS, removeRepeatTags, removeTags, words } from "@/lib/text/caption";
import { useHandoffText } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { Card, CopyMain, Field, Toggle } from "./parts";

const SAMPLE =
  "Sunday bake: brown butter banana bread 🍌\n\nOne bowl, no mixer, and it keeps for 4 days. The recipe is on the blog, link in bio.\n\nSave this for the weekend ✨\n\n#baking #bananabread #recipe #homebaking #baking #sundaybake #easyrecipes";

const n = (x: number) => x.toLocaleString("en");

/** The caption with its hashtags in a softer colour. */
function Tagged({ text }: { text: string }) {
  const parts = text.split(/(#[\p{L}\p{M}\p{N}_]+)/u);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <span key={i} className="text-sky-700 dark:text-sky-300">
            {p}
          </span>
        ) : (
          p
        ),
      )}
    </>
  );
}

export function CaptionHelper() {
  const [text, setText] = useState(SAMPLE);
  const [show, setShow] = useState("all");
  const [preview, setPreview] = useState("instagram");
  const [keep, setKeep] = useState(true);
  const [undo, setUndo] = useState<string[]>([]);
  useHandoffText(setText);
  const t = useDeferredValue(text);
  const tags = hashtags(t);
  const lower = tags.map((x) => x.toLowerCase());
  const repeats = lower.filter((x, i) => lower.indexOf(x) !== i).length;
  const list = show === "all" ? PLATFORMS : PLATFORMS.filter((p) => p.id === show);
  const shownOn = PLATFORMS.find((p) => p.id === (show === "all" ? preview : show))!;
  const cut = beforeMore(t, shownOn.shown ?? shownOn.max);
  const edit = (fn: (s: string) => string) => {
    const next = fn(text);
    if (next === text) return;
    setUndo((u) => [...u.slice(-19), text]);
    setText(next);
  };
  const over = PLATFORMS.filter((p) => countFor(t, p) > p.max || (p.tags !== undefined && tags.length > p.tags));

  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-4">
        <Card label="Caption">
          <Field id="cap-in" label="Caption" hint={`${n(graphemes(t).length)} characters · ${n(words(t))} words · ${tags.length} hashtag${tags.length === 1 ? "" : "s"}`}>
            <Textarea id="cap-in" value={text} onChange={(e) => setText(e.target.value)} className="min-h-52 font-sans text-[15px] leading-relaxed" />
          </Field>
          {text === SAMPLE && <p className="-mt-2 text-xs text-muted-foreground">A sample caption. Type or paste your own.</p>}
          <Field label="Hashtags" note={repeats ? `${repeats} repeated` : undefined}>
            {tags.length ? (
              <ul aria-label="Hashtags in the caption" className="flex flex-wrap gap-1.5">
                {tags.map((tag, i) => {
                  const again = lower.indexOf(tag.toLowerCase()) !== i;
                  return (
                    <li key={i} className={cn("rounded-full border px-2.5 py-0.5 text-[13px]", again ? "border-dashed border-amber-600 text-amber-700 dark:border-amber-400 dark:text-amber-300" : "border-border text-muted-foreground")}>
                      {tag}
                      {again && " · repeat"}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No hashtags yet.</p>
            )}
            <div className="mt-1.5 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" disabled={!repeats} onClick={() => edit(removeRepeatTags)}>
                Remove repeats
              </Button>
              <Button variant="outline" size="sm" disabled={!tags.length} onClick={() => edit(moveTagsToEnd)}>
                Move to the end
              </Button>
              <Button variant="outline" size="sm" disabled={!tags.length} onClick={() => edit(removeTags)}>
                Remove all
              </Button>
            </div>
          </Field>
          <Toggle id="cap-keep" label="Keep blank lines when you paste" hint="Some apps squash empty lines. This puts an invisible character on each one." checked={keep} onChange={setKeep} />
          <div className="flex flex-wrap gap-2">
            <CopyMain text={text.trim() ? (keep ? keepBlankLines(text) : text) : ""} label="Copy caption" />
            <Button
              variant="outline"
              size="lg"
              disabled={!undo.length}
              onClick={() => {
                setText(undo.at(-1)!);
                setUndo((u) => u.slice(0, -1));
              }}
            >
              <Undo2 aria-hidden="true" />
              Undo
            </Button>
          </div>
        </Card>
        <Card label="Preview">
          <h2 className="font-semibold">{shownOn.shown ? `What ${shownOn.name} shows before "more"` : `How it looks on ${shownOn.name}`}</h2>
          <div className="flex max-w-md flex-col gap-2.5 rounded-xl border border-border bg-background p-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span aria-hidden="true" className="size-7 rounded-full bg-linear-to-br from-input to-muted" />
              yourname
            </div>
            <div aria-hidden="true" className="aspect-video rounded-lg bg-linear-to-br from-orange-300 via-rose-400 to-violet-600" />
            <p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">
              {t.trim() ? <Tagged text={cut.shown} /> : <span className="text-muted-foreground">Your caption shows here.</span>}
              {cut.cut && <span className="text-muted-foreground">… more</span>}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">A plain preview, not a copy of the app. Apps also cut at line breaks, so the first line matters most.</p>
        </Card>
      </div>

      <aside aria-label="Fits on" className="motion-enter flex min-w-0 flex-[1_1_300px] flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Fits on</h2>
          <SelectMenu
            label="Show"
            size="sm"
            value={show}
            onChange={setShow}
            className="w-44"
            items={[{ value: "all", label: "All apps" }, ...PLATFORMS.map((p) => ({ value: p.id, label: p.name }))]}
          />
        </div>
        {show === "all" && (
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {over.length ? `Too long or too many hashtags for ${over.map((p) => p.name).join(", ")}.` : "Fits on every app."} Pick a row to preview it.
          </p>
        )}
        <ul className="flex flex-col gap-0.5">
          {list.map((p) => {
            const c = countFor(t, p);
            const long = c > p.max;
            const tooMany = p.tags !== undefined && tags.length > p.tags;
            const on = shownOn.id === p.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={show === "all" ? on : undefined}
                  onClick={() => setPreview(p.id)}
                  className={cn("grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 rounded-xl border px-3 py-2 text-left transition-colors", on ? "border-border bg-surface" : "border-transparent hover:bg-surface")}
                >
                  <span className="text-sm font-medium">{p.name}</span>
                  <span className={cn("text-[13px] whitespace-nowrap tabular-nums", long ? "font-semibold text-destructive" : "text-muted-foreground")}>
                    {n(c)} / {n(p.max)}
                    {long && ` · ${n(c - p.max)} over`}
                  </span>
                  <span className="relative col-span-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <span className={cn("absolute inset-y-0 left-0 rounded-full", long ? "bg-destructive" : "bg-foreground")} style={{ width: `${c ? Math.max(1.5, Math.min(100, (c / p.max) * 100)) : 0}%` }} />
                    {p.shown && <span className="absolute inset-y-0 w-0.5 bg-muted-foreground/70" style={{ left: `${(p.shown / p.max) * 100}%` }} />}
                  </span>
                  <span className="col-span-2 text-xs leading-relaxed text-muted-foreground">
                    {tooMany && (
                      <strong className="font-semibold text-destructive">
                        {tags.length} hashtags: {p.name} takes {p.tags}.{" "}
                      </strong>
                    )}
                    {p.note}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-xs leading-relaxed text-muted-foreground">These are the limits the apps use as far as we know (December 2026). Apps change them, so check before you post a caption right on the line.</p>
      </aside>
    </div>
  );
}
