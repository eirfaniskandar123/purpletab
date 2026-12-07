"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { HomeMotion } from "@/components/home/HomeMotion";
import "@/components/home/home.css";

/** The colours you can try on the home page. The first one is the site's own colour. */
export const HOME_COLOURS = [
  { name: "Violet", swatch: "#a78bfa", p: "", pi: "" },
  { name: "Blue", swatch: "#60a5fa", p: "#60a5fa", pi: "#0b1d3a" },
  { name: "Teal", swatch: "#2dd4bf", p: "#2dd4bf", pi: "#042f2a" },
  { name: "Rose", swatch: "#fb7185", p: "#fb7185", pi: "#3b0a14" },
  { name: "Amber", swatch: "#fbbf24", p: "#fbbf24", pi: "#3a2600" },
] as const;

interface Ctx {
  pick: number;
  /** True once the visitor chose a colour, so the demo stops cycling by itself. */
  chosen: boolean;
  choose: (i: number) => void;
  cycle: (i: number) => void;
}

const HomeThemeContext = createContext<Ctx>({ pick: 0, chosen: false, choose: () => {}, cycle: () => {} });
export const useHomeTheme = () => useContext(HomeThemeContext);

/**
 * The wrapper for the whole home page. A colour picked on the page re-themes everything inside it
 * (and only inside it), by overriding the site's primary colour for this subtree.
 */
export function HomeTheme({ children }: { children: React.ReactNode }) {
  const [pick, setPick] = useState(0);
  const [chosen, setChosen] = useState(false);
  const value = useMemo<Ctx>(
    () => ({
      pick,
      chosen,
      choose: (i) => {
        setChosen(true);
        setPick(i);
      },
      cycle: setPick,
    }),
    [pick, chosen],
  );
  const c = HOME_COLOURS[pick];
  const style = c.p ? ({ "--primary": c.p, "--primary-foreground": c.pi, "--ring": c.p, "--glow": `color-mix(in srgb, ${c.p} 35%, transparent)` } as React.CSSProperties) : undefined;
  return (
    <HomeThemeContext.Provider value={value}>
      <div className="hm" style={style}>
        <HomeMotion />
        {children}
      </div>
    </HomeThemeContext.Provider>
  );
}
