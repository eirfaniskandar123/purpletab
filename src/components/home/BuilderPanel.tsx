"use client";

import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { HOME_COLOURS, useHomeTheme } from "@/components/home/HomeTheme";
import { Swatches } from "@/components/home/Swatches";

const STEPS = ["Start", "Colour", "Text", "Shape", "Motion", "Export"];
const SHADES = [8, 16, 30, 50, 70, 100, 82, 64, 46, 30, 18];
const STATUS = [
  ["Success", "#16a34a"],
  ["Warning", "#d97706"],
  ["Danger", "#dc2626"],
  ["Info", "#0891b2"],
];

/**
 * A small picture of the Colour step of Theme Builder. The swatches are real: they change the colour of this whole page.
 * While it is on screen the colour changes by itself, until the visitor picks one.
 */
export function BuilderPanel() {
  const { chosen, pick, cycle } = useHomeTheme();
  const box = useRef<HTMLDivElement>(null);
  const now = useRef(pick);
  now.current = pick;

  useEffect(() => {
    if (chosen || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !box.current) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    const io = new IntersectionObserver(
      ([e]) => {
        stop();
        if (e.isIntersecting) timer = setInterval(() => cycle((now.current + 1) % HOME_COLOURS.length), 2600);
      },
      { threshold: 0.4 },
    );
    io.observe(box.current);
    return () => {
      io.disconnect();
      stop();
    };
  }, [chosen, cycle]);

  return (
    <div ref={box}>
      <ol className="stp" aria-label="The six steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i === 0 ? "done" : i === 1 ? "on" : undefined} aria-current={i === 1 ? "step" : undefined}>
            {s}
          </li>
        ))}
      </ol>
      <div className="bld">
        <div aria-hidden="true">
          <div className="lab" style={{ marginBottom: 8 }}>Your theme</div>
          <div className="wc" style={{ background: "var(--h-bg)" }}>
            <h4>Your order</h4>
            <div className="row"><span className="bd">Paid</span><span className="bd ok">Shipped</span></div>
            <div className="mi f">aisyah@example.com</div>
            <div className="row"><span className="mb">Save order</span><span className="mb s">Soft</span></div>
          </div>
        </div>
        <div aria-hidden="true">
          <div className="grp">
            <h5>Main colours<small>Primary and secondary</small></h5>
            <div className="chipsw"><span className="chipb on"><i />Primary</span><span className="chipb"><i style={{ ["--c" as string]: "#64748b" }} />Secondary</span></div>
          </div>
          <div className="grp">
            <h5>Status colours<small>Success, warning, danger and info</small></h5>
            <div className="chipsw">{STATUS.map(([n, c]) => <span key={n} className="chipb"><i style={{ ["--c" as string]: c }} />{n}</span>)}</div>
          </div>
          <div className="grp">
            <h5>Additional colours<small>Yours, on top of the defaults</small></h5>
            <div className="chipsw"><span className="chipb add">+ Add new colour</span></div>
          </div>
        </div>
        <div className="det">
          <h4>Primary</h4>
          <p>Main buttons, active items and focus rings.</p>
          <Swatches label="Primary colour" />
          <div className="okay"><Check className="i" aria-hidden="true" />Text on this colour is easy to read.</div>
          <div className="shades" aria-hidden="true">{SHADES.map((o, i) => <i key={i} style={{ ["--o" as string]: `${o}%` }} />)}</div>
        </div>
      </div>
    </div>
  );
}
