"use client";

import { Download, Film, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { downloadBlob } from "@/lib/image/process";
import { clampRange, GIF_FPS, gifMaxSeconds, type GifSpeed, stem } from "@/lib/media/plan";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { FileHead } from "./FileHead";
import { ErrorNote, JobBar, loadEngine, MediaIntake, type OpenMedia, useBlobUrl, useJob } from "./MediaParts";
import { RangePlayer } from "./Player";

const SIDES = { small: 320, medium: 480, large: 640 } as const;
type Size = keyof typeof SIDES;
const HEAVY = 10_000_000;

export function VideoToGif() {
  const [media, setMedia] = useState<OpenMedia | null>(null);
  if (!media) return <MediaIntake only="video" onOpen={setMedia} title="Drop a video to turn into a GIF" />;
  return <GifFromVideo media={media} onClose={() => setMedia(null)} />;
}

function GifFromVideo({ media, onClose }: { media: OpenMedia; onClose: () => void }) {
  const { file, info } = media;
  const video = info.video!;
  const [range, setRange] = useState<[number, number]>([0, Math.min(5, info.duration)]);
  const [size, setSize] = useState<Size>("medium");
  const [speed, setSpeed] = useState<GifSpeed>("normal");
  const [loop, setLoop] = useState(true);
  const [guess, setGuess] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; width: number; height: number; frames: number } | null>(null);
  const job = useJob();
  const url = useBlobUrl(result?.blob);
  const [start, end] = range;
  const fps = GIF_FPS[speed];
  const max = gifMaxSeconds(fps);
  // The size is for the longer side, so upright phone videos don't come out twice as large.
  const scale = Math.min(1, SIDES[size] / Math.max(video.width, video.height));
  const width = Math.max(2, Math.round(video.width * scale));
  const height = Math.max(2, Math.round((width * video.height) / video.width));

  useEffect(() => setResult(null), [range, size, speed, loop]);

  // A few frames are made in the background to tell how large the whole GIF will be.
  useEffect(() => {
    setGuess(null);
    if (job.busy || result || !video.readable) return;
    const c = new AbortController();
    const t = setTimeout(() => {
      void loadEngine()
        .then((e) => e.guessGif(file, { start, end, fps, width, loop: true }, c.signal))
        .then((n) => !c.signal.aborted && setGuess(n))
        .catch(() => {}); // the button reports real problems
    }, 600);
    return () => {
      clearTimeout(t);
      c.abort();
    };
  }, [file, start, end, fps, width, job.busy, result, video.readable]);

  const pickSpeed = (s: GifSpeed) => {
    setSpeed(s);
    setRange(clampRange(start, end, info.duration, "start", { max: gifMaxSeconds(GIF_FPS[s]) }));
  };
  const run = () =>
    job.run(async (j) => {
      setResult(await (await loadEngine()).makeVideoGif(file, { start, end, fps, width, loop }, j));
    });

  return (
    <div className="flex flex-col gap-4">
      <ErrorNote text={job.error} />
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Video" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          <FileHead media={media} onClose={onClose} disabled={job.busy} />
          {result ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {url && <img src={url} alt="Your finished GIF" className="mx-auto max-h-[56vh] max-w-full rounded-xl" />}
              <p role="status" className="text-center text-sm text-muted-foreground">
                {result.width} × {result.height} · {result.frames} frames · {formatBytes(result.blob.size)}
              </p>
            </>
          ) : (
            <RangePlayer media={media} range={range} onRange={setRange} max={max} disabled={job.busy}>
              {info.duration > max && <p className="text-xs text-muted-foreground">You can pick up to {max} seconds at this speed.</p>}
            </RangePlayer>
          )}
        </section>
        <aside aria-label="GIF settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <fieldset disabled={job.busy} className="contents">
            <Section title="Size" hint={`${width} × ${height} pixels.`}>
              <Segmented<Size>
                label="Size"
                value={size}
                options={[
                  { value: "small", label: "Small" },
                  { value: "medium", label: "Medium" },
                  { value: "large", label: "Large" },
                ]}
                onChange={setSize}
              />
            </Section>
            <Section title="Movement" hint={`${fps} frames a second. More frames look smoother and make a larger file.`}>
              <Segmented<GifSpeed>
                label="Movement"
                value={speed}
                options={[
                  { value: "low", label: "Light" },
                  { value: "normal", label: "Normal" },
                  { value: "smooth", label: "Smooth" },
                ]}
                onChange={pickSpeed}
              />
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="vgif-loop">Loop for ever</Label>
                <Switch id="vgif-loop" checked={loop} onCheckedChange={setLoop} />
              </div>
            </Section>
          </fieldset>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            {job.busy ? (
              <JobBar progress={job.progress!} label="Making the GIF…" onCancel={job.cancel} />
            ) : result ? (
              <>
                <Button size="lg" onClick={() => downloadBlob(result.blob, `${stem(file.name)}.gif`)}>
                  <Download /> Download GIF
                </Button>
                <Button variant="ghost" onClick={() => setResult(null)}>
                  <Undo2 /> Change it
                </Button>
              </>
            ) : (
              <>
                <Button size="lg" onClick={run}>
                  <Film /> Make GIF
                </Button>
                {video.readable && (
                  <p className="text-center text-xs text-muted-foreground">
                    {guess === null ? "Working out the size…" : `About ${formatBytes(guess)}.${guess > HEAVY ? " Pick a shorter part or a smaller size to make it lighter." : ""}`}
                  </p>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
