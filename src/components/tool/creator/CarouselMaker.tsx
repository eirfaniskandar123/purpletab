"use client";

import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Copy, Download, Image as ImageIcon, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { checkImage, refusedText } from "@/components/tool/file-check";
import { ColourRow, Main, Range, Settings, SwitchRow } from "@/components/tool/design/parts";
import { useFiles } from "@/components/tool/design/use-files";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { canvas, scene } from "@/lib/creator/art";
import { drawSlide, fromText, KINDS, type Look, LOOKS, MAX_SLIDES, newSlide, sampleSlides, type Slide, SLIDE_H, SLIDE_W, type SlideFit, slideNotes, toText } from "@/lib/creator/carousel";
import { siteFontReady } from "@/lib/design/samples";
import { makeZip } from "@/lib/file/zip";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { STILL_IMAGES } from "@/tools/registry";
import { Field, Note } from "./parts";

const MAX_BYTES = 50 * 1024 * 1024;
const START: Look = { shape: "4:5", bg: LOOKS[0].bg, ink: LOOKS[0].ink, accent: LOOKS[0].accent, deco: "wave", numbers: true, arrow: true, name: "@cornerplants", size: 100 };

/** One slide, drawn at the size it's shown. */
function SlidePic({ slides, i, look, width, ready, label, className, onFit }: { slides: Slide[]; i: number; look: Look; width: number; ready: boolean; label?: string; className?: string; onFit?: (f: SlideFit) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const h = SLIDE_H[look.shape];
  useEffect(() => {
    const x = ref.current?.getContext("2d");
    if (!ready || !x || !slides[i]) return;
    x.setTransform(width / SLIDE_W, 0, 0, width / SLIDE_W, 0, 0);
    const f = drawSlide(x, slides, i, look);
    onFit?.(f);
  }, [slides, i, look, width, ready, onFit]);
  return (
    <canvas
      ref={ref}
      width={width}
      height={Math.round((width * h) / SLIDE_W)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={cn("block h-auto w-full", className)}
      style={{ aspectRatio: `${SLIDE_W} / ${h}` }}
    />
  );
}

export function CarouselMaker() {
  const [slides, setSlides] = useState<Slide[]>(sampleSlides);
  const [on, setOn] = useState(0);
  const [look, setLook] = useState<Look>(START);
  const [see, setSee] = useState<"one" | "all" | "text">("one");
  const [text, setText] = useState("");
  const [left, setLeft] = useState(0);
  const [out, setOut] = useState<"png" | "pdf">("png");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [fit, setFit] = useState<SlideFit | null>(null);
  /** Slides taken out while the text is edited, so pasting them back brings their photo. */
  const gone = useRef<Slide[]>([]);
  const strip = useRef<HTMLDivElement>(null);
  const cur = slides[on];
  const n = slides.length;
  const change = (p: Partial<Look>) => setLook((l) => ({ ...l, ...p }));
  const edit = (p: Partial<Slide>) => setSlides((all) => all.map((s, i) => (i === on ? { ...s, ...p } : s)));

  useEffect(() => {
    let alive = true;
    siteFontReady().then(() => {
      if (!alive) return;
      const sample = scene("plant", ["#fdf3df", "#f4d9ae", "#d79a5b", "#c4572d"], 1080, 1080);
      setSlides((all) => all.map((s) => (s.kind === "photo" && !s.photo ? { ...s, photo: sample } : s)));
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Keep the chosen slide in sight in the strip, without moving the page.
  useEffect(() => {
    const box = strip.current;
    const b = box?.children[on] as HTMLElement | undefined;
    if (box && b) box.scrollLeft = b.offsetLeft - box.clientWidth / 2 + b.offsetWidth / 2;
  }, [on, n, see]);

  const take = async ([f]: File[]) => {
    setError("");
    if (f.size > MAX_BYTES) return setError(`${f.name} is too big. The limit is 50 MB.`);
    const id = cur.id;
    try {
      const v = await checkImage(f, STILL_IMAGES);
      if (!v.ok) return setError(refusedText(v, STILL_IMAGES));
      const photo = await fileToCanvas(v.file, 2160);
      setSlides((all) => all.map((s) => (s.id === id ? { ...s, photo, kind: "photo", guessed: false } : s)));
    } catch {
      setError(`${f.name} couldn't be opened as a picture.`);
    }
  };
  const { open, input } = useFiles({ accept: [...STILL_IMAGES, ".svg", ".heic", ".heif"].join(","), onFiles: take });

  const view = (v: typeof see) => {
    if (v === "text") {
      gone.current = [];
      setText(toText(slides));
      setLeft(0);
    }
    setSee(v);
  };
  const type = (t: string) => {
    setText(t);
    const r = fromText(t, slides, gone.current);
    for (const s of slides) if (!r.slides.some((q) => q.id === s.id)) gone.current = [s, ...gone.current.filter((q) => q.id !== s.id)].slice(0, 60);
    setSlides(r.slides);
    setLeft(r.left);
    setOn((i) => Math.min(i, r.slides.length - 1));
  };

  const add = () => {
    const at = cur.kind === "end" ? on : on + 1;
    setSlides((all) => all.toSpliced(at, 0, newSlide("point", "New point", "Say it in one or two short lines.")));
    setOn(at);
  };
  const copy = () => {
    setSlides((all) => all.toSpliced(on + 1, 0, newSlide(cur.kind, cur.title, cur.body, { photo: cur.photo })));
    setOn(on + 1);
  };
  const remove = () => {
    setSlides((all) => all.toSpliced(on, 1));
    setOn(Math.max(0, Math.min(on, n - 2)));
  };
  const move = (by: number) => {
    setSlides((all) => {
      const q = [...all];
      [q[on], q[on + by]] = [q[on + by], q[on]];
      return q;
    });
    setOn(on + by);
  };

  const save = async () => {
    setError("");
    try {
      const h = SLIDE_H[look.shape];
      const files: { name: string; data: Blob }[] = [];
      const c = canvas(SLIDE_W, h);
      const x = c.getContext("2d")!;
      const pdf = out === "pdf" ? await import("pdf-lib") : null;
      const doc = await pdf?.PDFDocument.create();
      doc?.setTitle(slides[0].title.trim() || "Carousel");
      doc?.setCreator(SITE_NAME);
      for (let i = 0; i < n; i++) {
        setBusy(`Making ${i + 1} of ${n}`);
        await new Promise((r) => setTimeout(r));
        drawSlide(x, slides, i, look);
        // A PNG keeps letters sharp. Photos are far smaller as a JPG, which matters in a PDF.
        const jpg = !!doc && slides[i].kind === "photo";
        const blob = await canvasToBlob(c, jpg ? "image/jpeg" : "image/png", jpg ? 0.92 : undefined);
        if (doc) {
          const bytes = await blob.arrayBuffer();
          const pic = jpg ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
          doc.addPage([SLIDE_W, h]).drawImage(pic, { x: 0, y: 0, width: SLIDE_W, height: h });
        } else files.push({ name: `slide-${String(i + 1).padStart(2, "0")}.png`, data: blob });
      }
      if (doc) downloadBlob(new Blob([(await doc.save()) as BlobPart], { type: "application/pdf" }), "carousel.pdf");
      else if (files.length === 1) downloadBlob(files[0].data, "slide.png");
      else downloadBlob(await makeZip(files), "carousel.zip");
    } catch {
      setError("That didn't work. Your browser may be short of memory. Close some tabs and try again.");
    } finally {
      setBusy("");
    }
  };

  const notes = useMemo(() => slideNotes(slides, on, look, see === "one" ? fit : null), [slides, on, look, fit, see]);
  const name = (i: number) => `Slide ${i + 1}: ${slides[i].title || "no title"}`;

  return (
    <div className="flex flex-wrap items-start gap-6">
      {input}
      <Main label="Carousel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Show"
            className="w-auto min-w-64"
            value={see}
            onChange={view}
            options={[
              { value: "one", label: "One slide" },
              { value: "all", label: "All slides" },
              { value: "text", label: "As text" },
            ]}
          />
          <Button onClick={save} disabled={!ready || !!busy}>
            {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
            {busy || (out === "pdf" ? "Download PDF" : n === 1 ? "Download picture" : `Download ${n} pictures`)}
          </Button>
        </div>
        {error && (
          <div role="alert">
            <Note tone="warn">{error}</Note>
          </div>
        )}

        {see === "one" && (
          <>
            <div className="grid grid-cols-2 items-center gap-3 sm:grid-cols-[44px_minmax(0,1fr)_44px]">
              <Button variant="outline" size="icon" aria-label="Slide before" disabled={!on} onClick={() => setOn(on - 1)} className="order-2 w-full rounded-full sm:order-1">
                <ChevronLeft />
              </Button>
              <div className="order-1 col-span-2 mx-auto w-full max-w-[450px] overflow-hidden rounded-xl ring-1 ring-border sm:order-2 sm:col-span-1">
                <SlidePic slides={slides} i={on} look={look} width={SLIDE_W} ready={ready} label={name(on)} onFit={setFit} />
              </div>
              <Button variant="outline" size="icon" aria-label="Next slide" disabled={on === n - 1} onClick={() => setOn(on + 1)} className="order-3 w-full rounded-full">
                <ChevronRight />
              </Button>
            </div>
            <div ref={strip} role="group" aria-label="Slides" className="relative -mx-2 flex gap-2.5 overflow-x-auto px-2 py-1.5">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={name(i)}
                  aria-pressed={i === on}
                  onClick={() => setOn(i)}
                  className="w-[86px] shrink-0 overflow-hidden rounded-lg ring-1 ring-border transition aria-pressed:shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--foreground)]"
                >
                  <SlidePic slides={slides} i={i} look={look} width={260} ready={ready} />
                </button>
              ))}
              <button
                type="button"
                onClick={add}
                disabled={n >= MAX_SLIDES}
                className="flex w-[86px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-input text-[13px] font-medium text-muted-foreground transition hover:border-foreground hover:text-foreground disabled:opacity-50"
              >
                <Plus aria-hidden="true" className="size-4" /> Add
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-muted-foreground">
                Slide {on + 1} of {n}. Instagram takes up to {MAX_SLIDES}.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" disabled={!on} onClick={() => move(-1)}>
                  <ArrowLeft /> Move
                </Button>
                <Button variant="outline" size="sm" disabled={on === n - 1} onClick={() => move(1)}>
                  Move <ArrowRight />
                </Button>
                <Button variant="outline" size="sm" disabled={n >= MAX_SLIDES} onClick={copy}>
                  <Copy /> Copy
                </Button>
                <Button variant="outline" size="sm" disabled={n === 1} onClick={remove}>
                  <Trash2 /> Remove
                </Button>
              </div>
            </div>
          </>
        )}

        {see === "all" && (
          <>
            <div tabIndex={0} role="group" aria-label="All slides side by side" className="flex overflow-x-auto rounded-xl ring-1 ring-border">
              {slides.map((s, i) => (
                <div key={s.id} className="w-[min(300px,72vw)] shrink-0">
                  <SlidePic slides={slides} i={i} look={look} width={600} ready={ready} label={name(i)} />
                </div>
              ))}
            </div>
            <p className="text-[13px] text-muted-foreground">This is what people see as they swipe. The drawing carries on from one slide to the next.</p>
          </>
        )}

        {see === "text" && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="cm-all" label="All the words">
                <Textarea id="cm-all" value={text} onChange={(e) => type(e.target.value)} className="h-[560px] resize-y font-sans text-[15px] leading-relaxed" />
              </Field>
              <div className="grid max-h-[590px] auto-rows-max grid-cols-2 content-start gap-2.5 overflow-y-auto p-0.5">
                {slides.map((s, i) => (
                  <div key={s.id} className="overflow-hidden rounded-lg ring-1 ring-border">
                    <SlidePic slides={slides} i={i} look={look} width={320} ready={ready} label={name(i)} />
                  </div>
                ))}
              </div>
            </div>
            {left > 0 && <Note tone="warn">{left === 1 ? "1 slide is" : `${left} slides are`} left out. A carousel takes up to {MAX_SLIDES}.</Note>}
            <p className="text-[13px] leading-relaxed text-muted-foreground">Leave an empty line to start a new slide. The first line of each is its title, and lines that start with - make a list.</p>
          </>
        )}
        {notes.map((t) => (
          <Note key={t} tone="warn">
            {t}
          </Note>
        ))}
      </Main>

      <Settings label="Carousel settings">
        {see === "one" && (
          <Section title="This slide">
            <Field label="Kind">
              <SelectMenu label="Kind" value={cur.kind} onChange={(kind) => edit({ kind, guessed: false })} items={KINDS} />
            </Field>
            <Field id="cm-title" label="Title">
              <Textarea id="cm-title" rows={2} maxLength={300} value={cur.title} onChange={(e) => edit({ title: e.target.value.replace(/\n/g, " ") })} className="min-h-16 font-sans" />
            </Field>
            <Field id="cm-body" label={cur.kind === "list" ? "List, one on each line" : cur.kind === "quote" ? "Who said it" : "Text"}>
              <Textarea id="cm-body" rows={cur.kind === "list" ? 4 : 3} maxLength={1200} value={cur.body} onChange={(e) => edit({ body: e.target.value })} className="min-h-20 font-sans" />
            </Field>
            {cur.kind === "photo" && (
              <Button variant="outline" onClick={open}>
                <ImageIcon /> Choose a photo
              </Button>
            )}
          </Section>
        )}
        <Section title="Look, for every slide">
          <div role="group" aria-label="Colours" className="grid grid-cols-3 gap-2">
            {LOOKS.map((l) => (
              <button
                key={l.name}
                type="button"
                aria-pressed={l.bg === look.bg && l.ink === look.ink && l.accent === look.accent}
                onClick={() => change({ bg: l.bg, ink: l.ink, accent: l.accent })}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-border p-1.5 text-[13px] font-medium transition hover:border-input aria-pressed:border-foreground aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)]"
              >
                <span aria-hidden="true" className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg font-bold ring-1 ring-inset ring-black/10" style={{ background: l.bg, color: l.ink }}>
                  Aa <span className="size-2.5 rounded-full" style={{ background: l.accent }} />
                </span>
                {l.name}
              </button>
            ))}
          </div>
          <ColourRow label="Background" name="Background colour" value={look.bg} onChange={(bg) => change({ bg })} />
          <ColourRow label="Words" name="Words colour" value={look.ink} onChange={(ink) => change({ ink })} />
          <ColourRow label="Accent" name="Accent colour" value={look.accent} onChange={(accent) => change({ accent })} />
          <Field label="Drawing across the slides">
            <Segmented
              label="Drawing across the slides"
              value={look.deco}
              onChange={(deco) => change({ deco })}
              options={[
                { value: "wave", label: "Wave" },
                { value: "line", label: "Line" },
                { value: "circles", label: "Circles" },
                { value: "none", label: "None" },
              ]}
            />
          </Field>
          <Range label="Text size" value={look.size} min={70} max={125} step={5} unit="%" onChange={(size) => change({ size })} />
        </Section>
        <Section title="On every slide">
          <Field id="cm-name" label="Your name or site">
            <Input id="cm-name" maxLength={80} value={look.name} onChange={(e) => change({ name: e.target.value })} />
          </Field>
          <SwitchRow id="cm-numbers" label="Slide numbers" checked={look.numbers} onChange={(numbers) => change({ numbers })} />
          <SwitchRow id="cm-arrow" label="Swipe arrow" checked={look.arrow} onChange={(arrow) => change({ arrow })} />
        </Section>
        <Section title="Size and file">
          <Segmented
            label="Slide size"
            value={look.shape}
            onChange={(shape) => change({ shape })}
            options={[
              { value: "4:5", label: "4:5" },
              { value: "3:4", label: "3:4" },
              { value: "1:1", label: "1:1" },
            ]}
          />
          <Segmented
            label="File"
            value={out}
            onChange={setOut}
            options={[
              { value: "png", label: "Pictures" },
              { value: "pdf", label: "One PDF" },
            ]}
          />
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            {out === "pdf" ? "LinkedIn shows a PDF as slides people can swipe." : `Each picture is ${SLIDE_W} × ${SLIDE_H[look.shape]}, numbered in order in a ZIP.`}
          </p>
        </Section>
      </Settings>
    </div>
  );
}
