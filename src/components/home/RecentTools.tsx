"use client";

import { History, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ToolTile } from "@/components/site/ToolTile";
import { stagger } from "@/lib/motion";
import { clearRecent, readRecent } from "@/lib/store/recent";
import { getTool, type ToolDef } from "@/tools/registry";

/** Tools opened before in this browser. Nothing is shown on a first visit. */
export function RecentTools() {
  const [tools, setTools] = useState<ToolDef[]>([]);

  useEffect(() => {
    setTools(readRecent().map(getTool).filter((t): t is ToolDef => !!t));
  }, []);

  if (!tools.length) return null;
  return (
    <section aria-labelledby="recent-heading" className="sec recent motion-enter flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm">
        <History aria-hidden="true" className="size-4 text-muted-foreground" />
        <h2 id="recent-heading" className="font-semibold">
          Recently used
        </h2>
        <button
          type="button"
          onClick={() => {
            clearRecent();
            setTools([]);
          }}
          className="ml-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X aria-hidden="true" className="size-3" /> Clear
        </button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {tools.map((t, i) => (
          <li key={t.slug} style={stagger(i)} className="motion-pop">
            <Link
              href={`/${t.slug}`}
              className="motion-lift flex items-center gap-2.5 rounded-xl border border-border bg-card py-1.5 pl-1.5 pr-4 text-sm font-medium"
            >
              <ToolTile icon={t.icon} size="sm" />
              {t.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
