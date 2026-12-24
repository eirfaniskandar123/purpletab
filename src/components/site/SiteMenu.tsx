"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { BookOpen, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ComponentType, type CSSProperties, useEffect, useRef, useState } from "react";
import { shadesOf } from "@/components/home/shades";
import { GUIDE_LIST, GUIDES_HREF } from "@/guides/list";
import { AI_HREF, AI_ICON, AI_TOOLS } from "@/tools/ai-tools";
import { barSections, hasPage, liveItemsOf, moreSections, type Section, sectionOfHref } from "@/tools/sections";
import { Logo } from "./Logo";
import "./menu.css";

/** Where a section's link goes: its page, or its first tool until it has a page. */
export const sectionLink = (s: Section) => (hasPage(s) ? s.href : (liveItemsOf(s)[0]?.href ?? s.href));

/** The menu, in the same order as the bar: the main sections, AI tools, the rest, then the guides. */
function menuRows() {
  const row = (s: Section) => ({ id: s.id as string, name: s.name, href: sectionLink(s), icon: s.icon, count: liveItemsOf(s).length, of: "tools" });
  return [
    ...barSections().map(row),
    { id: "ai", name: "AI tools", href: AI_HREF, icon: AI_ICON, count: AI_TOOLS.length, of: "tools" },
    ...moreSections().map(row),
    { id: "guides", name: "Guides", href: GUIDES_HREF, icon: BookOpen, count: GUIDE_LIST.length, of: "guides" },
  ];
}

const MORE = [
  ["All tools", "/tools"],
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
];

const ROWS = menuRows();

/** The folders that rise before the menu does. */
const RISING = ["creator", "pdf", "image"];

/** The row a page belongs to. */
const rowOf = (path: string) => (path === AI_HREF ? "ai" : path.startsWith(GUIDES_HREF) ? "guides" : sectionOfHref(path)?.id);

/**
 * The Menu button, and the menu that covers the screen: folders rise from below, and the last one holds every section.
 * Wide screens list the names, with `Side` next to them: a picture of the section that is pointed at. Smaller screens show each
 * section as a small folder, which opens by itself because a finger can't point.
 */
export function SiteMenu({ className, Side }: { className?: string; Side?: ComponentType<{ id: string | null }> }) {
  const path = usePathname();
  const here = rowOf(path);
  const [open, setOpen] = useState(false);
  const [lit, setLit] = useState<string | null>(null);
  // Close stands exactly where Menu was: the bars it opens from differ in height and padding.
  const [place, setPlace] = useState<CSSProperties>({});
  const button = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  // The menu stays until the next page is there, so the old one doesn't show again in between.
  useEffect(() => setOpen(false), [path]);

  const turn = (to: boolean) => {
    if (to && button.current) {
      const r = button.current.getBoundingClientRect();
      setPlace({ top: Math.max(r.top, 8), right: innerWidth - r.right, height: r.height, minWidth: r.width });
      setLit(null);
    }
    setOpen(to);
  };

  return (
    <Dialog.Root open={open} onOpenChange={turn}>
      <Dialog.Trigger ref={button} className={className} aria-label="Open menu">
        <Menu className="size-4" aria-hidden="true" /> <span>Menu</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        {/* Nothing to see: Radix keeps the page behind from scrolling through this layer. */}
        <Dialog.Overlay className="menu-under" />
        <Dialog.Content
          className="menu"
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            close.current?.focus();
          }}
        >
          <Dialog.Title className="sr-only">Menu</Dialog.Title>
          {RISING.map((id, i) => (
            <div key={id} className="menu-rising" style={{ "--i": i, ...shadesOf(id) } as CSSProperties} aria-hidden="true" />
          ))}
          <div className="menu-page">
            <div className="menu-scroll">
              <div className="menu-top">
                <Link href="/" aria-label="LocalTab, home" className="rounded-lg" onClick={() => path === "/" && setOpen(false)}>
                  <Logo />
                </Link>
              </div>
              <nav aria-label="All sections" className="menu-list">
                <ul onPointerLeave={() => setLit(null)}>
                  {ROWS.map((r, i) => (
                    <li key={r.id} style={{ "--i": i, ...shadesOf(r.id) } as CSSProperties}>
                      <Link
                        href={r.href}
                        className="menu-row"
                        data-lit={lit === r.id || undefined}
                        data-here={here === r.id || undefined}
                        aria-current={path === r.href ? "page" : undefined}
                        onPointerEnter={(e) => e.pointerType === "mouse" && setLit(r.id)}
                        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setLit(r.id)}
                        onBlur={() => setLit(null)}
                        onClick={() => (path === r.href ? setOpen(false) : setLit(r.id))}
                      >
                        <span className="menu-folder" aria-hidden="true">
                          <em className="mf-back" />
                          <em className="mf-papers" />
                          <em className="mf-front">
                            <r.icon />
                          </em>
                        </span>
                        <span className="menu-name">{r.name}</span>
                        <i>
                          {r.count}
                          <span className="sr-only"> {r.of}</span>
                        </i>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p>
                  {MORE.map(([name, href]) => (
                    <Link key={href} href={href} onClick={() => path === href && setOpen(false)}>
                      {name}
                    </Link>
                  ))}
                </p>
              </nav>
              {Side && <Side id={lit} />}
            </div>
          </div>
          <Dialog.Close ref={close} className="menu-close" style={place}>
            <span aria-hidden="true" className="menu-x" />
            Close
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
