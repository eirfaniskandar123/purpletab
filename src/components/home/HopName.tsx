"use client";

import { useEffect, useRef } from "react";

const NAME = [..."LocalTab"];
/** How high each letter is, in parts of the letter size. */
const HIGH: Record<string, number> = { L: 0.7, l: 0.74, T: 0.7, b: 0.74 };
const SMALL = 0.53;

/** Steps in one round: seven hops over the letters, one home, and a rest. */
export const ROUND = 11;

/** The name in big letters. The square tab of the logo leaves its corner in the L, hops over the letters and comes back. */
export function HopName({ step }: { step: number }) {
  const box = useRef<HTMLDivElement>(null);
  const tab = useRef<HTMLSpanElement>(null);
  const last = useRef({ x: 0, y: 0 });

  useEffect(() => {
    // Hops 1 to 7 land on the letters after the L, and the eighth goes home.
    const at = step % ROUND;
    const el = tab.current!;
    if (!step || at > 8) return;
    const letters = [...box.current!.querySelectorAll<HTMLElement>(".hop-letter")];
    const size = parseFloat(getComputedStyle(box.current!).fontSize);
    let to = { x: 0, y: 0 };
    if (at > 0 && at < 8) {
      const l = letters[at];
      to = { x: l.offsetLeft + l.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2), y: ((HIGH[NAME[at]] ?? SMALL) - 0.19) * -size };
    }
    const from = last.current;
    if (from.x === to.x && from.y === to.y) return;
    last.current = to;
    const home = at === 8;
    const top = Math.min(from.y, to.y) - size * (home ? 0.26 : 0.2);
    const spot = (p: { x: number; y: number }, turn = 0) => `translate(${p.x}px, ${p.y}px) rotate(${turn}deg)`;
    const ms = home ? 760 : 460;
    const turn = home ? -180 : 90;
    el.animate(
      [
        { transform: spot(from), easing: "cubic-bezier(0.2, 0.7, 0.5, 1)" },
        { transform: spot({ x: (from.x + to.x) / 2, y: top }, turn / 2), easing: "cubic-bezier(0.5, 0, 0.8, 0.3)" },
        { transform: spot(to, turn) },
      ],
      { duration: ms, fill: "forwards" },
    );
    letters[at % 8].animate([{ transform: "none" }, { transform: "scaleY(0.94)" }, { transform: "none" }], { duration: 260, delay: ms - 30, easing: "ease-out" });
  }, [step]);

  return (
    <div ref={box} className="hop-name" aria-hidden="true">
      {NAME.map((l, i) => (
        <span key={i} className="hop-letter">
          {l}
        </span>
      ))}
      <span ref={tab} className="hop-tab" />
    </div>
  );
}
