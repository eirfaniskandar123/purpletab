"use client";

import { ArrowRight, CircleAlert, CircleArrowUp, CircleCheck, Download, SwatchBook, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RELEASES, UI_VERSION, versionName } from "@/lib/ui-theme/versions";
import { cn } from "@/lib/utils";
import type { Library } from "./useLibrary";
import { useShownVersion } from "./useLibrary";

/** Hidden until the next version (per browser). */
const HIDE_KEY = "purpletab:whats-new-hidden";
const LATEST = RELEASES[0];
const LATEST_ADDS = RELEASES.find((r) => r.adds)?.adds;

function useHidden(): [boolean, () => void] {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try {
      setHidden(localStorage.getItem(HIDE_KEY) === String(UI_VERSION));
    } catch {
      /* storage blocked: show it */
    }
  }, []);
  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(HIDE_KEY, String(UI_VERSION));
    } catch {
      /* storage blocked: hidden for this page */
    }
  };
  return [hidden, hide];
}

/** The top of the right column on the component pages: what the latest version added, and whether your ui.css has it. */
export function WhatsNewCard({ lib }: { lib?: Library }) {
  const [hidden, hide] = useHidden();
  const shownVersion = useShownVersion();
  const version = lib ? lib.fileVersion : shownVersion;
  const old = version !== null && version < UI_VERSION;
  if (hidden) {
    return (
      <Link href="/components/whats-new" className="mb-5 flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-[13px] text-muted-foreground hover:text-foreground">
        <span className="rounded-full bg-primary/20 px-1.5 text-[10.5px] font-semibold text-accent-foreground">{versionName(UI_VERSION)}</span>
        What&apos;s new
        {old && <span className="ml-auto size-2 rounded-full bg-amber-400" aria-label="Your ui.css needs updating" />}
      </Link>
    );
  }
  return (
    <aside aria-label="What's new" className="mb-6 rounded-xl border border-primary/35 bg-linear-to-b from-primary/10 to-card p-3 text-[13px]">
      <div className="mb-2 flex items-center gap-1.5">
        <span className="rounded-full bg-primary/20 px-1.5 text-[10.5px] font-semibold text-accent-foreground">New</span>
        <b className="text-[13.5px]">Version {versionName(UI_VERSION)}</b>
        <button type="button" onClick={hide} aria-label="Hide until the next version" className="ml-auto grid rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      <ul className="mb-2.5 flex flex-col">
        {(LATEST.highlights ?? []).map(([label, note, href]) => (
          <li key={label}>
            <Link href={href} className="-mx-1.5 flex flex-col rounded-md px-1.5 py-1 hover:bg-muted">
              <span className="font-medium text-foreground">{label}</span>
              <span className="text-[11.5px] leading-snug text-muted-foreground">{note}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2 border-t border-border pt-2.5">
        {version === null ? (
          <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
            <CircleCheck className="size-4 shrink-0 text-success" aria-hidden="true" />
            <span>
              <b className="font-medium text-foreground">Default look</b> is always up to date
            </span>
          </p>
        ) : old ? (
          <>
            <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
              <CircleAlert className="size-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span>
                Your ui.css is <b className="font-medium text-foreground">{versionName(version)}</b>
              </span>
            </p>
            {lib ? (
              <button type="button" onClick={lib.downloadUpdated} className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-amber-400 px-2 text-[12.5px] font-semibold text-amber-950 hover:bg-amber-300">
                <Download className="size-3.5" aria-hidden="true" /> Update my ui.css
              </button>
            ) : (
              <Link href="/components/whats-new" className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-amber-400 px-2 text-[12.5px] font-semibold text-amber-950 hover:bg-amber-300">
                <Download className="size-3.5" aria-hidden="true" /> Update my ui.css
              </Link>
            )}
          </>
        ) : (
          <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
            <CircleCheck className="size-4 shrink-0 text-success" aria-hidden="true" />
            <span>
              Your ui.css is <b className="font-medium text-foreground">up to date</b>
            </span>
          </p>
        )}
      </div>
      <Link href="/components/whats-new" className="mt-2.5 inline-flex items-center gap-1 text-[12.5px] text-accent-foreground hover:text-foreground">
        Everything that changed <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </aside>
  );
}

/** Where the right column is hidden: one line above the page title. Not with an old file (the banner says it). */
export function WhatsNewLine({ lib }: { lib?: Library }) {
  const [hidden] = useHidden();
  const shownVersion = useShownVersion();
  const version = lib ? lib.fileVersion : shownVersion;
  if (hidden || (version !== null && version < UI_VERSION)) return null;
  return (
    <p className="mb-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-primary/35 bg-primary/8 px-3 py-2 text-sm xl:hidden">
      <span className="rounded-full bg-primary/20 px-1.5 text-[11px] font-semibold text-accent-foreground">New in {versionName(UI_VERSION)}</span>
      <span>{LATEST.title}.</span>
      <Link href="/components/whats-new" className="text-accent-foreground underline underline-offset-4 hover:text-foreground">
        What&apos;s new
      </Link>
    </p>
  );
}

/** Your ui.css is older than this site's: get the updated one (same settings, so the same look). */
export function UpdateBanner({ lib, className }: { lib: Library; className?: string }) {
  if (lib.fileVersion === null || lib.fileVersion >= UI_VERSION || !lib.file) return null;
  return (
    <div role="status" className={cn("my-4 flex gap-3 rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm", className)}>
      <CircleArrowUp className="mt-0.5 size-5 shrink-0 text-amber-400" aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-semibold text-foreground">
          Your ui.css ({lib.file.label}) is {versionName(lib.fileVersion)}. Version {versionName(UI_VERSION)} is out.
        </p>
        <p className="max-w-[72ch] text-amber-100/85">
          Version {versionName(UI_VERSION)} adds {LATEST_ADDS}. Anything new may not look right with your file until you replace it. The new file is made from the settings inside yours, so your colours, font and corners stay the same.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={lib.downloadUpdated} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-400 px-3 font-semibold text-amber-950 hover:bg-amber-300">
            <Download className="size-4" aria-hidden="true" /> Download the updated ui.css
          </button>
          <button type="button" onClick={lib.openInBuilder} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 font-medium hover:border-primary/60">
            <SwatchBook className="size-4" aria-hidden="true" /> Change it in Theme Builder first
          </button>
          <Link href="/components/whats-new" className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 font-medium hover:border-primary/60">
            What changed
          </Link>
        </div>
      </div>
    </div>
  );
}
