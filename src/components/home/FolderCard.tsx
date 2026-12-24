"use client";

import Link from "next/link";
import { type CSSProperties, memo } from "react";
import { setHandoff } from "@/lib/store/handoff";
import { cn } from "@/lib/utils";
import type { ToolDef } from "@/tools/registry";
import { type Folder, KIND, shadesOf } from "./folders";
import { papersOf } from "./loose";
import { PaperArt, PAPERS } from "./papers";

/** Files that were chosen or dropped, and the folder that opened for them. */
export interface Picked {
  files: File[];
  /** The files' name, or how many there are. */
  what: string;
  at: number;
  here: ToolDef[];
  all: number;
}

interface Props {
  folder: Folder;
  i: number;
  open: boolean;
  /** Stands after the open folder, so it moves over. */
  after: boolean;
  /** Shows its papers inside, for the stack on phones. */
  peek: boolean;
  mine: Picked | null;
  onAll: (files: File[]) => void;
}

/** One folder. Only the folders that change are drawn again, so opening one stays quick. HomeHeader handles the pointer. */
export const FolderCard = memo(function FolderCard({ folder: f, i, open, after, peek, mine, onAll }: Props) {
  return (
    <li className={cn("home-folder", open && "is-open", after && "is-after")} data-i={i} style={{ "--i": i, "--c": i % 3, ...shadesOf(f.id) } as CSSProperties}>
      <div className="home-rise">
        <div className="home-tab" aria-hidden="true">
          <span>{f.name}</span>
        </div>
        <div className="home-back" aria-hidden="true" />
        <div className="home-paper" aria-hidden="true" />
        <div className="home-paper" aria-hidden="true" />
        <Link className="home-hit" href={f.href} prefetch={false} aria-label={`${f.title}, ${f.count} tools`} aria-expanded={open} />
        <div className="home-clip">
          <div className="home-fold">
            {open && peek && (
              <div className="home-peek" aria-hidden="true" style={{ "--kind": KIND[f.id] } as CSSProperties}>
                {papersOf(f.id).map((id) => (
                  <div key={id} style={{ width: Math.sqrt(PAPERS[id].size[0] / PAPERS[id].size[1]) * 72 }}>
                    <PaperArt id={id} />
                  </div>
                ))}
              </div>
            )}
            <div className="home-sheet">
              {mine && <p>For {mine.what}</p>}
              {(mine ? mine.here.map((t) => ({ name: t.name, href: `/${t.slug}`, icon: t.icon })) : f.top).map((t) => (
                <Link key={t.href} href={t.href} prefetch={false} onClick={() => mine && setHandoff(mine.files)}>
                  <t.icon aria-hidden="true" />
                  {t.name}
                </Link>
              ))}
              {mine ? (
                <button type="button" onClick={() => onAll(mine.files)}>
                  All {mine.all} tools for {mine.files.length === 1 ? "this file" : "these files"}
                </button>
              ) : (
                <Link href={f.href} prefetch={false} className="home-all">
                  {f.all}
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="home-front" aria-hidden="true">
          <f.icon />
          <div>
            <b>{f.title}</b>
            <span>{f.line}</span>
          </div>
          <i>{f.count} tools</i>
        </div>
      </div>
    </li>
  );
});
