"use client";

import { useState } from "react";
import { Counter } from "@/components/tool/text/Counter";
import { Segmented } from "@/components/ui/segmented";
import { type Level, LEVELS, LIMITS, plan, size } from "@/guides/scan";
import { cn } from "@/lib/utils";

/** Works out which level gets a scan under a limit, from the sizes of the test scan. */
export function SizePlanner() {
  const [limit, setLimit] = useState(2);
  const [pages, setPages] = useState(10);
  const { rows, pick, title, line, at } = plan(limit, pages);
  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <div className="flex w-full flex-col gap-2 sm:w-auto">
          <span className="text-sm font-semibold">Limit</span>
          <Segmented label="Limit" className="sm:w-80" value={String(limit)} options={LIMITS.map((n) => ({ value: String(n), label: `${n} MB` }))} onChange={(v) => setLimit(Number(v))} />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="guide-pages" className="text-sm font-semibold">
            Pages
          </label>
          <Counter id="guide-pages" label="Pages" value={pages} min={1} max={200} onChange={setPages} />
        </div>
      </div>
      <div role="status">
        <p className="text-xl font-semibold tracking-tight">{title}</p>
        <p className="mt-1 text-[15px] text-muted-foreground">{line}</p>
      </div>
      <div className="relative">
        <div aria-hidden="true" className="relative mb-2 h-5 sm:ml-24 sm:mr-40">
          <span className="absolute -translate-x-1/2 whitespace-nowrap text-[13px] font-semibold transition-[left] duration-300" style={{ left: `clamp(34px, ${at}%, calc(100% - 34px))` }}>
            {limit} MB limit
          </span>
        </div>
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.id} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-[15px] sm:grid-cols-[84px_minmax(0,1fr)_148px]", r.id === pick && "font-semibold")}>
              <span>{r.name}</span>
              <span aria-hidden="true" className="relative order-last col-span-2 h-6 rounded-r bg-muted sm:order-none sm:col-span-1">
                <span className={cn("block h-full rounded-r transition-[width] duration-300", r.id === pick ? "bg-foreground" : "bg-zinc-400 dark:bg-zinc-600")} style={{ width: `${r.width}%` }} />
                <span className="absolute -inset-y-1.5 w-0.5 bg-cta transition-[left] duration-300" style={{ left: `${at}%` }} />
              </span>
              <span className="whitespace-nowrap tabular-nums">
                {size(r.bytes)} <span className="font-normal text-muted-foreground">{r.word}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The same small print from the original and after each level, side by side. */
export function PrintLevels() {
  const [level, setLevel] = useState<Level>("smallest");
  const at = LEVELS.find((l) => l.id === level)!;
  const picture = (src: string, name: string, bytes: number, alt: string) => (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="flex justify-between gap-3 text-[15px] font-semibold">
        {name}
        <span className="font-normal text-muted-foreground">{size(bytes)}</span>
      </figcaption>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/guides/${src}.webp`} width={900} height={658} loading="lazy" alt={alt} className="h-auto w-full rounded-xl border border-border" />
    </figure>
  );
  return (
    <div className="flex flex-col gap-4">
      <Segmented label="Level to compare" className="max-w-sm" value={level} options={LEVELS.map((l) => ({ value: l.id, label: l.name }))} onChange={setLevel} />
      <div className="grid gap-4 sm:grid-cols-2">
        {picture("print-original", "Original", 12609536, "Small print and a round stamp, sharp")}
        {picture(`print-${level}`, at.name, at.bytes, `The same place after ${at.name}`)}
      </div>
      <p role="status" className="max-w-prose text-sm text-muted-foreground">
        {at.look}
      </p>
    </div>
  );
}
