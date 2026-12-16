"use client";

/**
 * The site's date and time pickers, in place of the browser's own: a button that opens a calendar, shadcn style.
 * Dates are "YYYY-MM-DD" strings and times "HH:MM" (24-hour), whatever the device shows.
 * Keyboard: arrows move by day or week, Page Up and Page Down by month, Home and End to the week's ends,
 * Enter picks, Esc closes. The panel is portalled to <body> with fixed positioning, like SelectMenu.
 */
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { type ReactNode, type RefObject, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromIso = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d: Date, n: number) => {
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
};

/** Monday or Sunday, from the device's language and region. */
function firstDayOfWeek() {
  try {
    const loc = new Intl.Locale(navigator.language) as Intl.Locale & { weekInfo?: { firstDay: number }; getWeekInfo?: () => { firstDay: number } };
    const first = loc.getWeekInfo?.().firstDay ?? loc.weekInfo?.firstDay ?? 1;
    return first % 7;
  } catch {
    return 1;
  }
}

/** Whether the device shows times as 6:30 PM rather than 18:30. */
export function uses12h() {
  try {
    return new Intl.DateTimeFormat(navigator.language, { hour: "numeric" }).resolvedOptions().hour12 === true;
  } catch {
    return false;
  }
}

export function formatTime(t: string, h12: boolean) {
  const [h, m] = t.split(":").map(Number);
  if (!h12) return `${pad(h)}:${pad(m)}`;
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
}

/** Place a panel under (or above) its button, keep it there while the page scrolls, and close it on a click outside. */
function useFloating(open: boolean, trigger: RefObject<HTMLButtonElement | null>, pop: RefObject<HTMLDivElement | null>, close: () => void) {
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const place = useCallback(() => {
    const t = trigger.current;
    const p = pop.current;
    if (!t || !p) return;
    const r = t.getBoundingClientRect();
    const h = p.offsetHeight;
    const vh = window.innerHeight;
    const up = vh - r.bottom - 12 < h && r.top > vh - r.bottom;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - p.offsetWidth - 8));
    setPos(up ? { left, bottom: vh - r.top + 6 } : { left, top: r.bottom + 6 });
  }, [trigger, pop]);
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    place();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !trigger.current?.contains(t)) close();
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, place, close, pop, trigger]);
  return pos;
}

const triggerCls =
  "inline-flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-background pl-3 pr-2.5 text-left text-[15px] text-foreground transition-[border-color,box-shadow] hover:border-primary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-expanded:border-ring aria-expanded:ring-[3px] aria-expanded:ring-ring/20";
const panelCls =
  "fixed z-[80] rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45),0_2px_8px_rgb(0_0_0/0.15)] motion-safe:animate-[pop-in_.12s_ease-out]";

function Panel({ open, pos, popRef, label, children }: { open: boolean; pos: ReturnType<typeof useFloating>; popRef: RefObject<HTMLDivElement | null>; label: string; children: ReactNode }) {
  if (!open) return null;
  return createPortal(
    <div ref={popRef} role="dialog" aria-label={label} className={panelCls} style={pos ?? { visibility: "hidden", left: 0, top: 0 }}>
      {children}
    </div>,
    document.body,
  );
}

export function DatePicker({ value, onChange, label, id, disabled, className }: { value: string; onChange: (v: string) => void; label: string; id?: string; disabled?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const close = useCallback((focus = false) => {
    setOpen(false);
    if (focus) trigger.current?.focus();
  }, []);
  const pos = useFloating(open, trigger, pop, close);
  const date = fromIso(value);
  const shown = date ? date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "";

  return (
    <>
      <button
        ref={trigger}
        id={id}
        type="button"
        aria-label={`${label}: ${shown || "not set"}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-value={value}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(triggerCls, className)}
      >
        <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className={cn("min-w-0 flex-1 truncate", !shown && "text-muted-foreground")}>{shown || "Pick a date"}</span>
      </button>
      <Panel open={open} pos={pos} popRef={pop} label={label}>
        <Calendar
          value={value}
          onPick={(v) => {
            onChange(v);
            close(true);
          }}
          onClose={() => close(true)}
          ready={!!pos}
        />
      </Panel>
    </>
  );
}

function Calendar({ value, onPick, onClose, ready }: { value: string; onPick: (v: string) => void; onClose: () => void; ready: boolean }) {
  const today = useMemo(() => new Date(), []);
  const [focus, setFocus] = useState(() => fromIso(value) ?? today);
  const grid = useRef<HTMLDivElement>(null);
  const uid = useId();
  const first = useMemo(firstDayOfWeek, []);
  const month = new Date(focus.getFullYear(), focus.getMonth(), 1);
  const start = addDays(month, -((month.getDay() - first + 7) % 7));
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weeks = Array.from({ length: days[35].getMonth() === focus.getMonth() ? 6 : 5 }, (_, w) => days.slice(w * 7, w * 7 + 7));
  const fmtDay = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const names = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const focusIso = toIso(focus);

  // Focus the focused day when the panel opens and whenever it moves.
  useEffect(() => {
    if (ready) grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focusIso}"]`)?.focus({ preventScroll: true });
  }, [ready, focusIso]);

  const onKey = (e: React.KeyboardEvent) => {
    const move: Record<string, () => Date> = {
      ArrowLeft: () => addDays(focus, -1),
      ArrowRight: () => addDays(focus, 1),
      ArrowUp: () => addDays(focus, -7),
      ArrowDown: () => addDays(focus, 7),
      PageUp: () => addMonths(focus, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focus, e.shiftKey ? 12 : 1),
      Home: () => addDays(focus, -((focus.getDay() - first + 7) % 7)),
      End: () => addDays(focus, 6 - ((focus.getDay() - first + 7) % 7)),
    };
    if (move[e.key]) {
      e.preventDefault();
      setFocus(move[e.key]());
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  const nav = "grid size-7 place-items-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";
  return (
    <div className="w-[17.5rem]" onKeyDown={onKey}>
      <div className="relative flex h-8 items-center justify-center">
        <button type="button" aria-label="Previous month" className={cn(nav, "absolute left-0")} onClick={() => setFocus(addMonths(focus, -1))}>
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <p id={`${uid}-m`} aria-live="polite" className="text-sm font-medium">
          {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </p>
        <button type="button" aria-label="Next month" className={cn(nav, "absolute right-0")} onClick={() => setFocus(addMonths(focus, 1))}>
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div ref={grid} role="grid" aria-labelledby={`${uid}-m`} className="mt-3">
        <div role="row" className="flex">
          {names.map((d) => (
            <span key={d.getDay()} role="columnheader" aria-label={d.toLocaleDateString(undefined, { weekday: "long" })} className="w-10 text-center text-[12px] font-normal text-muted-foreground">
              {d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}
            </span>
          ))}
        </div>
        {weeks.map((w) => (
          <div role="row" key={toIso(w[0])} className="mt-1 flex">
            {w.map((d) => {
              const iso = toIso(d);
              const sel = iso === value;
              const out = d.getMonth() !== focus.getMonth();
              const isToday = iso === toIso(today);
              return (
                <span role="gridcell" key={iso} aria-selected={sel}>
                  <button
                    type="button"
                    data-day={iso}
                    tabIndex={iso === focusIso ? 0 : -1}
                    aria-label={fmtDay(d)}
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => onPick(iso)}
                    className={cn(
                      "grid size-10 place-items-center rounded-md text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      sel ? "bg-primary font-medium text-primary-foreground" : isToday ? "bg-accent font-medium text-accent-foreground" : "hover:bg-accent",
                      out && !sel && "text-muted-foreground opacity-60",
                    )}
                  >
                    {d.getDate()}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-end border-t border-border pt-2">
        <button type="button" className="rounded-md px-2 py-1 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => onPick(toIso(today))}>
          Today
        </button>
      </div>
    </div>
  );
}

const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

export function TimePicker({ value, onChange, label, id, disabled, className }: { value: string; onChange: (v: string) => void; label: string; id?: string; disabled?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [h12, setH12] = useState(false);
  useEffect(() => setH12(uses12h()), []);
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const close = useCallback((focus = false) => {
    setOpen(false);
    if (focus) trigger.current?.focus();
  }, []);
  const pos = useFloating(open, trigger, pop, close);
  const [h, m] = (value || "00:00").split(":").map(Number);
  const set = (hh: number, mm: number) => onChange(`${pad(hh)}:${pad(mm)}`);
  const minutes = MINUTES.includes(m) ? MINUTES : [...MINUTES, m].sort((a, b) => a - b);

  // Show the chosen hour and minute when the panel opens, and focus the hour.
  useLayoutEffect(() => {
    if (!open || !pos) return;
    pop.current?.querySelectorAll<HTMLElement>("[aria-selected=true]").forEach((el) => el.scrollIntoView({ block: "center" }));
    pop.current?.querySelector<HTMLElement>("[data-col=h] [aria-selected=true]")?.focus({ preventScroll: true });
  }, [open, pos]);

  const col = (name: string, key: string, items: { v: number; label: string; on: boolean; pick: () => void }[]) => (
    <div data-col={key} role="listbox" aria-label={name} className="flex h-56 w-16 flex-col gap-0.5 overflow-y-auto overscroll-contain px-0.5 [scrollbar-width:thin]">
      {items.map((it) => (
        <button
          key={it.v}
          type="button"
          role="option"
          aria-selected={it.on}
          tabIndex={it.on ? 0 : -1}
          onClick={it.pick}
          onKeyDown={(e) => {
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            const sib = (e.key === "ArrowDown" ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling) as HTMLButtonElement | null;
            sib?.focus();
          }}
          className={cn(
            "h-9 shrink-0 rounded-md text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            it.on ? "bg-primary font-medium text-primary-foreground" : "hover:bg-accent",
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );

  const hours = h12
    ? Array.from({ length: 12 }, (_, i) => {
        const shown = i === 0 ? 12 : i;
        const real = (h >= 12 ? 12 : 0) + i;
        return { v: i, label: String(shown), on: h % 12 === i, pick: () => set(real, m) };
      }).sort((a, b) => (a.v === 0 ? -1 : b.v === 0 ? 1 : a.v - b.v))
    : Array.from({ length: 24 }, (_, i) => ({ v: i, label: pad(i), on: h === i, pick: () => set(i, m) }));

  return (
    <>
      <button
        ref={trigger}
        id={id}
        type="button"
        aria-label={`${label}: ${formatTime(value, h12)}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-value={value}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(triggerCls, className)}
      >
        <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate tabular-nums">{formatTime(value, h12)}</span>
      </button>
      <Panel open={open} pos={pos} popRef={pop} label={label}>
        <div
          className="flex gap-1"
          onKeyDown={(e) => {
            if (e.key === "Escape" || e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              close(true);
            }
          }}
        >
          {col("Hour", "h", hours)}
          <div className="w-px bg-border" aria-hidden="true" />
          {col(
            "Minute",
            "m",
            minutes.map((mm) => ({ v: mm, label: pad(mm), on: m === mm, pick: () => set(h, mm) })),
          )}
          {h12 && (
            <>
              <div className="w-px bg-border" aria-hidden="true" />
              {col("AM or PM", "p", [
                { v: 0, label: "AM", on: h < 12, pick: () => set(h % 12, m) },
                { v: 1, label: "PM", on: h >= 12, pick: () => set((h % 12) + 12, m) },
              ])}
            </>
          )}
        </div>
        <div className="mt-2 flex justify-end border-t border-border pt-2">
          <button type="button" className="rounded-md px-2 py-1 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => close(true)}>
            Done
          </button>
        </div>
      </Panel>
    </>
  );
}
