"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * The tool. On a phone, its main button stays at the bottom of the screen until its own place comes into view (ideas.css),
 * so it's never far below a long list of files.
 */
export function AtHand({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    let frame = 0;
    const look = () => {
      frame = 0;
      const panel = el.querySelector("aside");
      const r = panel?.getBoundingClientRect();
      el.toggleAttribute("data-bar", !!r && r.bottom > innerHeight + 8);
    };
    const ask = () => {
      frame ||= requestAnimationFrame(look);
    };
    ask();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    const size = new ResizeObserver(ask);
    size.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", ask);
      removeEventListener("resize", ask);
      size.disconnect();
    };
  }, []);
  return (
    <div ref={box} className="ti-work">
      {children}
    </div>
  );
}

/** Brings the open tool's name into view in a row that scrolls sideways. */
export function Here() {
  const mark = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = mark.current!.parentElement!;
    const on = row.querySelector<HTMLElement>("[aria-current]");
    if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - 60;
  }, []);
  return <i ref={mark} hidden />;
}
