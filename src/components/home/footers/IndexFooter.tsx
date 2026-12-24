"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Logo } from "@/components/site/Logo";
import { GUIDE_LIST, guideHref, GUIDES_HREF } from "@/guides/list";
import { cn } from "@/lib/utils";
import { LIVE_TOOLS } from "@/tools/registry";
import { FOLDERS, shadesOf } from "../folders";
import { Fine, LinkList, PAGES, useLoop } from "./parts";
import "./footers.css";

const LAST = FOLDERS.length - 1;

/** A deep drawer of folders. The one in front drops to the back every few seconds, so each section has its turn. */
export function IndexFooter() {
  const box = useRef<HTMLDivElement>(null);
  const loop = useLoop(box);
  const [turns, setTurns] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!loop.run || held || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setTurns((t) => t + 1), 2600);
    return () => clearInterval(timer);
  }, [loop.run, held]);

  return (
    <footer className="ft ix">
      <AdSlot id="footer" className="mt-10" />
      <div className="ix-split">
        <div className="ix-say">
          <Logo />
          <p>Every tool in one drawer. Nothing you open leaves your device.</p>
          <div className="ix-lists">
            <LinkList title="Guides" links={[...GUIDE_LIST.map((g) => [g.title, guideHref(g)]), ["All guides", GUIDES_HREF]]} />
            <LinkList title="LocalTab" links={PAGES} />
          </div>
        </div>
        <div
          ref={box}
          className="ix-drawer"
          onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <nav aria-label="Tools">
            <ul>
              {FOLDERS.map((f, i) => {
                const d = (((i - turns) % FOLDERS.length) + FOLDERS.length) % FOLDERS.length;
                return (
                  <li key={f.id} className={cn("ix-folder", !d && "is-front", turns && d === LAST && "is-away")} style={{ ...shadesOf(f.id), "--d": d, "--c": i % 4 } as CSSProperties}>
                    <div className="ix-in">
                      <div className="ix-tab" aria-hidden="true">
                        {f.name}
                      </div>
                      <div className="ix-body">
                        <Link href={f.href} prefetch={false} className="ix-hit" aria-label={`${f.title}, ${f.count} tools`} />
                        <f.icon aria-hidden="true" />
                        <div aria-hidden="true">
                          <b>{f.title}</b>
                          <span>{f.line}</span>
                        </div>
                        <i aria-hidden="true">{f.count}</i>
                        {!d && (
                          <div className="ix-top">
                            {f.top.slice(0, 3).map((t) => (
                              <Link key={t.href} href={t.href} prefetch={false}>
                                {t.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="ix-face">
            <Link href="/tools">See all {LIVE_TOOLS.length} tools</Link>
          </div>
        </div>
      </div>
      <Fine loop={loop} />
    </footer>
  );
}
