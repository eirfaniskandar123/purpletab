"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** The list of parts beside a guide, with the one being read marked. */
export function OnThisPage({ parts }: { parts: { id: string; h: string }[] }) {
  const [now, setNow] = useState(parts[0].id);
  useEffect(() => {
    const look = () => {
      const passed = parts.filter((p) => (document.getElementById(p.id)?.getBoundingClientRect().top ?? 1e6) < 140);
      setNow((passed.at(-1) ?? parts[0]).id);
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, [parts]);
  return (
    <nav aria-label="On this page" className="flex flex-col">
      <p className="pb-2 text-sm font-semibold">On this page</p>
      {parts.map((p) => (
        <a key={p.id} href={`#${p.id}`} aria-current={p.id === now ? "true" : undefined} className={cn("py-1 text-sm text-muted-foreground hover:text-foreground", p.id === now && "font-medium text-foreground")}>
          {p.h}
        </a>
      ))}
    </nav>
  );
}
