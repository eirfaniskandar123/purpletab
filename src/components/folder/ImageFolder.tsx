"use client";

import { Upload } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { openAskTool } from "@/components/home/AskTool";
import { DropVeil, FileDialog, useFileDrop } from "@/components/site/FileStart";
import { setHandoff } from "@/lib/store/handoff";
import { cn } from "@/lib/utils";
import { kindOf, openWith } from "@/tools/open-with";
import { liveItemsOf, popularOf, sectionById } from "@/tools/sections";
import { type OwnPhoto, readPhoto } from "./own-photo";
import { PHOTO_ART } from "./photo-art";

const S = sectionById("image")!;
const POPULAR = popularOf(S).filter((i) => i.live);
/** The most used first, then the rest in the order of their groups. */
const TOOLS = [...POPULAR, ...liveItemsOf(S).filter((i) => !POPULAR.includes(i))].map((i) => ({
  ...i,
  slug: i.href.slice(1),
  big: POPULAR.includes(i),
  group: S.groups.find((g) => g.items.includes(i))!.name,
}));
const ALL = "All";
/** Phones have room for one word on each tab. */
const SHORT: Record<string, string> = { "Make smaller": "Smaller", "Change format": "Format", "Fix & edit": "Edit", "Make graphics": "Create" };
const TABS = [ALL, ...S.groups.map((g) => g.name)].map((name) => ({ name, short: SHORT[name] ?? name, count: name === ALL ? TOOLS.length : TOOLS.filter((t) => t.group === name).length }));

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(.22,1,.36,1)";

/** Shows once more what a tool does to the photo. */
function play(paper: Element, wait = 0) {
  if (calm()) return;
  paper.classList.remove("fp-play");
  void (paper as HTMLElement).offsetWidth; // so the same movement can start again
  (paper as HTMLElement).style.setProperty("--fp-wait", `${wait}s`);
  paper.classList.add("fp-play");
}

/**
 * The title and the open Image folder, with a paper for each tool. Tabs keep some of the papers. A photo that is chosen,
 * dropped or pasted stands on the papers of the tools that can open it, and goes along to the one that is picked.
 */
export function ImageFolder() {
  const grid = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [tab, setTab] = useState(ALL);
  const [files, setFiles] = useState<File[]>([]);
  const [photo, setPhoto] = useState<OwnPhoto | null>(null);
  /** Files that are asked about in the dialog instead. */
  const [asking, setAsking] = useState<File[]>([]);
  const [error, setError] = useState("");
  /** Counts the choices, so a slow photo never takes the place of a newer one. */
  const turn = useRef(0);

  const fits = useMemo(() => {
    if (!files.length) return null;
    const { tools } = openWith(files, S.id);
    return { slugs: new Set(tools.map((t) => t.slug)), count: tools.length };
  }, [files]);

  const clear = () => {
    turn.current++;
    setFiles([]);
    setPhoto(null);
  };
  const take = (list: File[], why: string) => {
    setError(why);
    if (!list.length) return;
    clear();
    const here = openWith(list, S.id).tools.some((t) => TOOLS.some((x) => x.slug === t.slug));
    // Other kinds of files, and pictures no image tool can open, get the list of tools that can.
    if (!here || !list.every((f) => kindOf(f) === "image")) return setAsking(list);
    const mine = turn.current;
    setFiles(list);
    readPhoto(list[0]).then(
      (p) => (mine === turn.current ? setPhoto(p) : URL.revokeObjectURL(p.url)),
      () => {
        if (mine !== turn.current) return;
        clear();
        setError("This browser can't show that picture. Try a JPG or PNG.");
      },
    );
  };
  const over = useFileDrop(take);

  useEffect(() => {
    if (!photo) return;
    let k = 0;
    for (const p of grid.current!.querySelectorAll(".fp-paper")) {
      const { top, bottom, width } = p.getBoundingClientRect();
      if (width && top < innerHeight && bottom > 0) play(p, k++ * 0.03);
    }
    return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  // Each picture shows its change once when it comes into view. Phones have no pointer to ask for it.
  useEffect(() => {
    const see = new IntersectionObserver(
      (list) => {
        let k = 0;
        for (const e of list)
          if (e.isIntersecting) {
            see.unobserve(e.target);
            play(e.target, 0.15 + k++ * 0.07);
          }
      },
      { threshold: 0.55 },
    );
    grid.current!.querySelectorAll(".fp-paper").forEach((p) => see.observe(p));
    return () => see.disconnect();
  }, []);

  /** Papers that stay move to their new place, and the others leave. */
  const show = (name: string) => {
    if (name === tab) return;
    const cells = [...grid.current!.children] as HTMLElement[];
    const was = new Map(cells.filter((c) => !c.hidden).map((c) => [c, c.getBoundingClientRect()]));
    flushSync(() => setTab(name));
    if (calm()) return;
    let k = 0;
    for (const c of cells) {
      if (c.hidden) continue;
      const now = c.getBoundingClientRect();
      const old = was.get(c);
      if (now.top > innerHeight + 200) continue;
      if (old) c.animate([{ transform: `translate(${old.left - now.left}px, ${old.top - now.top}px)` }, { transform: "none" }], { duration: 420, easing: EASE });
      else c.animate([{ transform: "translateY(40px) scale(.9)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 360, delay: k++ * 18, fill: "backwards", easing: EASE });
    }
  };

  const one = files.length === 1;
  const what = one ? "photo" : `${files.length} photos`;
  const vars = photo ? ({ "--fp-pic": `url("${photo.url}")`, "--fp-cut": `url("${photo.url}")`, "--fp-dots": `url("${photo.dots}")`, ...(!photo.clear && { "--fp-mask": "var(--fp-oval)" }) } as CSSProperties) : undefined;

  return (
    <div style={vars}>
      <div className="fp-head">
        <div>
          <h1>{S.title}</h1>
          <p className="fp-line" role="status">
            {!files.length ? S.line : photo ? `Pick what to do with your ${what}.` : `Opening your ${what}…`}
          </p>
          <div className="fp-pick">
            <input
              ref={input}
              type="file"
              multiple
              accept="image/*,.heic,.heif"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                take(Array.from(e.target.files ?? []), "");
                e.target.value = "";
              }}
            />
            <button ref={button} type="button" className="fp-go" onClick={() => input.current?.click()}>
              <Upload aria-hidden="true" />
              {files.length ? "Choose another" : "Choose a photo"}
            </button>
            {files.length ? (
              <>
                <span className="fp-file">{one ? files[0].name : what}</span>
                <button
                  type="button"
                  className="fp-undo"
                  onClick={() => {
                    clear();
                    button.current?.focus();
                  }}
                >
                  Use the balloon again
                </button>
              </>
            ) : (
              <span>It stays on your device.</span>
            )}
            {error && (
              <p role="alert" className="fp-error">
                {error}
              </p>
            )}
          </div>
        </div>
        <div className="fp-shot" aria-hidden="true">
          <i className="fp-photo" />
        </div>
      </div>

      <div className="fp-tabs" role="group" aria-label="Show">
        {TABS.map((t) => (
          <button key={t.name} type="button" aria-pressed={t.name === tab} onClick={() => show(t.name)}>
            <span className="fp-long">{t.name}</span>
            <span className="fp-short">{t.short}</span> <small>{t.count}</small>
          </button>
        ))}
      </div>
      <section className="fp-folder" aria-label="Tools">
        <ul ref={grid} className="fp-grid">
          {TOOLS.map((t) => {
            const fit = fits?.slugs.has(t.slug);
            return (
              <li key={t.slug} hidden={tab !== ALL && t.group !== tab} className={cn(t.big && "fp-big")}>
                <Link
                  href={t.href}
                  className="fp-paper"
                  onClick={() => fit && setHandoff(files)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && play(e.currentTarget)}
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && play(e.currentTarget)}
                >
                  {/* A tool that can't open the photo keeps the balloon, and opens empty. */}
                  <div className="fp-art" data-sample={(fits && !fit) || undefined} aria-hidden="true">
                    {PHOTO_ART[t.slug] ?? <t.icon className="fp-icon" />}
                  </div>
                  <div>
                    <b>{t.name}</b>
                    <p>{t.short}</p>
                  </div>
                </Link>
              </li>
            );
          })}
          <li>
            {fits ? (
              <button type="button" className="fp-ask" onClick={() => setAsking(files)}>
                <span>All {fits.count} tools</span>
                <span>for {one ? "this photo" : "these photos"}</span>
              </button>
            ) : (
              <button type="button" className="fp-ask" onClick={openAskTool}>
                <span>Missing a tool?</span>
                <span>Ask for it</span>
              </button>
            )}
          </li>
        </ul>
      </section>
      <DropVeil over={over} />
      <FileDialog files={asking} section={S.id} onClose={() => setAsking([])} onReturn={() => button.current?.focus({ preventScroll: true })} />
    </div>
  );
}
