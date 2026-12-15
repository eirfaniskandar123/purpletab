"use client";

import { Eraser } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Segmented } from "@/components/ui/segmented";
import { Dropzone } from "../Dropzone";
import { checkImage, refusedText } from "../file-check";

const SIGNATURE_ACCEPT = ["image/png", "image/jpeg", "image/webp"];

export interface Signature {
  url: string;
  png: Uint8Array;
  width: number;
  height: number;
}

const PAD_W = 900;
const PAD_H = 300;

/** Cut a canvas down to its ink, with a little room around it. Null when it's empty. */
async function trimmed(c: HTMLCanvasElement): Promise<Signature | null> {
  const x = c.getContext("2d")!;
  const { data, width, height } = x.getImageData(0, 0, c.width, c.height);
  let [l, t, r, b] = [width, height, -1, -1];
  for (let y = 0; y < height; y++)
    for (let i = 0; i < width; i++)
      if (data[(y * width + i) * 4 + 3] > 8) {
        if (i < l) l = i;
        if (i > r) r = i;
        if (y < t) t = y;
        if (y > b) b = y;
      }
  if (r < 0) return null;
  const pad = 6;
  [l, t, r, b] = [Math.max(0, l - pad), Math.max(0, t - pad), Math.min(width - 1, r + pad), Math.min(height - 1, b + pad)];
  const out = document.createElement("canvas");
  out.width = r - l + 1;
  out.height = b - t + 1;
  out.getContext("2d")!.drawImage(c, l, t, out.width, out.height, 0, 0, out.width, out.height);
  const blob = await new Promise<Blob | null>((res) => out.toBlob(res, "image/png"));
  if (!blob) return null;
  return { url: URL.createObjectURL(blob), png: new Uint8Array(await blob.arrayBuffer()), width: out.width, height: out.height };
}

/** A photo or scan of a signature: light paper becomes see-through, the ink keeps its colour. */
async function fromImage(file: File): Promise<Signature | null> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const x = c.getContext("2d")!;
  x.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const img = x.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const light = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
    // Fade from ink to clear between 55% and 85% lightness, so edges stay smooth.
    const keep = Math.min(1, Math.max(0, (0.85 - light) / 0.3));
    d[i + 3] = Math.round(d[i + 3] * keep);
  }
  x.putImageData(img, 0, 0);
  return trimmed(c);
}

/** Draw a signature with a mouse, finger or pen, or upload a picture of one. */
export function SignaturePad({ onChange }: { onChange: (s: Signature | null) => void }) {
  const [mode, setMode] = useState<"draw" | "upload">("draw");
  const [ink, setInk] = useState("#1d3b8b");
  const [hasInk, setHasInk] = useState(false);
  const [problem, setProblem] = useState("");
  const pad = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const strokes = useRef<{ x: number; y: number }[][]>([]);

  const redraw = (colour: string) => {
    const c = pad.current;
    if (!c) return;
    const x = c.getContext("2d")!;
    x.clearRect(0, 0, c.width, c.height);
    x.strokeStyle = colour;
    x.lineWidth = 5;
    x.lineCap = "round";
    x.lineJoin = "round";
    for (const s of strokes.current) {
      x.beginPath();
      s.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)));
      if (s.length === 1) x.lineTo(s[0].x + 0.1, s[0].y);
      x.stroke();
    }
  };

  // Recolour what's drawn when the ink colour changes.
  useEffect(() => {
    redraw(ink);
    if (strokes.current.length && pad.current) void trimmed(pad.current).then(onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ink]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * PAD_W, y: ((e.clientY - r.top) / r.height) * PAD_H };
  };

  const clear = () => {
    strokes.current = [];
    redraw(ink);
    setHasInk(false);
    onChange(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label="Signature"
        value={mode}
        options={[
          { value: "draw", label: "Draw" },
          { value: "upload", label: "Upload a picture" },
        ]}
        onChange={(m) => {
          setMode(m);
          setProblem("");
          if (m === "draw" && strokes.current.length && pad.current) void trimmed(pad.current).then(onChange);
          else onChange(null);
        }}
      />
      {mode === "draw" ? (
        <>
          <div className="relative overflow-hidden rounded-xl border border-border bg-white">
            <canvas
              ref={pad}
              width={PAD_W}
              height={PAD_H}
              aria-label="Signature pad. Draw your signature here."
              role="img"
              className="block aspect-[3/1] w-full cursor-crosshair touch-none"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const p = point(e);
                last.current = p;
                strokes.current.push([p]);
                redraw(ink);
              }}
              onPointerMove={(e) => {
                if (!last.current) return;
                const p = point(e);
                strokes.current.at(-1)!.push(p);
                last.current = p;
                redraw(ink);
              }}
              onPointerUp={() => {
                if (!last.current) return;
                last.current = null;
                setHasInk(true);
                if (pad.current) void trimmed(pad.current).then(onChange);
              }}
            />
            {!hasInk && <span className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-sm text-zinc-500">Sign here</span>}
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-6 bottom-9 border-b border-dashed border-zinc-300" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <ColourField label="Ink colour" value={ink} onChange={setInk} size="sm" />
            <Button variant="ghost" size="sm" onClick={clear} disabled={!hasInk}>
              <Eraser /> Clear
            </Button>
          </div>
        </>
      ) : (
        <>
          <Dropzone
            accept={SIGNATURE_ACCEPT}
            multiple={false}
            title="Drop a picture of your signature"
            noun={["a picture", "pictures"]}
            onFiles={async ([f]) => {
              setProblem("");
              // Drag and paste skip the file picker's filter, so check here too.
              const v = f ? await checkImage(f, SIGNATURE_ACCEPT) : null;
              if (v && !v.ok) return setProblem(refusedText(v, SIGNATURE_ACCEPT));
              const s = v ? await fromImage(v.file).catch(() => null) : null;
              if (!s) setProblem("Couldn't find a signature in that picture. Try a photo of dark ink on white paper.");
              onChange(s);
            }}
          />
          <p className="text-xs text-muted-foreground">{problem || "A photo of your signature on white paper works best. The paper is made see-through."}</p>
        </>
      )}
    </div>
  );
}
