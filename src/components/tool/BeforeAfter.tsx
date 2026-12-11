"use client";

import { useEffect, useMemo, useState } from "react";
import { formatBytes } from "@/lib/utils";

/** Drag to compare the original and the result. */
export function BeforeAfter({ before, after, name }: { before: Blob; after: Blob; name: string }) {
  const [split, setSplit] = useState(50);
  const urls = useMemo(() => ({ a: URL.createObjectURL(before), b: URL.createObjectURL(after) }), [before, after]);
  useEffect(() => () => {
    URL.revokeObjectURL(urls.a);
    URL.revokeObjectURL(urls.b);
  }, [urls]);

  return (
    <section aria-label={`Before and after: ${name}`} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-semibold">Before and after · {name}</span>
        <span className="text-xs text-muted-foreground">Drag the slider to compare</span>
      </div>
      <div className="relative grid max-h-[420px] place-items-center overflow-hidden rounded-lg bg-checker">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={urls.b} alt="Result" className="max-h-[420px] w-auto max-w-full object-contain" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={urls.a}
          alt="Original"
          className="absolute inset-0 m-auto max-h-[420px] w-auto max-w-full object-contain"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        />
        <span aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-primary shadow-[0_0_12px_var(--glow)]" style={{ left: `${split}%` }} />
        <span className="absolute bottom-2 left-2 rounded-md bg-card/90 px-2 py-1 text-xs font-medium">Before · {formatBytes(before.size)}</span>
        <span className="absolute bottom-2 right-2 rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground">
          After · {formatBytes(after.size)}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={split}
        onChange={(e) => setSplit(Number(e.target.value))}
        aria-label="Compare before and after"
        className="range"
        style={{ ["--pct" as string]: `${split}%` }}
      />
    </section>
  );
}
