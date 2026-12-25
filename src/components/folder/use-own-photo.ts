"use client";

import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { useFileDrop } from "@/components/site/FileStart";
import { setHandoff } from "@/lib/store/handoff";
import { kindOf, openWith } from "@/tools/open-with";
import { S, TOOLS } from "./image-tools";
import { type OwnPhoto, readPhoto } from "./own-photo";

/** The photo someone chose, dropped or pasted on the Image tools page, and the tools that can open it. */
export function useOwnPhoto() {
  const [files, setFiles] = useState<File[]>([]);
  const [photo, setPhoto] = useState<OwnPhoto | null>(null);
  /** Files that are asked about in the dialog instead. */
  const [asking, setAsking] = useState<File[]>([]);
  const [error, setError] = useState("");
  /** Counts the choices, so a slow photo never takes the place of a newer one. */
  const turn = useRef(0);

  const fits = useMemo(() => {
    if (!files.length) return null;
    const { tools } = openWith(files, S.id);
    return { slugs: new Set(tools.map((t) => t.slug)), count: tools.length };
  }, [files]);

  const clear = () => {
    turn.current++;
    setFiles([]);
    setPhoto(null);
  };
  const take = (list: File[], why: string) => {
    setError(why);
    if (!list.length) return;
    clear();
    const here = openWith(list, S.id).tools.some((t) => TOOLS.some((x) => x.slug === t.slug));
    // Other kinds of files, and pictures no image tool can open, get the list of tools that can.
    if (!here || !list.every((f) => kindOf(f) === "image")) return setAsking(list);
    const mine = turn.current;
    setFiles(list);
    readPhoto(list[0]).then(
      (p) => (mine === turn.current ? setPhoto(p) : URL.revokeObjectURL(p.url)),
      () => {
        if (mine !== turn.current) return;
        clear();
        setError("This browser can't show that picture. Try a JPG or PNG.");
      },
    );
  };
  const over = useFileDrop(take);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.url)), [photo]);

  return {
    files,
    photo,
    fits,
    error,
    over,
    asking,
    setAsking,
    take,
    clear,
    what: files.length === 1 ? "photo" : `${files.length} photos`,
    /** The photo for everything drawn inside. Without one, it is the balloon. */
    vars: photo ? ({ "--fp-pic": `url("${photo.url}")`, "--fp-cut": `url("${photo.url}")`, "--fp-dots": `url("${photo.dots}")`, ...(!photo.clear && { "--fp-mask": "var(--fp-oval)" }) } as CSSProperties) : undefined,
    /** A tool that can't open the photo keeps the balloon, and opens empty. */
    sample: (slug: string) => !!fits && !fits.slugs.has(slug),
    /** For the click on a tool: the photo goes along. */
    bring: (slug: string) => {
      if (fits?.slugs.has(slug)) setHandoff(files);
    },
  };
}
export type Own = ReturnType<typeof useOwnPhoto>;
