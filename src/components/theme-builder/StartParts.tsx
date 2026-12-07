"use client";

import { Upload } from "lucide-react";
import { useId, useState, type DragEvent, type ReactNode } from "react";
import { MAX_FILE_BYTES } from "@/lib/ui-theme/builder";
import { cn } from "@/lib/utils";

/** A box to drop a file on, or to click. The file is read in the browser and never uploaded. */
export function DropZone({ title, text, accept, label, onFile, compact = false }: { title: string; text: string; accept: string; label: string; onFile: (f: File) => void; compact?: boolean }) {
  const id = useId();
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) onFile(f);
  };
  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-6 text-center transition-colors focus-within:ring-2 focus-within:ring-ring",
        compact ? "min-h-[120px] py-5" : "min-h-[200px] py-8",
        over ? "border-primary bg-primary/10" : "border-border bg-surface hover:border-primary/50",
      )}
    >
      <span className="mb-1 grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
        <Upload className="size-5" aria-hidden="true" />
      </span>
      <b className="text-[15px] font-semibold">{title}</b>
      <span className="max-w-md text-[13.5px] text-muted-foreground">{text}</span>
      <span className="mt-1 text-[13px] text-muted-foreground">
        or <u>choose a file</u>
      </span>
      <input
        id={id}
        type="file"
        hidden
        accept={accept}
        aria-label={label}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </label>
  );
}

export const linkBtn = "text-[13px] text-primary underline underline-offset-2";

export function Facts({ items }: { items: ReactNode[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((x, i) => (
        <span key={i} className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[13px]">
          {x}
        </span>
      ))}
    </div>
  );
}

export async function readText(file: File): Promise<string | { error: string }> {
  if (file.size > MAX_FILE_BYTES) return { error: "That file is too big to be a theme file." };
  return file.text();
}
