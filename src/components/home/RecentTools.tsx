"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clearRecent, readRecent } from "@/lib/store/recent";
import { getTool, type ToolDef } from "@/tools/registry";

const SHOWN = 3;

/** The last tools opened in this browser, newest first. Nothing is shown on a first visit. */
export function RecentTools() {
  const [tools, setTools] = useState<ToolDef[]>([]);

  useEffect(() => {
    setTools(readRecent().map(getTool).filter((t): t is ToolDef => !!t).slice(0, SHOWN));
  }, []);

  if (!tools.length) return null;
  return (
    <section aria-label="Your recent tools" className="home-recent">
      <span>Used last</span>
      {tools.map((t) => (
        <Link key={t.slug} href={`/${t.slug}`}>
          {t.name}
        </Link>
      ))}
      <button
        type="button"
        onClick={() => {
          clearRecent();
          setTools([]);
        }}
      >
        Clear
      </button>
    </section>
  );
}
