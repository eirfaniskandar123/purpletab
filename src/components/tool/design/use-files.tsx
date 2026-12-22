"use client";

import { type ReactNode, useCallback, useEffect, useRef } from "react";

/**
 * Files for a tool that already shows something: a button opens the picker, and files can be dropped anywhere on the
 * page or pasted. `onFiles` also gets the element they were dropped on (the page itself for a paste), or null from the picker. Put `input` somewhere in the tool. Turn it off
 * with `on` while a Dropzone is showing, because that takes files by itself.
 */
export function useFiles({ accept, multiple = false, on = true, onFiles }: { accept: string; multiple?: boolean; on?: boolean; onFiles: (files: File[], on: Element | null) => void }): { open: () => void; input: ReactNode } {
  const input = useRef<HTMLInputElement>(null);
  const keep = useRef(onFiles);
  useEffect(() => {
    keep.current = onFiles;
  });

  useEffect(() => {
    if (!on) return;
    const isFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const over = (e: DragEvent) => {
      // Without this, the browser would open the file and leave the page.
      if (isFiles(e)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (!isFiles(e)) return;
      e.preventDefault();
      const files = Array.from(e.dataTransfer!.files);
      if (files.length) keep.current(files, e.target instanceof Element ? e.target : null);
    };
    const paste = (e: ClipboardEvent) => {
      // Text pasted into a field stays text.
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("input, textarea, [contenteditable=true]") && e.clipboardData?.types.includes("text/plain")) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) keep.current(files, document.body);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, [on]);

  const open = useCallback(() => input.current?.click(), []);
  return {
    open,
    input: (
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files, null);
        }}
      />
    ),
  };
}
