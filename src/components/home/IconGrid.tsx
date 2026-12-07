"use client";

import { useState } from "react";
import { HomeIcon } from "@/components/home/HomeIcon";
import { ICON_DATA } from "@/lib/ui-theme/icon-data";

const NAMES = Object.keys(ICON_DATA).filter((n) => !["columns-3", "chevrons-up-down"].includes(n));

const svgOf = (n: string) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_DATA[n]}</svg>`;

/** A wall of icons. Click one to copy it as SVG. */
export function IconGrid() {
  const [done, setDone] = useState("");
  const copy = async (n: string) => {
    try {
      await navigator.clipboard.writeText(svgOf(n));
    } catch {
      // Copying can be blocked (for example without a secure connection). The tick still shows which icon was picked.
    }
    setDone(n);
    setTimeout(() => setDone((d) => (d === n ? "" : d)), 1400);
  };
  return (
    <>
      <ul className="icg">
        {NAMES.map((n, i) => (
          <li key={n}>
            <button type="button" onClick={() => copy(n)} aria-label={`Copy the ${n} icon as SVG`} className={done === n ? "ok" : undefined} style={{ ["--i" as string]: i }}>
              <HomeIcon name={done === n ? "check" : n} />
            </button>
          </li>
        ))}
      </ul>
      <p className="sr-only" role="status">{done ? `Copied the ${done} icon` : ""}</p>
    </>
  );
}
