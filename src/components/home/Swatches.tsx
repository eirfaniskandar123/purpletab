"use client";

import { HOME_COLOURS, useHomeTheme } from "@/components/home/HomeTheme";

/** Five colours. Click one and every component on the home page follows it. */
export function Swatches({ label = "Page colour" }: { label?: string }) {
  const { pick, choose } = useHomeTheme();
  return (
    <div className="sws" role="group" aria-label={label}>
      {HOME_COLOURS.map((c, i) => (
        <button
          key={c.name}
          type="button"
          aria-label={c.name}
          aria-pressed={pick === i}
          onClick={() => choose(i)}
          style={{ background: c.swatch }}
        />
      ))}
    </div>
  );
}
