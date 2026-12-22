"use client";

import { Captions, ClipboardPaste, Download, FolderOpen, Play, Plus, SplitSquareHorizontal, Timer, Trash2, TriangleAlert, Undo2 } from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent, memo, type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CodeOut, ColourRow, Range, tileButton } from "@/components/tool/design/parts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { decodeText } from "@/lib/data/csv";
import { siteFontReady } from "@/lib/design/samples";
import { downloadBlob } from "@/lib/image/process";
import { type CaptionLook, type CaptionPlace, type CaptionStyle, drawCaption } from "@/lib/media/draw";
import { clock, stem } from "@/lib/media/plan";
import { cutScript, dragLine, issues, type Line, lineAt, MAX_LINES, MIN_LINE, parseSubtitles, type Span, splitLine, spread, SUBS_MAX_BYTES, tapLine, tidy, toSrt, toVtt } from "@/lib/media/subtitles";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { useFilmstrip } from "./Filmstrip";
import { loadEdit, messageOf, useJob } from "./MediaParts";
import { TimeInput } from "./Player";
import { type OpenVideo, type Paint, PlayBar, SaveVideo, Screen, Strip, useStage, VideoPage, VideoTool } from "./Stage";

type SaveAs = "video" | "srt" | "vtt";
const AS_NOTE: Record<SaveAs, string> = {
  video: "The words become part of the picture, so they show everywhere and can't be turned off.",
  srt: "A small text file. YouTube, Facebook and most video editors take it.",
  vtt: "A small text file for videos on your own website.",
};
const LOOKS: { value: CaptionStyle; label: string }[] = [
  { value: "box", label: "Box" },
  { value: "shadow", label: "Shadow" },
  { value: "outline", label: "Outline" },
  { value: "yellow", label: "Yellow" },
];
/** Past this length the blocks would be too narrow to drag, so they show a part of the video at a time. */
const ALL_AT_ONCE = 40;
const VIEW = 30;

let last = 0;
const withId = (s: Span): Line => ({ ...s, id: ++last });
const inOrder = (lines: Line[]) => [...lines].sort((a, b) => a.start - b.start);

/** Lines with undo. Changes with the same `kind` in a row, like typing in one line, count as one step. */
function useLines() {
  const [state, setState] = useState<{ now: Line[]; past: Line[][]; kind: string }>({ now: [], past: [], kind: "" });
  const change = useCallback((kind: string, edit: (lines: Line[]) => Line[]) => {
    setState((s) => {
      const now = edit(s.now);
      if (now === s.now) return s;
      return { now, kind, past: kind === s.kind ? s.past : [...s.past.slice(-49), s.now] };
    });
  }, []);
  const undo = useCallback(() => setState((s) => (s.past.length ? { now: s.past.at(-1)!, past: s.past.slice(0, -1), kind: "" } : s)), []);
  return { lines: state.now, change, undo, canUndo: state.past.length > 0 };
}

export function Subtitles() {
  // Kept when another video is opened, in case the words are still needed.
  const [before, setBefore] = useState<Line[]>([]);
  return <VideoTool title="Drop a video to add subtitles">{(media, onClose) => <Editor media={media} onClose={onClose} before={before} onLeave={setBefore} />}</VideoTool>;
}

function Editor({ media, onClose, before, onLeave }: { media: OpenVideo; onClose: () => void; before: Line[]; onLeave: (lines: Line[]) => void }) {
  const { file, info } = media;
  const { duration } = info;
  const film = useFilmstrip(file);
  const job = useJob();
  const [result, setResult] = useState<Blob | null>(null);
  const { lines, change, undo, canUndo } = useLines();
  const [as, setAs] = useState<SaveAs>("video");
  const [look, setLook] = useState<CaptionLook>({ style: "box", place: "bottom", size: 5.5, ink: "#ffffff", box: "#0f1115" });
  const [fonts, setFonts] = useState(false);
  const [script, setScript] = useState<string | null>(null);
  const [tap, setTap] = useState<number | null>(null);
  const tapKind = useRef("");
  const [said, setSaid] = useState("");
  const [saved, setSaved] = useState<Line[] | null>(null);
  useEffect(() => void siteFontReady().then(() => setFonts(true)), []);

  const stage = useStage(media, {
    onEnd: () => {
      if (tap === null) return;
      if (tap > 0) change(tapKind.current, (l) => l.map((x, i) => (i === tap - 1 ? { ...x, end: tidy(duration) } : x)));
      setTap(null);
      setSaid("The video ended. Your times are kept.");
    },
  });
  const { time, playing, seek, pause } = stage;
  const active = lineAt(lines, time);
  const words = lines.filter((l) => l.text.trim());
  const problems = useMemo(() => lines.map((_, i) => issues(lines, i)), [lines]);
  const bad = problems.filter((p) => p.length).length;

  const unsaved = words.length > 0 && saved !== lines;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const text = active >= 0 && tap === null ? lines[active].text : "";
  const paint = useCallback<Paint>(
    (x, size) => drawCaption(x, size, text, look),
    // The words are drawn again once the font is there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text, look, fonts],
  );

  /* ---------- Lines ---------- */

  const focus = useRef<number | null>(null);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (focus.current === null) return;
    list.current?.querySelector<HTMLElement>(`[data-line="${focus.current}"] textarea`)?.focus();
    focus.current = null;
  }, [lines]);

  // The list scrolls along while it plays, inside its own box, so the page stays where it is.
  const activeId = lines[active]?.id;
  useEffect(() => {
    const box = list.current;
    if (!playing || !box || activeId === undefined) return;
    const row = box.querySelector<HTMLElement>(`[data-line="${activeId}"]`);
    if (row) box.scrollTo({ top: row.offsetTop - box.offsetTop - box.clientHeight / 3, behavior: "smooth" });
  }, [activeId, playing]);

  const now = useRef({ lines, time, playing });
  useEffect(() => {
    now.current = { lines, time, playing };
  });
  const go = useCallback(
    (id: number) => {
      const l = now.current.lines.find((x) => x.id === id);
      if (!l) return;
      pause();
      seek(l.start + 0.01);
    },
    [pause, seek],
  );
  const setText = useCallback((id: number, value: string) => change(`text ${id}`, (all) => all.map((l) => (l.id === id ? { ...l, text: value } : l))), [change]);
  const enter = useCallback(
    (id: number) => {
      const { lines: all, time: t, playing: on } = now.current;
      const l = all.find((x) => x.id === id);
      if (l && !on && (t < l.start || t >= l.end)) seek(l.start + 0.01);
    },
    [seek],
  );
  const setTime = useCallback(
    (id: number, which: "start" | "end", t: number) => {
      change(`time ${id} ${which} ${t}`, (all) =>
        inOrder(
          all.map((l) => {
            if (l.id !== id) return l;
            if (which === "end") return { ...l, end: tidy(Math.min(duration, Math.max(l.start + MIN_LINE, t))) };
            const start = tidy(Math.max(0, Math.min(duration - MIN_LINE, t)));
            // A start moved past the end takes the end along.
            return { ...l, start, end: l.end >= start + MIN_LINE ? l.end : tidy(Math.min(duration, start + l.end - l.start)) };
          }),
        ),
      );
      pause();
      if (which === "start") seek(Math.min(duration, t) + 0.01);
    },
    [change, duration, pause, seek],
  );
  const split = useCallback(
    (id: number) => {
      const two = splitLine(now.current.lines.find((l) => l.id === id)!);
      if (!two) return setSaid("There's only one word in this line.");
      setSaid("");
      change(`split ${++last}`, (all) => all.flatMap((l) => (l.id === id ? [{ ...two[0], id }, withId(two[1])] : [l])));
    },
    [change],
  );
  const adder = useRef<HTMLButtonElement>(null);
  const remove = useCallback(
    (id: number) => {
      change(`remove ${id}`, (all) => all.filter((l) => l.id !== id));
      setSaid("Line removed.");
      adder.current?.focus({ preventScroll: true });
    },
    [change],
  );
  const addAt = Math.min(time, Math.max(0, duration - 0.5));
  const add = () => {
    pause();
    setSaid("");
    const start = tidy(addAt);
    const next = lines.find((l) => l.start > start);
    // Up to the next line, unless that leaves no time to read it.
    const end = tidy(Math.min(duration, next ? Math.max(start + 0.5, Math.min(start + 2.5, next.start)) : start + 2.5));
    const line = withId({ start, end, text: "" });
    focus.current = line.id;
    change(`add ${line.id}`, (all) => inOrder([...all, line]));
    seek(start + 0.01);
  };
  const replace = (spans: Span[], what: string) => {
    change(`${what} ${++last}`, () => spans.map(withId));
    seek(spans[0] ? spans[0].start + 0.01 : 0);
  };

  const makeLines = () => {
    const cut = cutScript(script ?? "");
    if (!cut.length) return setSaid("Paste some words first.");
    if (cut.length > MAX_LINES) return setSaid(`That makes ${cut.length} lines, and ${MAX_LINES} is the most this tool can hold.`);
    replace(spread(cut, duration), "script");
    setScript(null);
    setSaid(`${cut.length} ${cut.length === 1 ? "line" : "lines"} made. Now set the times.`);
  };
  const picker = useRef<HTMLInputElement>(null);
  const openFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > SUBS_MAX_BYTES) return setSaid(`${f.name} is too large to be a subtitle file.`);
    try {
      const all = parseSubtitles(decodeText(await f.arrayBuffer()).text);
      const fit = all.filter((l) => l.start < duration - MIN_LINE).map((l) => ({ ...l, end: Math.min(l.end, tidy(duration)) }));
      if (!all.length) return setSaid(`There are no subtitles in ${f.name} that this tool can read.`);
      if (!fit.length) return setSaid(`Every line in ${f.name} starts after this video ends. Is it for another video?`);
      replace(fit, "open");
      const late = all.length - fit.length;
      setSaid(`${fit.length} ${fit.length === 1 ? "line" : "lines"} opened.${late ? ` ${late} left out, because this video ends before they start.` : ""}`);
    } catch (e) {
      setSaid(messageOf(e));
    }
  };

  /* ---------- Tapping ---------- */

  const hit = () => {
    if (tap === null) return;
    const el = stage.ref.current;
    const t = tidy(el?.currentTime ?? time);
    if (!playing) stage.play();
    change(tapKind.current, (all) => tapLine(all, tap, t, duration));
    if (tap < lines.length) return setTap(tap + 1);
    pause();
    setTap(null);
    setSaid("All lines are timed. Play it to check.");
  };
  const tapNow = useRef(hit);
  useEffect(() => {
    tapNow.current = hit;
  });
  const tapping = tap !== null;
  const tapButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!tapping) return;
    tapButton.current?.focus({ preventScroll: true });
    // On the press and not on the release, so the time is right.
    const key = (e: globalThis.KeyboardEvent) => {
      const other = e.target instanceof Element && e.target !== tapButton.current && e.target.closest("button, input, textarea, a");
      if (e.key !== " " || other) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.type === "keydown" && !e.repeat) tapNow.current();
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("keyup", key, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("keyup", key, true);
    };
  }, [tapping]);
  const startTapping = () => {
    setSaid("");
    // One round of tapping is one step for Undo.
    tapKind.current = `tap ${++last}`;
    seek(0);
    setTap(0);
    stage.play();
  };

  /* ---------- Saving ---------- */

  const name = stem(file.name);
  const code = as === "vtt" ? toVtt(lines) : toSrt(lines);
  const saveVideo = () => {
    stage.pause();
    const shown = words;
    const mine = lines;
    return job.run(async (j) => {
      await siteFontReady();
      setResult(await (await loadEdit()).drawOnVideo(file, info, (x, s, t) => drawCaption(x, s, shown[lineAt(shown, t)]?.text ?? "", look), j));
      setSaved(mine);
    });
  };

  return (
    <VideoPage
      media={media}
      film={film}
      onClose={() => {
        if (words.length) onLeave(lines);
        onClose();
      }}
      job={job}
      result={as === "video" ? result : null}
      main={
        <>
          <Screen stage={stage} paint={paint} label="Preview with subtitles" />
          <Timeline stage={stage} film={film} lines={lines} active={active} problems={problems} still={tapping} onChange={change} />
          <PlayBar stage={stage}>{lines.length > 0 && !tapping && <span className="hidden text-xs text-muted-foreground sm:inline">Drag a block to move it, or its ends to change the time</span>}</PlayBar>
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            {tapping ? (
              <div className="flex flex-col items-center gap-3 rounded-xl bg-surface p-5 text-center">
                <p className="text-sm text-muted-foreground">
                  Line {Math.min(tap + 1, lines.length)} of {lines.length}. Press the button, or the space bar, the moment each line is spoken.
                </p>
                <p className="text-xl font-semibold wrap-anywhere">{lines[tap]?.text || "That was the last line."}</p>
                <p className="min-h-5 text-sm text-muted-foreground">{lines[tap + 1] && <>Next: <bdi>{lines[tap + 1].text}</bdi></>}</p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <Button ref={tapButton} variant="outline" size="lg" className="border-foreground bg-foreground text-background hover:bg-foreground/85" onPointerDown={(e) => !e.button && hit()} onClick={(e) => e.detail === 0 && hit()}>
                    <Timer /> {tap < lines.length ? "This line starts now" : "The last line ends now"}
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => {
                      pause();
                      setTap(null);
                    }}
                  >
                    Stop
                  </Button>
                </div>
              </div>
            ) : script !== null ? (
              <div className="flex flex-col gap-3">
                <Label htmlFor="subtitle-script">Paste everything that is said</Label>
                <Textarea id="subtitle-script" dir="auto" autoFocus rows={7} className="font-sans" value={script} placeholder="Hi, welcome back. Today…" onChange={(e) => setScript(e.target.value)} />
                <p className="text-xs leading-relaxed text-muted-foreground">It gets cut into short lines and spread over the video. Then you fix the times.{lines.length > 0 && " This replaces the lines you have now."}</p>
                <div className="flex flex-wrap gap-2.5">
                  <Button variant="outline" className="border-foreground bg-foreground text-background hover:bg-foreground/85" onClick={makeLines}>
                    Make the lines
                  </Button>
                  <Button variant="ghost" onClick={() => setScript(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="text-sm font-semibold">Lines{lines.length > 0 && ` (${lines.length})`}</h2>
                  {lines.length > 0 && <span className={cn("text-[13px]", bad ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>{bad ? `${bad} to look at` : "All easy to read"}</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => (pause(), setSaid(""), setScript(""))}>
                    <ClipboardPaste /> Paste a script
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => picker.current?.click()}>
                    <FolderOpen /> Open SRT or VTT
                  </Button>
                  {lines.length > 0 && !stage.broken && (
                    <Button variant="outline" size="sm" onClick={startTapping}>
                      <Timer /> Time them by tapping
                    </Button>
                  )}
                  {canUndo && (
                    <Button variant="ghost" size="sm" onClick={() => (undo(), setSaid(""))}>
                      <Undo2 /> Undo
                    </Button>
                  )}
                </div>
                <input
                  ref={picker}
                  type="file"
                  accept=".srt,.vtt,text/vtt"
                  aria-label="Subtitle file"
                  className="hidden"
                  onChange={(e) => {
                    void openFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                {lines.length ? (
                  <ol ref={list} aria-label="Subtitle lines" className={cn("flex flex-col gap-2 p-0.5", lines.length > 7 && "max-h-[36rem] overflow-y-auto")}>
                    {lines.map((l, i) => (
                      <Row key={l.id} line={l} index={i} on={i === active} problems={problems[i].join("\n")} onText={setText} onTime={setTime} onEnter={enter} onGo={go} onSplit={split} onRemove={remove} />
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-muted-foreground">No lines yet. Add the first one, paste a script, or open a subtitle file you already have.</p>
                )}
                <div className="flex flex-wrap gap-2.5">
                  <Button ref={adder} variant="outline" onClick={add}>
                    <Plus /> Add a line at <span className="font-mono tabular-nums">{clock(addAt)}</span>
                  </Button>
                  {!lines.length && before.length > 0 && (
                    <Button variant="outline" onClick={() => replace(before.filter((l) => l.start < duration - MIN_LINE).map((l) => ({ ...l, end: Math.min(l.end, tidy(duration)) })), "bring back")}>
                      <Undo2 /> Bring back the {before.length} {before.length === 1 ? "line" : "lines"} from before
                    </Button>
                  )}
                </div>
              </>
            )}
            <p role="status" className={cn("text-sm text-muted-foreground", !said && "sr-only")}>
              {said}
            </p>
          </div>
        </>
      }
      settings={
        <>
          <Section title="Save as" hint={AS_NOTE[as]}>
            <Segmented<SaveAs>
              label="Save as"
              value={as}
              options={[
                { value: "video", label: "Video" },
                { value: "srt", label: "SRT" },
                { value: "vtt", label: "VTT" },
              ]}
              onChange={setAs}
            />
          </Section>
          {as === "video" ? (
            <Section title="Look">
              <div role="group" aria-label="Look" className="grid grid-cols-2 gap-2">
                {LOOKS.map((o) => (
                  <button key={o.value} type="button" aria-pressed={look.style === o.value} onClick={() => setLook({ ...look, style: o.value })} className={tileButton}>
                    <LookTile look={{ ...look, style: o.value }} fonts={fonts} />
                    {o.label}
                  </button>
                ))}
              </div>
              {look.style !== "yellow" && <ColourRow label="Words" value={look.ink} onChange={(ink) => setLook({ ...look, ink })} />}
              {look.style === "box" && <ColourRow label="Box" value={look.box} onChange={(box) => setLook({ ...look, box })} />}
              <Range label="Size" min={3} max={12} step={0.5} unit="%" value={look.size} onChange={(size) => setLook({ ...look, size })} />
              <Segmented<CaptionPlace>
                label="Place"
                value={look.place}
                options={[
                  { value: "top", label: "Top" },
                  { value: "middle", label: "Middle" },
                  { value: "bottom", label: "Bottom" },
                ]}
                onChange={(place) => setLook({ ...look, place })}
              />
            </Section>
          ) : (
            words.length > 0 && (
              <Section title="The file">
                <CodeOut title={`${as.toUpperCase()} file`} aside={<span className="text-[13px] text-muted-foreground">{as.toUpperCase()}</span>} code={code} label={`Copy ${as.toUpperCase()}`} />
              </Section>
            )
          )}
          <div className="border-t border-border px-5 py-4 text-xs leading-relaxed text-muted-foreground">
            Subtitles written from the sound by AI are coming later.{" "}
            <Link href="/ai-tools" target="_blank" className="text-foreground underline underline-offset-4">
              See AI tools
            </Link>
          </div>
        </>
      }
      action={
        as === "video" ? (
          <SaveVideo
            job={job}
            result={result}
            icon={<Captions />}
            label="Save the video"
            busy="Adding the subtitles…"
            name={`${name}-subtitles.mp4`}
            again="Change the subtitles"
            onRun={saveVideo}
            onAgain={() => setResult(null)}
            why={!words.length ? "Add a line first." : tapping && "Finish the tapping first."}
          />
        ) : (
          <>
            <Button
              size="lg"
              disabled={!words.length}
              onClick={() => {
                downloadBlob(new Blob([code], { type: as === "vtt" ? "text/vtt;charset=utf-8" : "application/x-subrip;charset=utf-8" }), `${name}.${as}`);
                setSaved(lines);
              }}
            >
              <Download /> Download {as.toUpperCase()}
            </Button>
            {!words.length && <p className="text-center text-xs text-muted-foreground">Add a line first.</p>}
          </>
        )
      }
    />
  );
}

/* ---------------- One line ---------------- */

interface RowProps {
  line: Line;
  index: number;
  on: boolean;
  problems: string;
  onText: (id: number, text: string) => void;
  onTime: (id: number, which: "start" | "end", t: number) => void;
  onEnter: (id: number) => void;
  onGo: (id: number) => void;
  onSplit: (id: number) => void;
  onRemove: (id: number) => void;
}
const iconButton = "grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-4";

/** Drawn again only when something in it changed, because the time moves on every frame. */
const Row = memo(function Row({ line, index, on, problems, onText, onTime, onEnter, onGo, onSplit, onRemove }: RowProps) {
  const { id } = line;
  const n = index + 1;
  return (
    <li data-line={id} aria-current={on || undefined} className="flex flex-wrap items-start gap-2.5 rounded-xl border border-border p-2 [contain-intrinsic-size:auto_72px] [content-visibility:auto] aria-[current]:border-foreground aria-[current]:shadow-[inset_0_0_0_1px_var(--foreground)]">
      <div className="flex items-center gap-1.5">
        <TimeInput label={`Start of line ${n}`} value={line.start} onCommit={(t) => onTime(id, "start", t)} className="w-[5.25rem] px-2 text-center text-[13px]" />
        <span className="text-xs text-muted-foreground">to</span>
        <TimeInput label={`End of line ${n}`} value={line.end} onCommit={(t) => onTime(id, "end", t)} className="w-[5.25rem] px-2 text-center text-[13px]" />
      </div>
      <div className="flex min-w-0 flex-[1_1_180px] flex-col gap-1.5">
        <Textarea
          aria-label={`Words of line ${n}`}
          dir="auto"
          rows={2}
          value={line.text}
          placeholder="Write what is said"
          onFocus={() => onEnter(id)}
          onChange={(e) => onText(id, e.target.value)}
          className="min-h-0 resize-none px-2.5 font-sans py-1.5 text-sm leading-snug"
        />
        {problems &&
          problems.split("\n").map((p) => (
            <p key={p} className="flex items-start gap-1.5 text-xs leading-relaxed text-amber-700 dark:text-amber-400">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> {p}
            </p>
          ))}
      </div>
      <div className="ml-auto flex">
        <button type="button" className={iconButton} aria-label={`Go to line ${n}`} onClick={() => onGo(id)}>
          <Play aria-hidden="true" />
        </button>
        <button type="button" className={iconButton} aria-label={`Split line ${n} in two`} onClick={() => onSplit(id)}>
          <SplitSquareHorizontal aria-hidden="true" />
        </button>
        <button type="button" className={iconButton} aria-label={`Remove line ${n}`} onClick={() => onRemove(id)}>
          <Trash2 aria-hidden="true" />
        </button>
      </div>
    </li>
  );
});

/* ---------------- The blocks under the video ---------------- */

interface TimelineProps {
  stage: ReturnType<typeof useStage>;
  film: ReturnType<typeof useFilmstrip>;
  lines: Line[];
  active: number;
  problems: string[][];
  still: boolean;
  onChange: (kind: string, edit: (lines: Line[]) => Line[]) => void;
}

function Timeline({ stage, film, lines, active, problems, still, onChange }: TimelineProps) {
  const { duration, time } = stage;
  const long = duration > ALL_AT_ONCE;
  const width = long ? VIEW : duration;
  const [from, setFrom] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  /** Counts drags. A click right after one doesn't count as a click. */
  const drags = useRef(0);
  const clicked = useRef(0);
  const held = useRef<{ id: number; part: "start" | "end" | "all"; x: number; start: Line[]; moved: boolean } | null>(null);
  // The part on show follows the video, but never while a block is being dragged.
  useEffect(() => {
    if (!long || held.current) return;
    setFrom((f) => (time >= f && time <= f + width * 0.92 ? f : Math.max(0, Math.min(duration - width, time - width * 0.15))));
  }, [long, time, width, duration]);
  const to = from + width;
  const pct = (t: number) => ((t - from) / width) * 100;

  const place = (id: number, part: "start" | "end" | "all", by: number, base: Line[], kind: string) => {
    const i = base.findIndex((l) => l.id === id);
    if (i < 0) return;
    const [start, end] = dragLine(base, i, part, by, duration);
    onChange(kind, (all) => all.map((l) => (l.id === id ? { ...l, start, end } : l)));
    stage.seek(part === "end" ? Math.max(start, end - 0.05) : start + 0.01);
  };
  const down = (e: PointerEvent<HTMLButtonElement>, l: Line) => {
    if (e.button || still) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const edge = Math.min(12, r.width / 4);
    stage.pause();
    held.current = { id: l.id, part: x < edge ? "start" : x > r.width - edge ? "end" : "all", x: e.clientX, start: lines, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const drag = (e: PointerEvent) => {
    const h = held.current;
    if (!h || !box.current) return;
    if (!h.moved && Math.abs(e.clientX - h.x) < 3) return;
    if (!h.moved) {
      h.moved = true;
      drags.current++;
    }
    place(h.id, h.part, ((e.clientX - h.x) / box.current.clientWidth) * width, h.start, `drag ${drags.current}`);
  };
  const key = (e: KeyboardEvent, l: Line) => {
    const by = { ArrowLeft: -0.1, ArrowRight: 0.1 }[e.key];
    if (!by || still) return;
    e.preventDefault();
    stage.pause();
    place(l.id, e.shiftKey ? "end" : "all", by, lines, `keys ${l.id}`);
  };
  return (
    <>
      <Strip stage={stage} film={film} view={long && lines.length ? [from, to] : null} />
      {lines.length > 0 && (
        <div className="flex flex-col gap-1">
          <div ref={box} role="group" aria-label="Lines on the timeline" className="relative h-10 overflow-hidden rounded-lg bg-muted">
            {lines.map((l, i) =>
              l.end <= from || l.start >= to ? null : (
                <button
                  key={l.id}
                  type="button"
                  aria-label={`Line ${i + 1}, ${clock(l.start)} to ${clock(l.end)}: ${l.text}`}
                  onPointerDown={(e) => down(e, l)}
                  onPointerMove={drag}
                  onPointerUp={() => (held.current = null)}
                  onPointerCancel={() => (held.current = null)}
                  onClick={(e) => {
                    // A drag ends with a click too, and then the spot is already right.
                    if (e.detail === 0 || drags.current === clicked.current) stage.seek(l.start + 0.01);
                    clicked.current = drags.current;
                  }}
                  onKeyDown={(e) => key(e, l)}
                  className={cn(
                    "absolute inset-y-1 flex cursor-grab touch-none items-center overflow-hidden rounded-md border px-2 text-left text-xs font-medium focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing",
                    "before:absolute before:inset-y-0 before:left-0 before:w-2 before:cursor-ew-resize after:absolute after:inset-y-0 after:right-0 after:w-2 after:cursor-ew-resize",
                    i === active ? "border-foreground bg-foreground text-background" : problems[i].length ? "border-amber-600 bg-card text-foreground dark:border-amber-400" : "border-input bg-card text-foreground",
                  )}
                  style={{ left: `${pct(l.start)}%`, width: `max(6px, ${((l.end - l.start) / width) * 100}% - 2px)` }}
                >
                  <span dir="auto" className="truncate">{l.text}</span>
                </button>
              ),
            )}
            {time >= from && time <= to && <span className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-cta" style={{ left: `${pct(time)}%` }} />}
          </div>
          {long && (
            <p className="flex justify-between font-mono text-[11px] tabular-nums text-muted-foreground">
              <span>{clock(from, 0)}</span>
              <span>{clock(to, 0)}</span>
            </p>
          )}
        </div>
      )}
    </>
  );
}

function LookTile({ look, fonts }: { look: CaptionLook; fonts: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { style, ink, box } = look;
  useEffect(() => {
    const c = ref.current!;
    const x = c.getContext("2d")!;
    x.fillStyle = "#6b7f86";
    x.fillRect(0, 0, c.width, c.height);
    drawCaption(x, { w: c.width, h: c.height }, "Hello", { style, ink, box, size: 38, place: "middle" });
  }, [style, ink, box, fonts]);
  return <canvas ref={ref} width={240} height={84} aria-hidden="true" className="h-auto w-full rounded-lg" />;
}
