"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GROUPS, type ImageTool, TOOLS } from "../image-tools";
import { useOwnPhoto } from "../use-own-photo";
import { PixelArt } from "./Art";
import { Top } from "./Top";

/** Side by side, and pointed at with a mouse. Otherwise the picture stays at the top, and scrolling picks the name. */
const WIDE = "(min-width: 1000px) and (hover: hover)";

/** Design 1: the tools as plain names, and one photo in a folder that turns into what the tool does. */
export function Names() {
  const own = useOwnPhoto();
  const [on, setOn] = useState<ImageTool | null>(null);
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
    const row = on && list.current!.querySelector<HTMLElement>(`[data-slug="${on.slug}"]`);
    if (!row) return void (b.style.opacity = "0");
    const was = b.style.opacity === "1";
    if (!was) b.style.transition = "none";
    Object.assign(b.style, { width: `${row.offsetWidth}px`, height: `${row.offsetHeight}px`, transform: `translate(${row.offsetLeft}px, ${row.offsetTop}px)` });
    if (!was) {
      void b.offsetWidth;
      b.style.transition = "";
    }
    b.style.opacity = "1";
  }, [on]);

  const point = (t: ImageTool | null, wait = 0) => {
    clearTimeout(timer.current);
    if (matchMedia(WIDE).matches) timer.current = setTimeout(() => setOn(t), wait);
  };

  return (
    <Top own={own}>
      <div className="fi-names">
        <div ref={stage} className="fi-stage" aria-hidden="true">
          <i className="fi-stage-back" />
          <div className="fi-frame">
            <PixelArt tool={on} sample={own.sample} />
          </div>
          <div className="fi-stage-front">
            <b>{on ? on.name : `One photo, ${TOOLS.length} tools`}</b>
            <p>{on ? on.short : "Point at a name to see what it does."}</p>
          </div>
        </div>
        <div ref={list} className="fi-list" onPointerLeave={() => point(null, 160)}>
          <i ref={block} className="fi-block" aria-hidden="true" />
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
                      onClick={() => own.bring(t.slug)}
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
    </Top>
  );
}
