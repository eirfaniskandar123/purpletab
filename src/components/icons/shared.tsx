"use client";

import { useEffect, useMemo, useState } from "react";
import { readIconFile, type Icon, type IconFile } from "@/lib/icons/library";
import { ICON_LIBRARY } from "@/lib/icons/meta";
import { readPhosphor, type PhosphorNames, type PhosphorWeightFile } from "@/lib/icons/phosphor";
import { PHOSPHOR_LIBRARY, type PhosphorWeight } from "@/lib/icons/phosphor-meta";

let cache: Promise<Icon[]> | null = null;

/**
 * The Lucide icon data, loaded once per visit (about 150 KB gzipped). Only the icon maker draws
 * from it for now, so nothing loads until `enabled`.
 */
export function useIcons(enabled = true): { icons: Icon[] | null; error: string | null } {
  const [icons, setIcons] = useState<Icon[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    cache ??= fetch(ICON_LIBRARY.file)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<IconFile>;
      })
      .then(readIconFile);
    cache.then(
      (list) => live && setIcons(list),
      () => {
        cache = null;
        if (live) setError("The icons didn't load. Check your connection and reload the page.");
      },
    );
    return () => {
      live = false;
    };
  }, [enabled]);
  return { icons, error };
}

const getJson = <T,>(url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<T>;
  });
let phosphorNames: Promise<PhosphorNames> | null = null;
const phosphorWeights = new Map<PhosphorWeight, Promise<Icon[]>>();
/** One Phosphor weight, loaded once per visit (the names and then that weight's drawings). */
function loadPhosphor(w: PhosphorWeight): Promise<Icon[]> {
  let p = phosphorWeights.get(w);
  if (!p) {
    phosphorNames ??= getJson<PhosphorNames>(PHOSPHOR_LIBRARY.file);
    p = Promise.all([phosphorNames, getJson<PhosphorWeightFile>(PHOSPHOR_LIBRARY.weightFile(w))]).then(([names, file]) => readPhosphor(names, file));
    p.catch(() => {
      // Try again next time.
      phosphorNames = null;
      phosphorWeights.delete(w);
    });
    phosphorWeights.set(w, p);
  }
  return p;
}

/**
 * The Phosphor icons of the weights asked for (each weight is its own list, about 150 to 216 KB
 * gzipped). Nothing loads for an empty list, so Lucide visitors never download Phosphor.
 */
export function usePhosphorIcons(weights: PhosphorWeight[]): { icons: Icon[]; loading: boolean; error: string | null } {
  const [loaded, setLoaded] = useState<Partial<Record<PhosphorWeight, Icon[]>>>({});
  const [error, setError] = useState<string | null>(null);
  const key = weights.join(",");
  useEffect(() => {
    let live = true;
    for (const w of key ? (key.split(",") as PhosphorWeight[]) : []) {
      loadPhosphor(w).then(
        (list) => live && setLoaded((l) => (l[w] ? l : { ...l, [w]: list })),
        () => live && setError("The Phosphor icons didn't load. Check your connection and try again."),
      );
    }
    return () => {
      live = false;
    };
  }, [key]);
  const icons = useMemo(() => weights.flatMap((w) => loaded[w] ?? []), // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, loaded]);
  return { icons, loading: weights.some((w) => !loaded[w]) && !error, error };
}

/**
 * One icon. `inner` comes from the icon data, which the build checks holds only plain shapes
 * (icons.test.ts), so it's safe to put into the page.
 */
export function IconSvg({ icon, size = 24, stroke = 2, className }: { icon: Icon; size?: number | string; stroke?: number; className?: string }) {
  // Phosphor: filled shapes on a 256 grid, no stroke.
  if (icon.fill) return <svg className={className} width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon.inner }} />;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icon.inner }}
    />
  );
}

/** A saved choice that survives reloads, when the browser allows it. */
export function useStored<T extends object>(key: string, initial: T, clean: (raw: Partial<T>) => T): [T, (patch: Partial<T>) => void] {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue(clean({ ...initial, ...(JSON.parse(raw) as Partial<T>) }));
    } catch {
      /* storage blocked or damaged: start fresh */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const update = (patch: Partial<T>) =>
    setValue((v) => {
      const next = clean({ ...v, ...patch });
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* the choice lasts for this visit */
      }
      return next;
    });
  return [value, update];
}
