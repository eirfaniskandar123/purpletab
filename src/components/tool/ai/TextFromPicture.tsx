"use client";

/**
 * Text from a picture: reads the printed words in photos, screenshots and scanned PDFs, on the visitor's own device.
 * Every word knows its place in the picture, so it can be found, checked and put right.
 */
import { Check, Copy, Download, LoaderCircle, Plus, RotateCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/tool/creator/parts";
import { useFiles } from "@/components/tool/design/use-files";
import { Dropzone } from "@/components/tool/Dropzone";
import { checkImage, refusedText } from "@/components/tool/file-check";
import { ErrorNote } from "@/components/tool/media/MediaParts";
import { useCopy } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { countWords, type Layout, type Line, type Place, swapWord, textOf, UNSURE, type Word, wordsIn } from "@/lib/ai/ocr";
import { AiFailed, Stopped } from "@/lib/ai/pool";
import { downloadBlob } from "@/lib/image/process";
import { isPdf } from "@/lib/pdf/open";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn, formatBytes } from "@/lib/utils";
import { STILL_PHOTOS } from "@/tools/registry";
import { aiMessage, FirstNote, sampleFile, useAi, WaitBlock } from "./parts";

const ACCEPT = [...STILL_PHOTOS, "application/pdf"];
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_PAGES = 30;

interface Page {
  id: number;
  name: string;
  file: File;
  /** The page of a PDF, counted from 1. */
  page: number | null;
  turns: number;
  state: "waiting" | "reading" | "read" | "none" | "bad";
  /** A small copy to show, once the page has been opened. */
  url: string;
  width: number;
  height: number;
  lines: Line[];
  /** Words put right in the list. */
  fixed: Record<Place, string>;
  /** Words marked as correct. */
  sure: Record<Place, true>;
  /** Text changed by hand, for each layout. */
  own: Partial<Record<Layout, string>>;
}

let ids = 0;
const fresh = (file: File, page: number | null, name: string): Page => ({ id: ++ids, name, file, page, turns: 0, state: "waiting", url: "", width: 0, height: 0, lines: [], fixed: {}, sure: {}, own: {} });
const textFor = (p: Page, layout: Layout) => p.own[layout] ?? textOf(p.lines, layout, p.fixed).text;
const baseOf = (name: string) => name.replace(/\.[^./\\]+$/, "") || "text";

export function TextFromPicture() {
  const [pages, setPages] = useState<Page[]>([]);
  const [at, setAt] = useState(0);
  const [problems, setProblems] = useState<string[]>([]);
  const [opening, setOpening] = useState(false);
  const [step, setStep] = useState<{ page: number; of: number; line: number; lines: number }>({ page: 1, of: 1, line: 0, lines: 0 });
  const { wait, run, cancel } = useAi(["find", "read"]);
  const now = useRef<Page[]>([]);
  const working = useRef(false);

  const set = useCallback((next: Page[]) => {
    for (const p of now.current) if (p.url && !next.some((n) => n.url === p.url)) URL.revokeObjectURL(p.url);
    now.current = next;
    setPages(next);
  }, []);
  const patch = useCallback((id: number, change: Partial<Page>) => set(now.current.map((p) => (p.id === id ? { ...p, ...change } : p))), [set]);
  useEffect(
    () => () => {
      for (const p of now.current) if (p.url) URL.revokeObjectURL(p.url);
      now.current = [];
    },
    [],
  );

  /** Reads every page that's waiting, one after the other. Pages added meanwhile join the queue. */
  const work = useCallback(async () => {
    if (working.current) return;
    working.current = true;
    try {
      await run(async ({ pool, onDone, signal }) => {
        const { readFile } = await import("@/lib/ai/ocr-run");
        let done = 0;
        for (;;) {
          const p = now.current.find((x) => x.state === "waiting");
          if (!p) return;
          const of = done + now.current.filter((x) => x.state === "waiting").length;
          patch(p.id, { state: "reading" });
          try {
            const r = await readFile(p.file, p.page, p.turns, pool, (line, lines) => {
              if (signal.aborted) return;
              setStep({ page: done + 1, of, line, lines });
              onDone((done + (lines ? 0.15 + (line / lines) * 0.85 : 0.02)) / of);
            });
            if (signal.aborted) throw new Stopped();
            // It may have been taken away while it was being read.
            if (now.current.some((x) => x.id === p.id)) patch(p.id, { state: r.found ? "read" : "none", lines: r.found ? r.lines : [], turns: r.turns, width: r.width, height: r.height, url: URL.createObjectURL(r.shown), fixed: {}, sure: {}, own: {} });
          } catch (e) {
            if (e instanceof Stopped || e instanceof AiFailed) {
              patch(p.id, { state: "waiting" });
              throw e;
            }
            patch(p.id, { state: "bad" });
          }
          done++;
        }
      });
    } catch (e) {
      const said = aiMessage(e);
      if (said) {
        setProblems([said]);
        set(now.current.filter((p) => p.state !== "waiting"));
      }
    } finally {
      working.current = false;
    }
    if (now.current.some((p) => p.state === "waiting")) void work();
  }, [patch, run, set]);

  const add = useCallback(
    async (files: File[]) => {
      setOpening(true);
      const said: string[] = [];
      const made: Page[] = [];
      const room = () => MAX_PAGES - now.current.length - made.length;
      for (const f of files) {
        if (room() <= 0) {
          said.push(`Up to ${MAX_PAGES} pictures or pages fit at a time. The rest were left out.`);
          break;
        }
        if (f.size > MAX_BYTES) {
          said.push(`${f.name} is ${formatBytes(f.size)}. The limit is 50 MB.`);
          continue;
        }
        if (isPdf(f)) {
          const { openForRender, renderError } = await import("@/lib/pdf/render");
          try {
            const count = (await openForRender(f)).numPages;
            const take = Math.min(count, room());
            for (let n = 1; n <= take; n++) made.push(fresh(f, n, count > 1 ? `${f.name}, page ${n}` : f.name));
            if (take < count) said.push(`${f.name} has ${count} pages, and the first ${take} were added. Up to ${MAX_PAGES} pictures or pages fit at a time.`);
          } catch (e) {
            said.push(`${f.name} can’t be used: ${renderError(e)}.`);
          }
          continue;
        }
        const v = await checkImage(f, STILL_PHOTOS);
        if (v.ok) made.push(fresh(v.file, null, f.name));
        else said.push(refusedText(v, ACCEPT));
      }
      setOpening(false);
      setProblems(said);
      if (!made.length) return;
      const first = now.current.length;
      set([...now.current, ...made]);
      setAt(first);
      void work();
    },
    [set, work],
  );
  useHandoff(add);
  const { open, input } = useFiles({ accept: "image/*,.heic,.heif,.pdf,application/pdf", multiple: true, on: pages.length > 0, onFiles: add });

  const stop = () => {
    cancel();
    const left = now.current.filter((p) => p.state !== "waiting" && p.state !== "reading");
    set(left);
    setAt((i) => Math.min(i, Math.max(0, left.length - 1)));
  };
  const remove = (p: Page) => {
    const left = now.current.filter((x) => x !== p);
    if (p.state === "reading") return;
    set(left);
    setAt((i) => Math.max(0, Math.min(i, left.length - 1)));
  };
  const turn = (p: Page) => {
    patch(p.id, { turns: (p.turns + 1) % 4, state: "waiting" });
    void work();
  };

  const notes = problems.length > 0 && (
    <div className="flex flex-col gap-2">
      {problems.map((t) => (
        <ErrorNote key={t} text={t} />
      ))}
    </div>
  );

  if (!pages.length)
    return (
      <div className="flex flex-col gap-4">
        {notes}
        <Dropzone accept={ACCEPT} onFiles={add} title={opening ? "Opening…" : "Drop a picture with text in it"} noun={["pictures", "pictures"]} hint="Photos, screenshots, scans and scanned PDFs. You can also paste with Ctrl + V. They stay on your device." />
        <FirstNote
          names={["find", "read"]}
          busy={opening}
          onSample={() =>
            void Promise.all([sampleFile("notice.jpg", "notice.jpg", "image/jpeg"), sampleFile("receipt.jpg", "receipt.jpg", "image/jpeg"), sampleFile("scan.jpg", "scan.jpg", "image/jpeg")]).then(add, (e) => setProblems([aiMessage(e)]))
          }
        >
          <p>Reads printed text in English, Malay and other languages with Latin letters. It can’t read handwriting, Chinese, Tamil or Jawi yet.</p>
        </FirstNote>
      </div>
    );

  const p = pages[Math.min(at, pages.length - 1)];
  const busy = p.state === "waiting" || p.state === "reading";
  const label = () => {
    const line = step.lines ? `line ${Math.min(step.lines, step.line + 1)} of ${step.lines}` : "looking for text";
    const text = step.of > 1 ? `Picture ${step.page} of ${step.of}, ${line}` : line;
    return text[0].toUpperCase() + text.slice(1);
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {input}
      {notes}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Viewer key={p.id} page={p} pages={pages} onPick={setAt} onAdd={open} onTurn={() => turn(p)} onRemove={() => remove(p)} waiting={pages.filter((x) => x.state === "waiting" || x.state === "reading").length} />
        {busy ? (
          <aside aria-label="Progress" className="motion-enter overflow-hidden rounded-2xl border border-border bg-card">
            {wait && <WaitBlock wait={wait} doing={pages.length > 1 ? "Reading your pictures" : "Reading your picture"} label={label} onCancel={stop} />}
          </aside>
        ) : p.state === "read" ? (
          <Result page={p} pages={pages} onPatch={(change) => patch(p.id, change)} />
        ) : (
          <Card label="The text">
            <h2 className="text-sm font-semibold">{p.state === "none" ? "No printed text found" : "This picture can’t be opened"}</h2>
            {p.state === "none" ? (
              <>
                <p className="text-[13px] text-muted-foreground">This can happen when:</p>
                <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[13px] leading-relaxed text-muted-foreground">
                  <li>The picture is upside down. Turn it and it’s read again.</li>
                  <li>The words are blurred or very small. Move closer and take it again.</li>
                  <li>The text is handwritten, or in letters this tool can’t read yet.</li>
                </ul>
                <Button size="lg" onClick={() => turn(p)}>
                  <RotateCw /> Turn and read again
                </Button>
              </>
            ) : (
              <p className="text-[13px] leading-relaxed text-muted-foreground">It may be damaged, or your device may be low on memory.</p>
            )}
            <Button variant="outline" onClick={() => {
                // The last one gone shows the start again, which has its own button.
                if (pages.length > 1) open();
                remove(p);
              }}>
              Choose another picture
            </Button>
          </Card>
        )}
      </div>
    </div>
  );
}

/** Tells the text box and the picture which word is meant. */
const HOT = "localtab-word";
const point = (place: Place, from: "picture" | "list") => window.dispatchEvent(new CustomEvent(HOT, { detail: { place, from } }));
function usePoint(on: (place: Place, from: "picture" | "list") => void) {
  const keep = useRef(on);
  useEffect(() => {
    keep.current = on;
  });
  useEffect(() => {
    const hear = (e: Event) => {
      const d = (e as CustomEvent<{ place: Place; from: "picture" | "list" }>).detail;
      keep.current(d.place, d.from);
    };
    window.addEventListener(HOT, hear);
    return () => window.removeEventListener(HOT, hear);
  }, []);
}

function Viewer({ page: p, pages, waiting, onPick, onAdd, onTurn, onRemove }: { page: Page; pages: Page[]; waiting: number; onPick: (i: number) => void; onAdd: () => void; onTurn: () => void; onRemove: () => void }) {
  const [hot, setHot] = useState<Place>("");
  usePoint((place) => setHot(place));
  const early = useFilePreview(p);
  const words = useMemo(() => wordsIn(p.lines), [p.lines]);
  const busy = p.state === "waiting" || p.state === "reading";
  return (
    <Card label="Your picture">
      <div role="group" aria-label="Pictures" className="flex gap-2 overflow-x-auto pb-1">
        {pages.map((x, i) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={x === p}
            aria-label={x.name}
            title={x.name}
            onClick={() => onPick(i)}
            className="flex w-20 shrink-0 flex-col gap-1 rounded-lg border border-border bg-card p-1 text-left aria-pressed:border-foreground aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)]"
          >
            <span className="grid h-14 place-items-center overflow-hidden rounded bg-surface">
              {x.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={x.url} alt="" className="size-full object-cover object-top" />
              ) : x.state === "bad" ? (
                <span className="text-xs text-muted-foreground">Can’t open</span>
              ) : (
                <LoaderCircle className={cn("size-4 text-muted-foreground", x.state === "reading" && "animate-spin")} aria-hidden="true" />
              )}
            </span>
            <span className="truncate px-0.5 text-[11px] text-muted-foreground">{x.page ? `Page ${x.page}` : x.name}</span>
          </button>
        ))}
        <button type="button" aria-label="Add a picture" onClick={onAdd} className="grid w-12 shrink-0 place-items-center rounded-lg border border-dashed border-input text-muted-foreground hover:text-foreground">
          <Plus className="size-4.5" aria-hidden="true" />
        </button>
      </div>
      <div className="overflow-hidden rounded-lg bg-surface">
        {p.url && !busy ? (
          <div className="relative mx-auto" style={{ aspectRatio: `${p.width} / ${p.height}`, width: `min(100%, ${Math.round((640 * p.width) / p.height)}px)` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.name} className="block size-full" />
            <svg viewBox={`0 0 ${p.width} ${p.height}`} aria-hidden="true" className="absolute inset-0 size-full">
              {words.map(([place, w]) => (
                <rect
                  key={place}
                  data-word={place}
                  x={w.x - w.w / 2}
                  y={w.y - w.h / 2}
                  width={w.w}
                  height={w.h}
                  rx={w.h * 0.12}
                  transform={`rotate(${(w.t * 180) / Math.PI} ${w.x} ${w.y})`}
                  vectorEffect="non-scaling-stroke"
                  onClick={() => point(place, "picture")}
                  className={cn(
                    "cursor-pointer stroke-1 transition-colors",
                    place === hot ? "fill-sky-500/40 stroke-sky-700 stroke-2" : w.sure < UNSURE && !p.sure[place] ? "fill-orange-500/25 stroke-orange-600 hover:fill-orange-500/45" : "fill-sky-500/10 stroke-sky-600/50 hover:fill-sky-500/30",
                  )}
                />
              ))}
            </svg>
          </div>
        ) : early ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={early} alt={p.name} className="mx-auto block max-h-[640px] max-w-full" />
        ) : (
          <div className="grid h-72 place-items-center text-sm text-muted-foreground">{busy ? "Opening the picture…" : p.name}</div>
        )}
      </div>
      {!busy && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-muted-foreground">{p.state === "read" ? "Click a word to find it in the text." : ""}</p>
          <span className="flex gap-2">
            {p.state === "read" && (
              <Button variant="outline" size="sm" onClick={onTurn}>
                <RotateCw /> Turn the picture
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onRemove}>
              <Trash2 /> Remove
            </Button>
          </span>
        </div>
      )}
      {!busy && waiting > 0 && (
        <p role="status" className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Still reading {waiting === 1 ? "1 picture" : `${waiting} pictures`}.
        </p>
      )}
    </Card>
  );
}

/** While a photo is being read, the file itself is shown. PDF pages and iPhone photos show once they're opened. */
function useFilePreview(p: Page): string {
  const [url, setUrl] = useState("");
  const plain = p.page === null && ["image/jpeg", "image/png", "image/webp"].includes(p.file.type) && p.turns === 0;
  useEffect(() => {
    if (!plain) return setUrl("");
    const u = URL.createObjectURL(p.file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [plain, p.file]);
  return url;
}

function Result({ page: p, pages, onPatch }: { page: Page; pages: Page[]; onPatch: (change: Partial<Page>) => void }) {
  const [layout, setLayout] = useState<Layout>("lines");
  const [scope, setScope] = useState<"this" | "all">("this");
  const [say, setSay] = useState("");
  const { copied, copy } = useCopy();
  const box = useRef<HTMLTextAreaElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const read = pages.filter((x) => x.state === "read");
  const all = scope === "all" && read.length > 1;
  const made = useMemo(() => textOf(p.lines, layout, p.fixed), [p.lines, p.fixed, layout]);
  const text = all ? read.map((x) => textFor(x, layout)).join("\n\n") : (p.own[layout] ?? made.text);
  const tabs = text.includes("\t");

  usePoint((place, from) => {
    const t = box.current;
    // Text changed by hand no longer lines up with the picture word for word.
    if (from !== "picture" || !t || all || p.own[layout] !== undefined || !made.at[place]) return;
    const [a, b] = made.at[place];
    t.focus({ preventScroll: true });
    t.setSelectionRange(a, b);
    t.scrollTop = (a / Math.max(1, text.length)) * t.scrollHeight - t.clientHeight / 2;
  });

  const doubts = wordsIn(p.lines).filter(([place, w]) => w.sure < UNSURE && !p.sure[place]);
  const had = wordsIn(p.lines).some(([, w]) => w.sure < UNSURE);

  /** A word put right in the list also changes in text edited by hand, when it's clear which one is meant. */
  const fix = (place: Place, was: string, word: string) => {
    if (was === word) return;
    const own = { ...p.own };
    let missed = false;
    for (const l of Object.keys(own) as Layout[]) {
      const next = swapWord(own[l]!, was, word);
      if (next !== null) own[l] = next;
      else if (l === layout) missed = true;
    }
    setSay(missed ? "You’ve edited this text, so change that word in the text box too." : "");
    onPatch({ fixed: { ...p.fixed, [place]: word }, own });
  };

  return (
    <Card label="The text">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">Text</h2>
        <span className="text-[13px] tabular-nums text-muted-foreground">{countWords(text) === 1 ? "1 word" : `${countWords(text)} words`}</span>
      </div>
      <Segmented label="Lines" value={layout} onChange={setLayout} options={[{ value: "lines", label: "Lines as in the picture" }, { value: "joined", label: "Joined up" }]} />
      <textarea
        ref={box}
        aria-label="The text that was read"
        spellCheck={false}
        readOnly={all}
        value={text}
        onChange={(e) => onPatch({ own: { ...p.own, [layout]: e.target.value } })}
        className="min-h-72 w-full resize-y rounded-lg border border-input bg-background px-3 py-2.5 text-[14px] leading-relaxed [tab-size:12] read-only:bg-surface"
      />
      {all && <p className="text-[13px] text-muted-foreground">To edit the text, choose This picture.</p>}
      {tabs && <p className="text-[13px] text-muted-foreground">Wide gaps become tabs, so this pastes into Excel in columns.</p>}
      {read.length > 1 && <Segmented label="Which text" value={scope} onChange={setScope} options={[{ value: "this", label: "This picture" }, { value: "all", label: `All ${read.length} pictures` }]} />}
      <div className="flex flex-col gap-2">
        <Button ref={copyButton} size="lg" disabled={!text} onClick={() => copy("text", text)}>
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy the text"}
        </Button>
        <Button variant="outline" disabled={!text} onClick={() => downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), all ? "text.txt" : `${baseOf(p.name.replace(/, page (\d+)$/, ""))}${p.page && pages.length > 1 ? `-page-${p.page}` : ""}.txt`)}>
          <Download /> Download as TXT
        </Button>
      </div>
      <p role="status" className="text-[13px] text-muted-foreground empty:hidden">
        {say}
      </p>
      <section aria-labelledby="doubts" className="flex flex-col gap-3 border-t border-border pt-4">
        <h3 id="doubts" className="text-sm font-semibold">
          {doubts.length ? `Check ${doubts.length === 1 ? "this word" : `these ${doubts.length} words`}` : "Nothing to check"}
        </h3>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          {doubts.length
            ? `The reader wasn’t sure about ${doubts.length === 1 ? "it" : "them"}. Compare with the picture, and fix what’s wrong.`
            : `${had ? "You’ve checked every word the reader wasn’t sure about." : "The reader was sure about every word."} It can still make a mistake, so read names and numbers once yourself.`}
        </p>
        {doubts.length > 0 && (
          <ul className="-mx-1 flex max-h-96 flex-col gap-3 overflow-y-auto px-1 pb-1">
            {doubts.map(([place, w], i) => (
              <Doubt
                key={`${p.id}.${place}`}
                page={p}
                word={w}
                value={p.fixed[place] ?? w.text}
                onHot={() => point(place, "list")}
                onFix={(was, word) => fix(place, was, word)}
                onSure={(li) => {
                  const next = (li.nextElementSibling ?? li.previousElementSibling)?.querySelector("button");
                  onPatch({ sure: { ...p.sure, [place]: true } });
                  if (doubts.length > 1 && next) next.focus({ preventScroll: i < doubts.length - 1 });
                  else copyButton.current?.focus({ preventScroll: true });
                }}
              />
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}

/** One word to check: a close-up from the picture, and what was read. */
function Doubt({ page, word: w, value, onHot, onFix, onSure }: { page: Page; word: Word; value: string; onHot: () => void; onFix: (was: string, word: string) => void; onSure: (li: HTMLLIElement) => void }) {
  const [text, setText] = useState(value);
  const ref = useRef<HTMLCanvasElement>(null);
  const li = useRef<HTMLLIElement>(null);
  useEffect(() => setText(value), [value]);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c || !page.url) return;
    const im = new Image();
    let off = false;
    im.onload = () => {
      if (off) return;
      const q = im.naturalWidth / page.width;
      const x = c.getContext("2d")!;
      const k = Math.min(c.height / (w.h * 1.35), c.width / (w.w * 1.25));
      x.resetTransform();
      x.fillStyle = "#8a8a8a";
      x.fillRect(0, 0, c.width, c.height);
      x.imageSmoothingQuality = "high";
      x.translate(c.width / 2, c.height / 2);
      x.rotate(-w.t);
      x.scale(k / q, k / q);
      x.drawImage(im, -w.x * q, -w.y * q);
      // The words beside it are faded, so it's clear which one is meant.
      const far = c.width / (k / q);
      const [bw, bh] = [w.w * q * 1.06, w.h * q * 1.2];
      x.beginPath();
      x.rect(-far, -far, far * 2, far * 2);
      x.rect(-bw / 2, -bh / 2, bw, bh);
      x.fillStyle = "rgba(255, 255, 255, 0.72)";
      x.fill("evenodd");
    };
    im.src = page.url;
    return () => {
      off = true;
    };
  }, [page.url, page.width, w]);
  const save = () => {
    const next = text.trim();
    if (!next) return setText(value);
    onFix(value, next);
  };
  return (
    <li ref={li} onPointerEnter={onHot} onFocus={onHot} className="flex flex-col gap-2">
      <canvas ref={ref} width={300} height={72} role="img" aria-label="The word in the picture" className="h-14 w-full rounded-lg border border-border object-cover" />
      <span className="flex gap-2">
        <Input value={text} aria-label="Read as" autoComplete="off" spellCheck={false} onChange={(e) => setText(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === "Enter" && save()} />
        <Button
          variant="outline"
          onClick={() => {
            save();
            onSure(li.current!);
          }}
        >
          <Check /> Correct
        </Button>
      </span>
    </li>
  );
}
