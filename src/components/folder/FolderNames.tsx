"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DropVeil, FileDialog, useFileDrop } from "@/components/site/FileStart";
import { Ground } from "./Ground";
import type { FolderView } from "./folders";
import { PixelArt } from "./PixelArt";

/** Side by side, and pointed at with a mouse. Otherwise the picture stays at the top, and scrolling picks the name. */
const WIDE = "(min-width: 1000px) and (hover: hover)";

/**
 * The title, the tools as plain names, and one picture in a folder that turns into what the tool does. Files that are dropped
 * or pasted get the list of tools that open them.
 */
export function FolderNames({ view }: { view: FolderView }) {
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const over = useFileDrop((dropped, why) => {
    setError(why);
    setFiles(dropped);
  });
  const [on, setOn] = useState<string | null>(null);
  const tools = view.columns.flat().flatMap((g) => g.tools);
  const tool = tools.find((t) => t.slug === on);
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
      setOn(rows[at].dataset.slug!);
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
      const row = on && list.current!.querySelector<HTMLElement>(`[data-slug="${on}"]`);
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

  const point = (t: string | null, wait = 0) => {
    clearTimeout(timer.current);
    if (matchMedia(WIDE).matches) timer.current = setTimeout(() => setOn(t), wait);
  };

  return (
    <div className="fp-top">
      <Ground id={view.id} />
      <div className="fp-names">
        <div className="fp-head">
          <h1 ref={title} tabIndex={-1}>
            {view.title}
          </h1>
          <p>{view.line}</p>
          {error && (
            <p role="alert" className="fp-error">
              {error}
            </p>
          )}
        </div>
        <div ref={stage} className="fp-stage" aria-hidden="true">
          <i className="fp-stage-back" />
          <div className="fp-frame">
            <PixelArt id={view.id} at={on} art={tool ? tool.art : view.rest.art} />
          </div>
          <div className="fp-stage-front">
            <b>{tool ? tool.name : view.rest.title}</b>
            <p>{tool ? tool.short : "Point at a name to see what it does."}</p>
          </div>
        </div>
        <div ref={list} className="fp-tools" data-columns={view.columns.length} data-few={tools.length < 8 || undefined} onPointerLeave={() => point(null, 160)}>
          <i ref={block} className="fp-block" aria-hidden="true" />
          {view.columns.map((column) => (
            <div key={column[0].name} className="fp-col">
              {column.map((g) => (
                <section key={g.name}>
                  <h2>{g.name}</h2>
                  <ul>
                    {g.tools.map((t) => (
                      <li key={t.slug}>
                        <Link
                          href={`/${t.slug}`}
                          data-slug={t.slug}
                          data-on={on === t.slug || undefined}
                          onPointerEnter={(e) => e.pointerType === "mouse" && point(t.slug, 30)}
                          onFocus={(e) => e.currentTarget.matches(":focus-visible") && point(t.slug)}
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
          ))}
        </div>
      </div>
      <DropVeil over={over} />
      <FileDialog files={files} section={view.section} onClose={() => setFiles([])} onReturn={() => title.current?.focus({ preventScroll: true })} />
    </div>
  );
}
