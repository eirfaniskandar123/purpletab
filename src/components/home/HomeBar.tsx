"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/site/Logo";
import { ModeSwitch } from "@/components/site/ModeSwitch";
import { SiteMenu } from "@/components/site/SiteMenu";
import { openSiteSearch, SiteSearch } from "@/components/site/SiteSearch";
import { MenuFolder } from "./MenuFolder";

/**
 * The homepage's bar. It lies on the first screen and scrolls away with it, so the folders keep the room. At the footer it
 * slides in from the top, so the search and the menu are at hand there too.
 */
export function HomeBar() {
  const [at, setAt] = useState<"page" | "in" | "out">("page");
  useEffect(() => {
    const foot = document.querySelector(".home-foot");
    if (!foot) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const see = new IntersectionObserver(([e]) => setAt((was) => (e.intersectionRatio >= 0.45 ? "in" : was === "in" && !calm ? "out" : "page")), { threshold: 0.45 });
    see.observe(foot);
    return () => see.disconnect();
  }, []);

  return (
    <header className="home-bar" data-at={at} onAnimationEnd={() => at === "out" && setAt("page")}>
      <Link href="/" aria-label="LocalTab, home" className="rounded-lg">
        <Logo />
      </Link>
      <SiteSearch button={false} />
      <button type="button" className="home-find" onClick={openSiteSearch}>
        <Search aria-hidden="true" />
        <span>What do you want to do?</span>
        <kbd aria-hidden="true">Ctrl K</kbd>
      </button>
      <ModeSwitch className="size-11" />
      <SiteMenu className="home-menu" Side={MenuFolder} />
    </header>
  );
}
