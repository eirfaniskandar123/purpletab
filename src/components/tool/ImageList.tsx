"use client";

import { ArrowLeft, ArrowRight, LoaderCircle, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { fileType, inspect, isHeic } from "@/lib/image/decode";
import { clearHandoff, readHandoff } from "@/lib/store/handoff";
import { Dropzone } from "./Dropzone";
import { checkImages } from "./file-check";

const MAX_BYTES = 50 * 1024 * 1024;

export interface ListItem {
  id: string;
  file: File;
  /** A preview URL (a small JPG for HEIC photos). */
  url: string;
  width?: number;
  height?: number;
}

/** Several images in an order the person can change. Takes files handed over from another tool too. */
export function useImageList(accept: string[], max: number) {
  const [items, setItems] = useState<ListItem[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const count = useRef(0);
  const took = useRef(false);

  useEffect(() => {
    count.current = items.length;
  }, [items.length]);

  const add = useCallback(
    async (files: File[]) => {
      const bad: string[] = [];
      const sized: File[] = [];
      for (const f of files) {
        if (accept.includes(fileType(f)) && f.size > MAX_BYTES) bad.push(`${f.name}: bigger than 50 MB`);
        else sized.push(f);
      }
      const { ok, skipped, notes } = await checkImages(sized, accept);
      bad.push(...skipped, ...notes);
      const room = Math.max(0, max - count.current);
      if (ok.length > room) bad.push(`Up to ${max} images, so ${ok.length - room} were left out`);
      const next = ok.slice(0, room).map((file) => ({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        url: isHeic(file) ? "" : URL.createObjectURL(file),
      }));
      count.current += next.length;
      setRejected(bad);
      setItems((prev) => [...prev, ...next]);
      for (const it of next)
        inspect(it.file)
          .then(({ preview, ...d }) => setItems((all) => all.map((x) => (x.id === it.id ? { ...x, ...d, url: preview ?? x.url } : x))))
          .catch(() => {
            setRejected((r) => [...r, `${it.file.name}: couldn't read this image`]);
            setItems((all) => all.filter((x) => x.id !== it.id));
          });
    },
    [accept, max],
  );

  useEffect(() => {
    if (took.current) return;
    took.current = true;
    const handed = readHandoff();
    if (handed.length) {
      clearHandoff();
      add(handed);
    }
  }, [add]);

  const move = (i: number, d: -1 | 1) =>
    setItems((all) => {
      const j = i + d;
      if (j < 0 || j >= all.length) return all;
      const next = all.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const remove = (id: string) =>
    setItems((all) => {
      const it = all.find((x) => x.id === id);
      if (it?.url) URL.revokeObjectURL(it.url);
      return all.filter((x) => x.id !== id);
    });

  const clear = () => {
    items.forEach((it) => it.url && URL.revokeObjectURL(it.url));
    setItems([]);
    setRejected([]);
  };

  const ready = items.length > 0 && items.every((i) => i.width);
  return { items, rejected, add, move, remove, clear, ready };
}

/** A row of numbered thumbnails with move and remove buttons, plus a small drop area to add more. */
export function ImageStrip({
  list,
  accept,
  max,
  disabled,
}: {
  list: ReturnType<typeof useImageList>;
  accept: string[];
  max: number;
  disabled?: boolean;
}) {
  const { items, move, remove, add } = list;
  return (
    <div className="flex flex-col gap-3">
      <ol aria-label="Images in order" className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2.5">
        {items.map((it, i) => (
          <li key={it.id} className="overflow-hidden rounded-xl border border-border bg-background">
            <div className="relative grid aspect-square place-items-center overflow-hidden bg-checker">
              {it.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.url} alt="" className="absolute inset-0 size-full object-cover" />
              ) : (
                <LoaderCircle aria-label="Opening photo" className="size-5 animate-spin text-muted-foreground" />
              )}
              <span className="absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-primary font-mono text-[11px] font-semibold text-primary-foreground">{i + 1}</span>
              <button
                type="button"
                onClick={() => remove(it.id)}
                disabled={disabled}
                aria-label={`Remove ${it.file.name}`}
                className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-lg bg-zinc-900/85 text-zinc-300 transition hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="flex items-center justify-between px-1 py-1">
              <button
                type="button"
                aria-label={`Move ${it.file.name} earlier`}
                disabled={i === 0 || disabled}
                onClick={() => move(i, -1)}
                className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
              >
                <ArrowLeft className="size-4" />
              </button>
              <span className="min-w-0 truncate text-[11px] text-muted-foreground" title={it.file.name}>
                {it.file.name}
              </span>
              <button
                type="button"
                aria-label={`Move ${it.file.name} later`}
                disabled={i === items.length - 1 || disabled}
                onClick={() => move(i, 1)}
                className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
              >
                <ArrowRight className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ol>
      {items.length < max && <Dropzone accept={accept} onFiles={add} compact />}
    </div>
  );
}

export function Rejected({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="flex flex-col gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
      {items.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  );
}
