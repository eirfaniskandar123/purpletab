"use client";

import { Download, Minimize2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { Switch } from "@/components/ui/switch";
import { downloadBlob } from "@/lib/image/process";
import type { CompressResult } from "@/lib/media/engine";
import { MB, planVideo, stem } from "@/lib/media/plan";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { FileHead } from "./FileHead";
import { ErrorNote, JobBar, loadEngine, MediaIntake, type OpenMedia, useJob } from "./MediaParts";
import { Player } from "./Player";

type Preset = "discord" | "whatsapp" | "email" | "custom";
/** Checked in December 2026. Email adds about a third to a file, so 14 MB stays under a 20 MB limit. */
const PRESETS: Record<Exclude<Preset, "custom">, { mb: number; hint: string }> = {
  discord: { mb: 20, hint: "Discord takes files up to 20 MB without Nitro." },
  whatsapp: { mb: 64, hint: "WhatsApp takes videos up to 64 MB." },
  email: { mb: 14, hint: "Most email stops at 20 to 25 MB, and sending adds about a third. So this aims for 14 MB." },
};

/** The first preset that would make this file smaller, or half its size. */
const firstChoice = (bytes: number): Preset => (bytes > 20 * MB ? "discord" : bytes > 14 * MB ? "email" : "custom");
const halfOf = (bytes: number) => String(Math.max(0.01, Number((bytes / 2 / MB).toPrecision(2))));

export function CompressVideo() {
  const [media, setMedia] = useState<OpenMedia | null>(null);
  if (!media) return <MediaIntake only="video" onOpen={setMedia} title="Drop a video to make it smaller" />;
  return <Compressor media={media} onClose={() => setMedia(null)} />;
}

function Compressor({ media, onClose }: { media: OpenMedia; onClose: () => void }) {
  const { file, info } = media;
  const video = info.video!;
  const [preset, setPreset] = useState<Preset>(() => firstChoice(file.size));
  const [custom, setCustom] = useState(() => halfOf(file.size));
  const [side, setSide] = useState("auto");
  const [mute, setMute] = useState(false);
  const [result, setResult] = useState<CompressResult | null>(null);
  const job = useJob();
  useEffect(() => setResult(null), [preset, custom, side, mute]);

  const mb = preset === "custom" ? Number(custom.replace(",", ".")) : PRESETS[preset].mb;
  const valid = mb > 0 && Number.isFinite(mb);
  const targetBytes = valid ? mb * MB : 0;
  const maxSide = side === "auto" ? undefined : Number(side);
  const already = valid && file.size <= targetBytes;
  const plan = valid && !already ? planVideo({ ...video, sourceBps: video.bps, targetBytes, duration: info.duration, audio: !!info.audio && !mute, maxSide }) : null;
  const short = Math.min(video.width, video.height);

  const note = !valid
    ? "Type a size in MB."
    : already
      ? `Your video is ${formatBytes(file.size)}, so it already fits. Pick a smaller size to shrink it.`
      : !plan
        ? "The video is too long for this size. Pick a larger size, or trim the video first."
        : `It will be ${plan.width} × ${plan.height}${plan.fps < video.fps ? ` at ${plan.fps} frames a second` : ""} and under ${mb} MB.`;

  const run = () =>
    job.run(async (j) => {
      setResult(await (await loadEngine()).compressVideo(file, info, { targetBytes, maxSide, mute }, j));
    });

  return (
    <div className="flex flex-col gap-4">
      <ErrorNote text={job.error} />
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Video" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          <FileHead media={media} onClose={onClose} disabled={job.busy} />
          <Player key={result ? "after" : "before"} blob={result?.blob ?? file} duration={info.duration} video label={result ? "Your smaller video" : "Your video"} />
          {result && (
            <p role="status" className="text-center text-sm text-muted-foreground">
              {formatBytes(file.size)} → <b className="font-semibold text-foreground">{formatBytes(result.blob.size)}</b> · {result.plan.width} × {result.plan.height}
            </p>
          )}
        </section>
        <aside aria-label="Size settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <fieldset disabled={job.busy} className="contents">
            <Section title="Fit it in" hint={preset === "custom" ? "Any size you need." : PRESETS[preset].hint}>
              <Segmented<Preset>
                label="Fit it in"
                value={preset}
                options={[
                  { value: "discord", label: "Discord" },
                  { value: "whatsapp", label: "WhatsApp" },
                  { value: "email", label: "Email" },
                  { value: "custom", label: "Custom" },
                ]}
                onChange={setPreset}
              />
              {preset === "custom" && (
                <div className="flex items-center gap-2">
                  <Label htmlFor="target-mb" className="shrink-0">
                    Largest size
                  </Label>
                  <Input id="target-mb" inputMode="decimal" autoComplete="off" value={custom} onChange={(e) => setCustom(e.target.value)} className="w-24" />
                  <span className="text-sm text-muted-foreground">MB</span>
                </div>
              )}
            </Section>
            <Section title="Picture size" hint="Choose for me keeps the picture as large as the file size allows.">
              <SelectMenu
                label="Picture size"
                value={side}
                onChange={setSide}
                disabled={job.busy}
                items={[{ value: "auto", label: "Choose for me" }, ...[1080, 720, 480, 360].filter((s) => s < short).map((s) => ({ value: String(s), label: `${s}p or smaller` }))]}
              />
              {info.audio && (
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="mute">Remove the sound</Label>
                  <Switch id="mute" checked={mute} onCheckedChange={setMute} />
                </div>
              )}
            </Section>
          </fieldset>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            {job.busy ? (
              <>
                <JobBar progress={job.progress!} label="Making it smaller…" onCancel={job.cancel} />
                <p className="text-xs text-muted-foreground">Keep this tab open. If a try comes out too large, it starts again with a lower quality.</p>
              </>
            ) : result ? (
              <>
                <Button size="lg" onClick={() => downloadBlob(result.blob, `${stem(file.name)}-small.mp4`)}>
                  <Download /> Download MP4
                </Button>
                {!result.fits && <p className="text-sm text-destructive">It&apos;s still a little over {mb} MB. Pick a smaller picture, or trim the video first.</p>}
              </>
            ) : (
              <>
                <Button size="lg" onClick={run} disabled={!plan}>
                  <Minimize2 /> Compress video
                </Button>
                <p className="text-center text-xs text-muted-foreground">{note}</p>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
