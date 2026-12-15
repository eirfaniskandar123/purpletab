"use client";

import { ArrowRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ToolTile } from "@/components/site/ToolTile";
import { Button } from "@/components/ui/button";
import { fileType } from "@/lib/image/decode";
import { clearHandoff, readHandoff, setHandoff } from "@/lib/store/handoff";
import { formatBytes } from "@/lib/utils";
import { getTool } from "@/tools/registry";
import { Dropzone } from "./Dropzone";
import { checkImage, refusedText } from "./file-check";

const MAX_BYTES = 50 * 1024 * 1024;

/** One image at a time: checks the type and size, and takes over a file handed from another tool. */
export function useSingleImage(accept: string[]) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const took = useRef(false);

  const latest = useRef(0);
  const onFiles = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      // Only the newest drop counts, if a second one arrives while the first is being checked.
      const run = ++latest.current;
      if (accept.includes(fileType(f)) && f.size > MAX_BYTES) return setError(`${f.name} is ${formatBytes(f.size)}. The limit is 50 MB.`);
      const v = await checkImage(f, accept);
      if (run !== latest.current) return;
      if (!v.ok) return setError(refusedText(v, accept));
      setError("");
      setFile(v.file);
    },
    [accept],
  );

  useEffect(() => {
    if (took.current) return;
    took.current = true;
    const handed = readHandoff();
    if (handed.length) {
      clearHandoff();
      onFiles(handed);
    }
  }, [onFiles]);

  const reset = useCallback(() => {
    setFile(null);
    setError("");
  }, []);

  return { file, error, setError, onFiles, reset };
}

export function ImageIntake({ accept, onFiles, error, title = "Drop an image here" }: { accept: string[]; onFiles: (f: File[]) => void; error?: string; title?: string }) {
  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          {error}
        </p>
      )}
      <Dropzone accept={accept} onFiles={onFiles} multiple={false} title={title} />
      <p className="text-center text-sm text-muted-foreground">
        Need something else?{" "}
        <Link href="/" className="font-medium text-primary hover:underline">
          See all tools
        </Link>
      </p>
    </div>
  );
}

/** The bar above a one-image editor: file name, details and a way to start again. */
export function FileBar({ file, detail, onReset }: { file: File; detail?: string; onReset: () => void }) {
  return (
    <div className="motion-enter flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{file.name}</span>
        <span className="text-xs text-muted-foreground">{detail ?? formatBytes(file.size)}</span>
      </span>
      <Button variant="ghost" onClick={onReset}>
        <RotateCcw /> Another image
      </Button>
    </div>
  );
}

/** "Continue with" buttons that send a finished image into another tool. */
export function ContinueWith({ slugs, make }: { slugs: string[]; make: () => Promise<File> }) {
  const router = useRouter();
  const tools = slugs.map(getTool).filter((t) => !!t);
  if (!tools.length) return null;
  return (
    <section aria-labelledby="continue-heading" className="flex flex-col gap-3">
      <h2 id="continue-heading" className="text-lg font-semibold">
        Continue with this image
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {tools.map((t) => (
          <button
            key={t!.slug}
            type="button"
            onClick={async () => {
              setHandoff([await make()]);
              router.push(`/${t!.slug}`);
            }}
            className="motion-lift group flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-left"
          >
            <ToolTile icon={t!.icon} />
            <span className="font-semibold">{t!.name}</span>
            <ArrowRight aria-hidden="true" className="ml-auto size-4 text-muted-foreground transition-transform duration-200 ease-smooth group-hover:translate-x-1 group-hover:text-primary" />
          </button>
        ))}
      </div>
    </section>
  );
}

/** Same format as the input where the browser can write it, otherwise PNG. */
export function outputFormat(file: File): { mime: string; ext: string } {
  const t = fileType(file);
  if (t === "image/jpeg" || t === "image/heic") return { mime: "image/jpeg", ext: "jpg" };
  if (t === "image/webp") return { mime: "image/webp", ext: "webp" };
  return { mime: "image/png", ext: "png" };
}

export function baseName(file: File) {
  return file.name.replace(/\.[^./\\]+$/, "") || "image";
}
