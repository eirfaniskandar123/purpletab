"use client";

import { CircleAlert, Download, FileArchive, Music, RotateCcw, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Dropzone } from "@/components/tool/Dropzone";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob } from "@/lib/image/process";
import type { AudioFormat, AudioResult, MediaInfo } from "@/lib/media/engine";
import { clock, MEDIA_MAX, stem } from "@/lib/media/plan";
import { useHandoff } from "@/lib/store/use-handoff";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { BrowserNote, ErrorNote, isMedia, JobBar, loadEngine, MEDIA_ACCEPT, messageOf, PlayButton, useJob } from "./MediaParts";

const MAX = 50;
const KBPS = { small: 96, good: 192, best: 320 } as const;
type Level = keyof typeof KBPS;
/** FFmpeg and browser AAC sound as good as an MP3 of a third more bits. */
const AAC_KBPS: Record<Level, number> = { small: 64, good: 128, best: 256 };

interface Row {
  id: number;
  file: File;
  info?: MediaInfo;
  error?: string;
  result?: AudioResult;
}

const COPY = {
  extract: { title: "Drop videos to get their sound", noun: ["a video", "videos"] as [string, string], hint: "MP4, MOV, WebM or MKV · up to 50 files, 2 GB each", run: "Get the sound", list: "Videos" },
  convert: { title: "Drop sound files to convert", noun: ["a file", "files"] as [string, string], hint: "MP3, M4A, WAV, OGG, Opus, FLAC or a video · up to 50 files", run: "Convert", list: "Files" },
};

const FORMAT_HINT: Record<AudioFormat, string> = {
  mp3: "Plays on everything.",
  m4a: "Sounds a little better than an MP3 of the same size. Made for phones and Apple devices.",
  wav: "No loss, for editing. Files are large, about 10 MB a minute.",
};

export function AudioTool({ mode }: { mode: keyof typeof COPY }) {
  const copy = COPY[mode];
  const [rows, setRows] = useState<Row[]>([]);
  const [format, setFormat] = useState<AudioFormat>("mp3");
  const [level, setLevel] = useState<Level>("good");
  const [doing, setDoing] = useState("");
  const job = useJob();
  const nextId = useRef(1);
  const { setError } = job;

  const patch = (id: number, p: Partial<Row>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...p } : r)));

  const add = useCallback(
    async (files: File[]) => {
      setError("");
      const bad = files.filter((f) => !isMedia(f));
      const big = files.filter((f) => f.size > MEDIA_MAX);
      const good = files.filter((f) => !bad.includes(f) && !big.includes(f));
      if (bad.length) setError(`${bad[0].name} isn't a video or a sound file.${bad.length > 1 ? ` ${bad.length - 1} more were left out too.` : ""}`);
      else if (big.length) setError(`${big[0].name} is larger than 2 GB, which is too big for a browser tab.`);
      const fresh = good.map((file): Row => ({ id: nextId.current++, file }));
      if (!fresh.length) return;
      setRows((all) => {
        if (all.length + fresh.length > MAX) setError(`Only the first ${MAX} files were added.`);
        return [...all, ...fresh].slice(0, MAX);
      });
      for (const r of fresh) {
        try {
          const info = await (await loadEngine()).readMedia(r.file);
          patch(r.id, info.audio ? { info } : { info, error: "This video has no sound." });
        } catch (e) {
          patch(r.id, { error: messageOf(e) });
        }
      }
    },
    [setError],
  );
  useHandoff(add);

  const change = (f: () => void) => {
    f();
    setRows((all) => all.map((r) => ({ ...r, result: undefined })));
  };

  const todo = rows.filter((r) => r.info?.audio);
  const done = todo.filter((r) => r.result);
  const reading = rows.some((r) => !r.info && !r.error);
  const finished = !!done.length && done.length === todo.length;
  const kbps = format === "m4a" ? AAC_KBPS[level] : KBPS[level];
  const copies = format === "m4a" && todo.length > 0 && todo.every((r) => r.info?.audio?.codec === "AAC");
  const outName = (r: Row) => `${stem(r.file.name)}.${r.result?.ext ?? format}`;

  const start = () =>
    job.run(async ({ onProgress, signal }) => {
      const engine = await loadEngine();
      const list = todo.filter((r) => !r.result);
      const length = list.reduce((a, r) => a + r.info!.duration, 0);
      let before = 0;
      for (const r of list) {
        setDoing(r.file.name);
        try {
          const result = await engine.saveAudio(r.file, { format, kbps }, { signal, onProgress: (p) => onProgress((before + p * r.info!.duration) / length) });
          patch(r.id, { result, error: undefined });
        } catch (e) {
          if (signal.aborted) return;
          patch(r.id, { error: messageOf(e), info: { ...r.info!, audio: null } });
        }
        before += r.info!.duration;
      }
    });

  const save = async () => {
    if (done.length === 1) return downloadBlob(done[0].result!.blob, outName(done[0]));
    try {
      const { makeZip } = await import("@/lib/file/zip");
      downloadBlob(await makeZip(done.map((r) => ({ name: outName(r), data: r.result!.blob }))), "audio.zip");
    } catch {
      setError("The ZIP couldn't be made. Your device may be low on memory. Save the files one by one instead.");
    }
  };

  if (!rows.length)
    return (
      <div className="motion-enter flex flex-col gap-4">
        <BrowserNote />
        <Dropzone accept={MEDIA_ACCEPT} onFiles={add} title={copy.title} noun={copy.noun} hint={copy.hint} />
        <ErrorNote text={job.error} />
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      <ErrorNote text={job.error} />
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label={copy.list} className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold">
              {rows.length} {rows.length === 1 ? "file" : "files"}
            </p>
            <Button variant="ghost" size="sm" disabled={job.busy} onClick={() => setRows([])}>
              <RotateCcw /> Start over
            </Button>
          </div>
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">{r.error ? <CircleAlert className="size-4" aria-hidden="true" /> : <Music className="size-4" aria-hidden="true" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.result ? outName(r) : r.file.name}</span>
                  <span className={`block text-xs ${r.error ? "text-destructive" : "text-muted-foreground"}`}>
                    {r.error ??
                      (r.result
                        ? `${formatBytes(r.result.blob.size)} · ${clock(r.info!.duration, 0)}${r.result.copied ? " · copied with no loss" : ""}`
                        : r.info
                          ? `${clock(r.info.duration, 0)} · ${r.info.audio!.codec} · ${formatBytes(r.file.size)}`
                          : "Reading…")}
                  </span>
                </span>
                {r.result && <PlayButton blob={r.result.blob} name={outName(r)} />}
                {r.result && done.length > 1 && (
                  <Button variant="ghost" size="icon" className="size-9" aria-label={`Download ${outName(r)}`} onClick={() => downloadBlob(r.result!.blob, outName(r))}>
                    <Download />
                  </Button>
                )}
                <Button variant="ghost" size="icon" className="size-9" disabled={job.busy} aria-label={`Remove ${r.file.name}`} onClick={() => setRows((all) => all.filter((x) => x.id !== r.id))}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
          {rows.length < MAX && !job.busy && <Dropzone compact accept={MEDIA_ACCEPT} onFiles={add} />}
        </section>

        <aside aria-label="Sound settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <fieldset disabled={job.busy} className="contents">
            <Section title="Format" hint={FORMAT_HINT[format]}>
              <Segmented<AudioFormat>
                label="Format"
                value={format}
                options={[
                  { value: "mp3", label: "MP3" },
                  { value: "m4a", label: "M4A" },
                  { value: "wav", label: "WAV" },
                ]}
                onChange={(v) => change(() => setFormat(v))}
              />
            </Section>
            {format !== "wav" && !copies && (
              <Section title="Quality" hint={level === "small" ? "Fine for speech." : level === "good" ? "Right for most music and video sound." : "For music you care about."} aside={<span className="shrink-0 whitespace-nowrap font-mono text-xs text-muted-foreground">{kbps} kbps</span>}>
                <Segmented<Level>
                  label="Quality"
                  value={level}
                  options={[
                    { value: "small", label: "Small" },
                    { value: "good", label: "Good" },
                    { value: "best", label: "Best" },
                  ]}
                  onChange={(v) => change(() => setLevel(v))}
                />
              </Section>
            )}
            {copies && <Section title="No quality lost" hint="The sound is already in this format, so it's copied over exactly as it is." />}
          </fieldset>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            {job.busy ? (
              <JobBar progress={job.progress!} label={todo.length > 1 ? `Working on ${doing}` : "Saving the sound…"} onCancel={job.cancel} />
            ) : finished ? (
              <>
                <Button size="lg" onClick={save}>
                  {done.length > 1 ? <FileArchive /> : <Download />} Download {done.length > 1 ? `${done.length} files as a ZIP` : format.toUpperCase()}
                </Button>
                <p role="status" className="text-center text-xs text-muted-foreground">
                  {done.length === 1 ? `${outName(done[0])} is ready.` : `${done.length} files are ready.`}
                </p>
              </>
            ) : (
              <Button size="lg" onClick={start} disabled={reading || !todo.length}>
                <Music /> {copy.run}
              </Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
