"use client";

import { CloudUpload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAMES: Record<string, string> = {
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WebP",
  "image/gif": "GIF",
  "image/bmp": "BMP",
  "image/avif": "AVIF",
  "image/svg+xml": "SVG",
  "image/heic": "HEIC",
  "image/heif": "HEIF",
  "application/pdf": "PDF",
};

/** The short name people know a type by, like JPG for image/jpeg. */
export const typeName = (t: string) => NAMES[t] ?? t;

/** "JPG, PNG" for MIME types; extensions like ".csv" show as "CSV". */
export function acceptLabel(accept: string[]) {
  return [...new Set(accept.map((a) => NAMES[a] ?? (a.startsWith(".") ? a.slice(1).toUpperCase() : a)))].join(", ");
}

/** File picker with drag and drop and paste (Ctrl/Cmd + V). */
export function Dropzone({
  accept,
  onFiles,
  compact,
  card,
  art,
  multiple = true,
  title = "Drop images here",
  noun = ["an image", "images"],
  hint,
}: {
  accept: string[];
  onFiles: (files: File[]) => void;
  compact?: boolean;
  /** The small bordered card used on the home page (styles come from home.css). Pass a drawing as `art`. */
  card?: boolean;
  art?: React.ReactNode;
  multiple?: boolean;
  title?: string;
  /** What the button picks: one, then many. */
  noun?: [string, string];
  /** Replaces the line of accepted types and size limits. */
  hint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      // Text pasted into a field stays text. Spreadsheets also put a picture of the cells on the clipboard.
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.isContentEditable) && e.clipboardData?.types.includes("text/plain")) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) onFiles(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [onFiles]);

  const pick = (
    <input
      ref={input}
      type="file"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      multiple={multiple}
      accept={[...accept, ...(accept.includes("image/svg+xml") ? [".svg"] : []), ...(accept.includes("image/heic") ? [".heic", ".heif"] : []), ...(accept.includes("application/pdf") ? [".pdf"] : [])].join(",")}
      onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        if (files.length) onFiles(files);
        e.target.value = "";
      }}
    />
  );

  if (card) {
    return (
      <div
        data-over={over}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const files = Array.from(e.dataTransfer.files);
          if (files.length) onFiles(files);
        }}
        className="dz dropzone"
      >
        {pick}
        {art && <span className="dropart">{art}</span>}
        <b>{title}</b>
        <small>{hint ?? (multiple ? "Up to 50 files, 50 MB each. You can also paste." : "One file, up to 50 MB. You can also paste.")}</small>
        <button type="button" className="mb" onClick={() => input.current?.click()}>
          Choose {multiple ? noun[1] : noun[0]}
        </button>
      </div>
    );
  }

  return (
    <div
      data-over={over}
      // The frame around a tool (ToolPage) looks different until there is a file.
      data-start={compact ? undefined : ""}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) onFiles(files);
      }}
      className={cn(
        "dropzone flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed text-center transition-[border-color,background-color,transform] duration-300 ease-smooth",
        over ? "scale-[1.01] border-primary bg-accent" : "border-[color-mix(in_srgb,var(--primary)_35%,var(--border))] bg-surface",
        compact ? "flex-row flex-wrap p-4 text-sm" : "min-h-72 p-10",
      )}
    >
      {pick}
      {compact ? (
        <>
          <CloudUpload aria-hidden="true" className="size-5 text-muted-foreground" />
          <span className="dz-more text-muted-foreground">Drop more files, paste with Ctrl + V, or</span>
          <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
            Browse
          </Button>
        </>
      ) : (
        <>
          <span className="drop-icon grid size-16 place-items-center rounded-full bg-accent text-accent-foreground shadow-[0_0_32px_var(--glow)]">
            <CloudUpload aria-hidden="true" className="size-7" />
          </span>
          <p className="dz-title text-lg font-semibold">{title}</p>
          <p className="dz-hint text-sm text-muted-foreground">
            {hint ?? (
              <>
                {acceptLabel(accept)} · {multiple ? "up to 50 files, 50 MB each" : "one file, up to 50 MB"}
                <span className="dz-paste"> · or paste with Ctrl + V</span>
              </>
            )}
          </p>
          <Button className="mt-2" onClick={() => input.current?.click()}>
            Choose {multiple ? noun[1] : noun[0]}
          </Button>
        </>
      )}
    </div>
  );
}
