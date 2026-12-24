"use client";

import { Pause, Play } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/site/Logo";
import type { PaperId } from "./loose";
import { PaperArt, PAPERS } from "./papers";

type Side = [PaperId, string, string];
/** What goes in and what comes out: the drawing, the file's name and its colour. Every one is a tool on the site. */
const JOBS: [Side, Side][] = [
  [["scan", "invoice.pdf", "#dc3a40"], ["grid", "invoice.xlsx", "#1f9d55"]],
  [["photo", "IMG_2043.heic", "#7d8694"], ["photo", "IMG_2043.jpg", "#2f7ed8"]],
  [["post", "talk.mp4", "#a944c6"], ["wave", "talk.mp3", "#a944c6"]],
  [["mug", "mug.jpg", "#7d8694"], ["cutout", "mug.png", "#f25a18"]],
  [["page", "contract.pdf", "#dc3a40"], ["sign", "signed.pdf", "#dc3a40"]],
  [["grid", "sales.csv", "#1f9d55"], ["chart", "sales.png", "#1f9d55"]],
  [["link", "link.txt", "#4a63c9"], ["qr", "qr-code.svg", "#4a63c9"]],
];

function Track({ side }: { side: 0 | 1 }) {
  return (
    <div className={side ? "belt-half belt-out" : "belt-half belt-in"}>
      <div className="belt-track">
        {[...JOBS, ...JOBS].map((job, i) => {
          const [id, name, kind] = job[side];
          const [w, h] = PAPERS[id].size;
          return (
            <div key={i} className="belt-file" style={{ "--kind": kind, "--size": Math.sqrt(w / h).toFixed(3), "--tilt": `${[-3, 2, -1.5, 3][i % 4]}deg` } as CSSProperties}>
              <div>
                <PaperArt id={id} />
              </div>
              <span>{name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Files riding along the footer. They go in at one side of "This tab" and come out changed at the other. Both halves run the
 * same way at the same pace, so a file and its result meet behind the tab. It only runs while it is on the screen.
 */
export function FileBelt() {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    see.observe(box.current!);
    return () => see.disconnect();
  }, []);

  return (
    <div ref={box} className="belt" data-run={(seen && !paused) || undefined}>
      <div aria-hidden="true">
        <Track side={0} />
        <Track side={1} />
        <div className="belt-tab">
          <svg viewBox="0 0 220 210" preserveAspectRatio="none">
            <path d="M.5 210V14A13 13 0 0 1 13.5 1H104q8 0 11.5 7l10 21q3 6 10 6H206a13 13 0 0 1 13 13V210" />
          </svg>
          <span>This tab</span>
          <LogoMark size={84} />
        </div>
      </div>
      <button type="button" className="belt-pause" onClick={() => setPaused(!paused)}>
        {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        {paused ? "Play animation" : "Pause animation"}
      </button>
    </div>
  );
}
