"use client";

import { ChevronDown, LayoutGrid, Repeat, Shrink, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { GROUPS } from "../image-tools";
import { useOwnPhoto } from "../use-own-photo";
import { Top } from "./Top";

/** Four neighbours of the section's blue: front, back, and front while open. */
export const HUES: [string, string, string][] = [
  ["#5cc0ee", "#45abd9", "#7bcff5"],
  ["#53a0fd", "#418fea", "#6fafff"],
  ["#8f97ff", "#7a83ee", "#a6acff"],
  ["#4cc7cf", "#35b1ba", "#6bd6dc"],
];
export const hues = (i: number) => ({ "--front": HUES[i][0], "--back": HUES[i][1], "--lit": HUES[i][2] });
const WIDE = "(min-width: 1000px) and (hover: hover)";
const wide = () => matchMedia(WIDE).matches;
const SIGNS = [Shrink, Repeat, SlidersHorizontal, LayoutGrid];
/** Names on a closed folder. */
const SAID = 5;

/** Design 2: a folder for each kind of job. It opens like the ones on the homepage, and all its tools are inside. */
export function Folders() {
  const own = useOwnPhoto();
  const [open, setOpen] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = (i: number, wait = 0) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(i), wait);
  };
  return (
    <Top own={own}>
      <ul className="fi-folders" onPointerLeave={(e) => e.pointerType === "mouse" && wide() && show(-1, 180)}>
        {GROUPS.map((g, i) => {
          const names = g.tools.map((t) => t.name);
          const Sign = SIGNS[i];
          return (
            <li
              key={g.name}
              className={cn("fi-folder", open === i && "is-open", open >= 0 && i > open && "is-after")}
              style={{ "--i": i, ...hues(i) } as CSSProperties}
              onPointerEnter={(e) => e.pointerType === "mouse" && wide() && show(i, open < 0 ? 0 : 40)}
            >
              <span className="fi-tab" aria-hidden="true">
                {g.tools.length} tools
              </span>
              <div className="fi-body">
                <button
                  type="button"
                  className="fi-front"
                  aria-expanded={open === i}
                  onClick={(e) => show(open === i && !(wide() && e.detail) ? -1 : i)}
                >
                  <b>
                    {g.name}
                    <ChevronDown aria-hidden="true" />
                  </b>
                  <span className="fi-said">
                    <span className="fi-lines">
                      {names.slice(0, SAID).map((n) => (
                        <span key={n}>{n}</span>
                      ))}
                      {names.length > SAID && <span>and {names.length - SAID} more</span>}
                    </span>
                    {/* The same in one sentence, for phones. */}
                    <span className="fi-sentence">{names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : `${names[0]}, ${names[1]} and ${names[2]}`}</span>
                  </span>
                  <Sign className="fi-sign" aria-hidden="true" />
                </button>
                <div className="fi-in">
                  <div>
                    <ul className={cn("fi-sheet", g.tools.length > 6 && "is-many")}>
                      {g.tools.map((t) => (
                        <li key={t.slug}>
                          <Link href={t.href} onClick={() => own.bring(t.slug)}>
                            <t.icon aria-hidden="true" />
                            <span>
                              {t.name}
                              <small>{t.short}</small>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Top>
  );
}
