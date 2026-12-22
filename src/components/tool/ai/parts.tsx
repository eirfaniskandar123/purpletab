"use client";

import { X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Block } from "@/components/tool/design/parts";
import { Button } from "@/components/ui/button";
import { firstLoad, getModels, type ModelName } from "@/lib/ai/models";
import { AiFailed, Clock, helpers, Pool, Stopped } from "@/lib/ai/pool";

export type Wait = { kind: "get"; got: number; total: number } | { kind: "work"; done: number; left: string };

/** An error whose message is ready to show. */
export class AiError extends Error {}

export interface AiJob {
  pool: Pool;
  /** 0 to 1. The time left is worked out from it. */
  onDone: (done: number) => void;
  signal: AbortSignal;
}

/**
 * Loads the AI the first time it's needed, runs one job at a time and stops when someone cancels or leaves. If the
 * device can't run several copies side by side, the job starts again with one, unless `count` says how many to use.
 */
export function useAi(names: ModelName[]) {
  const [wait, setWait] = useState<Wait | null>(null);
  const pool = useRef<Pool | null>(null);
  const control = useRef<AbortController | null>(null);
  const models = useRef(names);

  const cancel = useCallback(() => {
    control.current?.abort();
    pool.current?.close();
    pool.current = null;
  }, []);
  useEffect(() => cancel, [cancel]);

  const run = useCallback(
    async <T,>(work: (job: AiJob) => Promise<T>, count?: number): Promise<T> => {
      if (control.current && !control.current.signal.aborted) cancel();
      const c = new AbortController();
      control.current = c;
      let last = 0;
      const show = (w: Wait, now = false) => {
        // The download reports every few kilobytes. Ten updates a second is plenty.
        if (control.current !== c || c.signal.aborted || (!now && performance.now() - last < 100)) return;
        last = performance.now();
        setWait(w);
      };
      const attempt = async (copies: number): Promise<T> => {
        show({ kind: "work", done: 0, left: "" }, true);
        const files = await getModels(models.current, (got, total) => show({ kind: "get", got, total }, got === 0), c.signal).catch((e) => {
          if (c.signal.aborted) throw new Stopped();
          throw new AiError(navigator.onLine === false ? "You’re offline. Connect once to load this tool, and it’s kept for later." : `The tool couldn’t finish loading. Check your connection and try again. (${(e as Error).message})`);
        });
        if (c.signal.aborted) throw new Stopped();
        show({ kind: "work", done: 0, left: "" }, true);
        if (!pool.current || pool.current.closed || pool.current.size !== copies) {
          pool.current?.close();
          const opened = await Pool.open(files, copies);
          if (c.signal.aborted) {
            opened.close();
            throw new Stopped();
          }
          pool.current = opened;
        }
        const clock = new Clock();
        clock.left(0);
        return work({ pool: pool.current, signal: c.signal, onDone: (done) => show({ kind: "work", done, left: clock.left(done) }, done === 0) });
      };
      try {
        const copies = count ?? helpers();
        return await attempt(copies).catch((e) => {
          if (e instanceof AiFailed && copies > 1 && count === undefined && !c.signal.aborted) return attempt(1);
          throw e;
        });
      } catch (e) {
        if (c.signal.aborted) throw new Stopped();
        throw e;
      } finally {
        if (control.current === c) {
          control.current = null;
          setWait(null);
        }
      }
    },
    [cancel],
  );
  return { wait, run, cancel };
}

/** What to say when a job ends badly. Nothing when the visitor stopped it. */
export function aiMessage(e: unknown): string {
  if (e instanceof Stopped) return "";
  if (e instanceof AiFailed) return "The AI stopped partway, most likely because your device ran out of memory. Close some tabs and try again.";
  if (e instanceof Error && e.message) return e.message;
  return "Something went wrong. Try again.";
}

/** Under the drop zone: the sample, and what the first visit loads. */
export function FirstNote({ names, onSample, busy, children }: { names: ModelName[]; onSample: () => void; busy?: boolean; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <Button variant="outline" onClick={onSample} disabled={busy}>
        Try the sample
      </Button>
      <div className="flex max-w-prose flex-col gap-1.5 text-sm leading-relaxed text-muted-foreground">
        {children}
        <p>The first time, this loads {firstLoad(names)} MB. After that it’s kept in your browser, so it starts sooner.</p>
      </div>
    </div>
  );
}

const mb = (n: number) => (n / 1_000_000).toFixed(1);

/** The settings panel while the AI loads or works. */
export function WaitBlock({ wait, doing, label, onCancel, first }: { wait: Wait; doing: string; label: (done: number) => string; onCancel: () => void; first?: ReactNode }) {
  const get = wait.kind === "get";
  const pct = Math.round((get ? (wait.total ? wait.got / wait.total : 0) : wait.done) * 100);
  const title = get ? "Getting the tool ready" : doing;
  const line = get ? `${mb(wait.got)} of ${mb(wait.total)} MB` : [label(wait.done), wait.left].filter(Boolean).join(", ");
  return (
    <Block>
      <h2 role="status" className="text-sm font-semibold">
        {title}
      </h2>
      <div role="progressbar" aria-label={title} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-valuetext={line} className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[13px] tabular-nums text-muted-foreground">{line}</p>
      {get && <p className="text-[13px] leading-relaxed text-muted-foreground">This happens once. After that it’s kept in your browser.</p>}
      {first}
      <Button variant="outline" onClick={onCancel}>
        <X /> Cancel
      </Button>
    </Block>
  );
}

/** Gets a sample from this site as a file, so it goes the same way as a visitor's own. */
export async function sampleFile(name: string, saveAs: string, type: string): Promise<File> {
  const res = await fetch(`/samples/${name}`).catch(() => null);
  if (!res?.ok) throw new AiError("The sample couldn’t be loaded. Check your connection and try again.");
  return new File([await res.blob()], saveAs, { type });
}
