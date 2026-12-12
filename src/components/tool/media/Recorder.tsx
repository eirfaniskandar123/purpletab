"use client";

import { Camera, Circle, Download, Mic, MonitorUp, Pause, Play, RotateCcw, Square, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { downloadBlob } from "@/lib/image/process";
import { clock } from "@/lib/media/plan";
import { openSources, pickKind, recordingName, type RecordMode, type Sources } from "@/lib/media/record";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { ErrorNote, JobBar, loadEngine, messageOf, useJob } from "./MediaParts";
import { Player } from "./Player";

type Phase = "idle" | "asking" | "counting" | "recording" | "paused" | "finishing" | "done";
interface Result {
  blob: Blob;
  ext: string;
  duration: number;
  name: string;
  mode: RecordMode;
}
interface Can {
  record: boolean;
  screen: boolean;
  touch: boolean;
}

const shown = (ext: string) => (ext === "webm" ? "WebM" : ext.toUpperCase());
const ICON = { screen: MonitorUp, camera: Camera, voice: Mic };
const HINT: Record<RecordMode, string> = {
  screen: "Your browser asks what to share: a tab, a window or the whole screen.",
  camera: "Records your camera. Your browser asks before it starts.",
  voice: "Records only sound from your microphone.",
};
const IDLE: Record<RecordMode, string> = {
  screen: "Press Start, then pick what to record. You get three seconds to get ready.",
  camera: "Press Start to turn on your camera. You get three seconds to get ready.",
  voice: "Press Start and begin to speak.",
};

/**
 * Every other page tells the browser to keep the camera and microphone off. Links on this site change the page
 * without loading a new one, so the old page's rule can still be in force here. Loading the page once lifts it.
 * Returns true when that is about to happen.
 */
function reloadForRules(): boolean {
  const policy = (document as Document & { featurePolicy?: { allowsFeature: (f: string) => boolean } }).featurePolicy;
  const key = "pt-recorder-reload";
  try {
    if (!policy || policy.allowsFeature("microphone")) {
      sessionStorage.removeItem(key);
      return false;
    }
    if (sessionStorage.getItem(key)) return false; // once is enough: something else blocks it, and the error will say so
    sessionStorage.setItem(key, "1");
  } catch {
    return false; // Storage is blocked, so a reload couldn't be counted and might never stop.
  }
  location.reload();
  return true;
}

export function Recorder() {
  const [can, setCan] = useState<Can | null>(null);
  const [mode, setMode] = useState<RecordMode>("screen");
  const [mic, setMic] = useState(true);
  const [back, setBack] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [left, setLeft] = useState(3);
  const [seconds, setSeconds] = useState(0);
  const [loud, setLoud] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [saved, setSaved] = useState(false);
  const ready = useRef<{ ext: string; blob: Blob } | null>(null);
  const job = useJob();

  const preview = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const sources = useRef<Sources | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const spent = useRef({ before: 0, since: 0 });
  const tick = useRef<ReturnType<typeof setInterval>>(undefined);
  const gone = useRef(false);
  /** Has anything been captured yet, and did someone press Stop before that? */
  const caught = useRef({ any: false, stopping: false });

  useEffect(() => {
    if (reloadForRules()) return;
    const media = navigator.mediaDevices;
    const now: Can = {
      record: !!media?.getUserMedia && typeof MediaRecorder !== "undefined",
      screen: !!media && "getDisplayMedia" in media,
      touch: matchMedia("(pointer: coarse)").matches,
    };
    setCan(now);
    if (!now.screen) setMode("camera");
  }, []);

  const release = useCallback(() => {
    clearInterval(tick.current);
    sources.current?.stop();
    sources.current = null;
    if (preview.current) preview.current.srcObject = null;
  }, []);

  // Leaving the page turns the camera and microphone off.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      if (recorder.current) recorder.current.onstop = null;
      release();
    };
  }, [release]);

  const live = phase === "counting" || phase === "recording" || phase === "paused";
  const unsaved = live || phase === "finishing" || (phase === "done" && !saved);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  // The bar shows that the sound is coming through, so nobody finds out afterwards that it wasn't.
  useEffect(() => {
    if (!live || !loud) return;
    let frame = requestAnimationFrame(function draw() {
      const level = sources.current?.level?.() ?? 0;
      if (bar.current) bar.current.style.transform = `scaleX(${level})`;
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [live, loud]);

  const elapsed = () => spent.current.before + (spent.current.since ? (performance.now() - spent.current.since) / 1000 : 0);

  const record = (from: Sources, kind: string) => {
    const r = new MediaRecorder(from.stream, { mimeType: kind, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 160_000 });
    const parts: Blob[] = [];
    let cut = false;
    recorder.current = r;
    caught.current = { any: false, stopping: false };
    r.ondataavailable = (e) => {
      if (!e.data.size) return;
      parts.push(e.data);
      caught.current.any = true;
      if (caught.current.stopping && r.state !== "inactive") r.stop();
    };
    r.onerror = () => {
      cut = true; // Firefox stops when a recorded window changes size. What came before is still good.
    };
    r.onstop = async () => {
      setPhase("finishing");
      release();
      try {
        const raw = new Blob(parts, { type: kind });
        if (!raw.size) throw new Error("Nothing was recorded. Try again and let it run for a second or more.");
        const fixed = await (await loadEngine()).finishRecording(raw);
        if (cut) setNote("The recording stopped early, because the window changed size or the browser ran into a problem. Everything up to then is here.");
        setResult({ ...fixed, name: recordingName(mode, new Date()), mode });
        setPhase("done");
      } catch (e) {
        setError(messageOf(e));
        setPhase("idle");
      }
    };
    // Handing the data over every second keeps a long recording from sitting in one big buffer.
    r.start(1000);
    spent.current = { before: 0, since: performance.now() };
    setSeconds(0);
    tick.current = setInterval(() => setSeconds(elapsed()), 250);
    setPhase("recording");
  };

  const start = async () => {
    setError("");
    setNote("");
    setSaved(false);
    setResult(null);
    ready.current = null;
    const kind = pickKind(mode !== "voice");
    if (!kind) return setError("This browser can't record. Try the newest Chrome, Edge or Firefox.");
    setPhase("asking");
    try {
      const from = await openSources({ mode, mic, back });
      if (gone.current) return from.stop(); // they left while the browser was still asking
      sources.current = from;
      setLoud(!!from.level);
      from.shared?.addEventListener("ended", () => {
        if (recorder.current?.state === "recording" || recorder.current?.state === "paused") stop();
        else cancel();
      });
      if (mode === "voice") return record(from, kind);
      setLeft(3);
      setPhase("counting");
      let n = 3;
      tick.current = setInterval(() => {
        n--;
        setLeft(n);
        if (n > 0) return;
        clearInterval(tick.current);
        record(from, kind);
      }, 1000);
    } catch (e) {
      release();
      setError(messageOf(e));
      setPhase("idle");
    }
  };

  // The preview only exists once the phase has changed, so the picture is connected afterwards.
  useEffect(() => {
    if (live && preview.current && sources.current && !preview.current.srcObject) {
      preview.current.srcObject = new MediaStream(sources.current.stream.getVideoTracks());
      void preview.current.play().catch(() => {});
    }
  }, [live]);

  const cancel = () => {
    release();
    setPhase("idle");
  };
  const stop = () => {
    clearInterval(tick.current);
    const r = recorder.current;
    if (!r || r.state === "inactive") return;
    // A busy computer can take seconds to make the first frame. Stopping before that would leave an empty file.
    if (caught.current.any || r.state === "paused") return r.stop();
    caught.current.stopping = true;
    setPhase("finishing");
    setTimeout(() => r.state !== "inactive" && r.stop(), 8000);
  };
  const pause = () => {
    const r = recorder.current!;
    if (r.state === "recording") {
      spent.current = { before: elapsed(), since: 0 };
      r.pause();
      setPhase("paused");
    } else {
      spent.current.since = performance.now();
      r.resume();
      setPhase("recording");
    }
  };

  /** Converts when needed, saves, and remembers the file so a second press is instant. */
  const save = (ext: "mp4" | "mp3" | "m4a") =>
    job.run(async (j) => {
      if (!result) return;
      if (ready.current?.ext !== ext) {
        const engine = await loadEngine();
        const blob = ext === "mp4" ? await engine.recordingToMp4(result.blob, j) : (await engine.saveAudio(result.blob, { format: ext, kbps: 160 }, j)).blob;
        ready.current = { ext, blob };
      }
      downloadBlob(ready.current.blob, `${result.name}.${ext}`);
      setSaved(true);
    });
  const saveAsIs = () => {
    if (!result) return;
    downloadBlob(result.blob, `${result.name}.${result.ext}`);
    setSaved(true);
  };

  const Icon = ICON[mode];
  const video = mode !== "voice";
  const locked = phase !== "idle" && phase !== "done";

  return (
    <div className="flex flex-col gap-4">
      {can && !can.record && <ErrorNote text="This browser can't record. Use the newest Chrome, Edge, Firefox or Safari." />}
      <ErrorNote text={error || job.error} />
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Recording" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          {phase === "done" && result ? (
            <>
              <Player blob={result.blob} duration={result.duration} video={result.mode !== "voice"} label="Your recording" />
              <p role="status" className="text-center text-sm text-muted-foreground">
                {clock(result.duration, 0)} · {formatBytes(result.blob.size)}
              </p>
              {note && <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted-foreground">{note}</p>}
            </>
          ) : (
            <>
              <div className={`relative grid place-items-center overflow-hidden rounded-xl ${live && video ? "bg-black" : "min-h-64 bg-surface"}`}>
                {live && video ? (
                  // Your own face looks right the way a mirror shows it. The recording itself isn't flipped.
                  <video ref={preview} muted playsInline aria-label="Live preview" className={`max-h-[56vh] min-h-48 w-full object-contain ${mode === "camera" && !back ? "-scale-x-100" : ""}`} />
                ) : (
                  <div className="flex max-w-sm flex-col items-center gap-3 p-8 text-center">
                    <span className="grid size-16 place-items-center rounded-full bg-accent text-accent-foreground">
                      <Icon className="size-7" aria-hidden="true" />
                    </span>
                    <p className="text-sm text-muted-foreground">
                      {!can ? "Getting the recorder ready…" : phase === "asking" ? "Waiting for your browser…" : phase === "finishing" ? "Finishing the recording…" : live ? "Recording your microphone." : IDLE[mode]}
                    </p>
                  </div>
                )}
                {phase === "counting" && (
                  <span role="timer" aria-live="assertive" className="absolute inset-0 grid place-items-center bg-black/55 text-7xl font-semibold text-white">
                    {left}
                  </span>
                )}
              </div>
              {live && (
                <div className="flex flex-wrap items-center gap-4">
                  <p className="flex items-center gap-2 font-mono text-lg font-semibold tabular-nums">
                    <Circle className={`size-3 ${phase === "recording" ? "fill-red-600 text-red-600 motion-safe:animate-pulse" : "text-muted-foreground"}`} aria-hidden="true" />
                    {clock(phase === "counting" ? 0 : seconds, 0)}
                  </p>
                  <p role="status" className="text-sm text-muted-foreground">
                    {phase === "recording" ? "Recording" : phase === "paused" ? "Paused" : "Get ready"}
                  </p>
                  {loud && (
                    <span className="ml-auto flex min-w-32 flex-1 items-center gap-2 sm:max-w-56">
                      <Mic className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="h-2 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label="How loud the sound is">
                        <span ref={bar} className="block size-full origin-left scale-x-0 rounded-full bg-primary" />
                      </span>
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        <aside aria-label="Recorder settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          {phase !== "done" && !live && (
            // Locked until the page is ready, so a choice made too early isn't lost without a word.
            <fieldset disabled={locked || !can} className="contents">
              <Section title="Record" hint={HINT[mode]}>
                <Segmented<RecordMode>
                  label="Record"
                  value={mode}
                  options={[...(can?.screen === false ? [] : [{ value: "screen" as const, label: "Screen" }]), { value: "camera", label: "Camera" }, { value: "voice", label: "Voice" }]}
                  onChange={(m) => !locked && setMode(m)}
                />
                {can?.screen === false && <p className="text-xs leading-relaxed text-muted-foreground">Websites can&apos;t record a phone&apos;s screen. Use the screen recorder in your phone&apos;s quick settings or Control Centre.</p>}
              </Section>
              {video && (
                <Section title="Sound" hint={mode === "screen" ? "To record the computer's sound too, turn on sharing audio in your browser's window. Chrome and Edge have it." : undefined}>
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="rec-mic">Record my voice</Label>
                    <Switch id="rec-mic" checked={mic} onCheckedChange={setMic} disabled={locked} />
                  </div>
                </Section>
              )}
              {mode === "camera" && can?.touch && (
                <Section title="Which camera">
                  <Segmented label="Which camera" value={back ? "back" : "front"} options={[{ value: "front", label: "Front" }, { value: "back", label: "Back" }]} onChange={(v) => setBack(v === "back")} />
                </Section>
              )}
            </fieldset>
          )}
          <div className="flex flex-col gap-3 border-t border-border p-5 first:border-t-0">
            {phase === "recording" || phase === "paused" ? (
              <>
                <Button size="lg" onClick={stop}>
                  <Square className="fill-current" /> Stop
                </Button>
                <Button variant="outline" onClick={pause}>
                  {phase === "paused" ? <Play /> : <Pause />} {phase === "paused" ? "Carry on" : "Pause"}
                </Button>
              </>
            ) : phase === "counting" ? (
              <Button variant="outline" size="lg" onClick={cancel}>
                <X /> Cancel
              </Button>
            ) : phase === "done" && result ? (
              job.busy ? (
                <JobBar progress={job.progress!} label={result.mode === "voice" ? "Saving the sound…" : "Making the MP4…"} onCancel={job.cancel} />
              ) : (
                <>
                  <Button size="lg" onClick={() => (result.mode === "voice" ? save("mp3") : result.ext === "mp4" ? saveAsIs() : save("mp4"))}>
                    <Download /> Download {result.mode === "voice" ? "MP3" : "MP4"}
                  </Button>
                  {result.mode === "voice" ? (
                    <Button variant="outline" onClick={() => save("m4a")}>
                      <Download /> Download M4A
                    </Button>
                  ) : (
                    result.ext !== "mp4" && (
                      <>
                        <Button variant="outline" onClick={saveAsIs}>
                          <Download /> Download {shown(result.ext)}
                        </Button>
                        <p className="text-xs leading-relaxed text-muted-foreground">An MP4 opens everywhere and takes a moment to make. The {shown(result.ext)} is ready now, but some apps can&apos;t open it.</p>
                      </>
                    )
                  )}
                  <p className="text-xs leading-relaxed text-muted-foreground">{saved ? "Saved to your downloads." : "Download it before you close this page. It isn't kept anywhere else."}</p>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setResult(null);
                      setPhase("idle");
                    }}
                  >
                    <RotateCcw /> Record again
                  </Button>
                </>
              )
            ) : (
              <Button size="lg" onClick={start} disabled={phase !== "idle" || !can?.record}>
                <Circle className="fill-current" /> Start recording
              </Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
