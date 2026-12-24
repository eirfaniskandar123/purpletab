"use client";

import { type ReactNode, useEffect, useState } from "react";
import { Segmented } from "@/components/ui/segmented";

const NAMES = { folder: "1 Folder", lines: "2 Lines", name: "3 Name" };
type Idea = keyof typeof NAMES;
const ALL = Object.keys(NAMES) as Idea[];

/** The footers one at a time, under the real homepage. The address keeps the one that shows, such as /footers#lines. */
export function FooterIdeas({ footers }: { footers: Record<Idea, ReactNode> }) {
  const [idea, setIdea] = useState<Idea>("folder");
  const show = (to: Idea) => {
    setIdea(to);
    history.replaceState(null, "", `#${to}`);
    requestAnimationFrame(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  };
  useEffect(() => {
    const asked = location.hash.slice(1) as Idea;
    show(ALL.includes(asked) ? asked : "folder");
  }, []);

  return (
    <>
      <div className="fixed inset-x-3 top-3 z-[70] mx-auto max-w-md rounded-xl border border-border bg-card p-1 shadow-lg">
        <Segmented label="Footer" value={idea} onChange={show} options={ALL.map((value) => ({ value, label: NAMES[value] }))} />
      </div>
      <div key={idea}>
        {footers[idea]}
      </div>
    </>
  );
}
