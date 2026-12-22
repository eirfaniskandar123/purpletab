"use client";

/**
 * Equation editor: write an equation the way it looks, or in LaTeX, and save it as a picture for a paper or slides.
 * The typing box and the drawing part load from this site when the page opens. Kept equations stay in this browser.
 */
import { Bookmark, Check, Copy, Download, LoaderCircle, RotateCcw, Sigma, TriangleAlert, X } from "lucide-react";
import type { MathfieldElement } from "mathlive";
import { useCallback, useEffect, useRef, useState } from "react";
import { Block, ColourRow, Main, Settings } from "@/components/tool/design/parts";
import { Counter } from "@/components/tool/text/Counter";
import { useCopy } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob } from "@/lib/image/process";
import { FORMULAS, hasGaps, KEYS, loadKept, MOST_KEPT, pixelsOf, saveKept, standardTex, type Tab, tooBig } from "@/lib/research/equation";
import { draw, type Drawing, type EquationLook, loadMath, LostError, mathMl, pngFile, sizeOf, svgFile } from "@/lib/research/equation-draw";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";

type Box = MathfieldElement;
/** Where MathLive listens for keys. */
const sinkOf = (mf: Box | null) => mf?.shadowRoot?.querySelector<HTMLElement>("[part=keyboard-sink]");
/** MathLive's own focus() waits a moment, and gives up when the pressed button changes meanwhile. This one doesn't. */
const focusBox = (mf: Box | null) => sinkOf(mf)?.focus({ preventScroll: true });
const pressable = "rounded-[10px] border border-border transition-colors hover:bg-muted";

export function EquationEditor() {
  const [state, setState] = useState<"wait" | "ok" | "bad">("wait");
  const maker = useRef<typeof MathfieldElement>(null);
  const load = useCallback(async () => {
    setState("wait");
    try {
      maker.current = await loadMath();
      setState("ok");
    } catch (e) {
      console.error(e);
      setState("bad");
    }
  }, []);
  useEffect(() => void load(), [load]);

  if (state !== "ok")
    return (
      <div role="status" className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-6 text-center">
        <span className="grid size-12 place-items-center rounded-xl bg-accent">{state === "wait" ? <LoaderCircle className="size-6 animate-spin" aria-hidden="true" /> : <Sigma className="size-6" aria-hidden="true" />}</span>
        <p className="font-semibold">{state === "wait" ? "Getting the editor ready…" : "The editor didn’t load"}</p>
        <p className="text-sm text-muted-foreground">{state === "wait" ? "The first time takes a moment." : "Check your connection, then try again."}</p>
        {state === "bad" && (
          <Button onClick={() => void load()}>
            <RotateCcw aria-hidden="true" /> Try again
          </Button>
        )}
      </div>
    );
  return <Editor make={() => new maker.current!()} />;
}

function Editor({ make }: { make: () => Box }) {
  const [tex, setTex] = useState("");
  const [tab, setTab] = useState<"ready" | Tab>("ready");
  const [kept, setKept] = useState<string[]>(loadKept);
  const [look, setLook] = useState<EquationLook>({ pt: 24, ink: "#0f1115", white: false });
  const [type, setType] = useState<"png" | "svg">("png");
  const [dpi, setDpi] = useState(300);
  const [last, setLast] = useState<{ tex: string; d: Drawing } | null>(null);
  const [bad, setBad] = useState<{ tex: string; text: string; lost: boolean } | null>(null);
  const [tries, setTries] = useState(0);
  const [said, setSaid] = useState("");
  const [saving, setSaving] = useState(false);
  const { copied, copy } = useCopy();
  const home = useRef<HTMLDivElement>(null);
  const box = useRef<Box>(null);
  const making = useRef(make);

  useEffect(() => {
    const mf = making.current();
    mf.setAttribute("aria-label", "Your equation");
    // The phone's own keyboard is used, with the buttons on this page.
    mf.mathVirtualKeyboardPolicy = "manual";
    mf.addEventListener("input", () => {
      setTex(standardTex(mf.getValue("latex")));
      setSaid("");
    });
    // The first letters typed right after a click count too.
    mf.addEventListener("click", () => focusBox(mf));
    home.current!.replaceChildren(mf);
    mf.menuItems = [];
    // MathLive keeps a phone's keyboard shut, because it has one of its own.
    sinkOf(mf)?.setAttribute("inputmode", "text");
    box.current = mf;
    return () => mf.remove();
  }, []);

  /** Puts LaTeX in both boxes. */
  const set = (t: string) => {
    setTex(t);
    setSaid("");
    box.current?.setValue(t, { silenceNotifications: true });
  };

  const empty = !tex.trim();
  const gaps = hasGaps(tex);
  useEffect(() => {
    if (empty || gaps) return;
    let here = true;
    draw(tex).then(
      (d) => here && (setLast({ tex, d }), setBad(null)),
      (e: Error) => here && setBad({ tex, text: e.message, lost: e instanceof LostError }),
    );
    return () => void (here = false);
  }, [tex, empty, gaps, tries]);

  const wrong = !empty && !gaps && bad?.tex === tex ? bad.text : "";
  const now = !empty && !gaps && last?.tex === tex ? last.d : null;
  const shown = empty ? null : last?.d;
  const [w, h] = now ? sizeOf(now, look.pt) : [0, 0];
  const px = [pixelsOf(w, dpi), pixelsOf(h, dpi)];
  const large = type === "png" && !!now && tooBig(px[0], px[1]);
  const why = empty
    ? "Write an equation first."
    : gaps
      ? "Fill in the empty boxes first."
      : wrong
        ? bad?.lost
          ? "Not drawn yet."
          : "Fix the LaTeX first."
        : !now
          ? "Drawing…"
          : large
            ? "This picture is too large. Pick a lower sharpness or smaller letters."
            : type === "svg"
              ? "Sharp at any size."
              : `${px[0]} × ${px[1]} pixels, ${Math.round(((w + 4) / 72) * 25.4)} mm wide on paper.`;

  const save = async () => {
    if (!now) return;
    setSaving(true);
    try {
      downloadBlob(type === "svg" ? new Blob([svgFile(now, look)], { type: "image/svg+xml" }) : await pngFile(now, look, dpi), `equation.${type}`);
      setSaid(`Saved equation.${type}.`);
    } catch (e) {
      setSaid(e instanceof Error ? e.message : "The picture couldn’t be made.");
    } finally {
      setSaving(false);
    }
  };
  const keep = (list: string[]) => {
    setKept(list);
    if (!saveKept(list)) setSaid("This browser didn’t save the list. It stays until you close the page.");
  };

  return (
    <div className="flex flex-wrap items-start gap-4">
      <Main label="Equation">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">Your equation</span>
            <button
              type="button"
              disabled={empty}
              aria-label="Clear the equation"
              onClick={() => {
                set("");
                focusBox(box.current);
              }}
              className="rounded-sm text-sm font-medium underline decoration-input underline-offset-4 hover:decoration-current disabled:opacity-50"
            >
              Clear
            </button>
          </div>
          <div ref={home} data-mathbox="" className="min-h-24 min-w-0" />
          <p className="text-[13px] leading-relaxed text-muted-foreground">Type as usual: / makes a fraction, ^ a power, _ a lower index. Tab moves to the next box.</p>
        </div>

        <div className="flex flex-col gap-3.5">
          <Segmented<"ready" | Tab>
            label="What to add"
            value={tab}
            options={[
              { value: "ready", label: "Formulas" },
              { value: "common", label: "Structures" },
              { value: "greek", label: "Greek" },
              { value: "signs", label: "Signs" },
            ]}
            onChange={setTab}
          />
          {tab === "ready" ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(178px,1fr))]">
              {FORMULAS.map(([name, t]) => (
                <button key={name} type="button" onClick={() => set(t)} className={cn(pressable, "grid h-[88px] min-w-0 grid-rows-[auto_1fr] gap-1.5 overflow-hidden px-3 pb-2.5 pt-2 text-left")}>
                  <b className="text-[13px] font-medium text-muted-foreground">{name}</b>
                  <Face tex={t} px={12.5} />
                </button>
              ))}
            </div>
          ) : (
            <div className={cn("grid gap-1.5", tab === "common" ? "grid-cols-[repeat(auto-fill,minmax(64px,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(48px,1fr))]")}>
              {KEYS[tab].map((k) => (
                <button
                  key={k.name}
                  type="button"
                  aria-label={k.name}
                  title={k.name}
                  // The box keeps the focus, so a phone's keyboard stays the way it was.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    const mf = box.current!;
                    if ((e.nativeEvent as PointerEvent).pointerType !== "touch") focusBox(mf);
                    mf.insert(k.put, { selectionMode: "placeholder" });
                    setTex(standardTex(mf.getValue("latex")));
                    setSaid("");
                  }}
                  className={cn(pressable, "grid place-items-center p-1", tab === "common" ? "h-[58px]" : "h-[46px]")}
                >
                  <Face tex={k.face} px={tab === "common" ? 15 : 18} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="eq-tex">LaTeX</Label>
          <textarea id="eq-tex" rows={2} value={tex} spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off" maxLength={5000} onChange={(e) => set(e.target.value)} aria-describedby="eq-wrong" className="w-full resize-y rounded-xl border border-input bg-background px-3.5 py-3 font-mono text-base leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 sm:text-sm" />
          <p id="eq-wrong" role="status" className="flex items-start gap-2 text-sm empty:hidden">
            {wrong && (
              <>
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>{wrong}</span>
                {bad?.lost && (
                  <button type="button" onClick={() => setTries(tries + 1)} className="rounded-sm font-medium underline decoration-input underline-offset-4 hover:decoration-current">
                    Try again
                  </button>
                )}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Kept equations{kept.length > 0 && ` (${kept.length})`}</h2>
            <Button variant="outline" size="sm" disabled={!now || kept.includes(tex) || kept.length >= MOST_KEPT} onClick={() => keep([tex, ...kept])}>
              <Bookmark aria-hidden="true" /> {now && kept.includes(tex) ? "Kept" : "Keep this one"}
            </Button>
          </div>
          {kept.length ? (
            <ul className="flex flex-col gap-2">
              {kept.map((t, i) => (
                <li key={t} className="flex items-center gap-1.5 rounded-[10px] border border-border pr-1.5">
                  <button
                    type="button"
                    aria-label={`Open equation ${i + 1}`}
                    onClick={() => {
                      set(t);
                      focusBox(box.current);
                    }}
                    className="min-w-0 flex-1 overflow-hidden rounded-[10px] px-3.5 py-3 text-left transition-colors hover:bg-muted"
                  >
                    <Face tex={t} px={15} />
                  </button>
                  <Button variant="ghost" size="icon" className="size-9" aria-label={`Remove equation ${i + 1}`} onClick={() => keep(kept.filter((x) => x !== t))}>
                    <X aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] leading-relaxed text-muted-foreground">Keep the equations of a paper together, and open one again to change it. They stay in this browser.</p>
          )}
        </div>
      </Main>

      <Settings label="Settings">
        <Section title="Your picture">
          {/* Light squares in dark mode too: the picture goes on a page, and dark letters have to show. */}
          <div className="grid min-h-32 place-items-center overflow-hidden rounded-xl border border-border bg-[repeating-conic-gradient(#e9ecf0_0_25%,#fff_0_50%)] bg-[length:18px_18px] p-3">{shown && <Picture d={shown} look={look} old={!now} />}</div>
        </Section>
        <Block>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium">Letter size</span>
            <Counter id="eq-pt" label="Letter size" value={look.pt} min={8} max={72} unit="pt" onChange={(pt) => setLook({ ...look, pt })} />
          </div>
          <ColourRow label="Colour" value={look.ink} onChange={(ink) => setLook({ ...look, ink })} />
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium">Background</span>
            <Segmented
              label="Background"
              value={look.white ? "white" : "clear"}
              options={[
                { value: "clear", label: "Clear" },
                { value: "white", label: "White" },
              ]}
              onChange={(v) => setLook({ ...look, white: v === "white" })}
            />
          </div>
        </Block>
        <Section title="Save as">
          <Segmented<"png" | "svg">
            label="Save as"
            value={type}
            options={[
              { value: "png", label: "PNG" },
              { value: "svg", label: "SVG" },
            ]}
            onChange={setType}
          />
          {type === "png" && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">Sharpness in dpi</span>
              <Segmented label="Sharpness in dpi" value={String(dpi)} options={["150", "300", "600"].map((v) => ({ value: v, label: v }))} onChange={(v) => setDpi(Number(v))} />
            </div>
          )}
          <Button size="lg" disabled={!now || large || saving} onClick={() => void save()}>
            <Download aria-hidden="true" /> Download {type.toUpperCase()}
          </Button>
          <p role="status" className="text-center text-xs leading-relaxed text-muted-foreground">
            {said || why}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" aria-label={copied === "tex" ? "Copied" : "Copy LaTeX"} disabled={empty || gaps} onClick={() => void copy("tex", standardTex(tex))}>
              {copied === "tex" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {copied === "tex" ? "Copied" : "LaTeX"}
            </Button>
            <Button variant="outline" aria-label={copied === "mml" ? "Copied" : "Copy MathML"} disabled={!now} onClick={async () => void copy("mml", await mathMl(tex))}>
              {copied === "mml" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {copied === "mml" ? "Copied" : "MathML"}
            </Button>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">MathML is a standard code for equations. Web pages can show it, and so can some other programs.</p>
        </Section>
      </Settings>
    </div>
  );
}

/** The picture as it's saved, at its size on paper when there's room. */
function Picture({ d, look, old }: { d: Drawing; look: EquationLook; old: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgFile(d, look))}`} alt="The picture you’ll save" className={cn("h-auto max-w-full transition-opacity", old && "opacity-30")} />
  );
}

/** A small equation on a button, in the button's own colour. */
function Face({ tex, px }: { tex: string; px: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let here = true;
    draw(tex).then(
      (d) => {
        if (!here || !ref.current) return;
        const svg = d.svg.cloneNode(true) as SVGSVGElement;
        const [w, h] = sizeOf(d, px);
        svg.setAttribute("width", String(w));
        svg.setAttribute("height", String(h));
        svg.setAttribute("aria-hidden", "true");
        svg.style.maxWidth = "100%";
        ref.current.replaceChildren(svg);
      },
      () => here && ref.current && (ref.current.textContent = tex),
    );
    return () => void (here = false);
  }, [tex, px]);
  return <span ref={ref} className="flex min-w-0 items-center overflow-hidden text-xs" />;
}
