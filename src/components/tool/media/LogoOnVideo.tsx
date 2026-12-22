"use client";

import { Stamp, Upload } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ColourRow, Range, SwitchRow } from "@/components/tool/design/parts";
import { useFiles } from "@/components/tool/design/use-files";
import { checkImage, refusedText } from "@/components/tool/file-check";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { siteFontReady } from "@/lib/design/samples";
import { fileToCanvas } from "@/lib/image/decode";
import { type Behind, clamp, drawLogo, logoBox, logoSpot, type LogoSpec, wordsLogo } from "@/lib/media/draw";
import { clampRange, stem } from "@/lib/media/plan";
import { Section } from "@/tools/image-tools";
import { STILL_IMAGES } from "@/tools/registry";
import { useFilmstrip } from "./Filmstrip";
import { ErrorNote, loadEdit, useJob } from "./MediaParts";
import { TimeField } from "./Player";
import { type OpenVideo, type Paint, PlayBar, SaveVideo, Screen, Strip, useStage, VideoPage, VideoTool } from "./Stage";

const SPOTS = ["Top left", "Top middle", "Top right", "Middle left", "Middle", "Middle right", "Bottom left", "Bottom middle", "Bottom right"];
const MAX_BYTES = 50 * 1024 * 1024;
/** The shortest part a logo can show in, in seconds. */
const SHORTEST = 0.5;

export function LogoOnVideo() {
  return <VideoTool title="Drop a video to add your logo">{(media, onClose) => <Editor media={media} onClose={onClose} />}</VideoTool>;
}

function Editor({ media, onClose }: { media: OpenVideo; onClose: () => void }) {
  const { file, info } = media;
  const film = useFilmstrip(file);
  const stage = useStage(media);
  const job = useJob();
  const [result, setResult] = useState<Blob | null>(null);
  const [kind, setKind] = useState<"picture" | "words">("picture");
  const [picture, setPicture] = useState<{ canvas: HTMLCanvasElement; name: string } | null>(null);
  const [refused, setRefused] = useState("");
  const [words, setWords] = useState("");
  const [ink, setInk] = useState("#ffffff");
  const [behind, setBehind] = useState<Behind>("shadow");
  const [fonts, setFonts] = useState(false);
  const [spec, setSpec] = useState<LogoSpec>({ x: 1, y: 0, size: info.video.height > info.video.width ? 34 : 22, gap: 4, strength: 90, tile: false, part: null, fade: true });
  const change = (more: Partial<LogoSpec>) => setSpec((s) => ({ ...s, ...more }));
  useEffect(() => void siteFontReady().then(() => setFonts(true)), []);

  const logo = useMemo(() => {
    if (kind === "picture") return picture?.canvas ?? null;
    return words.trim() ? wordsLogo(words, ink, behind) : null;
    // The words are drawn again once the font is there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, picture, words, ink, behind, fonts]);

  const paint = useCallback<Paint>((x, size, t) => logo && drawLogo(x, size, logo, spec, t), [logo, spec]);

  const { size } = stage;
  const off = useRef([0, 0]);
  const shape = logo && { w: logo.width, h: logo.height };
  const handles =
    shape && !spec.tile
      ? {
          grab: (px: number, py: number) => {
            const at = logoBox(spec, size, shape);
            const [x, y] = [px * size.w, py * size.h];
            const near = size.w * 0.025; // small logos stay easy to catch with a finger
            if (x < at.x - near || x > at.x + at.w + near || y < at.y - near || y > at.y + at.h + near) return false;
            off.current = [x - at.x, y - at.y];
            return true;
          },
          drag: (px: number, py: number) => change(logoSpot(spec, size, shape, px * size.w - off.current[0], py * size.h - off.current[1])),
          nudge: (x: number, y: number) => setSpec((s) => ({ ...s, x: clamp(s.x + x * 0.01, 0, 1), y: clamp(s.y + y * 0.01, 0, 1) })),
        }
      : undefined;

  const picked = useRef(0);
  const take = async (f: File | undefined) => {
    if (!f) return;
    setRefused("");
    setKind("picture");
    const me = ++picked.current;
    if (f.size > MAX_BYTES) return setRefused(`${f.name} is larger than 50 MB.`);
    try {
      const v = await checkImage(f, STILL_IMAGES);
      if (!v.ok) return setRefused(refusedText(v, STILL_IMAGES));
      const canvas = await fileToCanvas(v.file, 2000);
      if (me === picked.current) setPicture({ canvas, name: f.name });
    } catch {
      if (me === picked.current) setRefused(`${f.name} can't be opened as a picture. It may be damaged.`);
    }
  };
  // A logo can also be dropped on the page or pasted.
  const { open, input } = useFiles({ accept: [...STILL_IMAGES, ".svg", ".heic", ".heif"].join(","), on: !job.busy && !result, onFiles: (files) => void take(files[0]) });

  const { part } = spec;
  const setPart = (which: "start" | "end", t: number) => {
    if (!part) return;
    // A start after the end takes the end along, and the other way round.
    const next = which === "start" ? clampRange(t, part[1], info.duration, which, { min: SHORTEST }) : clampRange(part[0], t, info.duration, which, { min: SHORTEST });
    change({ part: next });
    show(next, which);
  };
  /** The picture follows the mark, a little inside the part, where the logo has faded in. */
  const show = ([a, b]: [number, number], which: "start" | "end") => {
    const inside = Math.min(spec.fade ? 0.5 : 0.05, (b - a) / 2);
    stage.pause();
    stage.seek(which === "start" ? a + inside : b - inside);
  };
  const long = info.duration > SHORTEST * 2;

  const run = () => {
    if (!logo) return;
    stage.pause();
    return job.run(async (j) => setResult(await (await loadEdit()).drawOnVideo(file, info, (x, s, t) => drawLogo(x, s, logo, spec, t), j)));
  };

  return (
    <VideoPage
      media={media}
      film={film}
      onClose={onClose}
      job={job}
      result={result}
      main={
        <>
          <Screen stage={stage} paint={paint} handles={handles} label={handles ? "Preview. Drag the logo, or move it with the arrow keys." : "Preview"} />
          <Strip stage={stage} film={film} part={part} onPart={setPart} />
          <PlayBar stage={stage}>{handles && <span className="text-xs text-muted-foreground">Drag the logo to move it</span>}</PlayBar>
        </>
      }
      settings={
        <>
          <Section title="Logo">
            {input}
            <Segmented
              label="Logo"
              value={kind}
              options={[
                { value: "picture", label: "Picture" },
                { value: "words", label: "Words" },
              ]}
              onChange={setKind}
            />
            {kind === "picture" ? (
              <>
                <div className="flex items-center gap-3">
                  {picture && <LogoPreview canvas={picture.canvas} />}
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                    {picture && <span className="w-full truncate text-[13px] font-medium">{picture.name}</span>}
                    <Button variant="outline" size="sm" onClick={open}>
                      <Upload /> {picture ? "Use another logo" : "Choose your logo"}
                    </Button>
                  </div>
                </div>
                <ErrorNote text={refused} />
                <p className="text-xs leading-relaxed text-muted-foreground">A PNG or SVG with a clear background looks best.</p>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="logo-words">Words</Label>
                  <Input id="logo-words" dir="auto" value={words} maxLength={80} placeholder="Your name or handle" autoComplete="off" onChange={(e) => setWords(e.target.value)} />
                </div>
                <ColourRow label="Colour" value={ink} onChange={setInk} />
                <Segmented<Behind>
                  label="Behind the words"
                  value={behind}
                  options={[
                    { value: "none", label: "Plain" },
                    { value: "shadow", label: "Shadow" },
                    { value: "box", label: "Box" },
                  ]}
                  onChange={setBehind}
                />
              </>
            )}
          </Section>
          <Section title="Place">
            {!spec.tile && (
              <div className="flex items-center gap-4">
                <div role="group" aria-label="Place" className="grid shrink-0 grid-cols-3 gap-1 rounded-lg border border-border bg-surface p-1">
                  {SPOTS.map((name, i) => {
                    const [x, y] = [(i % 3) / 2, Math.floor(i / 3) / 2];
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-label={name}
                        aria-pressed={spec.x === x && spec.y === y}
                        onClick={() => change({ x, y })}
                        className="group grid h-8 w-10 place-items-center rounded-md hover:bg-muted aria-pressed:bg-foreground"
                      >
                        <span className="size-2 rounded-full bg-muted-foreground/60 group-aria-pressed:bg-background" />
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">Pick a spot, or drag the logo on the picture.</p>
              </div>
            )}
            <Range label="Size" min={5} max={60} unit="%" value={spec.size} onChange={(v) => change({ size: v })} />
            {!spec.tile && <Range label="Gap from the edge" min={0} max={12} step={0.5} unit="%" value={spec.gap} onChange={(v) => change({ gap: v })} />}
            <Range label="Strength" min={10} max={100} step={5} unit="%" value={spec.strength} onChange={(v) => change({ strength: v })} />
            <SwitchRow id="logo-tile" label="Repeat it across the picture" hint="Makes the video harder to reuse without asking." checked={spec.tile} onChange={(tile) => change({ tile })} />
          </Section>
          {long && (
            <Section title="When">
              <Segmented
                label="When"
                value={part ? "part" : "all"}
                options={[
                  { value: "all", label: "Whole video" },
                  { value: "part", label: "Part of it" },
                ]}
                onChange={(v) => {
                  if ((v === "part") === !!part) return;
                  // Starts from where the video is now, so the part is somewhere in sight.
                  const from = Math.min(stage.time, info.duration * 0.6);
                  const next: [number, number] = [from, Math.min(info.duration, from + Math.max(SHORTEST, info.duration / 3))];
                  change({ part: v === "all" ? null : next });
                  if (v === "part") show(next, "start");
                }}
              />
              {part && (
                <>
                  <div className="flex flex-wrap gap-3">
                    <TimeField id="logo-from" label="Start" value={part[0]} onCommit={(t) => setPart("start", t)} onHere={() => setPart("start", stage.time)} />
                    <TimeField id="logo-to" label="End" value={part[1]} onCommit={(t) => setPart("end", t)} onHere={() => setPart("end", stage.time)} />
                  </div>
                  <SwitchRow id="logo-fade" label="Fade in and out" checked={spec.fade} onChange={(fade) => change({ fade })} />
                </>
              )}
            </Section>
          )}
        </>
      }
      action={
        <SaveVideo
          job={job}
          result={result}
          icon={<Stamp />}
          label="Add the logo"
          busy="Adding the logo…"
          name={`${stem(file.name)}-logo.mp4`}
          again="Change the logo"
          onRun={run}
          onAgain={() => setResult(null)}
          why={!logo && (kind === "picture" ? "Choose your logo first." : "Write the words first.")}
        />
      }
    />
  );
}

function LogoPreview({ canvas }: { canvas: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const x = c.getContext("2d")!;
    const k = Math.min(c.width / canvas.width, c.height / canvas.height) * 0.86;
    x.imageSmoothingQuality = "high";
    // A middle grey, so white and black logos both show.
    x.fillStyle = "#7d8c92";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(canvas, (c.width - canvas.width * k) / 2, (c.height - canvas.height * k) / 2, canvas.width * k, canvas.height * k);
  }, [canvas]);
  return <canvas ref={ref} width={176} height={96} aria-hidden="true" className="h-12 w-[88px] shrink-0 rounded-lg" />;
}
