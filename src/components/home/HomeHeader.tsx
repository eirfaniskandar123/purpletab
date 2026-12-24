"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { RecentTools } from "@/components/home/RecentTools";
import { DropVeil, FileDialog, useFileDrop } from "@/components/site/FileStart";
import { Logo } from "@/components/site/Logo";
import { ModeSwitch } from "@/components/site/ModeSwitch";
import { openSiteSearch, SiteSearch } from "@/components/site/SiteSearch";
import { Button } from "@/components/ui/button";
import { setHandoff } from "@/lib/store/handoff";
import { cn } from "@/lib/utils";
import { openWith } from "@/tools/open-with";
import { LIVE_TOOLS, type ToolDef } from "@/tools/registry";
import { FOLDERS, folderFor, folderForTypes, KIND, ON_SHEET, toolsInFolder, WIDE } from "./folders";
import { LoosePapers } from "./LoosePapers";
import { papersOf } from "./loose";
import { PaperArt, PAPERS } from "./papers";
import "./folders.css";

const wide = () => matchMedia(WIDE).matches;

/** Files that were chosen or dropped, and the folder that opened for them. */
interface Picked {
  files: File[];
  at: number;
  here: ToolDef[];
  all: number;
}

/** The homepage's first screen: the bar, the search, and a drawer of folders, one for each section. */
export function HomeHeader() {
  const router = useRouter();
  const [open, setOpen] = useState(-1);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [asking, setAsking] = useState<File[]>([]);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Where the mouse was last, and until when it can rest on a folder without opening it. */
  const mouse = useRef({ x: -1, y: -1, quiet: 0 });
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => Object.assign(mouse.current, { x: e.clientX, y: e.clientY });
    window.addEventListener("pointermove", onMove);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  const show = (i: number, wait = 0) => {
    clearTimeout(timer.current);
    if (wait) timer.current = setTimeout(() => setOpen(i), wait);
    else setOpen(i);
  };
  const onMouse = (i: number) => (e: React.PointerEvent) => {
    // Folders also slide under a mouse that is standing still. Only a mouse that moves onto one opens it.
    const { x, y, quiet } = mouse.current;
    if (e.pointerType !== "mouse" || !wide() || (e.clientX === x && e.clientY === y) || e.timeStamp < quiet) return;
    show(i, 70);
  };
  /** Side by side, a folder is only open while it is pointed at. A folder with someone's file in it stays open. */
  const rest = (wait = 0) => wide() && show(picked?.at ?? -1, wait);
  const onLeave = (wait: number) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && !e.currentTarget.querySelector(":focus-visible")) rest(wait);
  };
  const onBlur = (e: React.FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(":hover")) rest();
  };
  const onKeys = (i: number) => (e: React.FocusEvent<HTMLElement>) => wide() && (e.target as HTMLElement).matches(":focus-visible") && show(i);

  const take = (files: File[], why: string) => {
    setError(why);
    setPicked(null);
    if (!files.length) return;
    const { tools } = openWith(files);
    const at = folderFor(tools);
    if (at < 0) return setAsking(files);
    const here = toolsInFolder(at, tools).slice(0, ON_SHEET);
    // Their pages are ready by the time one is picked, so the files are never left waiting.
    for (const t of here) router.prefetch(`/${t.slug}`);
    setPicked({ files, at, here, all: tools.length });
    mouse.current.quiet = performance.now() + 1200;
    show(at);
    if (!wide()) requestAnimationFrame(() => list.current?.children[at]?.scrollIntoView({ block: "center", behavior: "instant" }));
  };
  // The right folder opens while the files are still in the air.
  const [aim, setAim] = useState(-1);
  const over = useFileDrop(take, (types) => {
    const at = folderForTypes(types);
    setAim(at);
    if (at >= 0) {
      setPicked(null);
      mouse.current.quiet = performance.now() + 1200;
      show(at);
    }
  });
  // Carried off the page again: the folder closes.
  useEffect(() => {
    if (!over && aim >= 0 && !picked && wide()) setOpen(-1);
  }, [over, aim, picked]);
  const onArrows = (e: React.KeyboardEvent<HTMLUListElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step || !wide() || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    const hits = e.currentTarget.querySelectorAll<HTMLElement>(".home-hit");
    const i = (open + step + hits.length) % hits.length;
    hits[i].focus();
    show(i);
  };
  const what = picked && (picked.files.length === 1 ? picked.files[0].name : `${picked.files.length} files`);

  return (
    <div className="home-top" style={open >= 0 ? ({ "--kind": KIND[FOLDERS[open].id] } as CSSProperties) : undefined}>
      <header className="home-bar">
        <Link href="/" aria-label="LocalTab, home" className="rounded-lg">
          <Logo />
        </Link>
        <nav aria-label="Sections" onPointerLeave={onLeave(900)} onBlur={onBlur}>
          {FOLDERS.map((f, i) => (
            <Link key={f.id} href={f.href} prefetch={false} data-open={open === i || undefined} onPointerEnter={onMouse(i)} onFocus={onKeys(i)}>
              {f.name}
            </Link>
          ))}
        </nav>
        <SiteSearch button={false} />
        <ModeSwitch className="ml-auto size-11" />
      </header>

      <main id="main" className="home-main">
        <div className="home-say">
          <div>
            <h1>Free tools that work right here in this tab</h1>
            <p>Compress, convert and edit images, PDFs, spreadsheets and video. Your files never leave your device.</p>
          </div>
          <div className="home-start">
            <button type="button" className="home-find" onClick={openSiteSearch}>
              <Search aria-hidden="true" />
              <span>What do you want to do?</span>
              <kbd>Ctrl K</kbd>
            </button>
            <div className="home-pick">
              <input
                ref={input}
                type="file"
                multiple
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => {
                  take(Array.from(e.target.files ?? []), "");
                  e.target.value = "";
                }}
              />
              <Button ref={choose} className="h-12 rounded-xl bg-foreground px-5 text-base text-background hover:bg-foreground/85" onClick={() => input.current?.click()}>
                Choose files
              </Button>
              <p role="status">
                {picked ? (
                  <>
                    Opened {FOLDERS[picked.at].title} for <b>{what}</b>.
                  </>
                ) : (
                  <>
                    <span className="pointer-coarse:hidden">Or drop them anywhere.</span> The right folder opens.
                  </>
                )}
              </p>
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <RecentTools />
          </div>
        </div>

        <div className="home-drawer" onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={onLeave(280)} onBlur={onBlur}>
          <LoosePapers open={open} />
          <ul ref={list} className="home-folders" aria-label="Tools by section" onKeyDown={onArrows}>
            {FOLDERS.map((f, i) => {
              const mine = picked?.at === i ? picked : null;
              return (
                <li key={f.id} className={cn("home-folder", open === i && "is-open")} style={{ "--i": i, "--c": i % 3, "--push": open >= 0 && i > open ? 1 : 0 } as CSSProperties} onPointerEnter={onMouse(i)} onFocus={onKeys(i)}>
                  <div className="home-rise">
                    <div className="home-tab" aria-hidden="true">
                      <span>{f.name}</span>
                    </div>
                    <div className="home-back" aria-hidden="true" />
                    <div className="home-paper" aria-hidden="true" />
                    <div className="home-paper" aria-hidden="true" />
                    <Link
                      className="home-hit"
                      href={f.href}
                      prefetch={false}
                      aria-label={`${f.title}, ${f.count} tools`}
                      aria-expanded={open === i}
                      onClick={(e) => {
                        // On a phone a tap opens and closes the folder. "All 16 PDF tools" on its sheet goes to the section.
                        if (wide() ? open === i : e.ctrlKey || e.metaKey) return;
                        e.preventDefault();
                        show(open === i ? -1 : i);
                      }}
                    />
                    <div className="home-clip">
                      <div className="home-fold">
                        {open === i && (
                          <div className="home-peek" aria-hidden="true">
                            {papersOf(f.id).map((id) => PAPERS.find((p) => p.id === id)!).map((p) => (
                              <div key={p.id} style={{ width: Math.sqrt(p.size[0] / p.size[1]) * 72 }}>
                                <PaperArt paper={p} />
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="home-sheet">
                          {mine && <p>For {what}</p>}
                          {(mine ? mine.here.map((t) => ({ name: t.name, href: `/${t.slug}`, icon: t.icon })) : f.top).map((t) => (
                            <Link key={t.href} href={t.href} prefetch={false} onClick={() => mine && setHandoff(mine.files)}>
                              <t.icon aria-hidden="true" />
                              {t.name}
                            </Link>
                          ))}
                          {mine ? (
                            <button type="button" onClick={() => setAsking(mine.files)}>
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
            })}
          </ul>
        </div>

        <div className="home-lip">
          <p>
            <b>{LIVE_TOOLS.length} tools</b>, <span className="whitespace-nowrap">no sign-up</span> and <span className="whitespace-nowrap">no watermark</span>
          </p>
          <Link href="/tools">See all tools</Link>
        </div>
        <DropVeil over={over} text={aim >= 0 ? `Let go to open ${FOLDERS[aim].title}` : undefined} />
        <FileDialog files={asking} onClose={() => setAsking([])} onReturn={() => choose.current?.focus()} />
      </main>
    </div>
  );
}
