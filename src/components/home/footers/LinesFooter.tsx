"use client";

import Link from "next/link";
import { type CSSProperties, useRef, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { SHADES } from "../folders";
import { Fine, LINKS, useSteps } from "./parts";
import "./footers.css";

/** Where each tab stands, from 0 at the left to 1 at the right, and its colour while it's up. */
const TABS: [number, string][] = [
  [0, "image"],
  [0.62, "pdf"],
  [0.26, "data"],
  [1, "creator"],
  [0.44, "media"],
];

/** The links on the tabs of a few outlined folders, one behind another. One tab at a time comes up and takes a colour. */
export function LinesFooter() {
  const box = useRef<HTMLElement>(null);
  const [step, loop] = useSteps(box, 1900);
  const [on, setOn] = useState(-1);
  const up = on < 0 ? step % LINKS.length : on;

  return (
    <footer className="ft lf">
      <AdSlot id="footer" className="mt-10" />
      <nav ref={box} aria-label="LocalTab" className="lf-stack" onPointerLeave={() => setOn(-1)}>
        {LINKS.map(([name, href], i) => (
          <Link key={href} href={href} className="lf-folder" data-up={up === i || undefined} style={{ "--tab": TABS[i][0], "--front": SHADES[TABS[i][1]][0] } as CSSProperties} onPointerEnter={(e) => e.pointerType === "mouse" && setOn(i)}>
            <span className="lf-tab">
              <svg viewBox="0 0 176 44" preserveAspectRatio="none" aria-hidden="true">
                <path d="M1 45V13A12 12 0 0 1 13 1H143q9 0 13 9l19 35" />
              </svg>
              <span>{name}</span>
            </span>
          </Link>
        ))}
      </nav>
      <Fine loop={loop} />
    </footer>
  );
}
