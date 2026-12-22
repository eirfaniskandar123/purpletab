"use client";

import { Pause, Play, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { fitsAccept } from "@/components/tool/data/DataIntake";
import { Dropzone } from "@/components/tool/Dropzone";
import { Button } from "@/components/ui/button";
import { type MediaInfo } from "@/lib/media/engine";
import { AUDIO_TYPES, clock, MEDIA_MAX, VIDEO_TYPES } from "@/lib/media/plan";
import { useHandoff } from "@/lib/store/use-handoff";
import { formatBytes } from "@/lib/utils";

/** Phones pick files by type, and the endings catch files whose type is empty or odd. */
export const VIDEO_ACCEPT = ["video/*", ...VIDEO_TYPES];
export const MEDIA_ACCEPT = ["video/*", "audio/*", ...VIDEO_TYPES, ...AUDIO_TYPES];

export const isMedia = (f: File) => /^(video|audio)\//.test(f.type) || fitsAccept(f, MEDIA_ACCEPT);

const NOT_LOADED = "The tool couldn't finish loading. Check your connection and try again.";

/** The engine is a large download, so it waits until someone opens a file. */
export async function loadEngine() {
  try {
    return await import("@/lib/media/engine");
  } catch {
    throw new Error(NOT_LOADED);
  }
}
/** The video editing jobs on top of it: frames, speed, drawing on a video, and new shapes. */
export async function loadEdit() {
  try {
    return await import("@/lib/media/edit");
  } catch {
    throw new Error(NOT_LOADED);
  }
}

export const messageOf = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

export function ErrorNote({ text }: { text: string }) {
  return text ? (
    <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      {text}
    </p>
  ) : null;
}

/** Tells people before they pick a file that their browser can't do the work. */
export function BrowserNote({ video = false }: { video?: boolean }) {
  const [missing, setMissing] = useState(false);
  useEffect(() => setMissing(typeof AudioDecoder === "undefined" || (video && typeof VideoEncoder === "undefined")), [video]);
  return missing ? <ErrorNote text="This browser can't convert video and sound. Use the newest Chrome, Edge or Firefox on a computer, Chrome on Android, or Safari 26 or later." /> : null;
}

/** One long task at a time, with progress from 0 to 1 and a way to stop it. */
export function useJob() {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const control = useRef<AbortController | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      control.current?.abort();
    };
  }, []);
  const run = useCallback(async (work: (job: { onProgress: (p: number) => void; signal: AbortSignal }) => Promise<void>) => {
    const c = new AbortController();
    control.current?.abort();
    control.current = c;
    setError("");
    setProgress(0);
    try {
      await work({ onProgress: (p) => control.current === c && alive.current && setProgress(Math.min(1, p)), signal: c.signal });
    } catch (e) {
      if (!c.signal.aborted && alive.current) setError(messageOf(e));
    } finally {
      if (control.current === c && alive.current) setProgress(null);
    }
  }, []);
  const cancel = useCallback(() => control.current?.abort(), []);
  return { progress, busy: progress !== null, error, setError, run, cancel };
}

export function JobBar({ progress, label, onCancel }: { progress: number; label: string; onCancel: () => void }) {
  const pct = Math.round(progress * 100);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span role="status">{label}</span>
        <span className="tabular-nums">{pct}%</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${pct}%` }} />
      </div>
      <Button variant="outline" onClick={onCancel}>
        <X /> Cancel
      </Button>
    </div>
  );
}

/** An address for showing a blob on the page. Let go of when the blob changes or the page closes. */
export function useBlobUrl(blob: Blob | null | undefined): string {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) return setUrl("");
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

/** A round play button for a finished sound. */
export function PlayButton({ blob, name }: { blob: Blob; name: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(false);
  const url = useBlobUrl(blob);
  return (
    <>
      <audio ref={audio} src={url || undefined} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)} />
      <Button
        variant="ghost"
        size="icon"
        className="size-9"
        aria-label={`${on ? "Pause" : "Play"} ${name}`}
        onClick={() => {
          const a = audio.current!;
          if (a.paused) void a.play().catch(() => setOn(false));
          else a.pause();
        }}
      >
        {on ? <Pause /> : <Play />}
      </Button>
    </>
  );
}

export interface OpenMedia {
  file: File;
  info: MediaInfo;
}

/** "1:05 · 1920 × 1080 · 24.3 MB" */
export function describeMedia({ file, info }: OpenMedia) {
  return [clock(info.duration, info.duration < 60 ? 1 : 0), info.video && `${info.video.width} × ${info.video.height}`, formatBytes(file.size)].filter(Boolean).join(" · ");
}

/** Drop one video (or sound), read it and hand it over. */
export function MediaIntake({ only, onOpen, title, children }: { only: "video" | "any"; onOpen: (m: OpenMedia) => void; title: string; children?: ReactNode }) {
  const [reading, setReading] = useState("");
  const [error, setError] = useState("");
  const open = useCallback(
    async (files: File[]) => {
      const file = files[0];
      setError("");
      if (files.length > 1) return setError("Drop one file at a time.");
      if (!isMedia(file)) return setError(`${file.name} isn't a video${only === "any" ? " or a sound file" : ""}.`);
      if (file.size > MEDIA_MAX) return setError(`${file.name} is larger than 2 GB, which is too big for a browser tab.`);
      setReading(file.name);
      try {
        const info = await (await loadEngine()).readMedia(file);
        if (only === "video" && !info.video) throw new Error(`${file.name} has sound but no picture. This tool needs a video.`);
        onOpen({ file, info });
      } catch (e) {
        setError(messageOf(e));
      } finally {
        setReading("");
      }
    },
    [only, onOpen],
  );
  useHandoff(open);
  return (
    <div className="motion-enter flex flex-col gap-4">
      <BrowserNote video={only === "video"} />
      <Dropzone
        accept={only === "video" ? VIDEO_ACCEPT : MEDIA_ACCEPT}
        onFiles={open}
        multiple={false}
        title={reading ? "Reading the file…" : title}
        noun={only === "video" ? ["a video", "videos"] : ["a file", "files"]}
        hint={`${only === "video" ? "MP4, MOV, WebM or MKV" : "Video or sound: MP4, MOV, WebM, MP3, M4A, WAV and more"} · one file, up to 2 GB`}
      />
      <ErrorNote text={error} />
      {children}
    </div>
  );
}
