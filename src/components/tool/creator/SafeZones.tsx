"use client";

import { Download, ImageUp, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { clampMargins, drawGuide, type Margins, ZONE_PRESETS, type ZonePreset } from "@/lib/image/safe-zones";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { Card, Field, Note, Toggle } from "./parts";

type Source = { el: CanvasImageSource; w: number; h: number; name: string };

/** A made-up picture with text in the wrong places, so the zones show something on first look. */
function drawSample(x: CanvasRenderingContext2D, W: number, H: number) {
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#ffb07a");
  g.addColorStop(0.55, "#e0567a");
  g.addColorStop(1, "#3b2a6b");
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(255,255,255,.18)";
  x.beginPath();
  x.arc(W * 0.78, H * 0.2, W * 0.16, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = "#2b1d4a";
  x.beginPath();
  x.arc(W / 2, H * 0.43, W * 0.14, 0, Math.PI * 2);
  x.fill();
  x.beginPath();
  x.roundRect(W / 2 - W * 0.24, H * 0.43 + W * 0.16, W * 0.48, H * 0.36, [W * 0.24, W * 0.24, 40, 40]);
  x.fill();
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.font = `800 ${Math.round(W * 0.096)}px Onest, system-ui, sans-serif`;
  x.fillText("NEW RECIPE", W / 2, H * 0.1);
  x.font = `700 ${Math.round(W * 0.06)}px Onest, system-ui, sans-serif`;
  x.fillText("Link in bio", W / 2, H * 0.92);
  x.font = `600 ${Math.round(W * 0.048)}px Onest, system-ui, sans-serif`;
  x.textAlign = "right";
  x.fillText("3 steps →", W - 30, H * 0.62);
}

/** Fill the frame the way the apps do: cover, centred. */
function drawCover(x: CanvasRenderingContext2D, s: Source, W: number, H: number) {
  x.fillStyle = "#000";
  x.fillRect(0, 0, W, H);
  const k = Math.max(W / s.w, H / s.h);
  x.drawImage(s.el, (W - s.w * k) / 2, (H - s.h * k) / 2, s.w * k, s.h * k);
}

function Stepper({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <div className="flex h-10 items-center rounded-lg border border-input bg-background">
        <button type="button" aria-label={`${label} smaller`} onClick={() => onChange(value - 10)} className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value.replace(/\D/g, ""), 10) || 0)}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            onChange(value + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1));
          }}
          className="h-9 w-14 bg-transparent text-center text-[15px] tabular-nums outline-none"
        />
        <button type="button" aria-label={`${label} bigger`} onClick={() => onChange(value + 10)} className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
          <Plus className="size-4" aria-hidden="true" />
        </button>
        <span className="pr-3 text-xs text-muted-foreground">px</span>
      </div>
    </div>
  );
}

export function SafeZones() {
  const [preset, setPreset] = useState<ZonePreset>(ZONE_PRESETS[0]);
  const [margins, setMargins] = useState<Margins>(ZONE_PRESETS[0].margins);
  const [shapes, setShapes] = useState(true);
  const [dim, setDim] = useState(false);
  const [src, setSrc] = useState<Source | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { width: W, height: H } = preset;
  const [t, b, l, r] = margins;

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    c.width = W;
    c.height = H;
    const x = c.getContext("2d")!;
    if (src) drawCover(x, src, W, H);
    else drawSample(x, W, H);
  }, [src, W, H]);

  const open = useCallback(async (f: File | undefined) => {
    if (!f) return;
    setError("");
    setBusy(true);
    try {
      if (f.type.startsWith("video/") || /\.(mp4|mov|webm|m4v)$/i.test(f.name)) {
        const v = document.createElement("video");
        v.muted = true;
        v.playsInline = true;
        v.preload = "auto";
        v.src = URL.createObjectURL(f);
        await new Promise<void>((ok, fail) => {
          v.onloadeddata = () => (v.currentTime = Math.min(0.1, v.duration || 0));
          v.onseeked = () => ok();
          v.onerror = () => fail(new Error("video"));
        });
        const c = document.createElement("canvas");
        c.width = v.videoWidth;
        c.height = v.videoHeight;
        c.getContext("2d")!.drawImage(v, 0, 0);
        URL.revokeObjectURL(v.src);
        setSrc({ el: c, w: c.width, h: c.height, name: f.name });
      } else {
        const c = await fileToCanvas(f, 3000);
        setSrc({ el: c, w: c.width, h: c.height, name: f.name });
      }
    } catch {
      setError(`${f.name} couldn't be opened. Try a JPG, PNG or MP4 file.`);
    } finally {
      setBusy(false);
    }
  }, []);
  useHandoff(useCallback((files: File[]) => void open(files[0]), [open]));

  const choose = (p: ZonePreset) => {
    setPreset(p);
    setMargins(p.margins);
  };
  const setEdge = (i: number, v: number) => {
    const next: Margins = [...margins];
    next[i] = v;
    setMargins(clampMargins(next, preset));
  };
  const save = async (withPicture: boolean) => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const x = c.getContext("2d")!;
    if (withPicture) {
      if (src) drawCover(x, src, W, H);
      else drawSample(x, W, H);
      const g = document.createElement("canvas");
      g.width = W;
      g.height = H;
      drawGuide(g.getContext("2d")!, preset, margins, shapes);
      x.drawImage(g, 0, 0);
    } else drawGuide(x, preset, margins, shapes);
    downloadBlob(await canvasToBlob(c, "image/png"), `safe-zones-${preset.id}${withPicture ? "-preview" : ""}.png`);
  };

  const pc = (v: number, of: number) => `${(v / of) * 100}%`;
  const zone = dim ? "bg-black/55" : "bg-red-500/30 outline outline-1 -outline-offset-1 outline-dashed outline-white/70";
  const ratio = src ? src.w / src.h : W / H;
  const cropped = src && Math.abs(ratio - W / H) > 0.02;
  const pill = "pointer-events-none absolute z-10 rounded-md bg-black/65 px-1.5 py-px text-[11px] font-semibold whitespace-nowrap text-white";
  const edges = preset.feed ? ([["Left", 2], ["Right", 3]] as const) : ([["Top", 0], ["Bottom", 1], ["Left", 2], ["Right", 3]] as const);

  return (
    <div className="flex flex-wrap items-start gap-4">
      <Card label="Preview" className="flex-[999_1_460px] items-center">
        <div
          className="relative w-full max-w-[340px] overflow-hidden rounded-2xl bg-black shadow-[0_0_0_1px_var(--border)]"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            open(e.dataTransfer.files[0]);
          }}
        >
          <canvas ref={canvas} width={W} height={H} className="block h-auto w-full" role="img" aria-label={`${src ? src.name : "A sample picture"} with the ${preset.name} safe zones on top`} />
          <div aria-hidden="true">
            {preset.feed ? (
              <>
                <div className={cn("absolute inset-y-0 left-0", zone)} style={{ width: pc(l, W) }} />
                <div className={cn("absolute inset-y-0 right-0", zone)} style={{ width: pc(r, W) }} />
                <span className={pill} style={{ left: `calc(${pc(l, W)} + 6px)`, bottom: 8 }}>
                  The grid shows this part
                </span>
              </>
            ) : (
              <>
                <div className={cn("absolute inset-x-0 top-0", zone)} style={{ height: pc(t, H) }} />
                <div className={cn("absolute inset-x-0 bottom-0", zone)} style={{ height: pc(b, H) }} />
                <div className={cn("absolute left-0", zone)} style={{ top: pc(t, H), bottom: pc(b, H), width: pc(l, W) }} />
                <div className={cn("absolute right-0", zone)} style={{ top: pc(t, H), bottom: pc(b, H), width: pc(r, W) }} />
                {t >= 60 && (
                  <span className={pill} style={{ left: "3%", top: `calc(${pc(t, H)} - 20px)` }}>
                    Top bar
                  </span>
                )}
                {b >= 60 && (
                  <span className={pill} style={{ left: "3%", top: `calc(${pc(H - b, H)} + 4px)` }}>
                    Name and caption
                  </span>
                )}
                {r >= 60 && (
                  <span className={pill} style={{ right: `calc(${pc(r, W)} + 4px)`, top: "48%" }}>
                    Buttons →
                  </span>
                )}
              </>
            )}
            <div className="pointer-events-none absolute outline-2 -outline-offset-1 outline-[#ffd43b] outline-solid" style={{ left: pc(l, W), right: pc(r, W), top: pc(t, H), bottom: pc(b, H) }} />
            {shapes &&
              preset.shapes.map(([kind, x, y, w, h], i) => (
                <i
                  key={i}
                  className={cn("pointer-events-none absolute bg-white/80", kind === "dot" ? "aspect-square rounded-full" : "rounded")}
                  style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: kind === "dot" ? "auto" : `${h}%` }}
                />
              ))}
          </div>
          {busy && <div className="absolute inset-0 grid place-items-center bg-black/50 text-sm text-white">Opening…</div>}
        </div>
        <p className="text-center text-sm text-muted-foreground tabular-nums" aria-live="polite">
          {W} × {H} · {preset.feed ? `the grid shows ${W - l - r} × ${H}` : `safe area ${W - l - r} × ${H - t - b}`}
        </p>
        {cropped && src && (
          <Note>
            Your {src.name.match(/\.(mp4|mov|webm|m4v)$/i) ? "video" : "picture"} is {src.w} × {src.h}, not {preset.feed ? "4:5" : "9:16"}. The app fills the screen, so it crops the edges like this.
          </Note>
        )}
        {error && <Note tone="warn">{error}</Note>}
      </Card>

      <aside aria-label="Settings" className="motion-enter flex min-w-0 flex-[1_1_300px] flex-col gap-5 rounded-2xl border border-border bg-card p-5">
        <Field label="Where it's going" hint={preset.note}>
          <div role="group" aria-label="Where it's going" className="flex flex-wrap gap-1.5">
            {ZONE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === preset.id}
                onClick={() => choose(p)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[13px] transition-colors",
                  p.id === preset.id ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-muted-foreground hover:text-foreground",
                )}
              >
                {p.name}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Keep clear" note={`pixels at ${W} wide`}>
          <div className="flex flex-col gap-2">
            {edges.map(([name, i]) => (
              <Stepper key={name} id={`sz-${name.toLowerCase()}`} label={name} value={margins[i]} onChange={(v) => setEdge(i, v)} />
            ))}
          </div>
          {margins.some((v, i) => v !== preset.margins[i]) && (
            <button type="button" onClick={() => setMargins(preset.margins)} className="self-start text-[13px] text-muted-foreground underline underline-offset-2 hover:text-foreground">
              Back to the {preset.name} sizes
            </button>
          )}
        </Field>
        {!preset.feed && <Toggle id="sz-shapes" label="Show the app's buttons and text" hint="Plain grey shapes, so you see what sits on top." checked={shapes} onChange={setShapes} />}
        <Toggle id="sz-dim" label="Darken outside the safe area" checked={dim} onChange={setDim} />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="lg" onClick={() => fileRef.current?.click()}>
            <ImageUp aria-hidden="true" />
            Open a picture or video
          </Button>
          <input ref={fileRef} type="file" accept="image/*,video/*,.heic,.heif" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (open(e.target.files?.[0]), (e.target.value = ""))} />
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <Button size="lg" onClick={() => save(false)}>
            <Download aria-hidden="true" />
            Download guide
          </Button>
          <Button variant="outline" size="lg" onClick={() => save(true)}>
            Save preview
          </Button>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          The guide is a see-through {W} × {H} PNG of the zones. Put it on top of your video in any editor, and hide it before you export. Sizes are about right for today&rsquo;s apps, from public guides. Check the app&rsquo;s own preview too.
        </p>
      </aside>
    </div>
  );
}
