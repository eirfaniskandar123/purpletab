"use client";

import { Download, LoaderCircle, RotateCcw, Stamp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { downloadBlob } from "@/lib/image/process";
import { addWatermark, FontError, hexToRgb, type WatermarkLayout, type WatermarkOptions } from "@/lib/pdf/marks";
import { baseName, pdfBlob } from "@/lib/pdf/open";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, MarkPreview, Notes, usePdfFile } from "./parts";

export function WatermarkPdf() {
  const accept = getTool("watermark-pdf")!.accept!;
  const { file, pages, skipped, add, reset: clear } = usePdfFile();
  const [text, setText] = useState("CONFIDENTIAL");
  const [layout, setLayout] = useState<WatermarkLayout>("diagonal");
  const [scale, setScale] = useState(60);
  const [opacity, setOpacity] = useState(20);
  const [colour, setColour] = useState("#d93025");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const [error, setError] = useState("");

  const options: WatermarkOptions = { text, layout, scale: scale / 100, opacity: opacity / 100, color: hexToRgb(colour) };

  const reset = () => {
    clear();
    setResult(null);
    setError("");
  };

  async function run() {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const out = await addWatermark(new Uint8Array(await file.arrayBuffer()), options);
      setResult({ blob: pdfBlob(out), name: `${baseName(file.name)}-watermarked.pdf` });
    } catch (e) {
      setError(e instanceof FontError ? e.message : e instanceof Error ? `Couldn't add the watermark: ${e.message}` : "Couldn't add the watermark.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Done title="Done. Your watermark is on every page." line={`${result.name} · ${formatBytes(result.blob.size)}`}>
        <Button size="lg" onClick={() => downloadBlob(result.blob, result.name)}>
          <Download /> Download PDF
        </Button>
        <Button size="lg" variant="outline" onClick={() => setResult(null)}>
          Change settings
        </Button>
        <Button size="lg" variant="ghost" onClick={reset}>
          <RotateCcw /> Start over
        </Button>
      </Done>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Notes skipped={skipped} error={error} />
      {!file ? (
        <Dropzone accept={accept} onFiles={add} multiple={false} title="Drop a PDF to watermark" noun={["a PDF", "PDFs"]} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Preview" className="motion-enter flex min-w-0 flex-[999_1_420px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 truncate font-semibold" title={file.name}>
                {file.name} · {pages} {pages === 1 ? "page" : "pages"}
              </p>
              <Button variant="ghost" size="sm" disabled={busy} onClick={reset}>
                Other PDF
              </Button>
            </div>
            <div className="mx-auto w-full max-w-sm">
              <MarkPreview file={file} page={1} label="The first page with the watermark" settings={JSON.stringify(options)} make={(one) => (text.trim() ? addWatermark(one, options) : Promise.resolve(one))} />
            </div>
          </section>

          <aside aria-label="Watermark settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <Section title="Text">
              <Input aria-label="Watermark text" value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder="CONFIDENTIAL" />
            </Section>
            <Section title="Layout">
              <Segmented
                label="Layout"
                value={layout}
                options={[
                  { value: "diagonal", label: "Diagonal" },
                  { value: "straight", label: "Straight" },
                  { value: "tiled", label: "Repeated" },
                ]}
                onChange={setLayout}
              />
            </Section>
            <Section title="Size" aside={<span className="font-mono text-xs text-muted-foreground">{scale}%</span>}>
              <Slider aria-label="Size" min={20} max={95} step={1} value={[scale]} onValueChange={([v]) => setScale(v)} />
            </Section>
            <Section title="Opacity" hint="Low opacity keeps the page easy to read." aside={<span className="font-mono text-xs text-muted-foreground">{opacity}%</span>}>
              <Slider aria-label="Opacity" min={5} max={80} step={1} value={[opacity]} onValueChange={([v]) => setOpacity(v)} />
            </Section>
            <Section title="Colour">
              <ColourField label="Watermark colour" value={colour} onChange={setColour} />
            </Section>
            <div className="flex flex-col gap-3 border-t border-border p-5">
              <Button size="lg" onClick={run} disabled={busy || !text.trim()}>
                {busy ? <LoaderCircle className="animate-spin" /> : <Stamp />}
                Add watermark
              </Button>
              <LocalNote />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
