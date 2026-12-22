"use client";

import { Check, Download, Image as ImageIcon, LoaderCircle, Plus, Trash2, TriangleAlert, Undo2 } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { checkImage, refusedText } from "@/components/tool/file-check";
import { ColourRow, Main, Range, Settings, SwitchRow, tileButton } from "@/components/tool/design/parts";
import { useFiles } from "@/components/tool/design/use-files";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { atMost, beforeAfter, canvas, person, scene } from "@/lib/creator/art";
import { cutOut, whiteShape } from "@/lib/creator/cutout";
import { type Box, drawThumb, MAX_VERSIONS, SAMPLE_THUMBS, TH_H, TH_W, type Thumb, type ThumbArt, type ThumbBoxes, thumbChecks, type ThumbLayout, usesPhoto, VERSION_NAMES } from "@/lib/creator/thumbnail";
import { siteFontReady } from "@/lib/design/samples";
import { makeZip } from "@/lib/file/zip";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { AI_TOTAL, mb } from "@/lib/image/subject";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { STILL_IMAGES } from "@/tools/registry";
import { Field, Note } from "./parts";

const MAX_BYTES = 50 * 1024 * 1024;
/** Photos are kept this large, enough for a 3840 × 2160 picture. The page draws from smaller copies. */
const KEEP = 2600;
const SHOWN = 1100;
const SIZES = [
  { value: "1280", label: "1280 × 720" },
  { value: "1920", label: "1920 × 1080" },
  { value: "3840", label: "3840 × 2160" },
];
const LAYOUTS: { id: ThumbLayout; name: string }[] = [
  { id: "side", name: "Words and photo" },
  { id: "big", name: "Big words" },
  { id: "number", name: "Big number" },
  { id: "compare", name: "Before and after" },
];
type Slot = "photo" | "back" | "before" | "after";
type Pics = { photo: HTMLCanvasElement; cut: HTMLCanvasElement | null; back: HTMLCanvasElement; before: HTMLCanvasElement; after: HTMLCanvasElement };
type Cutting = { state: "idle" } | { state: "loading"; got: number; total: number } | { state: "working" } | { state: "none" } | { state: "failed" };

/** What the drawing needs, at full size or as small copies for the page. */
const artOf = (p: Pics, side: number): ThumbArt => {
  const cut = p.cut && atMost(p.cut, side);
  return { photo: atMost(p.photo, side), cut: cut && { pic: cut, shape: whiteShape(cut) }, back: atMost(p.back, side), before: atMost(p.before, side), after: atMost(p.after, side) };
};
const samplePics = (): Pics => {
  const cut = person();
  // The same person in front of a wall, for when "Cut out the person" is off.
  const photo = canvas(cut.width, cut.height);
  const x = photo.getContext("2d")!;
  x.fillStyle = "#cfd8dc";
  x.fillRect(0, 0, photo.width, photo.height);
  x.drawImage(cut, 0, 0);
  const [before, after] = beforeAfter();
  return { photo, cut, back: scene("shelf", ["#e9efe6", "#b98a5e", "#c4572d", "#fdf6e6", "#8d3a1c"], 1920, 1080), before, after };
};

function Mini({ id }: { id: ThumbLayout }) {
  const bar = (style: CSSProperties, cls = "") => <span className={cn("absolute rounded-full bg-foreground", cls)} style={style} />;
  const head = <span className="absolute bottom-0 right-[12%] h-[62%] w-[26%] rounded-t-full bg-muted-foreground" />;
  return (
    <span aria-hidden="true" className="relative block aspect-[16/7] w-full overflow-hidden rounded-md bg-accent" style={id === "compare" ? { background: "linear-gradient(100deg, var(--accent) 50%, var(--input) 50%)" } : undefined}>
      {id === "side" && (
        <>
          {bar({ left: "9%", top: "32%", width: "40%", height: "14%" })}
          {bar({ left: "9%", top: "56%", width: "28%", height: "14%" })}
          {head}
        </>
      )}
      {id === "big" && (
        <>
          {bar({ left: "14%", top: "24%", width: "72%", height: "20%" })}
          {bar({ left: "24%", top: "54%", width: "52%", height: "20%" })}
        </>
      )}
      {id === "number" && (
        <>
          {bar({ left: "9%", top: "16%", width: "16%", height: "42%" }, "rounded-[3px]")}
          {bar({ left: "9%", top: "70%", width: "36%", height: "13%" })}
          {head}
        </>
      )}
      {id === "compare" && bar({ left: "22%", top: "54%", width: "56%", height: "16%" })}
    </span>
  );
}

/** A thumbnail drawn at the size it's shown. */
function ThumbPic({ t, art, width, className }: { t: Thumb; art: ThumbArt | null; width: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const x = ref.current?.getContext("2d");
    if (!x || !art) return;
    x.setTransform(width / TH_W, 0, 0, width / TH_W, 0, 0);
    drawThumb(x, t, art);
  }, [t, art, width]);
  return <canvas ref={ref} aria-hidden="true" width={width} height={Math.round((width * 9) / 16)} className={cn("block aspect-video h-auto w-full bg-accent", className)} />;
}

const Clock = ({ small }: { small?: boolean }) => (
  <span aria-hidden="true" className={cn("pointer-events-none absolute bottom-[2.6%] right-[1.6%] rounded-[5px] bg-black/80 font-semibold leading-none text-white", small ? "px-1.5 py-1 text-[11.5px]" : "px-2 py-1.5 text-[13px]")}>
    12:04
  </span>
);
const Line = ({ w }: { w: string }) => <span className="my-1 block h-2 rounded-full bg-accent" style={{ width: w }} />;

/** A video as it looks in a list: yours, or a grey one beside it. */
function Video({ pic, title }: { pic?: React.ReactNode; title?: string }) {
  return (
    <div className="min-w-0">
      <div className="relative overflow-hidden rounded-[9px]">
        {pic ?? <div className="aspect-video bg-accent" />}
        {pic && <Clock small />}
      </div>
      <div className="mt-2.5 flex gap-2.5">
        <span className="size-7 shrink-0 rounded-full bg-accent" />
        <div className="min-w-0 flex-1">
          {pic ? (
            <>
              <p className="line-clamp-2 text-sm font-semibold leading-snug wrap-anywhere">{title}</p>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">Your channel</p>
            </>
          ) : (
            <>
              <Line w="92%" />
              <Line w="60%" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const within = (b: Box | null, x: number, y: number) => !!b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

export function ThumbnailMaker() {
  const [thumbs, setThumbs] = useState<Thumb[]>(SAMPLE_THUMBS);
  const [on, setOn] = useState(0);
  const [see, setSee] = useState<"edit" | "home" | "small">("edit");
  const [title, setTitle] = useState("I kept a plant in the dark for 30 days");
  const [size, setSize] = useState("1280");
  const [pics, setPics] = useState<Pics | null>(null);
  const [cutting, setCutting] = useState<Cutting>({ state: "idle" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [boxes, setBoxes] = useState<ThumbBoxes | null>(null);
  const stage = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ what: "words" | "photo"; x: number; y: number; ox: number; oy: number } | null>(null);
  const slot = useRef<Slot>("photo");
  /** Goes up with every photo picked, so only the last one is used. */
  const picked = useRef(0);
  /** Goes up when the photo changes, so a cut-out of the photo before it is ignored. */
  const run = useRef(0);
  const t = thumbs[on];
  const set = (p: Partial<Thumb>) => setThumbs((all) => all.map((q, i) => (i === on ? { ...q, ...p } : q)));

  useEffect(() => {
    let alive = true;
    siteFontReady().then(() => alive && setPics((p) => p ?? samplePics()));
    return () => {
      alive = false;
    };
  }, []);
  const art = useMemo(() => (pics ? artOf(pics, SHOWN) : null), [pics]);

  useEffect(() => {
    if (!art) return;
    // The other views have no big canvas, but the checks still need to know where the words are.
    const x = (stage.current ?? canvas(TH_W, TH_H)).getContext("2d")!;
    x.setTransform(1, 0, 0, 1, 0, 0);
    setBoxes(drawThumb(x, t, art));
  }, [t, art, see]);

  const findPerson = useCallback(async (photo: HTMLCanvasElement) => {
    const me = ++run.current;
    setCutting({ state: "loading", got: 0, total: AI_TOTAL });
    try {
      const cut = await cutOut(photo, (got, total) => me === run.current && setCutting(got < total ? { state: "loading", got, total } : { state: "working" }));
      if (me !== run.current) return;
      setPics((p) => p && { ...p, cut });
      setCutting({ state: cut ? "idle" : "none" });
    } catch {
      if (me === run.current) setCutting({ state: "failed" });
    }
  }, []);
  // A new photo, the switch, or a layout with a photo: whichever comes first starts it.
  const wanted = thumbs.some((q) => q.cut && usesPhoto(q.layout));
  useEffect(() => {
    if (wanted && pics && !pics.cut && cutting.state === "idle") void findPerson(pics.photo);
  }, [wanted, pics, cutting.state, findPerson]);

  const take = async ([f]: File[], where: Slot) => {
    setError("");
    if (f.size > MAX_BYTES) return setError(`${f.name} is too big. The limit is 50 MB.`);
    const me = where === "photo" ? ++picked.current : 0;
    try {
      const v = await checkImage(f, STILL_IMAGES);
      if (!v.ok) return setError(refusedText(v, STILL_IMAGES));
      const c = await fileToCanvas(v.file, KEEP);
      await siteFontReady();
      if (me && me !== picked.current) return;
      setPics((p) => ({ ...(p ?? samplePics()), [where]: c, ...(where === "photo" ? { cut: null } : {}) }));
      if (where !== "photo") return;
      run.current++;
      setCutting({ state: "idle" });
      // The places were set for the photo before this one.
      setThumbs((all) => all.map((q) => ({ ...q, px: 0, py: 0, zoom: 100 })));
    } catch {
      setError(`${f.name} couldn't be opened as a picture.`);
    }
  };
  const { open, input } = useFiles({
    accept: [...STILL_IMAGES, ".svg", ".heic", ".heif"].join(","),
    onFiles: (files, at) => {
      // A dropped or pasted picture has no button of its own.
      const where = at || slot.current === "photo" ? (t.layout === "compare" ? "before" : "photo") : slot.current;
      slot.current = "photo";
      take(files, where);
    },
  });
  useHandoff((files) => {
    take(files, "photo");
  });
  const choose = (where: Slot) => {
    slot.current = where;
    open();
  };

  const spot = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * TH_W, y: ((e.clientY - r.top) / r.height) * TH_H };
  };
  const hit = (x: number, y: number) => (within(boxes?.words ?? null, x, y) ? "words" : within(boxes?.photo ?? null, x, y) ? "photo" : null);
  const limit = (v: number, most: number) => Math.max(-most, Math.min(most, Math.round(v)));
  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button) return;
    const p = spot(e);
    const what = hit(p.x, p.y);
    if (!what) return;
    drag.current = { what, ...p, ox: what === "words" ? t.tx : t.px, oy: what === "words" ? t.ty : t.py };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const p = spot(e);
    const d = drag.current;
    if (!d) {
      e.currentTarget.style.cursor = hit(p.x, p.y) ? "move" : "";
      return;
    }
    const x = limit(d.ox + p.x - d.x, 1000);
    const y = limit(d.oy + p.y - d.y, 640);
    set(d.what === "words" ? { tx: x, ty: y } : { px: x, py: y });
  };
  const onKey = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (!by) return;
    e.preventDefault();
    if (e.shiftKey) set({ px: limit(t.px + by[0], 1000), py: limit(t.py + by[1], 640) });
    else set({ tx: limit(t.tx + by[0], 1000), ty: limit(t.ty + by[1], 640) });
  };

  const add = () => {
    const id = ["a", "b", "c"].find((q) => !thumbs.some((s) => s.id === q))!;
    setThumbs([...thumbs, { ...t, id }]);
    setOn(thumbs.length);
  };
  const remove = () => {
    setThumbs(thumbs.toSpliced(on, 1));
    setOn(Math.max(0, on - 1));
  };

  const save = async (only?: number) => {
    if (!pics) return;
    setBusy(true);
    setError("");
    // Let the button show it's working before the big drawing starts.
    await new Promise((r) => setTimeout(r, 30));
    try {
      const full = artOf(pics, KEEP);
      const w = Number(size);
      const c = canvas(w, (w * 9) / 16);
      const x = c.getContext("2d")!;
      const files: { name: string; data: Blob }[] = [];
      for (const i of only === undefined ? thumbs.keys() : [only]) {
        x.setTransform(w / TH_W, 0, 0, w / TH_W, 0, 0);
        drawThumb(x, thumbs[i], full);
        files.push({ name: thumbs.length > 1 ? `thumbnail-${VERSION_NAMES[i].toLowerCase()}.jpg` : "thumbnail.jpg", data: await canvasToBlob(c, "image/jpeg", 0.94) });
      }
      if (files.length === 1) downloadBlob(files[0].data, files[0].name);
      else downloadBlob(await makeZip(files), "thumbnails.zip");
    } catch {
      setError("That didn't work. Your browser may be short of memory. Pick a smaller picture size and try again.");
    } finally {
      setBusy(false);
    }
  };

  const withPhoto = usesPhoto(t.layout);
  const many = thumbs.length > 1;
  const shownTitle = title.trim() || "Your video title";
  const mine = (width: number) => <ThumbPic t={t} art={art} width={width} />;

  return (
    <div className="flex flex-wrap items-start gap-6">
      {input}
      <Main label="Thumbnail">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Show"
            className="w-full sm:w-auto sm:min-w-[300px]"
            value={see}
            onChange={setSee}
            options={[
              { value: "edit", label: "Edit" },
              { value: "home", label: "Home page" },
              { value: "small", label: "Small sizes" },
            ]}
          />
          <Button onClick={() => save()} disabled={!pics || busy}>
            {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
            {many ? `Download all ${thumbs.length}` : "Download"}
          </Button>
        </div>
        {error && (
          <div role="alert">
            <Note tone="warn">{error}</Note>
          </div>
        )}

        {see === "edit" && (
          <div className="relative overflow-hidden rounded-xl">
            <canvas
              ref={stage}
              width={TH_W}
              height={TH_H}
              tabIndex={0}
              role="application"
              aria-label={`Thumbnail ${VERSION_NAMES[on]}: ${t.words}. The arrow keys move the words. With Shift they move the photo.`}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onKeyDown={onKey}
              className="block aspect-video h-auto w-full touch-none rounded-xl bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            />
            <Clock />
          </div>
        )}
        {see === "home" && (
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-5 rounded-xl border border-border bg-surface p-4 sm:grid-cols-3">
            <Video />
            <Video pic={mine(640)} title={shownTitle} />
            {[0, 1, 2, 3].map((i) => (
              <Video key={i} />
            ))}
          </div>
        )}
        {see === "small" && (
          <div className="flex flex-wrap items-start gap-x-6 gap-y-6 rounded-xl border border-border bg-surface p-4">
            <figure className="w-[300px] max-w-full">
              <Video pic={mine(600)} title={shownTitle} />
              <figcaption className="mt-2.5 text-[13px] text-muted-foreground">Home page on a computer</figcaption>
            </figure>
            <figure className="w-[200px] max-w-full">
              <Video pic={mine(400)} title={shownTitle} />
              <figcaption className="mt-2.5 text-[13px] text-muted-foreground">Two in a row</figcaption>
            </figure>
            <figure className="w-full max-w-[400px]">
              {[0, 1, 2].map((i) => (
                <div key={i} className="mb-2.5 grid grid-cols-[168px_minmax(0,1fr)] gap-3">
                  <div className="relative overflow-hidden rounded-lg">
                    {i ? <div className="aspect-video bg-accent" /> : mine(336)}
                    {!i && <Clock small />}
                  </div>
                  {i ? (
                    <div>
                      <Line w="90%" />
                      <Line w="50%" />
                    </div>
                  ) : (
                    <div className="min-w-0">
                      <p className="line-clamp-3 text-[13.5px] font-semibold leading-snug wrap-anywhere">{shownTitle}</p>
                      <p className="mt-0.5 text-[12.5px] text-muted-foreground">Your channel</p>
                    </div>
                  )}
                </div>
              ))}
              <figcaption className="text-[13px] text-muted-foreground">Next to another video</figcaption>
            </figure>
          </div>
        )}

        <div role="group" aria-label="Versions" className="grid grid-cols-3 gap-2.5">
          {thumbs.map((q, i) => (
            <button key={q.id} type="button" aria-pressed={i === on} onClick={() => setOn(i)} className={cn(tileButton, "px-1.5 pt-1.5 sm:px-2 sm:pt-2")}>
              <ThumbPic t={q} art={art} width={360} className="rounded-md" />
              Version {VERSION_NAMES[i]}
            </button>
          ))}
          {thumbs.length < MAX_VERSIONS && (
            <button type="button" onClick={add} className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-input text-[13px] font-medium text-muted-foreground transition hover:border-foreground hover:text-foreground">
              <Plus aria-hidden="true" className="size-4" /> Add a version
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] leading-relaxed text-muted-foreground">{see === "edit" && "Drag the words or the photo to move them. "}YouTube can test up to 3 thumbnails on one video.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={!t.tx && !t.ty && !t.px && !t.py} onClick={() => set({ tx: 0, ty: 0, px: 0, py: 0 })}>
              <Undo2 /> Reset places
            </Button>
            {many && (
              <>
                <Button variant="outline" size="sm" disabled={!pics || busy} onClick={() => save(on)}>
                  <Download /> Only {VERSION_NAMES[on]}
                </Button>
                <Button variant="outline" size="sm" onClick={remove}>
                  <Trash2 /> Remove {VERSION_NAMES[on]}
                </Button>
              </>
            )}
          </div>
        </div>
      </Main>

      <Settings label="Thumbnail settings">
        <Section title="Will it work small?">
          <ul aria-live="polite" className="flex min-h-28 flex-col gap-2">
            {boxes &&
              thumbChecks(t, boxes).map((c) => (
                <li key={c.text} className="flex gap-2.5 text-[13.5px] leading-snug">
                  {c.ok ? <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" /> : <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />}
                  {c.text}
                </li>
              ))}
          </ul>
        </Section>
        <Section title="Layout">
          <div role="group" aria-label="Layout" className="grid grid-cols-2 gap-2.5">
            {LAYOUTS.map((l) => (
              <button key={l.id} type="button" aria-pressed={t.layout === l.id} onClick={() => set({ layout: l.id, tx: 0, ty: 0 })} className={cn(tileButton, "px-2")}>
                <Mini id={l.id} />
                {l.name}
              </button>
            ))}
          </div>
          {t.layout !== "big" && <SwitchRow id="tm-flip" label="Swap sides" checked={t.flip} onChange={(flip) => set({ flip, tx: 0, px: 0 })} />}
        </Section>
        <Section title="Words">
          {t.layout === "number" && (
            <Field id="tm-number" label="Number">
              <Input id="tm-number" maxLength={8} value={t.number} onChange={(e) => set({ number: e.target.value })} />
            </Field>
          )}
          <Field id="tm-words" label="Words on the picture">
            <Textarea id="tm-words" rows={2} maxLength={160} value={t.words} onChange={(e) => set({ words: e.target.value })} className="min-h-16 font-sans" />
          </Field>
          <Field id="tm-marked" label="Words to highlight">
            <Input id="tm-marked" maxLength={80} value={t.marked} onChange={(e) => set({ marked: e.target.value })} />
          </Field>
          <Segmented
            label="Letter style"
            value={t.style}
            onChange={(style) => set({ style })}
            options={[
              { value: "outline", label: "Outline" },
              { value: "shadow", label: "Shadow" },
              { value: "box", label: "Box" },
              { value: "plain", label: "Plain" },
            ]}
          />
          <Range label="Letter size" value={t.size} min={50} max={130} step={5} unit="%" onChange={(v) => set({ size: v })} />
          <ColourRow label="Words" name="Words colour" value={t.ink} onChange={(ink) => set({ ink })} />
          <ColourRow label="Highlight" name="Highlight colour" value={t.accent} onChange={(accent) => set({ accent })} />
          {t.layout !== "compare" && (
            <Field id="tm-badge" label="Badge">
              <Input id="tm-badge" maxLength={24} placeholder="NEW" value={t.badge} onChange={(e) => set({ badge: e.target.value })} />
            </Field>
          )}
          {t.layout === "side" && <SwitchRow id="tm-arrow" label="Arrow to the photo" checked={t.arrow} onChange={(arrow) => set({ arrow })} />}
        </Section>
        {withPhoto && (
          <Section title="Photo">
            <Button variant="outline" onClick={() => choose("photo")} disabled={!pics}>
              <ImageIcon /> Choose a photo
            </Button>
            <SwitchRow
              id="tm-cut"
              label="Cut out the person"
              hint={`Uses the AI from Remove background, on your device. It downloads once (${mb(AI_TOTAL)} MB).`}
              checked={t.cut}
              onChange={(cut) => {
                set({ cut, px: 0, py: 0 });
                // Turning it off and on again is another try.
                if (cut && cutting.state === "failed") setCutting({ state: "idle" });
              }}
            />
            <div aria-live="polite" className="empty:hidden">
              {t.cut && (cutting.state === "loading" || cutting.state === "working") && (
                <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  {cutting.state === "loading" && cutting.got > 0 ? `Getting the AI ready: ${mb(cutting.got)} of ${mb(cutting.total)} MB` : "Cutting out the person…"}
                </p>
              )}
              {t.cut && cutting.state === "none" && <Note tone="warn">Nothing stood out in this photo, so all of it is used. A photo with one clear person works best.</Note>}
              {t.cut && cutting.state === "failed" && pics && (
                <div className="flex flex-col items-start gap-2">
                  <Note tone="warn">The AI couldn&apos;t start, so the whole photo is used. Check your connection and try again.</Note>
                  <Button variant="outline" size="sm" onClick={() => findPerson(pics.photo)}>
                    Try again
                  </Button>
                </div>
              )}
            </div>
            {t.cut && <SwitchRow id="tm-line" label="White line around it" checked={t.line} onChange={(line) => set({ line })} />}
            <Range label="Photo size" value={t.zoom} min={60} max={160} step={5} unit="%" onChange={(zoom) => set({ zoom })} />
          </Section>
        )}
        {t.layout === "compare" ? (
          <Section title="Photos">
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="outline" onClick={() => choose("before")} disabled={!pics}>
                <ImageIcon /> Before
              </Button>
              <Button variant="outline" onClick={() => choose("after")} disabled={!pics}>
                <ImageIcon /> After
              </Button>
            </div>
          </Section>
        ) : (
          <Section title="Background">
            <Segmented
              label="Background"
              value={t.back}
              onChange={(back) => set({ back })}
              options={[
                { value: "plain", label: "Plain" },
                { value: "blend", label: "Blend" },
                { value: "rays", label: "Rays" },
                { value: "photo", label: "Photo" },
              ]}
            />
            {t.back === "photo" ? (
              <Button variant="outline" onClick={() => choose("back")} disabled={!pics}>
                <ImageIcon /> Choose a background
              </Button>
            ) : (
              <>
                <ColourRow label="Background" name="Background colour" value={t.bg} onChange={(bg) => set({ bg })} />
                {t.back !== "plain" && <ColourRow label={t.back === "rays" ? "Rays" : "Second"} name={t.back === "rays" ? "Rays colour" : "Second colour"} value={t.bg2} onChange={(bg2) => set({ bg2 })} />}
              </>
            )}
          </Section>
        )}
        <Section title="Save as">
          <Field label="Picture size">
            <SelectMenu label="Picture size" value={size} onChange={setSize} items={SIZES} />
          </Field>
          <Field id="tm-title" label="Video title, for the preview">
            <Input id="tm-title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
        </Section>
      </Settings>
    </div>
  );
}
