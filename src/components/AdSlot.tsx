"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ADSENSE_CLIENT, AD_SLOTS, type AdSlotId } from "@/lib/ads";
import { cn } from "@/lib/utils";
import { AI_HREF } from "@/tools/ai-tools";

/** Pages without ads: there's nothing to use on them yet. */
const NO_ADS = [AI_HREF];

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * A clearly labelled, fixed ad spot. Renders nothing until the ad unit ID for
 * this spot is configured, so there are never empty boxes.
 */
export function AdSlot({ id, className }: { id: AdSlotId; className?: string }) {
  const path = usePathname();
  const slot = NO_ADS.includes(path) ? "" : AD_SLOTS[id];
  const pushed = useRef(false);

  useEffect(() => {
    if (!slot || pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* ad blocked or script not loaded: leave the spot empty */
    }
  }, [slot]);

  if (!slot) return null;
  return (
    <aside aria-label="Advertisement" className={cn("rounded-2xl border border-border bg-card p-3", className)}>
      <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Advertisement</div>
      <ins
        className="adsbygoogle block min-h-[100px] w-full"
        style={{ display: "block" }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
