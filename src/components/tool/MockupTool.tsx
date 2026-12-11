"use client";

import { Download, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { drawMockup, type MockFrame, type MockupOptions, mockupLayout } from "@/lib/image/mockup";
import { downloadBlob } from "@/lib/image/process";
import { loadFonts } from "@/lib/image/text";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { ContinueWith, FileBar, ImageIntake, baseName, useSingleImage } from "./SingleImage";

const BACKGROUNDS: { name: string; value: string }[] = [
  { name: "Transparent", value: "none" },
  { name: "Mist", value: "#e2e8f0" },
  { name: "Carbon", value: "#15171c" },
  { name: "Sunset", value: "#ff7a18,#af002d" },
  { name: "Ocean", value: "#2193b0,#6dd5ed" },
  { name: "Peach", value: "#ffecd2,#fcb69f" },
  { name: "Lilac", value: "#a18cd1,#fbc2eb" },
  { name: "Mint", value: "#d4fc79,#96e6a1" },
];

const swatch = (v: string) => (v === "none" ? undefined : v.includes(",") ? `linear-gradient(135deg, ${v})` : v);

function fontFamily() {
  return getComputedStyle(document.documentElement).getPropertyValue("--font-onest").trim() || "sans-serif";
}

function render(img: HTMLCanvasElement, o: MockupOptions, scale = 1) {
  const L = mockupLayout(img.width, img.height, o);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(L.W * scale));
  c.height = Math.max(1, Math.round(L.H * scale));
  const x = c.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  x.scale(scale, scale);
  drawMockup(x, img, L, o, fontFamily());
  return c;
}

export function MockupTool() {
  const accept = getTool("screenshot-mockups")!.accept!;
  const { file, error, onFiles, reset } = useSingleImage(accept);
  const [base, setBase] = useState<HTMLCanvasElement | null>(null);
  const [loadError, setLoadError] = useState("");
  const [o, setO] = useState<MockupOptions>({ frame: "browser", dark: false, background: "#ff7a18,#af002d", padding: 8, shadow: true, url: "example.com" });
  const [fontsReady, setFontsReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const view = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    loadFonts().finally(() => setFontsReady(true));
  }, []);

  useEffect(() => {
    setBase(null);
    setLoadError("");
    if (!file) return;
    let alive = true;
    fileToCanvas(file, 4000)
      .then((c) => alive && setBase(c))
      .catch((e) => alive && setLoadError(e instanceof Error ? e.message : "Couldn't open this image."));
    return () => {
      alive = false;
    };
  }, [file]);

  // A phone frame suits a tall screenshot, a browser a wide one.
  useEffect(() => {
    if (base) setO((v) => ({ ...v, frame: base.height > base.width * 1.3 ? "phone" : "browser" }));
  }, [base]);

  useEffect(() => {
    const out = view.current;
    if (!base || !out || !fontsReady) return;
    const L = mockupLayout(base.width, base.height, o);
    const r = render(base, o, Math.min(1, 1200 / Math.max(L.W, L.H)));
    out.width = r.width;
    out.height = r.height;
    out.getContext("2d")!.drawImage(r, 0, 0);
  }, [base, o, fontsReady]);

  const name = file ? `${baseName(file)}-mockup.png` : "";
  const make = async () => new File([await canvasToBlob(render(base!, o), "image/png")], name, { type: "image/png" });
  const set = (patch: Partial<MockupOptions>) => setO((v) => ({ ...v, ...patch }));

  if (!file) return <ImageIntake accept={accept} onFiles={onFiles} error={error} title="Drop a screenshot" />;

  const solid = !o.background.includes(",") && o.background !== "none";
  return (
    <div className="flex flex-col gap-6">
      <FileBar file={file} detail={base ? `${base.width} × ${base.height}` : "Opening…"} onReset={reset} />
      {loadError && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
          {loadError}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Mockup" className="motion-enter flex min-w-0 flex-[999_1_520px] flex-col gap-3">
          <div className="grid min-h-64 place-items-center overflow-hidden rounded-2xl border border-border bg-checker p-4">
            {base ? (
              <canvas ref={view} aria-label="Preview of the mockup" className="block h-auto max-h-[70vh] w-auto max-w-full" />
            ) : (
              !loadError && <LoaderCircle aria-label="Opening image" className="size-6 animate-spin text-muted-foreground" />
            )}
          </div>
        </section>

        <aside aria-label="Mockup settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <Section title="Frame">
            <Segmented<MockFrame>
              label="Frame"
              value={o.frame}
              options={[
                { value: "browser", label: "Browser" },
                { value: "phone", label: "Phone" },
                { value: "plain", label: "No frame" },
              ]}
              onChange={(frame) => set({ frame })}
            />
            <Segmented
              label="Frame colour"
              value={o.dark ? "dark" : "light"}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              onChange={(v) => set({ dark: v === "dark" })}
            />
            {o.frame === "browser" && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mock-url">Address bar</Label>
                <Input id="mock-url" value={o.url} maxLength={80} onChange={(e) => set({ url: e.target.value })} placeholder="example.com" />
              </div>
            )}
          </Section>
          <Section title="Background">
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Background">
              {BACKGROUNDS.map((b) => (
                <button
                  key={b.name}
                  type="button"
                  aria-label={b.name}
                  aria-pressed={o.background === b.value}
                  onClick={() => set({ background: b.value })}
                  className={cn("h-10 rounded-lg border-2 transition", o.background === b.value ? "border-primary" : "border-border", b.value === "none" && "bg-checker [--checker-size:8px]")}
                  style={{ background: swatch(b.value) }}
                />
              ))}
            </div>
            <ColourField label="Background colour" value={solid ? o.background : "#e2e8f0"} onChange={(background) => set({ background })} />
          </Section>
          <Section title="Space and shadow">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Space around</span>
                <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs tabular-nums">{o.padding}%</span>
              </div>
              <Slider aria-label="Space around" min={0} max={20} step={1} value={[o.padding]} onValueChange={([padding]) => set({ padding })} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="mock-shadow">Shadow</Label>
              <Switch id="mock-shadow" checked={o.shadow} onCheckedChange={(shadow) => set({ shadow })} />
            </div>
          </Section>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            <Button
              size="lg"
              disabled={!base || saving}
              onClick={async () => {
                setSaving(true);
                try {
                  downloadBlob(await make(), name);
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? <LoaderCircle className="animate-spin" /> : <Download />} Download PNG
            </Button>
            <p className="text-xs text-muted-foreground">PNG keeps the rounded corners and a transparent background sharp.</p>
          </div>
        </aside>
      </div>
      {base && <ContinueWith slugs={["compress-image", "social-media-sizes"]} make={make} />}
    </div>
  );
}
