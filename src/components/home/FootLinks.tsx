"use client";

import { BookOpen, Info, type LucideIcon, Mail, Scale, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { GUIDES_HREF } from "@/guides/list";
import { shadesOf } from "./folders";

/** Name, address, icon, and the section whose colour its tab has. */
const LINKS: [string, string, LucideIcon, string][] = [
  ["Guides", GUIDES_HREF, BookOpen, "image"],
  ["About", "/about", Info, "creator"],
  ["Contact", "/contact", Mail, "design"],
  ["Privacy", "/privacy", ShieldCheck, "data"],
  ["Terms", "/terms", Scale, "bootstrap"],
];

/**
 * The links in the footer's last line. Pointed at, a folder tab comes up behind one and its icon hops. Phones show the icons
 * alone: the first tap shows the name, and the second opens the page.
 */
export function FootLinks() {
  const [named, setNamed] = useState("");
  const touch = useRef(false);
  useEffect(() => {
    if (!named) return;
    const away = (e: PointerEvent) => !(e.target as Element).closest?.(".foot-link") && setNamed("");
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [named]);

  return (
    <nav aria-label="LocalTab">
      {LINKS.map(([name, href, Icon, section]) => (
        <Link
          key={href}
          href={href}
          className="foot-link"
          data-named={named === href || undefined}
          style={shadesOf(section) as CSSProperties}
          onPointerDown={(e) => {
            touch.current = e.pointerType === "touch";
          }}
          onClick={(e) => {
            // The keyboard and screen readers send no touch, so for them it opens at once.
            const tapped = touch.current;
            touch.current = false;
            if (!tapped || named === href || !matchMedia("(max-width: 760px)").matches) return;
            e.preventDefault();
            setNamed(href);
          }}
        >
          <Icon aria-hidden="true" />
          <span>
            <span>{name}</span>
          </span>
        </Link>
      ))}
    </nav>
  );
}
