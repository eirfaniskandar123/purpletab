"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { GUIDES_HREF } from "@/guides/list";
import { KIND, shadesOf } from "./folders";
import { HopName, ROUND } from "./HopName";
import type { PaperId } from "./loose";
import { PaperArt, PAPERS } from "./papers";
import "./footer.css";

const LINKS = [
  ["Guides", GUIDES_HREF],
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy Policy", "/privacy"],
  ["Terms of Use", "/terms"],
];
/** The papers that take turns, and the section whose colour the folder has meanwhile. */
const TURNS: [PaperId, string][] = [
  ["photo", "image"],
  ["sign", "pdf"],
  ["grid", "data"],
  ["film", "media"],
];
const STEP = 640;

/**
 * The homepage's footer: five links, and a folder with the name on its front. A square hops over the letters, and each time it
 * is back in its corner the next paper comes out. It only moves while it is on the screen, and stays still with reduced motion.
 */
export function HomeFooter() {
  const box = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.3 });
    see.observe(box.current!);
    return () => see.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setStep((n) => n + 1), STEP);
    return () => clearInterval(timer);
  }, [seen, paused]);
  const now = Math.floor((step + 1) / ROUND) % TURNS.length;

  return (
    <footer className="home-foot">
      <AdSlot id="footer" className="mt-10" />
      <div className="foot-row">
        <div className="foot-say">
          <p>Your files stay with you.</p>
          <nav aria-label="LocalTab">
            {LINKS.map(([name, href]) => (
              <Link key={href} href={href}>
                {name}
              </Link>
            ))}
          </nav>
        </div>
        <div ref={box} className="foot-folder" style={shadesOf(TURNS[now][1]) as CSSProperties} aria-hidden="true">
          <div className="foot-back" />
          {TURNS.map(([id, kind], i) => {
            const [w, h] = PAPERS[id].size;
            return (
              <div key={id} className="foot-paper" data-out={i === now || undefined} style={{ "--kind": KIND[kind], "--wide": Math.sqrt(w / h).toFixed(3), "--lean": `${[-5, 4, -3, 6][i]}deg` } as CSSProperties}>
                <PaperArt id={id} />
              </div>
            );
          })}
          <div className="foot-front">
            <HopName step={step} />
          </div>
        </div>
      </div>
      <div className="foot-fine">
        <p>© {new Date().getFullYear()} LocalTab</p>
        <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "Play animation" : "Pause animation"}>
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>
      </div>
    </footer>
  );
}
