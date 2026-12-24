"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { FOLDERS, KIND } from "./folders";
import { LOOSE, type PaperId, papersOf, REST, spots } from "./loose";
import { PaperArt, PAPERS } from "./papers";
import { useWide } from "./useWide";

/** Each paper's own lean, height and distance, so four of them never line up. */
const WAY = [
  [-7, 0.25, 1],
  [5, 0.95, 0.55],
  [-3, 0.6, 0.8],
  [8, 0.1, 0.35],
];

/**
 * The papers around the drawer. Those that belong to the open folder come out of it, and the rest go back in. They move a
 * little with the mouse, and a mouse can pick one up. They are for show, so screen readers and the keyboard skip them.
 */
export function LoosePapers({ open: opened }: { open: number }) {
  const box = useRef<HTMLDivElement>(null);
  // In the stack on phones an open folder shows its own papers, so the ones on top stay as they are.
  const open = useWide() ? opened : -1;
  const folder = FOLDERS[open]?.id;
  const out = papersOf(folder);
  // Papers on their way back in keep their colour. Setting it on the few that show, not on the box, keeps this quick.
  const [last, setLast] = useState<{ now?: string; was?: string }>({});
  if (last.now !== folder) setLast({ now: folder, was: last.now });
  const back = papersOf(last.was);
  const colour = (id: PaperId, of = REST[id]) => (of ? KIND[of] : undefined);
  // An open folder is a little under a fifth of the drawer wide, and the ten strips share the rest.
  const center = open < 0 ? -1 : 0.095 + open * 0.081;
  const at = spots(center);

  // Each paper is moved by itself, and only while something moves: a change on the box would restyle every drawing in it.
  useEffect(() => {
    const el = box.current;
    if (!el || !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    const papers = Array.from(el.children as HTMLCollectionOf<HTMLElement>);
    const mouse = { x: 0, y: 0 };
    const lag = { x: 0, y: 0 };
    let held: { el: HTMLElement; x: number; y: number; vx: number; vy: number; free: boolean } | null = null;
    let frame = 0;

    const step = () => {
      lag.x += (mouse.x - lag.x) * 0.14;
      lag.y += (mouse.y - lag.y) * 0.14;
      let still = Math.abs(mouse.x - lag.x) + Math.abs(mouse.y - lag.y) < 0.002;
      if (held?.free) {
        // Let go: it swings back to its place.
        held.vx = (held.vx - held.x * 0.09) * 0.8;
        held.vy = (held.vy - held.y * 0.09) * 0.8;
        held.x += held.vx;
        held.y += held.vy;
        if (Math.abs(held.x) + Math.abs(held.y) + Math.abs(held.vx) + Math.abs(held.vy) < 0.5) {
          held.x = held.y = 0;
        } else still = false;
      }
      for (const p of papers) {
        if (!p.dataset.out) continue;
        const near = Number(p.dataset.near);
        const mine = held?.el === p ? held : null;
        p.style.translate = `${(lag.x * near * -46 + (mine?.x ?? 0)).toFixed(1)}px ${(lag.y * near * -26 + (mine?.y ?? 0)).toFixed(1)}px`;
      }
      if (held?.free && !held.x && !held.y) held = null;
      frame = still ? 0 : requestAnimationFrame(step);
    };
    const wake = () => {
      frame ||= requestAnimationFrame(step);
    };
    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX / innerWidth - 0.5;
      mouse.y = e.clientY / innerHeight - 0.5;
      wake();
    };
    const pickUp = (e: PointerEvent) => {
      const p = (e.target as Element).closest<HTMLElement>(".home-loose");
      if (!p || e.pointerType !== "mouse" || e.button) return;
      e.preventDefault();
      p.setPointerCapture(e.pointerId);
      p.dataset.held = "";
      const now = { el: p, x: 0, y: 0, vx: 0, vy: 0, free: false };
      held = now;
      const drag = (m: PointerEvent) => {
        now.x = m.clientX - e.clientX;
        now.y = m.clientY - e.clientY;
        wake();
      };
      const letGo = () => {
        p.removeEventListener("pointermove", drag);
        delete p.dataset.held;
        now.free = true;
        wake();
      };
      p.addEventListener("pointermove", drag);
      p.addEventListener("lostpointercapture", letGo, { once: true });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerdown", pickUp);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", pickUp);
    };
  }, []);

  return (
    <div ref={box} className="home-papers" aria-hidden="true">
      {LOOSE.map((id) => {
        const n = out.indexOf(id);
        const [lean, up, near] = WAY[Math.max(n, 0)];
        const [w, h] = PAPERS[id].size;
        const style = {
          "--x": n < 0 ? Math.max(center, 0.1) : at[n],
          "--lean": `${lean}deg`,
          "--up": up,
          "--n": Math.max(n, 0),
          "--wide": Math.sqrt(w / h).toFixed(3),
          "--kind": n >= 0 ? colour(id, folder) : back.includes(id) ? colour(id, last.was) : undefined,
        } as CSSProperties;
        return (
          <div key={id} className="home-loose" data-out={n >= 0 || undefined} data-near={near} style={style}>
            <PaperArt id={id} />
          </div>
        );
      })}
    </div>
  );
}
