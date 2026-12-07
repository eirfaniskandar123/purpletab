"use client";

import { HOME_COLOURS, useHomeTheme } from "@/components/home/HomeTheme";

/** The "Colour field" picture: a swatch and the hex code of the colour picked on the page. */
export function ColourSample() {
  const { pick } = useHomeTheme();
  const hex = HOME_COLOURS[pick].swatch;
  return (
    <div className="mi" style={{ gap: 8 }}>
      <i style={{ width: 16, height: 16, borderRadius: 5, background: "var(--p)" }} />
      {hex}
    </div>
  );
}
