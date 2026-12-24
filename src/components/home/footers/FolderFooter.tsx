"use client";

import { type CSSProperties, useRef } from "react";
import { AdSlot } from "@/components/AdSlot";
import { LogoMark } from "@/components/site/Logo";
import { KIND, shadesOf } from "../folders";
import type { PaperId } from "../loose";
import { PaperArt, PAPERS } from "../papers";
import { Fine, Links, useSteps } from "./parts";
import "./footers.css";

const TURNS: [PaperId, string][] = [
  ["photo", "image"],
  ["sign", "pdf"],
  ["grid", "data"],
  ["film", "media"],
];

/** One folder at the bottom of the page. A paper goes in, and the next one comes out in another colour. */
export function FolderFooter() {
  const box = useRef<HTMLDivElement>(null);
  const [step, loop] = useSteps(box, 2600);
  const now = step % TURNS.length;

  return (
    <footer className="ft ff">
      <AdSlot id="footer" className="mt-10" />
      <div className="ff-row">
        <div className="ff-say">
          <p className="ft-line">Your files stay with you.</p>
          <Links />
        </div>
        <div ref={box} className="ff-folder" style={shadesOf(TURNS[now][1]) as CSSProperties} aria-hidden="true">
          <div className="ff-back" />
          {TURNS.map(([id, kind], i) => (
            <div key={id} className="ff-paper" data-out={i === now || undefined} style={{ "--kind": KIND[kind], "--wide": Math.sqrt(PAPERS[id].size[0] / PAPERS[id].size[1]).toFixed(3), "--lean": `${[-5, 4, -3, 6][i]}deg` } as CSSProperties}>
              <PaperArt id={id} />
            </div>
          ))}
          <div className="ff-front">
            <LogoMark size={56} />
          </div>
        </div>
      </div>
      <Fine loop={loop} />
    </footer>
  );
}
