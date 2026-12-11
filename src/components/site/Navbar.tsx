"use client";

import { Blocks, Menu, Smile, SwatchBook } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger, NavigationMenuViewport } from "@/components/ui/navigation-menu";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { CATEGORIES, toolHref, toolsIn } from "@/tools/registry";
import { Logo } from "./Logo";
import { ModeSwitch } from "./ModeSwitch";
import { SiteSearch } from "./SiteSearch";

const stagger = (i: number) => ({ ["--i" as string]: i }) as CSSProperties;

/** The design kit, linked straight from the bar. */
const KIT = [
  { href: "/theme-builder", label: "Theme Builder", icon: SwatchBook, isNew: false },
  { href: "/components", label: "Components", icon: Blocks, isNew: true },
  { href: "/icons", label: "Icons", icon: Smile, isNew: true },
];

const NewTag = () => <span className="rounded-full bg-primary px-1.5 text-[10.5px] leading-4 font-semibold text-primary-foreground">New</span>;

export function Navbar() {
  const path = usePathname();
  const here = (href: string) => path === href || path.startsWith(`${href}/`);
  return (
    <header className="relative z-40 border-b border-border bg-background/85 backdrop-blur">
      <NavigationMenu delayDuration={80} skipDelayDuration={200} className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="PurpleTab by Eirfan, home" className="mr-2 rounded-lg">
          <Logo />
        </Link>

        <NavigationMenuList className="hidden md:flex">
          <NavigationMenuItem value="tools">
            <NavigationMenuTrigger>Tools</NavigationMenuTrigger>
            <NavigationMenuContent>
              <div className="mx-auto grid max-w-6xl grid-cols-5 gap-6 px-6 pt-6 pb-7">
                {CATEGORIES.map((c) => (
                  <div key={c.id} className={cn("flex min-w-0 flex-col", c.id === "code" && "-m-3.5 rounded-xl bg-accent p-3.5")}>
                    <p className={cn("text-xs font-semibold tracking-wider uppercase", c.id === "code" ? "text-accent-foreground" : "text-muted-foreground")}>{c.label}</p>
                    <p className="mt-0.5 mb-2.5 text-[12.5px] text-muted-foreground">{c.blurb}</p>
                    <ul className="flex flex-col gap-0.5">
                      {toolsIn(c.id).map((t, i) => (
                        <li key={t.slug}>
                          <NavigationMenuLink asChild>
                            <Link
                              href={toolHref(t)}
                              style={stagger(i)}
                              className="mega-item -mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors duration-200 hover:bg-muted focus-visible:bg-muted"
                            >
                              <t.icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                              <span className="min-w-0 truncate">{t.name}</span>
                            </Link>
                          </NavigationMenuLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </NavigationMenuContent>
          </NavigationMenuItem>
          {KIT.map((k) => (
            <NavigationMenuItem key={k.href}>
              <NavigationMenuLink asChild active={here(k.href)}>
                <Link
                  href={k.href}
                  aria-current={here(k.href) ? "page" : undefined}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground aria-[current=page]:text-foreground"
                >
                  {k.label}
                  {k.isNew && <NewTag />}
                </Link>
              </NavigationMenuLink>
            </NavigationMenuItem>
          ))}
        </NavigationMenuList>

        <div className="ml-auto flex items-center gap-2">
          <SiteSearch />
          <ModeSwitch />
          <Sheet>
            <SheetTrigger
              className="grid size-11 place-items-center rounded-lg border border-border text-foreground transition-colors duration-200 hover:bg-muted active:scale-95 md:hidden"
              aria-label="Open menu"
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent>
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Logo />
              <nav aria-label="Design kit" className="motion-enter flex flex-col gap-0.5 pt-2" style={stagger(1)}>
                {KIT.map((k) => (
                  <SheetClose asChild key={k.href}>
                    <Link href={k.href} className="flex items-center gap-2.5 rounded-lg px-2 py-2.5 font-semibold transition-colors duration-200 hover:bg-muted">
                      <k.icon aria-hidden="true" className="size-4.5 text-primary" />
                      {k.label}
                      {k.isNew && <NewTag />}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
              <nav aria-label="All tools" className="flex flex-col gap-5 pt-2">
                {CATEGORIES.map((c, ci) => (
                  <div key={c.id} className="motion-enter flex flex-col gap-1" style={stagger(ci + 2)}>
                    <p className="px-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{c.label}</p>
                    {toolsIn(c.id)
                      .filter((t) => !KIT.some((k) => k.href === toolHref(t)))
                      .map((t) => (
                        <SheetClose asChild key={t.slug}>
                          <Link href={toolHref(t)} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium transition-colors duration-200 hover:bg-muted">
                            <t.icon aria-hidden="true" className="size-4 text-primary" />
                            {t.name}
                          </Link>
                        </SheetClose>
                      ))}
                  </div>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
        <NavigationMenuViewport />
      </NavigationMenu>
    </header>
  );
}
