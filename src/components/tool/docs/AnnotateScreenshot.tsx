"use client";

import { Check, Copy, Download, FolderOpen, ImagePlus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Card } from "@/components/tool/creator/parts";
import { Dropzone } from "@/components/tool/Dropzone";
import { Button } from "@/components/ui/button";
import { emptyMarks, type Marks } from "@/lib/annot/annot";
import { flatten, type Picture, SAMPLE_MARKS, sampleScreenshot } from "@/lib/annot/paint";
import { decode } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { copyPicture } from "@/lib/image/svg-png";
import { useHandoff } from "@/lib/store/use-handoff";
import { STILL_IMAGES } from "@/tools/registry";
import { cn } from "@/lib/utils";
import { AnnotEditor } from "./AnnotEditor";

const MAX = 50 * 1024 * 1024;
/** Canvases can't be much larger than this in most browsers. */
const MAX_SIDE = 16000;

export function AnnotateScreenshot() {
  const [shot, setShot] = useState<{ img: Picture; name: string } | null>(null);
  const [marks, setMarks] = useState<Marks | null>(null);
  const [msg, setMsg] = useState<{ fail?: boolean; text: string } | null>(null);
  /** The screenshot a new one replaced, so it can come back. */
  const [prev, setPrev] = useState<{ shot: { img: Picture; name: string }; marks: Marks } | null>(null);
  const cur = useRef<{ shot: { img: Picture; name: string }; marks: Marks } | null>(null);
  cur.current = shot && marks ? { shot, marks } : null;
  const [busy, setBusy] = useState(false);
  /** Each screenshot gets a fresh editor, so undo never brings marks onto a different picture. */
  const [gen, setGen] = useState(0);
  const show = (v: { img: Picture; name: string }) => {
    setGen((g) => g + 1);
    setShot(v);
  };
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (files: File[]) => {
    const f = files.find((x) => x.type.startsWith("image/") || /\.(heic|heif|svg)$/i.test(x.name));
    if (!f) return setMsg({ fail: true, text: "That isn't a picture. Use a PNG, JPG or WebP screenshot." });
    if (f.size > MAX) return setMsg({ fail: true, text: "That picture is over 50 MB. Try a smaller one." });
    try {
      const d = await decode(f);
      if (d.width > MAX_SIDE || d.height > MAX_SIDE) return setMsg({ fail: true, text: `That picture is ${d.width} × ${d.height} pixels, too big for the browser to draw on. Crop it first.` });
      // SVGs come in at their own size; draw them on a canvas once so they behave like a screenshot.
      let img: Picture = d.source as Picture;
      if (d.vector) {
        const c = document.createElement("canvas");
        c.width = Math.round(d.width);
        c.height = Math.round(d.height);
        c.getContext("2d")!.drawImage(d.source, 0, 0, c.width, c.height);
        img = c;
      }
      setPrev(cur.current && cur.current.marks.shapes.length ? cur.current : null);
      setGen((g) => g + 1);
      setShot({ img, name: f.name.replace(/\.[^.]+$/, "") || "screenshot" });
      setMarks(emptyMarks(Math.round(img.width), Math.round(img.height)));
      setMsg({ text: `${f.name ? "Opened" : "Pasted"}: ${Math.round(img.width).toLocaleString("en")} × ${Math.round(img.height).toLocaleString("en")} pixels. Add your marks.` });
    } catch {
      setMsg({ fail: true, text: "This picture couldn't be read. Try a PNG or JPG." });
    }
  }, []);

  // A screenshot dropped on another page and sent here.
  useHandoff(load);

  // Paste a new screenshot at any time, once one is open (the drop area handles paste before that).
  useEffect(() => {
    if (!shot) return;
    const onPaste = (e: ClipboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input,textarea,[contenteditable=true]")) return;
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (files.length) {
        e.preventDefault();
        void load(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [shot, load]);

  if (!shot || !marks)
    return (
      <div className="flex flex-col gap-3">
        <Dropzone accept={STILL_IMAGES} multiple={false} onFiles={load} title="Drop a screenshot here" noun={["a screenshot", "screenshots"]} hint="Or paste one with Ctrl + V. PNG, JPG, WebP or HEIC, up to 50 MB." />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              show({ img: sampleScreenshot(), name: "sample-screen" });
              setMarks(structuredClone(SAMPLE_MARKS));
              setMsg(null);
            }}
          >
            <ImagePlus aria-hidden="true" /> Try a sample screenshot
          </Button>
          {msg && <p className={cn("text-sm", msg.fail ? "text-destructive" : "text-muted-foreground")}>{msg.text}</p>}
        </div>
      </div>
    );

  const save = async () => {
    setBusy(true);
    try {
      downloadBlob(await flatten(shot.img, marks), `${shot.name}-marked.png`);
      setMsg({ text: `Saved ${shot.name}-marked.png at full size.` });
    } catch {
      setMsg({ fail: true, text: "Your browser couldn't make the picture. Try a smaller screenshot." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card label="Annotate screenshot">
      <AnnotEditor
        key={gen}
        img={shot.img}
        value={marks}
        onChange={(m) => (setMarks(m), setMsg(null), setPrev(null))}
        actions={
          <>
            <div
              className="flex flex-wrap items-center gap-2"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void load(Array.from(e.dataTransfer.files));
              }}
            >
              <Button size="lg" disabled={busy} onClick={save}>
                <Download aria-hidden="true" /> Download PNG
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={async () => {
                  const ok = await copyPicture(flatten(shot.img, marks));
                  setMsg(ok ? { text: "Picture copied at full size. Paste it into Word, Slack or an email." } : { fail: true, text: "Your browser blocked copying pictures. Download the PNG instead." });
                }}
              >
                {msg?.text.startsWith("Picture copied") ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Copy picture
              </Button>
              <input ref={fileRef} type="file" accept="image/*,.heic,.heif" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (void load(Array.from(e.target.files ?? [])), (e.target.value = ""))} />
              <Button variant="ghost" size="lg" onClick={() => fileRef.current?.click()}>
                <FolderOpen aria-hidden="true" /> Open another
              </Button>
            </div>
            {msg && (
              <p role="status" className={cn("flex flex-wrap items-center gap-x-2 text-sm", msg.fail ? "text-destructive" : "text-muted-foreground")}>
                {msg.text}
                {prev && !msg.fail && (
                  <button
                    type="button"
                    className="font-medium text-foreground underline underline-offset-4"
                    onClick={() => {
                      show(prev.shot);
                      setMarks(prev.marks);
                      setPrev(null);
                      setMsg({ text: "Back to your last screenshot, with its marks." });
                    }}
                  >
                    Go back to the last one
                  </button>
                )}
              </p>
            )}
            <p className="text-xs text-muted-foreground">Paste another screenshot with Ctrl + V at any time. It&apos;s saved at its full size, so small text stays sharp.</p>
          </>
        }
      />
    </Card>
  );
}
