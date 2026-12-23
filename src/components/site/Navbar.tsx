"use client";

import { ArrowRight, BookOpen, ChevronDown, type LucideIcon, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { GUIDE_LIST, GUIDES_HREF, GUIDES_LINE } from "@/guides/list";
import { cn } from "@/lib/utils";
import { AI_HREF, AI_ICON, AI_LINE, AI_SHORT, AI_TOOLS } from "@/tools/ai-tools";
import { barSections, hasPage, liveItemsOf, moreSections, popularOf, type Section, sectionOfHref } from "@/tools/sections";
import { Logo } from "./Logo";
import { ModeSwitch } from "./ModeSwitch";
import { SiteSearch } from "./SiteSearch";

/** Where a section's link goes: its page, or its first tool until it has a page. */
const sectionLink = (s: Section) => (hasPage(s) ? s.href : (liveItemsOf(s)[0]?.href ?? s.href));

/** The phone menu, in the same order as the bar: the main sections, AI tools, the rest, then the guides. */
function phoneRows() {
  const row = (s: Section) => ({ name: s.name, href: sectionLink(s), icon: s.icon, line: `${s.line} ${liveItemsOf(s).length} tools.` });
  return [...barSections().map(row), { name: "AI tools", href: AI_HREF, icon: AI_ICON, line: `${AI_SHORT} ${AI_TOOLS.length} tools.` }, ...moreSections().map(row), { name: "Guides", href: GUIDES_HREF, icon: BookOpen, line: GUIDES_LINE }];
}

/** The small drawing at the top of a preview: the section's sign with three of its tools around it. */
function Picture({ icon: Big, around: pop }: { icon: LucideIcon; around: { name: string; icon: LucideIcon }[] }) {
  return (
    <div className="relative h-28 overflow-hidden border-b border-border bg-muted" aria-hidden="true">
      <span className="absolute left-1/2 top-1/2 grid size-18 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl border border-border bg-card">
        <Big className="size-9" />
        <i className="absolute -right-1 -top-1 size-3 rounded-full bg-cta" />
      </span>
      {pop.map((p, i) => {
        const I = p.icon;
        const at = ["left-[18%] top-5", "right-[22%] top-3", "right-[14%] bottom-4"][i];
        return (
          <span key={p.name} className={cn("absolute grid size-10 place-items-center rounded-xl border border-border bg-card", at)}>
            <I className="size-4.5" />
          </span>
        );
      })}
    </div>
  );
}

function Preview({ id, onPick }: { id: string; onPick: () => void }) {
  if (id === "more") {
    return (
      <div className="p-4">
        <p className="font-semibold">More sections</p>
        <p className="mt-1 text-sm text-muted-foreground">The other sections, kept here so the bar stays short.</p>
        <div className="mt-3 flex flex-col gap-1">
          <Link href={AI_HREF} onClick={onPick} className="flex items-start gap-3 rounded-lg p-2 hover:bg-muted lg:hidden">
            <AI_ICON className="mt-0.5 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0">
              <b className="block font-semibold">AI tools</b>
              <span className="text-[13px] text-muted-foreground">{AI_SHORT}</span>
            </span>
            <span className="ml-auto font-mono text-xs text-muted-foreground">{AI_TOOLS.length}</span>
          </Link>
          {moreSections().map((s) => (
            <Link key={s.id} href={sectionLink(s)} onClick={onPick} className="flex items-start gap-3 rounded-lg p-2 hover:bg-muted">
              <s.icon className="mt-0.5 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0">
                <b className="block font-semibold">{s.name}</b>
                <span className="text-[13px] text-muted-foreground">{s.line}</span>
              </span>
              <span className="ml-auto font-mono text-xs text-muted-foreground">{liveItemsOf(s).length}</span>
            </Link>
          ))}
          <Link href={GUIDES_HREF} onClick={onPick} className="flex items-start gap-3 rounded-lg p-2 hover:bg-muted">
            <BookOpen className="mt-0.5 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0">
              <b className="block font-semibold">Guides</b>
              <span className="text-[13px] text-muted-foreground">{GUIDES_LINE}</span>
            </span>
            <span className="ml-auto font-mono text-xs text-muted-foreground">{GUIDE_LIST.length}</span>
          </Link>
        </div>
      </div>
    );
  }
  const s = barSections().find((b) => b.id === id);
  // AI tools has its own page and gathers tools from several sections.
  const top = AI_TOOLS.slice(0, 3).map((t) => ({ name: t.name, icon: t.icon, href: `/${t.slug}`, live: true }));
  const { icon, title, line, count, href, popular } = s ? { icon: s.icon, title: s.title, line: s.line, count: liveItemsOf(s).length, href: s.href, popular: popularOf(s) } : { icon: AI_ICON, title: "AI tools", line: AI_LINE, count: AI_TOOLS.length, href: AI_HREF, popular: top };
  return (
    <>
      <Picture icon={icon} around={popular} />
      <div className="p-4">
        <p className="text-lg font-semibold tracking-tight">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{line}</p>
        <p className="mt-2 text-[13px] text-muted-foreground">{count} tools · runs in your browser</p>
        <div className="-mx-2 mt-2 flex flex-col">
          {popular
            .filter((p) => p.live)
            .map((p) => (
              <Link key={p.name} href={p.href} onClick={onPick} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[14.5px] hover:bg-muted">
                <p.icon className="size-4 text-muted-foreground" aria-hidden="true" />
                {p.name}
              </Link>
            ))}
        </div>
        <Link href={href} onClick={onPick} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4 hover:decoration-cta">
          Open {title} <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </>
  );
}

/** The site's top bar: sections with a small preview on hover, search and the mode switch. */
export function Navbar() {
  const path = usePathname();
  const here = sectionOfHref(path)?.id;
  const [open, setOpen] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const bar = useRef<HTMLDivElement>(null);
  const items = [...barSections().map((s) => ({ id: s.id as string, name: s.name, href: s.href })), { id: "ai", name: "AI tools", href: AI_HREF }, ...(moreSections().length ? [{ id: "more", name: "More", href: "" }] : [])];

  useEffect(() => setOpen(null), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const show = (id: string, el: HTMLElement) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => {
        const box = bar.current?.getBoundingClientRect();
        const at = el.getBoundingClientRect();
        if (box) setLeft(Math.max(0, Math.min(box.width - 380, at.left - box.left - 12)));
        setOpen(id);
      },
      open ? 0 : 120,
    );
  };
  const hide = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(null), 160);
  };

  return (
    <>
      <header className="relative z-40 border-b border-border bg-card">
        <div ref={bar} className="relative mx-auto flex h-16 max-w-7xl items-center gap-1 px-4 sm:px-6" onPointerLeave={hide}>
          <Link href="/" aria-label="LocalTab, home" className="mr-4 rounded-lg">
            <Logo />
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-0.5 md:flex">
            {items.map((it) => {
              const isMore = it.id === "more";
              const current = isMore ? path.startsWith(GUIDES_HREF) || (!!here && !barSections().some((b) => b.id === here)) : it.id === "ai" ? path === AI_HREF : here === it.id;
              const cls = cn(
                "relative inline-flex h-10 items-center gap-1 rounded-lg px-3 text-[14.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                open === it.id && "bg-muted text-foreground",
                current && "text-foreground after:absolute after:inset-x-3 after:-bottom-3 after:h-0.75 after:rounded-full after:bg-foreground",
                // Between tablets and laptops there's no room: it's under More there.
                it.id === "ai" && "hidden lg:inline-flex",
              );
              const handlers = {
                onPointerEnter: (e: React.PointerEvent<HTMLElement>) => e.pointerType !== "touch" && show(it.id, e.currentTarget),
                onFocus: (e: React.FocusEvent<HTMLElement>) => e.currentTarget.matches(":focus-visible") && show(it.id, e.currentTarget),
              };
              return isMore ? (
                <button key="more" type="button" aria-expanded={open === "more"} onClick={(e) => (open === "more" ? setOpen(null) : show("more", e.currentTarget))} className={cls} {...handlers}>
                  More <ChevronDown className="size-3.5" aria-hidden="true" />
                </button>
              ) : (
                <Link key={it.id} href={it.href} aria-current={current ? "page" : undefined} className={cls} {...handlers}>
                  {it.name}
                </Link>
              );
            })}
          </nav>
          {open && (
            <div
              role="region"
              aria-label="Section preview"
              onPointerEnter={() => clearTimeout(timer.current)}
              className="motion-safe:animate-[pop-in_.18s_ease-out] absolute top-[68px] z-50 w-[380px] overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
              style={{ left }}
            >
              <Preview id={open} onPick={() => setOpen(null)} />
            </div>
          )}
          <div className="ml-auto flex items-center gap-1.5">
            <SiteSearch />
            <ModeSwitch />
            <Sheet>
              <SheetTrigger className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-[15px] font-medium md:hidden" aria-label="Open menu">
                <Menu className="size-4" aria-hidden="true" /> Menu
              </SheetTrigger>
              <SheetContent>
                <SheetTitle>Sections</SheetTitle>
                <nav aria-label="All sections" className="flex flex-col gap-2 pt-2">
                  {phoneRows().map((r) => (
                    <SheetClose asChild key={r.name}>
                      <Link href={r.href} className="flex items-start gap-3 rounded-xl bg-muted p-3">
                        <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-card">
                          <r.icon className="size-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <b className="block font-semibold">{r.name}</b>
                          <span className="text-[13px] text-muted-foreground">{r.line}</span>
                        </span>
                      </Link>
                    </SheetClose>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
      {open && <div aria-hidden="true" className="fixed inset-x-0 bottom-0 top-16 z-30 bg-black/20 backdrop-blur-[3px] dark:bg-black/45" onPointerEnter={hide} onClick={() => setOpen(null)} />}
    </>
  );
}
