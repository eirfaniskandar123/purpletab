"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dropzone } from "@/components/tool/Dropzone";
import { ToolTile } from "@/components/site/ToolTile";
import { Hairline } from "@/components/home/Hairline";
import { Button } from "@/components/ui/button";
import { fileType } from "@/lib/image/decode";
import { stagger } from "@/lib/motion";
import { setHandoff } from "@/lib/store/handoff";
import { formatBytes } from "@/lib/utils";
import { HEIC, LIVE_TOOLS, toolHref } from "@/tools/registry";

const ANY_IMAGE = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp", "image/avif", ...HEIC, "image/svg+xml"];
/** Custom tools that take many files; the other custom tools with `accept` take one image. */
const MULTI = new Set(["image-to-pdf"]);

/** Drop images first, then pick what to do with them. Sits in the wall on the home page, so it is a small card. */
export function HomeDrop() {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);

  if (!files.length) {
    return <Dropzone card art={<Hairline name="drop" size={64} />} accept={ANY_IMAGE} onFiles={setFiles} title="Drop an image" />;
  }

  const types = new Set(files.map(fileType));
  const fits = LIVE_TOOLS.filter(
    (t) => t.accept && (t.kind === "image" || MULTI.has(t.slug) || files.length === 1) && [...types].every((ty) => t.accept!.includes(ty)),
  ).sort((a, b) => Number(b.slug === "heic-to-jpg") - Number(a.slug === "heic-to-jpg"));
  const size = files.reduce((a, f) => a + f.size, 0);

  return (
    <div data-choosing className="fade-in flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">What do you want to do?</p>
          <p className="text-sm text-muted-foreground">
            {files.length} {files.length === 1 ? "image" : "images"} · {formatBytes(size)}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setFiles([])}>
          <ArrowLeft /> Different files
        </Button>
      </div>
      <ul className="grid gap-2">
        {fits.map((t, i) => (
          <li key={t.slug} className="motion-enter" style={stagger(i)}>
            <button
              type="button"
              onClick={() => {
                setHandoff(files);
                router.push(toolHref(t));
              }}
              className="group flex w-full items-center gap-3 rounded-xl border border-border bg-background p-3 text-left transition-[border-color,background-color,transform] duration-200 ease-smooth hover:border-primary hover:bg-muted active:scale-[0.98]"
            >
              <ToolTile icon={t.icon} size="sm" />
              <span className="text-sm font-semibold">{t.name}</span>
              <ArrowRight aria-hidden="true" className="ml-auto size-4 text-muted-foreground transition-transform duration-200 ease-smooth group-hover:translate-x-1 group-hover:text-primary" />
            </button>
          </li>
        ))}
      </ul>
      {!fits.length && <p className="text-sm text-muted-foreground">No single tool takes all of these file types. Try fewer files.</p>}
    </div>
  );
}
