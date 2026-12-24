"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { FolderCard, type Picked } from "@/components/home/FolderCard";
import { RecentTools } from "@/components/home/RecentTools";
import { DropVeil, FileDialog, useFileDrop } from "@/components/site/FileStart";
import { Logo } from "@/components/site/Logo";
import { ModeSwitch } from "@/components/site/ModeSwitch";
import { openSiteSearch, SiteSearch } from "@/components/site/SiteSearch";
import { Button } from "@/components/ui/button";
import { openWith } from "@/tools/open-with";
import { LIVE_TOOLS } from "@/tools/registry";
import { FOLDERS, folderFor, folderForTypes, KIND, ON_SHEET, toolsInFolder, WIDE } from "./folders";
import { LoosePapers } from "./LoosePapers";
import { useWide } from "./useWide";
import "./folders.css";

const wide = () => matchMedia(WIDE).matches;

/** The homepage's first screen: a small bar, the search, and a drawer of folders, one for each section. */
export function HomeHeader() {
  const router = useRouter();
  const big = useWide();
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
  const folderAt = (e: React.SyntheticEvent) => (e.target as Element).closest<HTMLElement>(".home-folder");
  const onOver = (e: React.PointerEvent) => {
    const li = folderAt(e);
    // Folders also slide under a mouse that is standing still. Only a mouse that moves onto one opens it.
    const { x, y, quiet } = mouse.current;
    if (!li || li.contains(e.relatedTarget as Node | null) || e.pointerType !== "mouse" || !wide() || (e.clientX === x && e.clientY === y) || e.timeStamp < quiet) return;
    // At once when none is open. Between folders a moment, so a mouse on its way past doesn't open them all.
    show(Number(li.dataset.i), open < 0 ? 0 : 35);
  };
  /** On a phone a tap opens and closes the folder. "All 16 PDF tools" on its sheet goes to the section. */
  const onHit = (e: React.MouseEvent) => {
    if (!(e.target as Element).closest(".home-hit")) return;
    const i = Number(folderAt(e)?.dataset.i);
    if (wide() ? open === i : e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    show(open === i ? -1 : i);
  };
  /** Side by side, a folder is only open while it is pointed at. A folder with someone's file in it stays open. */
  const rest = (wait = 0) => wide() && show(picked?.at ?? -1, wait);
  const onLeave = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && !e.currentTarget.querySelector(":focus-visible")) rest(180);
  };
  const onBlur = (e: React.FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(":hover")) rest();
  };
  const onKeys = (e: React.FocusEvent) => {
    const li = folderAt(e);
    if (li && wide() && (e.target as Element).matches(":focus-visible")) show(Number(li.dataset.i));
  };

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
    setPicked({ files, what: files.length === 1 ? files[0].name : `${files.length} files`, at, here, all: tools.length });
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

  return (
    <div className="home-top">
      {/* The page takes on the colour of the open folder. */}
      <div className={open >= 0 ? "home-tint is-on" : "home-tint"} style={open >= 0 ? ({ "--kind": KIND[FOLDERS[open].id] } as CSSProperties) : undefined} aria-hidden="true" />
      <header className="home-bar">
        <Link href="/" aria-label="LocalTab, home" className="rounded-lg">
          <Logo />
        </Link>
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
                    Opened {FOLDERS[picked.at].title} for <b>{picked.what}</b>.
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

        <div className="home-drawer" onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={onLeave} onBlur={onBlur}>
          <LoosePapers open={open} />
          <ul ref={list} className="home-folders" aria-label="Tools by section" onKeyDown={onArrows} onPointerOver={onOver} onFocus={onKeys} onClickCapture={onHit}>
            {FOLDERS.map((f, i) => (
              <FolderCard key={f.id} folder={f} i={i} open={open === i} after={open >= 0 && i > open} peek={!big} mine={picked?.at === i ? picked : null} onAll={setAsking} />
            ))}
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
