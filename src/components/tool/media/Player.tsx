"use client";

import * as SliderPrimitive from "@radix-ui/react-slider";
import { Pause, Play } from "lucide-react";
import { type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { clampRange, clock, readClock } from "@/lib/media/plan";
import { cn } from "@/lib/utils";
import { Filmstrip, useFilmstrip } from "./Filmstrip";
import { loadEngine, type OpenMedia, useBlobUrl } from "./MediaParts";

/** Follows a video or sound: is it playing, and where is it. Calls `onTime` on every frame while it plays. */
function usePlayback(ref: RefObject<HTMLVideoElement | null>, onTime?: (t: number) => void) {
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [broken, setBroken] = useState(false);
  const tell = useRef(onTime);
  useEffect(() => {
    tell.current = onTime;
  });
  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function tick() {
      const el = ref.current;
      if (!el) return;
      setTime(el.currentTime);
      tell.current?.(el.currentTime);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, ref]);
  const toggle = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setPlaying(false));
    else el.pause();
  }, [ref]);
  const seek = useCallback(
    (t: number) => {
      setTime(t);
      if (ref.current) ref.current.currentTime = t;
    },
    [ref],
  );
  const props = {
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onError: () => ref.current?.error && setBroken(true),
  };
  return { playing, time, broken, toggle, seek, props };
}

function Screen({ video, src, refTo, props, broken, onClick, label }: { video: boolean; src: string; refTo: RefObject<HTMLVideoElement | null>; props: object; broken: boolean; onClick: () => void; label: string }) {
  return (
    <>
      {/* A video element plays sound files too, so both kinds share one. */}
      <video
        ref={refTo}
        src={src || undefined}
        playsInline
        preload="auto"
        aria-label={label}
        onClick={onClick}
        className={video && !broken ? "mx-auto max-h-[56vh] w-auto max-w-full rounded-xl bg-black" : "hidden"}
        {...props}
      />
      {broken && <p className="rounded-xl bg-surface p-6 text-center text-sm text-muted-foreground">This browser can&apos;t play a preview of this file. The tool still works.</p>}
    </>
  );
}

/** Plays a finished video or sound, with the site's own controls. */
export function Player({ blob, duration, video, label }: { blob: Blob; duration: number; video: boolean; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const url = useBlobUrl(blob);
  const p = usePlayback(ref);
  return (
    <div className="flex flex-col gap-3">
      <Screen video={video} src={url} refTo={ref} props={p.props} broken={p.broken} onClick={p.toggle} label={label} />
      {!p.broken && (
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" className="shrink-0" aria-label={p.playing ? "Pause" : "Play"} onClick={p.toggle}>
            {p.playing ? <Pause /> : <Play />}
          </Button>
          <Slider aria-label="Position" min={0} max={duration} step={0.1} value={[Math.min(p.time, duration)]} onValueChange={([t]) => p.seek(t)} />
          <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
            {clock(p.time, 0)} / {clock(duration, 0)}
          </span>
        </div>
      )}
    </div>
  );
}

/** A time to type. Shows what's typed until it's done, and goes back to the old time when it can't be read. */
export function TimeInput({ id, value, onCommit, label, decimals = 1, className }: { id?: string; value: number; onCommit: (t: number) => void; label?: string; decimals?: 1 | 2; className?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const t = draft === null ? null : readClock(draft);
    setDraft(null);
    if (t !== null) onCommit(t);
  };
  return (
    <Input
      id={id}
      aria-label={label}
      inputMode="decimal"
      autoComplete="off"
      value={draft ?? clock(value, decimals)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && commit()}
      className={cn("font-mono tabular-nums", className)}
    />
  );
}

export function TimeField({ id, label, value, onCommit, onHere }: { id: string; label: string; value: number; onCommit: (t: number) => void; onHere: () => void }) {
  return (
    <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <TimeInput id={id} value={value} onCommit={onCommit} />
        <Button variant="outline" size="sm" className="h-10 shrink-0" onClick={onHere} aria-label={`Set the ${label.toLowerCase()} to the current spot`}>
          Set here
        </Button>
      </div>
    </div>
  );
}

const THUMB =
  "relative z-10 block h-16 w-3.5 cursor-ew-resize rounded-md border-2 border-card bg-primary shadow-[0_0_0_1px_var(--border)] after:absolute after:left-1/2 after:top-1/2 after:h-5 after:w-0.5 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** A player with a strip below it. Drag the two ends of the strip to pick a part of the file. */
export function RangePlayer({
  media,
  range: [start, end],
  onRange,
  max = Infinity,
  disabled,
  children,
}: {
  media: OpenMedia;
  range: [number, number];
  onRange: (r: [number, number]) => void;
  /** Longest part that can be picked, in seconds. */
  max?: number;
  disabled?: boolean;
  children?: ReactNode;
}) {
  const { file, info } = media;
  const ref = useRef<HTMLVideoElement>(null);
  const film = useFilmstrip(info.video ? file : null);
  const [wave, setWave] = useState<number[]>([]);
  const url = useBlobUrl(file);
  const duration = info.duration;
  const p = usePlayback(ref, (t) => {
    if (t < end) return;
    ref.current?.pause();
    p.seek(start);
  });

  useEffect(() => {
    if (info.video) return;
    const c = new AbortController();
    void loadEngine()
      .then(async (e) => {
        const peaks = await e.waveform(file, 160, c.signal);
        if (!c.signal.aborted) setWave(peaks);
      })
      .catch(() => {}); // the strip is there to help, the marks work without it
    return () => c.abort();
  }, [file, info.video]);

  const move = (s: number, e: number, moved: "start" | "end") => {
    const next = clampRange(s, e, duration, moved, { max });
    onRange(next);
    // Shows the frame at the mark being moved. The last one is just before the end, where there still is a picture.
    p.seek(moved === "start" ? next[0] : Math.max(next[0], next[1] - 0.05));
  };
  const play = () => {
    const el = ref.current;
    if (el?.paused && (el.currentTime < start || el.currentTime >= end - 0.1)) el.currentTime = start;
    p.toggle();
  };
  const pct = (t: number) => `${Math.min(100, (t / duration) * 100)}%`;

  return (
    <div className="flex flex-col gap-4">
      <Screen video={!!info.video} src={url} refTo={ref} props={p.props} broken={p.broken} onClick={play} label="Preview" />
      <SliderPrimitive.Root
        className="relative flex h-16 w-full touch-none select-none items-center"
        min={0}
        max={duration}
        step={0.1}
        minStepsBetweenThumbs={1}
        disabled={disabled}
        value={[start, end]}
        onValueChange={([s, e]) => move(s, e, s !== start ? "start" : "end")}
      >
        <SliderPrimitive.Track className="relative h-14 w-full overflow-hidden rounded-lg bg-muted">
          {info.video ? (
            <Filmstrip film={film} />
          ) : (
            <svg viewBox="0 0 160 40" preserveAspectRatio="none" className="size-full fill-current text-muted-foreground" aria-hidden="true">
              {wave.map((h, i) => (
                <rect key={i} x={i + 0.2} width={0.6} y={20 - Math.max(0.5, h * 18)} height={Math.max(1, h * 36)} />
              ))}
            </svg>
          )}
          <span className="absolute inset-y-0 left-0 bg-card/75" style={{ width: pct(start) }} />
          <span className="absolute inset-y-0 right-0 bg-card/75" style={{ left: pct(end) }} />
          <span className="absolute inset-y-0 w-0.5 bg-cta" style={{ left: pct(p.time) }} />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb aria-label="Start" aria-valuetext={clock(start)} className={THUMB} />
        <SliderPrimitive.Thumb aria-label="End" aria-valuetext={clock(end)} className={THUMB} />
      </SliderPrimitive.Root>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={play} disabled={p.broken}>
          {p.playing ? <Pause /> : <Play />} {p.playing ? "Pause" : "Play the selection"}
        </Button>
        <p className="font-mono text-xs tabular-nums text-muted-foreground">
          {clock(p.time)} / {clock(duration)}
        </p>
        <p className="ml-auto text-sm">
          Selected <b className="font-mono font-semibold tabular-nums">{clock(end - start)}</b>
        </p>
      </div>
      <fieldset disabled={disabled} className="flex flex-wrap gap-4">
        <TimeField id="range-start" label="Start" value={start} onCommit={(t) => move(t, end, "start")} onHere={() => move(p.time, end, "start")} />
        <TimeField id="range-end" label="End" value={end} onCommit={(t) => move(start, t, "end")} onHere={() => move(start, p.time, "end")} />
      </fieldset>
      {children}
    </div>
  );
}
