"use client";

import { Smartphone } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { Note } from "@/components/tool/creator/parts";
import { ColourRow, Range, SwitchRow } from "@/components/tool/design/parts";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { drawGuide, ZONE_PRESETS } from "@/lib/image/safe-zones";
import { clamp, cropRect, drawShape, fitRect, type Frame, type Shape, SHAPES, type ShapeSpec } from "@/lib/media/draw";
import { even, stem } from "@/lib/media/plan";
import { Section } from "@/tools/image-tools";
import { useFilmstrip } from "./Filmstrip";
import { loadEdit, useJob } from "./MediaParts";
import { type OpenVideo, type Paint, PlayBar, SaveVideo, Screen, Strip, useMirror, useStage, VideoPage, VideoTool } from "./Stage";

const SHAPE_NOTE: Record<Shape, string> = {
  "9:16": "Full screen on a phone, for Reels, TikTok, Shorts and stories.",
  "4:5": "A tall post in the feed.",
  "1:1": "A square post, for almost anywhere.",
};
const APPS = ZONE_PRESETS.filter((p) => ["all", "tiktok", "reels", "shorts"].includes(p.id));
/** The preview is drawn this wide. */
const SEEN = 540;
/** Past this, a stretched picture looks soft. */
const SOFT = 1.85;

export function VerticalVideo() {
  return <VideoTool title="Drop a wide video">{(media, onClose) => <Editor media={media} onClose={onClose} />}</VideoTool>;
}

function Editor({ media, onClose }: { media: OpenVideo; onClose: () => void }) {
  const { file, info } = media;
  const film = useFilmstrip(file);
  const stage = useStage(media);
  const job = useJob();
  const [result, setResult] = useState<Blob | null>(null);
  const [spec, setSpec] = useState<ShapeSpec>({ shape: "9:16", way: "fill", zoom: 100, x: 0.5, y: 0.5, back: "blur", blur: 60, colour: "#0f1115", height: 50 });
  const [scale, setScale] = useState<"1080" | "720">("1080");
  const [guide, setGuide] = useState(true);
  const [app, setApp] = useState("all");
  const change = (more: Partial<ShapeSpec>) => setSpec((s) => ({ ...s, ...more }));

  const { size } = stage;
  const fill = spec.way === "fill";
  const sizeAt = (w: number) => SHAPES[spec.shape].map((n) => even((n * w) / 1080));
  const [w, h] = sizeAt(Number(scale));
  const crop = cropRect(spec, size);
  const larger = w / crop.w;
  const tips = [spec.zoom > 100 && "zoom out", scale === "1080" && "pick the smaller size"].filter(Boolean).join(" or ");
  /** Whether there's room above and below to move the whole picture in. */
  const roomy = fitRect(spec, size, { w, h }).h < h - 2;

  const paint = useCallback<Paint>(
    (x, s) => {
      if (spec.way !== "fill") return;
      const c = cropRect(spec, s);
      const line = s.w * 0.004;
      x.save();
      x.fillStyle = "rgba(10,12,16,.62)";
      x.beginPath();
      x.rect(0, 0, s.w, s.h);
      x.rect(c.x, c.y, c.w, c.h);
      x.fill("evenodd");
      x.strokeStyle = "#ffffff";
      x.lineWidth = line;
      x.strokeRect(c.x + line / 2, c.y + line / 2, c.w - line, c.h - line);
      x.globalAlpha = 0.5;
      x.lineWidth = Math.max(1, line / 4);
      x.beginPath();
      for (const k of [1 / 3, 2 / 3]) {
        x.moveTo(c.x + c.w * k, c.y);
        x.lineTo(c.x + c.w * k, c.y + c.h);
        x.moveTo(c.x, c.y + c.h * k);
        x.lineTo(c.x + c.w, c.y + c.h * k);
      }
      x.stroke();
      x.restore();
    },
    [spec],
  );

  /** The app's buttons, drawn once per app and laid over the preview. */
  const cover = useMemo(() => {
    if (!guide || spec.shape !== "9:16" || typeof document === "undefined") return null;
    const zone = APPS.find((p) => p.id === app)!;
    const c = document.createElement("canvas");
    [c.width, c.height] = [zone.width, zone.height];
    drawGuide(c.getContext("2d")!, zone, zone.margins, true);
    return c;
  }, [guide, app, spec.shape]);

  const seen = { w: SEEN, h: Math.round((SEEN * SHAPES[spec.shape][1]) / SHAPES[spec.shape][0]) };
  const out = useRef<HTMLCanvasElement>(null);
  const draw = useCallback(
    (x: CanvasRenderingContext2D, f: Frame) => {
      const s = { w: x.canvas.width, h: x.canvas.height };
      drawShape(x, s, f, spec);
      if (cover) x.drawImage(cover, 0, 0, s.w, s.h);
    },
    [spec, cover],
  );
  useMirror(stage, out, draw);

  const off = useRef([0, 0]);
  const drag = (px: number, py: number) => {
    const at = (v: number, room: number) => (room < 1 ? 0.5 : clamp(v / room, 0, 1));
    change({ x: at(px * size.w - off.current[0], size.w - crop.w), y: at(py * size.h - off.current[1], size.h - crop.h) });
  };
  const handles = fill
    ? {
        grab: (px: number, py: number) => {
          const [x, y] = [px * size.w, py * size.h];
          const inside = x >= crop.x && x <= crop.x + crop.w && y >= crop.y && y <= crop.y + crop.h;
          // A press outside the frame brings the frame there.
          off.current = inside ? [x - crop.x, y - crop.y] : [crop.w / 2, crop.h / 2];
          drag(px, py);
          return true;
        },
        drag,
        nudge: (x: number, y: number) => setSpec((s) => ({ ...s, x: clamp(s.x + x * 0.01, 0, 1), y: clamp(s.y + y * 0.01, 0, 1) })),
      }
    : undefined;

  const run = () => {
    stage.pause();
    return job.run(async (j) => setResult(await (await loadEdit()).reshapeVideo(file, info, spec, Number(scale) / 1080, j)));
  };

  return (
    <VideoPage
      media={media}
      film={film}
      onClose={onClose}
      job={job}
      result={result}
      main={
        <div className="flex flex-wrap items-start gap-5">
          <div className="flex min-w-0 flex-[3_1_300px] flex-col gap-4">
            <figure className="flex flex-col gap-2">
              <figcaption className="text-[13px] text-muted-foreground">{fill ? "Your video. Drag the frame to what matters." : "Your video"}</figcaption>
              <Screen stage={stage} paint={paint} handles={handles} label={fill ? "Your video. Drag the frame, or move it with the arrow keys." : "Your video"} />
            </figure>
            <Strip stage={stage} film={film} />
            <PlayBar stage={stage} />
          </div>
          <figure className="mx-auto flex w-full max-w-[270px] flex-[2_1_200px] flex-col gap-2">
            <figcaption className="text-[13px] text-muted-foreground">What people see</figcaption>
            <canvas ref={out} width={seen.w} height={seen.h} role="img" aria-label="The new video" className="h-auto w-full rounded-xl bg-black" />
          </figure>
        </div>
      }
      settings={
        <>
          <Section title="Shape" hint={SHAPE_NOTE[spec.shape]}>
            <Segmented<Shape> label="Shape" value={spec.shape} options={(Object.keys(SHAPES) as Shape[]).map((s) => ({ value: s, label: s }))} onChange={(shape) => change({ shape })} />
          </Section>
          <Section title="Picture">
            <Segmented
              label="Picture"
              value={spec.way}
              options={[
                { value: "fill", label: "Fill the frame" },
                { value: "fit", label: "Show all of it" },
              ]}
              onChange={(way) => change({ way })}
            />
            {fill ? (
              <>
                <Range label="Zoom" min={100} max={250} step={5} unit="%" value={spec.zoom} onChange={(zoom) => change({ zoom })} />
                <Note tone={larger > SOFT ? "warn" : "info"}>
                  Uses {Math.round(crop.w)} × {Math.round(crop.h)} of your picture{larger > 1.05 && `, made ${larger.toFixed(1)} times larger`}.{larger > SOFT && ` It will look soft.${tips && ` For a sharper picture, ${tips}.`}`}
                </Note>
              </>
            ) : (
              <>
                <Segmented
                  label="Around the picture"
                  value={spec.back}
                  options={[
                    { value: "blur", label: "Blurred picture" },
                    { value: "colour", label: "Colour" },
                  ]}
                  onChange={(back) => change({ back })}
                />
                {spec.back === "blur" ? <Range label="Blur" min={10} max={100} step={5} unit="%" value={spec.blur} onChange={(blur) => change({ blur })} /> : <ColourRow label="Colour" value={spec.colour} onChange={(colour) => change({ colour })} />}
                {roomy && <Range label="Height on the screen" min={0} max={100} step={5} unit="%" value={100 - spec.height} onChange={(v) => change({ height: 100 - v })} />}
              </>
            )}
          </Section>
          {spec.shape === "9:16" && (
            <Section title="App buttons">
              <SwitchRow id="vertical-guide" label="Show what apps cover" hint="A guide for you. It isn't saved in the video." checked={guide} onChange={setGuide} />
              {guide && <SelectMenu label="App" value={app} onChange={setApp} items={APPS.map((p) => ({ value: p.id, label: p.name }))} />}
            </Section>
          )}
          <Section title="Size">
            <Segmented label="Size" value={scale} options={(["1080", "720"] as const).map((v) => ({ value: v, label: sizeAt(Number(v)).join(" × ") }))} onChange={setScale} />
          </Section>
        </>
      }
      action={
        <SaveVideo
          job={job}
          result={result}
          icon={<Smartphone />}
          label="Make the video"
          busy="Making the video…"
          name={`${stem(file.name)}-${spec.shape.replace(":", "x")}.mp4`}
          note={`It's ${w} × ${h}.`}
          again="Change the frame"
          onRun={run}
          onAgain={() => setResult(null)}
        />
      }
    />
  );
}
