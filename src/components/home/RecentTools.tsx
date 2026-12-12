"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { clearRecent, readRecent } from "@/lib/store/recent";
import { getTool, type ToolDef } from "@/tools/registry";

/** Tools opened before in this browser, newest first. Nothing is shown on a first visit. */
export function RecentTools() {
  const [tools, setTools] = useState<ToolDef[]>([]);

  useEffect(() => {
    setTools(readRecent().map(getTool).filter((t): t is ToolDef => !!t));
  }, []);

  if (!tools.length) return null;
  return (
    <section aria-labelledby="recent-heading" className="motion-enter">
      <div className="mb-3 mt-10 flex items-center justify-between gap-3">
        <h2 id="recent-heading" className="text-xl font-semibold tracking-tight">
          Your recent tools
        </h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            clearRecent();
            setTools([]);
          }}
        >
          <X /> Clear
        </Button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {tools.map((t) => (
          <li key={t.slug}>
            <Link href={`/${t.slug}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium hover:border-muted-foreground">
              <t.icon className="size-4 text-muted-foreground" aria-hidden="true" />
              {t.name}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[13px] text-muted-foreground">This list is kept in this browser only.</p>
    </section>
  );
}
