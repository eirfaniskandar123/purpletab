"use client";

import Link from "next/link";
import { type CSSProperties, memo, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { GROUPS } from "../image-tools";
import { useOwnPhoto } from "../use-own-photo";
import { Art } from "./Art";
import { hues } from "./Folders";
import { Top } from "./Top";

const FILES = GROUPS.flatMap((g, hue) => g.tools.map((t) => ({ ...t, hue })));
const WIDE = "(min-width: 1000px) and (hover: hover)";

/** One file. Only the files that change are drawn again, so going through them stays quick. */
const File = memo(function File({ t, i, open, after, drawn, sample }: { t: (typeof FILES)[number]; i: number; open: boolean; after: boolean; drawn: boolean; sample: boolean }) {
  return (
    <li data-i={i} className={cn(open && "is-open", after && "is-after")} style={{ "--i": i, ...hues(t.hue) } as CSSProperties}>
      <Link href={t.href} prefetch={false} aria-label={t.name}>
        <b className="fi-label">{t.name}</b>
        <span className="fi-file">
          <span className="fi-show">
            {drawn && (
              <>
                <Art tool={t} sample={sample} />
                <span>
                  <strong>{t.name}</strong>
                  <span>{t.short}</span>
                  <u>Open</u>
                </span>
              </>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
});
const fileAt = (e: React.SyntheticEvent) => Number((e.target as Element).closest<HTMLElement>("li")?.dataset.i ?? -1);

/** Design 3: a drawer with a file for each tool. The files in front of the one you want slide down, and its picture shows. */
export function Drawer() {
  const own = useOwnPhoto();
  const [open, setOpen] = useState(-1);
  /** The file that closes keeps its picture until it is covered. */
  const [last, setLast] = useState(-1);
  const list = useRef<HTMLUListElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cover = useRef<ReturnType<typeof setTimeout>>(undefined);
  const at = useRef(-1);
  /** Where the mouse was when it last moved on. */
  const hand = useRef({ x: -9, y: -9 });
  const show = (i: number, wait = 0) => {
    clearTimeout(timer.current);
    const go = () => {
      if (at.current === i) return;
      setLast(at.current);
      clearTimeout(cover.current);
      cover.current = setTimeout(() => setLast(-1), 340);
      at.current = i;
      setOpen(i);
    };
    if (wait) timer.current = setTimeout(go, wait);
    else go();
  };

  // Without a mouse, scrolling goes through the files.
  useEffect(() => {
    let frame = 0;
    const wide = matchMedia(WIDE);
    const pick = () => {
      frame = 0;
      if (wide.matches) return;
      const box = list.current!.getBoundingClientRect();
      const from = Math.min(innerHeight * 0.5, box.top + scrollY);
      const to = innerHeight * 0.72 - box.height;
      show(Math.max(0, Math.min(FILES.length - 1, Math.floor(((from - box.top) / (from - to)) * FILES.length))));
    };
    const ask = () => {
      frame ||= requestAnimationFrame(pick);
    };
    const change = () => (wide.matches ? show(-1) : ask());
    ask();
    addEventListener("scroll", ask, { passive: true });
    wide.addEventListener("change", change);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer.current);
      clearTimeout(cover.current);
      removeEventListener("scroll", ask);
      wide.removeEventListener("change", change);
    };
  }, []);

  const mouse = (e: React.PointerEvent) => e.pointerType === "mouse" && matchMedia(WIDE).matches;
  return (
    <Top own={own}>
      <div className="fi-drawer" onPointerLeave={(e) => mouse(e) && show(-1, 180)}>
        <ul
          ref={list}
          onClick={(e) => {
            const i = fileAt(e);
            if (i >= 0) own.bring(FILES[i].slug);
          }}
          onPointerMove={(e) => {
            // Only a mouse that slows down on a file opens it. Opening moves the files below, and it may still be on its way to one of those.
            const i = fileAt(e);
            if (i < 0 || !mouse(e) || Math.hypot(e.clientX - hand.current.x, e.clientY - hand.current.y) < 5) return;
            hand.current = { x: e.clientX, y: e.clientY };
            show(i, 60);
          }}
          onFocus={(e) => e.target.matches(":focus-visible") && show(fileAt(e))}
        >
          {FILES.map((t, i) => (
            <File key={t.slug} t={t} i={i} open={open === i} after={open >= 0 && i > open} drawn={open === i || last === i} sample={own.sample(t.slug)} />
          ))}
        </ul>
        <div className={cn("fi-face", open >= 0 && "is-after")} aria-hidden="true">
          <i />
        </div>
      </div>
    </Top>
  );
}
