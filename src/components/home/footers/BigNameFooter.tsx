"use client";

import { useEffect, useRef } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Fine, Links, useSteps } from "./parts";
import "./footers.css";

const NAME = [..."LocalTab"];
/** How high each letter is, in parts of the letter size. */
const HIGH: Record<string, number> = { L: 0.7, l: 0.74, T: 0.7, b: 0.74 };
const SMALL = 0.53;

/** The name across the page. The orange tab of the logo leaves its corner, hops over the letters and comes back. */
export function BigNameFooter() {
  const box = useRef<HTMLDivElement>(null);
  const tab = useRef<HTMLSpanElement>(null);
  const [step, loop] = useSteps(box, 820);
  const last = useRef({ x: 0, y: 0 });

  useEffect(() => {
    // Hops 1 to 7 land on the letters after the L. The eighth goes home, and it rests there for two steps.
    const at = step % 11;
    const el = tab.current!;
    if (!step || at > 8) return;
    const letters = [...box.current!.querySelectorAll<HTMLElement>(".bn-letter")];
    const size = parseFloat(getComputedStyle(box.current!).fontSize);
    let to = { x: 0, y: 0 };
    if (at > 0 && at < 8) {
      const l = letters[at];
      to = { x: l.offsetLeft + l.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2), y: ((HIGH[NAME[at]] ?? SMALL) - 0.155) * -size };
    }
    const from = last.current;
    if (from.x === to.x && from.y === to.y) return;
    last.current = to;
    const top = Math.min(from.y, to.y) - size * (at === 8 ? 0.26 : 0.2);
    const spot = (p: { x: number; y: number }, turn = 0) => `translate(${p.x}px, ${p.y}px) rotate(${turn}deg)`;
    const ms = at === 8 ? 760 : 460;
    const turn = at === 8 ? -180 : 90;
    el.animate(
      [
        { transform: spot(from), easing: "cubic-bezier(0.2, 0.7, 0.5, 1)" },
        { transform: spot({ x: (from.x + to.x) / 2, y: top }, turn / 2), easing: "cubic-bezier(0.5, 0, 0.8, 0.3)" },
        { transform: spot(to, turn) },
      ],
      { duration: ms, fill: "forwards" },
    );
    const landed = at < 8 ? letters[at] : letters[0];
    landed.animate([{ transform: "none" }, { transform: "scaleY(0.94)" }, { transform: "none" }], { duration: 260, delay: ms - 30, easing: "ease-out" });
  }, [step]);

  return (
    <footer className="ft bn">
      <AdSlot id="footer" className="mt-10" />
      <div className="bn-top">
        <p className="ft-line">Your files stay with you.</p>
        <Links />
      </div>
      <div ref={box} className="bn-name" aria-hidden="true">
        {NAME.map((l, i) => (
          <span key={i} className="bn-letter">
            {l}
          </span>
        ))}
        <span ref={tab} className="bn-tab" />
      </div>
      <Fine loop={loop} />
    </footer>
  );
}
