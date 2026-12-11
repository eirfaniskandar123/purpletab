"use client";

import { Check, Copy, LoaderCircle, SwatchBook } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { fileToCanvas } from "@/lib/image/decode";
import { exportPalette, extractPalette, hslString, rgbString, type PaletteFormat, type Swatch } from "@/lib/image/palette";
import { stagger } from "@/lib/motion";
import { setThemeSeed } from "@/lib/store/handoff";
import { mainIndex } from "@/lib/ui-theme/from-palette";
import { getTool } from "@/tools/registry";
import { FileBar, ImageIntake, useSingleImage } from "./SingleImage";

/** Dark text on light colours, white on dark ones (WCAG relative luminance). */
function inkFor([r, g, b]: [number, number, number]) {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.4 ? "#18181b" : "#ffffff";
}

function useCopy() {
  const [copied, setCopied] = useState("");
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? "" : c)), 1400);
    } catch {
      setCopied("");
    }
  };
  return { copied, copy };
}

function SwatchCard({ s, index, main }: { s: Swatch; index: number; main: boolean }) {
  const { copied, copy } = useCopy();
  const rows: [string, string][] = [
    ["HEX", s.hex.toUpperCase()],
    ["RGB", rgbString(s.rgb)],
    ["HSL", hslString(s.rgb)],
  ];
  return (
    <li style={stagger(index)} className="motion-pop flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex h-24 items-end justify-between p-3 text-xs font-semibold" style={{ background: s.hex, color: inkFor(s.rgb) }}>
        <span className="flex items-center gap-1.5">
          {Math.max(1, Math.round(s.share * 100))}%
          {main && <span className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ background: inkFor(s.rgb), color: s.hex }}>Main</span>}
        </span>
        <span className="font-mono">{s.hex.toUpperCase()}</span>
      </div>
      <ul className="flex flex-col gap-0.5 p-2">
        {rows.map(([label, value]) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => copy(label, value)}
              aria-label={`Copy ${label} ${value}`}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted"
            >
              <span className="w-8 font-medium text-muted-foreground">{label}</span>
              <span className="min-w-0 flex-1 truncate font-mono">{value}</span>
              {copied === label ? <Check aria-hidden="true" className="size-3.5 text-success" /> : <Copy aria-hidden="true" className="size-3.5 text-muted-foreground" />}
            </button>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function PaletteTool() {
  const accept = getTool("color-palette")!.accept!;
  const router = useRouter();
  const { file, error, onFiles, reset } = useSingleImage(accept);
  const [pixels, setPixels] = useState<{ data: Uint8ClampedArray; url: string } | null>(null);
  const [count, setCount] = useState("6");
  const [format, setFormat] = useState<PaletteFormat>("css");
  const [loadError, setLoadError] = useState("");
  const { copied, copy } = useCopy();

  useEffect(() => {
    setPixels(null);
    setLoadError("");
    if (!file) return;
    let alive = true;
    fileToCanvas(file, 360)
      .then((c) => {
        if (!alive) return;
        setPixels({ data: c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data, url: c.toDataURL("image/png") });
      })
      .catch((e) => alive && setLoadError(e instanceof Error ? e.message : "Couldn't open this image."));
    return () => {
      alive = false;
    };
  }, [file]);

  const swatches = useMemo(() => (pixels ? extractPalette(pixels.data, Number(count)) : []), [pixels, count]);
  const code = useMemo(() => exportPalette(swatches, format), [swatches, format]);

  const main = useMemo(() => (swatches.length ? mainIndex(swatches) : -1), [swatches]);
  const toTheme = () => {
    setThemeSeed(swatches.map((s) => ({ hex: s.hex, share: s.share })));
    router.push("/theme-builder");
  };

  if (!file) return <ImageIntake accept={accept} onFiles={onFiles} error={error} title="Drop a photo, logo or screenshot" />;

  return (
    <div className="flex flex-col gap-6">
      <FileBar file={file} onReset={reset} />
      {loadError && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
          {loadError}
        </p>
      )}
      {!pixels && !loadError && (
        <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" /> Finding colours…
        </p>
      )}
      {pixels && (
        <>
          <div className="motion-enter grid items-start gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
            <div className="flex flex-col gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pixels.url} alt="Your image" className="w-full rounded-2xl border border-border object-contain" />
              <div className="flex h-10 overflow-hidden rounded-xl border border-border" aria-label="Palette, each colour as wide as its share of the image" role="img">
                {swatches.map((s) => (
                  <span key={s.hex} style={{ background: s.hex, flexGrow: Math.max(0.02, s.share) }} title={`${s.hex.toUpperCase()} · ${Math.round(s.share * 100)}%`} />
                ))}
              </div>
              <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
                <Button onClick={toTheme} className="w-full">
                  <SwatchBook aria-hidden="true" /> Open all in Theme Builder
                </Button>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  The colour marked <span className="font-medium text-foreground">Main</span> becomes your theme&apos;s main colour; the other {swatches.length - 1} become your own colours. In Theme Builder you can remove, rename or change any of them.
                </p>
              </div>
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">
                  {swatches.length} main {swatches.length === 1 ? "colour" : "colours"}
                </h2>
                <Segmented
                  label="Number of colours"
                  className="w-auto [&>button]:px-3"
                  value={count}
                  options={["4", "6", "8", "12"].map((v) => ({ value: v, label: v }))}
                  onChange={setCount}
                />
              </div>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3">
                {swatches.map((s, i) => (
                  <SwatchCard key={`${s.hex}-${i}`} s={s} index={i} main={i === main} />
                ))}
              </ul>
            </div>
          </div>

          <section aria-labelledby="export-heading" style={stagger(2)} className="motion-enter flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="export-heading" className="text-lg font-semibold">
                Use the palette in code
              </h2>
              <Button variant="outline" size="sm" onClick={() => copy("code", code)}>
                {copied === "code" ? <Check className="text-success" /> : <Copy />} {copied === "code" ? "Copied" : "Copy"}
              </Button>
            </div>
            <Segmented
              label="Code format"
              value={format}
              options={[
                { value: "css", label: "CSS" },
                { value: "scss", label: "SCSS" },
                { value: "json", label: "JSON" },
              ]}
              onChange={setFormat}
            />
            <pre key={format} className="motion-enter max-h-80 overflow-auto whitespace-pre-wrap wrap-anywhere rounded-lg bg-surface p-4 font-mono text-xs leading-relaxed text-muted-foreground">
              {code}
            </pre>
          </section>
        </>
      )}
    </div>
  );
}
