"use client";

import { useLayoutEffect } from "react";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmtKB = (kb: number) => (kb >= 1000 ? `${(kb / 1000).toFixed(1)} MB` : `${Math.round(kb)} KB`);

/** Ease a number from `from` to `to` over `ms`, calling `set` on each frame. */
function tween(from: number, to: number, ms: number, set: (v: number) => void) {
  const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / ms);
    set(from + (to - from) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function countUp(el: HTMLElement) {
  const to = Number(el.dataset.n ?? 0);
  const suffix = el.dataset.suf ?? "";
  const done = () => (el.textContent = to.toLocaleString("en") + suffix);
  if (calm() || !to) return done();
  tween(0, to, 1200, (v) => (v >= to ? done() : (el.textContent = Math.round(v).toLocaleString("en"))));
}

/** The "4.2 MB to 380 KB" card counts down. */
function runCompress(el: HTMLElement) {
  const out = el.querySelector<HTMLElement>("[data-after]");
  const bar = el.querySelector<HTMLElement>("[data-bar]");
  if (!out || !bar) return;
  const before = 4200;
  const after = 380;
  if (calm()) return;
  tween(before, after, 1500, (kb) => {
    out.textContent = fmtKB(kb);
    bar.style.width = `${(kb / before) * 100}%`;
  });
}

/** Draw a hairline in, line by line. */
function drawSvg(svg: Element) {
  svg.querySelectorAll<SVGElement>("[pathLength]").forEach((x) => {
    x.getAnimations().forEach((a) => a.cancel());
    if (calm()) return;
    x.animate([{ opacity: 1, strokeDashoffset: 1 }, { opacity: 1, strokeDashoffset: 0 }], {
      duration: 1100,
      delay: (Number(x.style.getPropertyValue("--k")) || 0) * 70,
      easing: "cubic-bezier(.4,.1,.2,1)",
      fill: "both",
    });
  });
}

const REVEAL = ".cell, .sh, .stp, .bld, .acc, .cta > *, .faqw > div:first-child";

/**
 * Motion for the home page, all in one place so the page itself stays plain markup.
 * It reveals sections as they scroll in, draws the hairlines, counts up numbers, runs the compress demo
 * and makes a soft light follow the pointer on the cells. Everything is off under reduced motion, and nothing
 * is hidden until this has run, so the page reads fine without it.
 */
export function HomeMotion() {
  useLayoutEffect(() => {
    const root = document.querySelector<HTMLElement>(".hm");
    if (!root) return;
    const reduce = calm();

    root.querySelectorAll<SVGElement>(".hl").forEach((svg) => {
      if (svg.dataset.k) return;
      svg.dataset.k = "1";
      [...svg.querySelectorAll("path,circle,rect,line")]
        .filter((x) => !x.closest(".fall"))
        .forEach((x, i) => {
          x.setAttribute("pathLength", "1");
          (x as SVGElement).style.setProperty("--k", String(i));
        });
    });
    root.classList.add("js");

    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const el = e.target as HTMLElement;
          io.unobserve(el);
          if (el.matches(".hl")) drawSvg(el);
          else if (el.matches("[data-n]")) countUp(el);
          else if (el.matches("[data-compress]")) runCompress(el);
          else el.classList.add("in");
        }),
      { threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
    );

    const vh = window.innerHeight;
    root.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
      // Anything already on screen is left alone, so there's no flash. The rest fades in when it arrives.
      // Drawings are drawn in instead of faded in.
      if (el.matches(".hl") || el.getBoundingClientRect().top < vh * 0.94) return;
      el.classList.add("rv");
      el.style.setProperty("--i", String(Math.min([...(el.parentElement?.children ?? [])].indexOf(el) % 4, 6)));
      io.observe(el);
    });
    root.querySelectorAll<HTMLElement>(".hl, .icg, [data-n], [data-compress]").forEach((el) => io.observe(el));

    const onMove = (e: PointerEvent) => {
      const c = (e.target as Element).closest<HTMLElement>(".cell");
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", `${e.clientX - r.left}px`);
      c.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    const onOver = (e: MouseEvent) => {
      const c = (e.target as Element).closest<HTMLElement>("a.cell");
      if (!c || c.contains(e.relatedTarget as Node | null) || reduce) return;
      c.querySelectorAll(".hl").forEach(drawSvg);
    };
    root.addEventListener("pointermove", onMove);
    root.addEventListener("mouseover", onOver);

    return () => {
      io.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("mouseover", onOver);
      root.classList.remove("js");
    };
  }, []);
  return null;
}
