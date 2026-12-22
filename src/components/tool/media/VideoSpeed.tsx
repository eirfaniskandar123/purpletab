"use client";

import { Gauge } from "lucide-react";
import { useState } from "react";
import { Note } from "@/components/tool/creator/parts";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import type { SoundChoice } from "@/lib/media/edit";
import { clock, stem } from "@/lib/media/plan";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { useFilmstrip } from "./Filmstrip";
import { loadEdit, useJob } from "./MediaParts";
import { TimeInput } from "./Player";
import { type OpenVideo, PlayBar, SaveVideo, Screen, Strip, useStage, VideoPage, VideoTool } from "./Stage";

const SPEEDS = [0.25, 0.5, 0.75, 1.25, 1.5, 2, 4, 8];
const [SLOWEST, FASTEST] = [SPEEDS[0], SPEEDS.at(-1)!];
const SOUND: Record<SoundChoice, string> = {
  natural: "Voices keep their own pitch and only get faster or slower.",
  pitch: "Voices get higher when faster and deeper when slower, like an old tape.",
  none: "The new video is silent.",
};
/** With fewer new pictures a second than this, movement looks jumpy. */
const JUMPY = 20;

export function VideoSpeed() {
  return <VideoTool title="Drop a video to change its speed">{(media, onClose) => <Editor media={media} onClose={onClose} />}</VideoTool>;
}

function Editor({ media, onClose }: { media: OpenVideo; onClose: () => void }) {
  const { file, info } = media;
  const [speed, setSpeed] = useState(2);
  const [sound, setSound] = useState<SoundChoice>("natural");
  const [result, setResult] = useState<Blob | null>(null);
  const film = useFilmstrip(file);
  const job = useJob();
  const stage = useStage(media, { rate: speed, keepPitch: sound === "natural", muted: sound === "none" });
  const set = (v: number) => setSpeed(Math.max(SLOWEST, Math.min(FASTEST, v)));

  const shown = Number(speed.toFixed(2));
  const length = info.duration / speed;
  const longest = Math.max(info.duration, length);
  const real = Math.round(info.video.fps * speed);
  const normal = shown === 1;

  const run = () => {
    stage.pause();
    return job.run(async (j) => setResult(await (await loadEdit()).changeSpeed(file, info, { speed, sound }, j)));
  };

  return (
    <VideoPage
      media={media}
      film={film}
      onClose={onClose}
      job={job}
      result={result}
      resultLength={length}
      main={
        <>
          <Screen stage={stage} label="Preview at the new speed" />
          <Strip stage={stage} film={film} rate={speed} />
          <PlayBar stage={stage} rate={speed}>
            <span className="text-xs text-muted-foreground">Plays at the new speed</span>
          </PlayBar>
          <div role="group" aria-label="Length before and after" className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 border-t border-border pt-4 text-[13px]">
            <Bar label="Now" share={info.duration / longest} time={clock(info.duration)} />
            <Bar label="After" share={length / longest} time={clock(length)} strong />
          </div>
        </>
      }
      settings={
        <>
          <Section title="Speed" aside={<span className="font-mono text-sm font-semibold tabular-nums">{shown}×</span>}>
            <div role="group" aria-label="Speed" className="grid grid-cols-4 gap-1.5">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={shown === s}
                  onClick={() => set(s)}
                  className="h-9 rounded-lg border border-border text-[13px] font-medium tabular-nums transition-colors hover:border-input aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
                >
                  {s}×
                </button>
              ))}
            </div>
            {/* Even on both sides of normal speed: half as fast is as far from the middle as twice as fast. */}
            <Slider aria-label="Slower or faster" min={-2} max={3} step={0.05} value={[Math.log2(speed)]} onValueChange={([p]) => set(2 ** p)} />
            {speed < 0.99 && (
              <Note tone={real < JUMPY ? "warn" : "info"}>
                {real < JUMPY ? `Only ${real} new pictures a second, so movement will look jumpy.` : `${real} new pictures a second. Movement still looks smooth.`} A video filmed at 60 or 120 a second slows down better.
              </Note>
            )}
          </Section>
          <Section title="Or pick the length">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="speed-length">New length</Label>
              <TimeInput id="speed-length" value={length} onCommit={(t) => t > 0 && set(info.duration / t)} className="w-32" />
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Write 0:15 to make it fit a 15 second story. This video can be {clock(info.duration / FASTEST)} to {clock(info.duration / SLOWEST)} long.
            </p>
          </Section>
          {info.audio && (
            <Section title="Sound" hint={SOUND[sound]}>
              <Segmented<SoundChoice>
                label="Sound"
                value={sound}
                options={[
                  { value: "natural", label: "Natural" },
                  { value: "pitch", label: "Changes too" },
                  { value: "none", label: "None" },
                ]}
                onChange={setSound}
              />
            </Section>
          )}
        </>
      }
      action={
        <SaveVideo
          job={job}
          result={result}
          icon={<Gauge />}
          label="Change the speed"
          busy="Changing the speed…"
          name={`${stem(file.name)}-${shown}x.mp4`}
          note={`It runs for ${clock(length)}.`}
          again="Change the speed again"
          onRun={run}
          onAgain={() => setResult(null)}
          why={normal && "Pick a speed first."}
        />
      }
    />
  );
}

function Bar({ label, share, time, strong }: { label: string; share: number; time: string; strong?: boolean }) {
  return (
    <>
      <span className="text-muted-foreground">{label}</span>
      <span className="h-2.5 overflow-hidden rounded-full bg-muted">
        <span className={cn("block h-full rounded-full transition-[width] duration-200", strong ? "bg-foreground" : "bg-muted-foreground/50")} style={{ width: `${share * 100}%` }} />
      </span>
      <span className={cn("font-mono tabular-nums", strong && "font-semibold")}>{time}</span>
    </>
  );
}
