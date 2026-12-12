"use client";

import { Download, Scissors, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob } from "@/lib/image/process";
import { stem } from "@/lib/media/plan";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { FileHead } from "./FileHead";
import { ErrorNote, JobBar, loadEngine, MediaIntake, type OpenMedia, useJob } from "./MediaParts";
import { Player, RangePlayer } from "./Player";

type Cut = "exact" | "fast";

export function TrimTool() {
  const [media, setMedia] = useState<OpenMedia | null>(null);
  if (!media) return <MediaIntake only="any" onOpen={setMedia} title="Drop a video or sound file to trim" />;
  return <Trimmer media={media} onClose={() => setMedia(null)} />;
}

function Trimmer({ media, onClose }: { media: OpenMedia; onClose: () => void }) {
  const { file, info } = media;
  const [range, setRange] = useState<[number, number]>([0, info.duration]);
  // A picture this browser can't read can still be cut without saving it again.
  const [cut, setCut] = useState<Cut>(info.video && !info.video.readable ? "fast" : "exact");
  const [result, setResult] = useState<{ blob: Blob; ext: string } | null>(null);
  const job = useJob();
  const [start, end] = range;
  useEffect(() => setResult(null), [range, cut]);

  const whole = start < 0.05 && end > info.duration - 0.05;
  const run = () =>
    job.run(async (j) => {
      setResult(await (await loadEngine()).trimMedia(file, info, { start, end, exact: cut === "exact" || !info.video }, j));
    });

  return (
    <div className="flex flex-col gap-4">
      <ErrorNote text={job.error} />
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Trim" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          <FileHead media={media} onClose={onClose} disabled={job.busy} />
          {result ? <Player blob={result.blob} duration={end - start} video={!!info.video} label="Your trimmed file" /> : <RangePlayer media={media} range={range} onRange={setRange} disabled={job.busy} />}
        </section>
        <aside aria-label="Trim settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          {info.video && (
            <fieldset disabled={job.busy} className="contents">
              <Section
                title="Cut"
                hint={
                  cut === "exact"
                    ? "Starts and ends right at your marks. The picture is saved again at high quality, which takes a moment."
                    : "Takes a second and loses no quality. A few seconds from before your start mark can stay hidden inside the file, and some apps show them."
                }
              >
                <Segmented<Cut>
                  label="Cut"
                  value={cut}
                  options={[
                    { value: "exact", label: "Exact" },
                    { value: "fast", label: "Fast" },
                  ]}
                  onChange={setCut}
                />
              </Section>
            </fieldset>
          )}
          <div className="flex flex-col gap-3 border-t border-border p-5 first:border-t-0">
            {job.busy ? (
              <JobBar progress={job.progress!} label="Trimming…" onCancel={job.cancel} />
            ) : result ? (
              <>
                <Button size="lg" onClick={() => downloadBlob(result.blob, `${stem(file.name)}-trimmed.${result.ext}`)}>
                  <Download /> Download {result.ext.toUpperCase()}
                </Button>
                <p role="status" className="text-center text-xs text-muted-foreground">
                  Your trimmed file is {formatBytes(result.blob.size)}.
                </p>
                <Button variant="ghost" onClick={() => setResult(null)}>
                  <Undo2 /> Change the cut
                </Button>
              </>
            ) : (
              <>
                <Button size="lg" onClick={run} disabled={whole}>
                  <Scissors /> Trim
                </Button>
                {whole && <p className="text-center text-xs text-muted-foreground">Drag the ends of the strip to pick the part to keep.</p>}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
