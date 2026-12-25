"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DropVeil, FileDialog, useFileDrop } from "@/components/site/FileStart";
import { Ground } from "./Ground";
import { GROUPS, type ImageTool, S, TOOLS } from "./image-tools";
import { PixelArt } from "./PixelArt";

/** Side by side, and pointed at with a mouse. Otherwise the picture stays at the top, and scrolling picks the name. */
const WIDE = "(min-width: 1000px) and (hover: hover)";

/**
 * The title, the tools as plain names, and one photo in a folder that turns into what the tool does. Files that are dropped
 * or pasted get the list of tools that open them.
 */
export function ImageNames() {
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const over = useFileDrop((dropped, why) => {
    setError(why);
    setFiles(dropped);
  });
  const [on, setOn] = useState<ImageTool | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const block = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    let frame = 0;
    const rows = [...list.current!.querySelectorAll<HTMLElement>("a")];
    const wide = matchMedia(WIDE);
    const pick = () => {
      frame = 0;
      if (wide.matches) return;
      const line = stage.current!.getBoundingClientRect().bottom + 78;
      let at = 0;
      for (let i = 0; i < rows.length && rows[i].getBoundingClientRect().top < line; i++) at = i;
      setOn(TOOLS.find((t) => t.slug === rows[at].dataset.slug)!);
    };
    const ask = () => {
      frame ||= requestAnimationFrame(pick);
    };
    const change = () => (wide.matches ? setOn(null) : ask());
    ask();
    addEventListener("scroll", ask, { passive: true });
    wide.addEventListener("change", change);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", ask);
      wide.removeEventListener("change", change);
    };
  }, []);

  // One block of colour goes from name to name.
  useEffect(() => {
    const b = block.current!;
    const place = () => {
      const row = on && list.current!.querySelector<HTMLElement>(`[data-slug="${on.slug}"]`);
      if (row) Object.assign(b.style, { width: `${row.offsetWidth}px`, height: `${row.offsetHeight}px`, transform: `translate(${row.offsetLeft}px, ${row.offsetTop}px)` });
    };
    // It fades in where it is needed, and only slides once it shows.
    const slides = b.style.opacity === "1";
    if (!slides) b.style.transition = "none";
    place();
    if (!slides) {
      void b.offsetWidth;
      b.style.transition = "";
    }
    b.style.opacity = on ? "1" : "0";
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [on]);

  const point = (t: ImageTool | null, wait = 0) => {
    clearTimeout(timer.current);
    if (matchMedia(WIDE).matches) timer.current = setTimeout(() => setOn(t), wait);
  };

  return (
    <div className="fp-top">
      <Ground id={S.id} />
      <div className="fp-names">
        <div className="fp-head">
          <h1 ref={title} tabIndex={-1}>
            {S.title}
          </h1>
          <p>{S.line}</p>
          {error && (
            <p role="alert" className="fp-error">
              {error}
            </p>
          )}
        </div>
        <div ref={stage} className="fp-stage" aria-hidden="true">
          <i className="fp-stage-back" />
          <div className="fp-frame">
            <PixelArt tool={on} />
          </div>
          <div className="fp-stage-front">
            <b>{on ? on.name : `One photo, ${TOOLS.length} tools`}</b>
            <p>{on ? on.short : "Point at a name to see what it does."}</p>
          </div>
        </div>
        <div ref={list} className="fp-tools" onPointerLeave={() => point(null, 160)}>
          <i ref={block} className="fp-block" aria-hidden="true" />
          {GROUPS.map((g) => (
            <section key={g.name}>
              <h2>{g.name}</h2>
              <ul>
                {g.tools.map((t) => (
                  <li key={t.slug}>
                    <Link
                      href={t.href}
                      data-slug={t.slug}
                      data-on={on === t || undefined}
                      onPointerEnter={(e) => e.pointerType === "mouse" && point(t, 30)}
                      onFocus={(e) => e.currentTarget.matches(":focus-visible") && point(t)}
                      onBlur={() => point(null, 160)}
                    >
                      {t.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <DropVeil over={over} />
      <FileDialog files={files} section={S.id} onClose={() => setFiles([])} onReturn={() => title.current?.focus({ preventScroll: true })} />
    </div>
  );
}
