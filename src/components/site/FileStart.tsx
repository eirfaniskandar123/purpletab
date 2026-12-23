"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { setHandoff } from "@/lib/store/handoff";
import { cn, formatBytes } from "@/lib/utils";
import { describeFiles, openWith, sectionNameOf } from "@/tools/open-with";
import type { SectionId } from "@/tools/sections";

const FIRST = 9;

const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
const isFolder = (i: DataTransferItem) => !!i.webkitGetAsEntry?.()?.isDirectory;

/**
 * Files dropped anywhere on the page, or pasted into it. `onFiles` gets the files, and an empty list with a reason when
 * they can't be used. `onHold` gets their types once, when they come over the page. Returns true while files are held there.
 */
export function useFileDrop(onFiles: (files: File[], error: string) => void, onHold?: (types: string[]) => void): boolean {
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(onFiles);
  const hold = useRef(onHold);
  const held = useRef(false);
  const [over, setOver] = useState(false);
  useEffect(() => {
    latest.current = onFiles;
    hold.current = onHold;
  });

  useEffect(() => {
    const take = (list: File[]) => {
      if (list.length) latest.current(list, "");
    };
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault(); // without this, the browser would open the file and leave the page
      setOver(true);
      if (!held.current) hold.current?.(Array.from(e.dataTransfer!.items).filter((i) => i.kind === "file").map((i) => i.type));
      held.current = true;
      // Browsers disagree about when a drag has left the page, but they all stop sending this event.
      clearTimeout(idle.current);
      idle.current = setTimeout(() => {
        held.current = false;
        setOver(false);
      }, 500);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      clearTimeout(idle.current);
      held.current = false;
      setOver(false);
      if (Array.from(e.dataTransfer!.items).some(isFolder)) {
        return latest.current([], "Folders can't be opened here. Open the folder and drop the files inside it.");
      }
      take(Array.from(e.dataTransfer!.files));
    };
    const onPaste = (e: ClipboardEvent) => {
      // Text pasted into a search or filter box stays text.
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("input, textarea") && e.clipboardData?.types.includes("text/plain")) return;
      take(Array.from(e.clipboardData?.files ?? []));
    };
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    window.addEventListener("paste", onPaste);
    return () => {
      clearTimeout(idle.current);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("paste", onPaste);
    };
  }, []);
  return over;
}

/** The sign over the whole page while files are held over it. With a text of its own, the page behind stays clear. */
export function DropVeil({ over, text }: { over: boolean; text?: string }) {
  // On body: the page's entrance animation would otherwise pin "fixed" to the page.
  return (
    over &&
    createPortal(
      <div aria-hidden="true" data-drop-here className={cn("pointer-events-none fixed inset-0 z-[80] grid p-4", text ? "place-items-start justify-center pt-[34svh]" : "place-items-center bg-background/80")}>
        <div className="absolute inset-3 rounded-2xl border-2 border-dashed border-foreground" />
        <p className="flex items-center gap-3 rounded-xl border border-border bg-card px-5 py-4 text-lg font-semibold shadow-xl">
          <Upload className="size-5" /> {text ?? "Drop to see what you can do with it"}
        </p>
      </div>,
      document.body,
    )
  );
}

/** Asks what to do with the files, and lists every tool that takes them. Open while there are files. */
export function FileDialog({ files, section, onClose, onReturn }: { files: File[]; section?: SectionId; onClose: () => void; onReturn: () => void }) {
  return (
    <Dialog.Root open={files.length > 0} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-[70] bg-black/60" />
        {files.length > 0 && <Panel files={files} section={section} onReturn={onReturn} />}
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * Drop files anywhere on the page, choose them or paste them, then pick what to do with them.
 * The tool opens with the files already in it. On a section's page, that section's tools come first.
 */
export function FileStart({ section, title, note, className }: { section?: SectionId; title: string; note: string; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const over = useFileDrop((list, why) => {
    setError(why);
    setFiles(list);
  });

  return (
    <div className={cn("rounded-2xl border bg-card px-5 py-8 text-center transition-colors", over ? "border-foreground" : "border-border", className)}>
      <input
        ref={input}
        type="file"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          setError("");
          setFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <Upload className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
      <p className="mt-2 text-lg font-semibold">{title}</p>
      <Button className="mt-3 px-5 text-base" onClick={() => input.current?.click()}>
        Choose files
      </Button>
      <p className="mt-3 text-[13px] text-muted-foreground">
        {note} <span className="pointer-coarse:hidden">You can drop anywhere on this page.</span>
      </p>
      {error && (
        <p role="alert" className="mx-auto mt-3 max-w-md text-sm text-destructive">
          {error}
        </p>
      )}
      <DropVeil over={over} />
      <FileDialog files={files} section={section} onClose={() => setFiles([])} onReturn={() => input.current?.parentElement?.querySelector("button")?.focus()} />
    </div>
  );
}

function Panel({ files, section, onReturn }: { files: File[]; section?: SectionId; onReturn: () => void }) {
  const router = useRouter();
  const list = useRef<HTMLUListElement>(null);
  const [all, setAll] = useState(false);
  const { tools, tooBig, oneOnly } = useMemo(() => openWith(files, section), [files, section]);
  const shown = all ? tools : tools.slice(0, FIRST);
  const one = files.length === 1;
  const size = files.reduce((a, f) => a + f.size, 0);

  // The tool's page is ready by the time it's picked, so the files are never left waiting.
  useEffect(() => {
    for (const t of tools.slice(0, FIRST)) router.prefetch(`/${t.slug}`);
  }, [tools, router]);

  return (
    <Dialog.Content
      onOpenAutoFocus={(e) => {
        e.preventDefault();
        list.current?.querySelector("button")?.focus();
      }}
      onCloseAutoFocus={(e) => {
        e.preventDefault();
        onReturn();
      }}
      className="fixed inset-x-4 top-[8vh] z-[70] mx-auto flex max-h-[84vh] max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl outline-none motion-safe:animate-[pop-in_.18s_cubic-bezier(.2,.8,.2,1)]"
    >
      <div className="flex items-center gap-3 border-b border-border px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <Dialog.Title className="truncate font-semibold">{one ? files[0].name : `${files.length} files`}</Dialog.Title>
          <Dialog.Description className="text-[13px] text-muted-foreground">
            {describeFiles(files)} · {formatBytes(size)} · stays on your device
          </Dialog.Description>
        </div>
        <Dialog.Close asChild>
          <Button variant="ghost" size="icon" aria-label="Close" className="-mr-2 size-9">
            <X />
          </Button>
        </Dialog.Close>
      </div>
      <div className="overflow-y-auto p-5">
        {tools.length > 0 ? (
          <>
            <h2 className="mb-3 text-lg font-semibold">What do you want to do with {one ? "it" : "them"}?</h2>
            <ul ref={list} className="grid gap-2 sm:grid-cols-3">
              {shown.map((t) => (
                <li key={t.slug}>
                  <button
                    type="button"
                    onClick={() => {
                      setHandoff(files);
                      router.push(`/${t.slug}`);
                    }}
                    className="flex size-full items-center gap-3 min-h-11 rounded-xl border border-border px-3 py-2.5 text-left transition-colors hover:border-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <t.icon className="size-5 shrink-0" aria-hidden="true" />
                    <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3 sm:block">
                      <b className="block text-[14.5px] leading-snug font-medium">{t.name}</b>
                      <span className="text-xs text-muted-foreground">{sectionNameOf(t)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {tools.length > shown.length && (
              <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll(true)}>
                Show all {tools.length} tools
              </Button>
            )}
          </>
        ) : (
          <p className="text-sm">{one ? "This file is" : "Together, these files are"} too big to open in a browser tab.</p>
        )}
        {tools.length > 0 && (oneOnly || tooBig) && (
          <div className="mt-3 flex flex-col gap-1 text-[13px] text-muted-foreground">
            {oneOnly && <p>Some tools take one file at a time. Drop a single file to see them.</p>}
            {tooBig && <p>Some tools aren&apos;t listed because {one ? "this file is" : "these files are"} too big for them.</p>}
          </div>
        )}
      </div>
    </Dialog.Content>
  );
}
