"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { type RefObject, useEffect, useState } from "react";

export const PAGES = [
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy Policy", "/privacy"],
  ["Terms of Use", "/terms"],
];

export interface Loop {
  /** On the screen, and not paused. */
  run: boolean;
  paused: boolean;
  toggle: () => void;
}

/** A looping drawing only runs while it is on the screen, and can be paused. */
export function useLoop(box: RefObject<HTMLElement | null>): Loop {
  const [seen, setSeen] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    see.observe(box.current!);
    return () => see.disconnect();
  }, [box]);
  return { run: seen && !paused, paused, toggle: () => setPaused(!paused) };
}

/** The last line: the pause button and the small print. */
export function Fine({ loop }: { loop: Loop }) {
  return (
    <div className="ft-fine">
      <span>© {new Date().getFullYear()} LocalTab</span>
      <span>Bootstrap+ is made by LocalTab and is not affiliated with Bootstrap.</span>
      <button type="button" onClick={loop.toggle}>
        {loop.paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        {loop.paused ? "Play animation" : "Pause animation"}
      </button>
    </div>
  );
}

export function LinkList({ title, links }: { title: string; links: string[][] }) {
  return (
    <nav aria-label={title} className="ft-list">
      <h2>{title}</h2>
      <ul>
        {links.map(([name, href]) => (
          <li key={href}>
            <Link href={href}>{name}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
