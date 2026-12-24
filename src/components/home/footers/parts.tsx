"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { type RefObject, useEffect, useState } from "react";
import { GUIDES_HREF } from "@/guides/list";

export const LINKS = [
  ["Guides", GUIDES_HREF],
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy Policy", "/privacy"],
  ["Terms of Use", "/terms"],
];

export interface Loop {
  paused: boolean;
  toggle: () => void;
}

/** Counts up while the box is on the screen and nobody paused it. With reduced motion it stays at 0. */
export function useSteps(box: RefObject<HTMLElement | null>, ms: number): [number, Loop] {
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.3 });
    see.observe(box.current!);
    return () => see.disconnect();
  }, [box]);
  useEffect(() => {
    if (!seen || paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setStep((n) => n + 1), ms);
    return () => clearInterval(timer);
  }, [seen, paused, ms]);
  return [step, { paused, toggle: () => setPaused(!paused) }];
}

export function Links() {
  return (
    <nav aria-label="LocalTab" className="ft-links">
      {LINKS.map(([name, href]) => (
        <Link key={href} href={href}>
          {name}
        </Link>
      ))}
    </nav>
  );
}

/** The small print, and the button that stops the animation. */
export function Fine({ loop }: { loop: Loop }) {
  return (
    <div className="ft-fine">
      <p>
        © {new Date().getFullYear()} LocalTab. Bootstrap+ is made by LocalTab and is not affiliated with Bootstrap.
      </p>
      <button type="button" onClick={loop.toggle} aria-label={loop.paused ? "Play animation" : "Pause animation"}>
        {loop.paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
      </button>
    </div>
  );
}
