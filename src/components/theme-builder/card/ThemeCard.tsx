"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DETAILS_ID, chipId } from "./Chip";

export interface CardDetails {
  /** The chip it belongs to. */
  key: string;
  /** Text, or your own control (the name field of a colour of your own). */
  title: ReactNode;
  sub?: string;
  /** The big swatch or glyph left of the title. */
  lead?: ReactNode;
  body: ReactNode;
}

/**
 * One card for a step: your theme on the left, the settings as chips in the middle, and the details
 * of the chip you clicked sliding in on the right. Under 1060px the details open below, and under
 * 760px everything stacks. The slide is off for people who ask for less motion.
 */
export function ThemeCard({ label, left, children, details, onClose, pinned }: { label: string; left: ReactNode; children: ReactNode; details: CardDetails | null; onClose: () => void; /** The panel stays open (Export), so it has no close button. */ pinned?: boolean }) {
  const open = details !== null;
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // While the panel slides shut it keeps showing what it had, so it doesn't empty out as it goes.
  const last = useRef<CardDetails | null>(null);
  if (details) last.current = details;
  // ...then drops it once it is shut, so a closed card holds no stale controls.
  const [gone, setGone] = useState(true);
  useEffect(() => {
    if (open) {
      setGone(false);
      return;
    }
    const t = setTimeout(() => setGone(true), 400);
    return () => clearTimeout(t);
  }, [open]);
  const shown = details ?? (gone ? null : last.current);

  // Opening, or switching to another chip, moves focus to the details so the keyboard follows.
  const openKey = details?.key;
  useEffect(() => {
    if (!openKey || pinned) return;
    const id = requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>("[data-details-title]")?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, [openKey, pinned]);

  const close = () => {
    const key = details?.key;
    onClose();
    // Focus goes back to the chip that opened it.
    if (key) requestAnimationFrame(() => document.getElementById(chipId(key))?.focus());
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !open || pinned || e.defaultPrevented) return;
    // A colour picker or menu inside the card closes first.
    if ((e.target as Element).closest('[role="dialog"],[role="listbox"],[role="menu"]')) return;
    e.preventDefault();
    close();
  };

  return (
    <div
      aria-label={label}
      role="group"
      data-open={open}
      onKeyDown={onKeyDown}
      className={cn(
        "mx-auto grid min-h-[540px] w-full max-w-[1180px] grid-cols-1 overflow-hidden rounded-2xl border border-border bg-card",
        "min-[760px]:grid-cols-[260px_minmax(0,1fr)]",
        "min-[1060px]:grid-cols-[290px_minmax(0,1fr)_0px] min-[1060px]:transition-[grid-template-columns] min-[1060px]:duration-300 min-[1060px]:ease-out min-[1060px]:data-[open=true]:grid-cols-[290px_minmax(0,1fr)_360px] motion-reduce:transition-none",
      )}
    >
      <div className="min-w-0 border-b border-border p-4 min-[760px]:border-b-0 min-[760px]:border-r">{left}</div>
      <div className="flex min-w-0 flex-col gap-5 p-5 pt-[18px]">{children}</div>
      <div
        id={DETAILS_ID}
        role="region"
        aria-labelledby={titleId}
        inert={!open}
        className={cn("min-w-0 min-[760px]:col-span-2 min-[1060px]:col-span-1 min-[1060px]:overflow-hidden", !open && "hidden min-[1060px]:block")}
      >
        <div ref={panelRef} className="flex h-full flex-col gap-5 border-t border-border bg-surface p-5 min-[1060px]:w-[360px] min-[1060px]:border-l min-[1060px]:border-t-0">
          <div className="flex items-start gap-3">
            {shown?.lead}
            <div className="min-w-0 flex-1">
              {typeof shown?.title === "string" ? (
                <h3 id={titleId} data-details-title tabIndex={-1} className="text-lg font-semibold leading-tight outline-none">
                  {shown.title}
                </h3>
              ) : (
                <div id={titleId}>{shown?.title}</div>
              )}
              {shown?.sub && <p className="mt-0.5 text-[13.5px] leading-snug text-muted-foreground">{shown.sub}</p>}
            </div>
            {!pinned && <button type="button" onClick={close} aria-label="Close details" className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <X className="size-3.5" aria-hidden="true" />
            </button>}
          </div>
          {shown?.body}
        </div>
      </div>
    </div>
  );
}
