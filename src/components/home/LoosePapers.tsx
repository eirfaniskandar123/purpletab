"use client";

import { type CSSProperties, useEffect, useRef, useSyncExternalStore } from "react";
import { FOLDERS, WIDE } from "./folders";
import { papersOf, spots } from "./loose";
import { PaperArt, PAPERS } from "./papers";

/** Each paper's own lean, height and distance, so four of them never line up. */
const WAY = [
  [-7, 0.25, 1],
  [5, 0.95, 0.55],
  [-3, 0.6, 0.8],
  [8, 0.1, 0.35],
];

const onWide = (changed: () => void) => {
  const m = matchMedia(WIDE);
  m.addEventListener("change", changed);
  return () => m.removeEventListener("change", changed);
};

/**
 * The papers around the drawer. Those that belong to the open folder come out of it, and the rest go back in. They move a
 * little with the mouse, and a mouse can pick one up. They are for show, so screen readers and the keyboard skip them.
 */
export function LoosePapers({ open: opened }: { open: number }) {
  // In the stack on phones an open folder shows its own papers, so the ones on top stay as they are.
  const wide = useSyncExternalStore(onWide, () => matchMedia(WIDE).matches, () => false);
  const open = wide ? opened : -1;
  const box = useRef<HTMLDivElement>(null);
  const out = papersOf(FOLDERS[open]?.id);
  // An open folder is a little under a fifth of the drawer wide, and the ten strips share the rest.
  const center = open < 0 ? -1 : 0.095 + open * 0.081;
  const at = spots(center);

  useEffect(() => {
    if (!matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        box.current?.style.setProperty("--mx", (e.clientX / innerWidth - 0.5).toFixed(3));
        box.current?.style.setProperty("--my", (e.clientY / innerHeight - 0.5).toFixed(3));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  const pickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button) return;
    e.preventDefault();
    const el = e.currentTarget;
    const { clientX, clientY, pointerId } = e;
    el.setPointerCapture(pointerId);
    el.dataset.held = "";
    const move = (m: PointerEvent) => {
      el.style.setProperty("--dx", `${m.clientX - clientX}px`);
      el.style.setProperty("--dy", `${m.clientY - clientY}px`);
    };
    const drop = () => {
      el.removeEventListener("pointermove", move);
      delete el.dataset.held;
      el.style.removeProperty("--dx");
      el.style.removeProperty("--dy");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("lostpointercapture", drop, { once: true });
  };

  return (
    <div ref={box} className="home-papers" aria-hidden="true">
      {PAPERS.map((p) => {
        const n = out.indexOf(p.id);
        const [lean, up, near] = WAY[Math.max(n, 0)];
        const style = { "--x": n < 0 ? Math.max(center, 0.1) : at[n], "--lean": `${lean}deg`, "--up": up, "--near": near, "--n": Math.max(n, 0), "--wide": Math.sqrt(p.size[0] / p.size[1]).toFixed(3) } as CSSProperties;
        return (
          <div key={p.id} className="home-loose" data-out={n >= 0 || undefined} style={style} onPointerDown={pickUp}>
            <PaperArt paper={p} />
          </div>
        );
      })}
    </div>
  );
}
