"use client";

/**
 * Voice cleanup: takes the noise out of a recording, or out of a video's sound, on the visitor's own device. Both
 * versions play side by side, so Before and After switch at the same word.
 */
import { Download, Pause, Play } from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Block, Main, Range, Settings } from "@/components/tool/design/parts";
import { FileHead } from "@/components/tool/media/FileHead";
import { ErrorNote, JobBar, loadEngine, MediaIntake, type OpenMedia, useJob } from "@/components/tool/media/MediaParts";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { AiFailed, helpers, small } from "@/lib/ai/pool";
import { addPart, levels, mixAt, partSound, peaks, quieter, quietText, RATE, voiceParts } from "@/lib/ai/voice";
import { VoicePlayer } from "@/lib/ai/voice-play";
import { downloadBlob } from "@/lib/image/process";
import { clock, stem } from "@/lib/media/plan";
import { AiError, aiMessage, FirstNote, sampleFile, useAi, WaitBlock } from "./parts";

interface Sound {
  before: AudioBuffer;
  after: AudioBuffer;
  length: number;
}
/** What the waveform shows, and how far the cleaning has come. */
interface Wave {
  before: Float32Array;
  after: Float32Array | null;
  done: number;
}
const BARS = 160;

/** Memory sets the limit: the recording is held twice, at about 12 MB a minute each. */
const maxMinutes = () => (small() ? 10 : 20);

export function VoiceCleanup() {
  const [media, setMedia] = useState<OpenMedia | null>(null);
  const [sound, setSound] = useState<Sound | null>(null);
  const [copies, setCopies] = useState(false);
  const [wave, setWave] = useState<Wave | null>(null);
  const [error, setError] = useState("");
  const [low, setLow] = useState<"" | "try" | "last">("");
  const { wait, run, cancel } = useAi(["voice"]);
  const turn = useRef(0);
  /** The sound read from the file, kept so the lighter way needn't read it again. */
  const raw = useRef<{ sound: AudioBuffer; length: number } | null>(null);

  const close = useCallback(() => {
    turn.current++;
    cancel();
    raw.current = null;
    setMedia(null);
    setSound(null);
    setWave(null);
    setLow("");
  }, [cancel]);

  const clean = useCallback(
    async (m: OpenMedia, light = false) => {
      const me = ++turn.current;
      setMedia(m);
      setSound(null);
      setLow("");
      setError("");
      try {
        const done = await run(
          async ({ pool, onDone, signal }): Promise<Sound> => {
            const { readVoice, pictureCopies } = await import("@/lib/media/voice").catch(() => {
              throw new AiError("The tool couldn’t finish loading. Check your connection and try again.");
            });
            onDone(0);
            const got = (raw.current ??= await readVoice(m.file, m.info, { signal }));
            const picture = await pictureCopies(m.file, m.info);
            const before = got.sound.getChannelData(0);
            const shape = peaks(before, got.length, BARS);
            const after = new AudioBuffer({ length: got.sound.length, sampleRate: RATE, numberOfChannels: 1 });
            const parts = voiceParts(got.length);
            const each = parts.map(() => 0);
            const total = parts.reduce((a, p) => a + p.end - p.start, 0);
            const tell = () => {
              const d = parts.reduce((a, p, i) => a + (p.end - p.start) * each[i], 0) / total;
              onDone(d);
              if (me === turn.current) setWave({ before: shape, after: null, done: d });
            };
            tell();
            let next = 0;
            await Promise.all(
              Array.from({ length: pool.size }, async () => {
                while (next < parts.length) {
                  const i = next++;
                  const p = parts[i];
                  const piece = partSound(before, p);
                  const out = await pool.run<Float32Array>({ kind: "voice", sound: piece, skip: p.from - p.start, take: p.to - p.from }, [piece.buffer], (d) => {
                    each[i] = d;
                    tell();
                  });
                  addPart(after.getChannelData(0), p, out);
                  each[i] = 1;
                  tell();
                }
              }),
            );
            if (me === turn.current) setCopies(picture);
            return { before: got.sound, after, length: got.length };
          },
          light ? 1 : helpers(),
        );
        if (me !== turn.current) return;
        setSound(done);
      } catch (e) {
        if (me !== turn.current) return;
        // Out of memory: the recording itself is fine, so there's a second way to try.
        if (e instanceof AiFailed || e instanceof RangeError || (e as Error)?.name === "NotSupportedError") return setLow(light || helpers() === 1 ? "last" : "try");
        const said = aiMessage(e);
        close();
        setError(said);
      }
    },
    [close, run],
  );

  const open = useCallback(
    (m: OpenMedia) => {
      setError("");
      if (!m.info.audio) return setError(`${m.file.name} has no sound.`);
      if (!m.info.audio.readable) return setError(`This browser can’t read the sound in ${m.file.name}, which is ${m.info.audio.codec}. Try the newest Chrome or Edge.`);
      const most = maxMinutes();
      if (m.info.duration > most * 60 + 1) return setError(`${m.file.name} is ${clock(m.info.duration, 0)} long. Up to ${most} minutes fit in memory on this device, so cut it into parts first with Trim video & audio.`);
      void clean(m);
    },
    [clean],
  );

  if (!media)
    return (
      <div className="flex flex-col gap-4">
        <ErrorNote text={error} />
        <MediaIntake only="any" onOpen={open} title="Drop a recording">
          <FirstNote
            names={["voice"]}
            onSample={() =>
              void sampleFile("voice.m4a", "class-recording.m4a", "audio/mp4")
                .then(async (file) => open({ file, info: await (await loadEngine()).readMedia(file) }))
                .catch((e) => setError(aiMessage(e)))
            }
          >
            <p>Made for speech. Music is treated as noise, so it may be taken out too.</p>
          </FirstNote>
        </MediaIntake>
      </div>
    );

  if (sound) return <Done media={media} sound={sound} copies={copies} onClose={close} />;
  return (
    <div className="flex min-w-0 flex-wrap items-start gap-4">
      <Main label="Your recording">
        <FileHead media={media} onClose={close} />
        <Waves wave={wave} />
      </Main>
      <Settings label="Progress">
        {low ? (
          <Block>
            <h2 role="status" className="text-sm font-semibold">
              Your device ran out of memory
            </h2>
            <p className="text-[13px] leading-relaxed text-muted-foreground">{low === "try" ? "Your recording is safe, and nothing was changed. The lighter way uses less memory and takes about twice as long." : "Your recording is safe, and nothing was changed. Close other tabs and try again, or cut the recording into parts."}</p>
            <Button size="lg" onClick={() => void clean(media, true)}>
              {low === "try" ? "Try the lighter way" : "Try again"}
            </Button>
            <Button variant="outline" onClick={close}>
              Choose another file
            </Button>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              For a long recording, cut it into parts first with{" "}
              <Link href="/trim-video" className="font-medium text-foreground underline underline-offset-4">
                Trim video & audio
              </Link>
              .
            </p>
          </Block>
        ) : (
          wait && <WaitBlock wait={wait} doing="Cleaning the voice" label={(d) => `${clock(d * media.info.duration, 0)} of ${clock(media.info.duration, 0)}`} onCancel={close} />
        )}
      </Settings>
    </div>
  );
}

function Done({ media, sound, copies, onClose }: { media: OpenMedia; sound: Sound; copies: boolean; onClose: () => void }) {
  const { before, after, length } = sound;
  const video = !!media.info.video;
  const [on, setOn] = useState<"before" | "after">("after");
  const [amount, setAmount] = useState(100);
  const [kind, setKind] = useState(video && copies ? media.info.ext : "m4a");
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState("");
  const job = useJob();
  const player = useRef<VoicePlayer | null>(null);

  const shapes = useMemo(() => ({ before: peaks(before.getChannelData(0), length, BARS), after: peaks(after.getChannelData(0), length, BARS) }), [before, after, length]);
  const loud = useMemo(() => levels(before.getChannelData(0), after.getChannelData(0), length), [before, after, length]);
  const wave = useMemo<Wave>(() => ({ before: shapes.before, after: shapes.after.map((v, i) => (on === "before" ? shapes.before[i] : mixAt(shapes.before[i], v, amount / 100))), done: 1 }), [shapes, amount, on]);

  useEffect(() => {
    const p = new VoicePlayer(before, after, length, () => setPlaying(false));
    player.current = p;
    return () => {
      p.close();
      player.current = null;
    };
  }, [before, after, length]);
  useEffect(() => player.current?.mix(on === "before" ? 0 : amount / 100), [on, amount]);

  const toggle = () => {
    const p = player.current!;
    setNote("");
    if (p.playing) {
      p.pause();
      return setPlaying(false);
    }
    setPlaying(true);
    p.play().catch(() => {
      setPlaying(false);
      setNote("Your browser didn’t allow the sound. Press Play again.");
    });
  };

  const save = () =>
    job.run(async (j) => {
      const { saveVoice } = await import("@/lib/media/voice");
      const soundAt = (from: number, count: number) => {
        const out = new Float32Array(count);
        const [a, b] = [before.getChannelData(0), after.getChannelData(0)];
        const n = Math.min(count, length - from);
        for (let i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, mixAt(a[from + i], b[from + i], amount / 100)));
        return out;
      };
      const blob = await saveVoice(media.file, kind, soundAt, j);
      if (!j.signal.aborted) downloadBlob(blob, `${stem(media.file.name)}-clean.${kind}`);
    });

  const kinds = video ? [...(copies ? [{ value: media.info.ext, label: `${media.info.ext.toUpperCase().replace("WEBM", "WebM")} video` }] : []), { value: "m4a", label: "Sound only" }] : [{ value: "m4a", label: "M4A" }, { value: "mp3", label: "MP3" }, { value: "wav", label: "WAV" }];

  return (
    <div className="flex min-w-0 flex-wrap items-start gap-4">
      <Main label="Your recording">
        <FileHead media={media} onClose={onClose} disabled={job.busy} />
        <Segmented label="Listen to" value={on} onChange={setOn} className="max-w-64" options={[{ value: "before", label: "Before" }, { value: "after", label: "After" }]} />
        <Waves wave={wave} player={player} seconds={length / RATE} playing={playing} onToggle={toggle} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" onClick={toggle} className="min-w-28">
            {playing ? <Pause /> : <Play />} {playing ? "Pause" : "Play"}
          </Button>
          <p className="flex flex-wrap gap-4 text-[13px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-sm bg-input/60" aria-hidden="true" /> Noise taken out
            </span>
            <span className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-sm bg-foreground" aria-hidden="true" /> What’s left
            </span>
          </p>
        </div>
        <p className="text-[13px] leading-relaxed text-muted-foreground">Press Play, then switch between Before and After. The sound carries on from the same place.</p>
        <ErrorNote text={note} />
      </Main>
      <Settings label="Settings">
        <Block>
          <Range
            label="Noise to take out"
            min={0}
            max={100}
            step={5}
            unit="%"
            value={amount}
            onChange={(v) => {
              setAmount(v);
              setOn("after");
            }}
          />
          <p className="text-[13px] leading-relaxed text-muted-foreground">Turn it down if the voice sounds thin, or to keep a little of the room.</p>
          <p className="flex flex-col gap-0.5 rounded-xl bg-surface px-3.5 py-3">
            <b className="text-[15px] font-semibold tabular-nums">{quietText(quieter(loud, amount / 100))}</b>
            <span className="text-[13px] text-muted-foreground">in the gaps between words</span>
          </p>
        </Block>
        <Block>
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">Save as</h2>
            {kinds.length > 1 ? <Segmented label="Save as" value={kind} onChange={setKind} options={kinds} /> : <p className="text-[13px] leading-relaxed text-muted-foreground">Sound only, as M4A. The picture in this video can’t be copied as it is, so it’s left out.</p>}
          </div>
          {job.progress !== null ? (
            <JobBar progress={job.progress} label="Saving" onCancel={job.cancel} />
          ) : (
            <Button size="lg" onClick={() => void save()}>
              <Download /> Download
            </Button>
          )}
          <ErrorNote text={job.error} />
          <p className="text-[13px] leading-relaxed text-muted-foreground">{video && kind !== "m4a" ? "The picture stays exactly as it is. Only the sound changes. " : ""}The voice plays the same in both ears.</p>
        </Block>
      </Settings>
    </div>
  );
}

/** Grey bars for the recording, dark bars for what's left of it. With a player, it's also where you jump to a place. */
function Waves({ wave, player, seconds: total = 0, playing = false, onToggle }: { wave: Wave | null; player?: React.RefObject<VoicePlayer | null>; seconds?: number; playing?: boolean; onToggle?: () => void }) {
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const hold = useRef(false);

  useEffect(() => {
    if (!player) return;
    let id = 0;
    const step = () => {
      setAt(player.current?.at ?? 0);
      if (playing) id = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(id);
  }, [player, playing]);

  const top = useMemo(() => (wave ? Math.max(0.01, ...wave.before) : 1), [wave]);
  const go = (s: number) => {
    player?.current?.seek(s);
    setAt(player?.current?.at ?? 0);
  };
  const toPoint = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    go(((e.clientX - r.left) / r.width) * total);
  };
  const bars = (list: Float32Array | null, look: string, until = 1) =>
    list && (
      <g className={look}>
        {Array.from(list, (v, i) => {
          if (i / BARS >= until) return null;
          const h = Math.max(1.5, Math.min(1, v / top) * 94);
          return <rect key={i} x={i * 6 + 1} width={4} y={50 - h / 2} height={h} rx={1} />;
        })}
      </g>
    );
  const drawing = (
    <svg viewBox={`0 0 ${BARS * 6} 100`} preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full">
      {wave && bars(wave.before, "fill-input/50")}
      {wave && bars(wave.after ?? wave.before, "fill-foreground", wave.done)}
    </svg>
  );
  const look = "relative h-36 w-full overflow-hidden rounded-xl bg-surface";
  if (!player) return <div className={look}>{drawing}</div>;
  return (
    <div className="flex flex-col gap-1.5">
      <div
        ref={box}
        role="slider"
        tabIndex={0}
        aria-label="Place in the recording"
        aria-valuemin={0}
        aria-valuemax={Math.round(total * 10) / 10}
        aria-valuenow={Math.round(at * 10) / 10}
        aria-valuetext={clock(at, 0)}
        className={`${look} cursor-pointer touch-pan-y`}
        onPointerDown={(e) => {
          if (e.button) return;
          hold.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          toPoint(e);
        }}
        onPointerMove={(e) => hold.current && !playing && toPoint(e)}
        onPointerUp={() => (hold.current = false)}
        onPointerCancel={() => (hold.current = false)}
        onKeyDown={(e: KeyboardEvent) => {
          const to = { ArrowLeft: at - 1, ArrowRight: at + 1, PageDown: at - 10, PageUp: at + 10, Home: 0, End: total }[e.key];
          if (to !== undefined) {
            e.preventDefault();
            go(to);
          } else if (e.key === " ") {
            e.preventDefault();
            onToggle?.();
          }
        }}
      >
        {drawing}
        <i aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-cta" style={{ left: `clamp(0px, calc(${total ? (at / total) * 100 : 0}% - 1px), calc(100% - 2px))` }} />
      </div>
      <p className="text-[13px] tabular-nums text-muted-foreground">
        {clock(at, 0)} / {clock(total, 0)}
      </p>
    </div>
  );
}
