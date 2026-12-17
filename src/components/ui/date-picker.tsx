"use client";

/**
 * The site's date and time pickers, in place of the browser's own, shadcn style. The same design is in the
 * component library as x-pt.date-picker and x-pt.time-picker (ui.css and ui.js).
 * Dates are "YYYY-MM-DD" strings and times "HH:MM" (24-hour), whatever the device shows.
 *
 * DatePicker and DateRangePicker: a button that opens a calendar. Arrows move by day or week, Page Up and
 * Page Down by month (Shift for a year), Home and End to the week's ends, Enter picks, Esc closes.
 * A range takes two clicks: the first day (already a one-day range), then the last.
 *
 * TimePicker: the hour and minute are typed straight into the field, and a button opens counters.
 * Up and down change the part you're on, left and right move between parts, A or P sets AM or PM.
 *
 * Panels are portalled to <body> with fixed positioning, like SelectMenu.
 */
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, Minus, Plus } from "lucide-react";
import { type ReactNode, type RefObject, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
/** Whole days from a to b ("YYYY-MM-DD"). */
export const daysBetween = (a: string, b: string) => {
  const x = fromIso(a);
  const y = fromIso(b);
  return x && y ? Math.round((Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) - Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) / 864e5) : 0;
};
export const shiftIso = (s: string, n: number) => {
  const d = fromIso(s);
  return d ? toIso(addDays(d, n)) : s;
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

/** "1 h 30 min", "2 days 3 h". */
export function formatLength(minutes: number) {
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  return [d && `${d} day${d > 1 ? "s" : ""}`, h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ") || "0 min";
}

const longDate = (iso: string) => fromIso(iso)?.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) ?? "";

/** "Wed 16 – Fri 18 Dec 2026", leaving out what the two ends share. */
export function formatRange(a: string, b: string) {
  const A = fromIso(a);
  const B = fromIso(b);
  if (!A) return "";
  if (!B || a === b) return longDate(a);
  try {
    // The browser knows how to write a range in each language: "Wed, Dec 16 – Fri, Dec 18, 2026".
    const f = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) as Intl.DateTimeFormat & { formatRange?: (x: Date, y: Date) => string };
    if (f.formatRange) return f.formatRange(A, B);
  } catch {}
  const year = A.getFullYear() !== B.getFullYear();
  const month = year || A.getMonth() !== B.getMonth();
  const left = A.toLocaleDateString(undefined, { weekday: "short", day: "numeric", ...(month ? { month: "short" } : {}), ...(year ? { year: "numeric" } : {}) });
  return `${left} – ${longDate(b)}`;
}

/**
 * Place a panel under (or above) its trigger, keep it there while the page scrolls, and close it on a click
 * outside. Scrolling inside the panel itself is left alone.
 */
function useFloating(open: boolean, trigger: RefObject<HTMLElement | null>, pop: RefObject<HTMLDivElement | null>, close: () => void) {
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
    const next = up ? { left, bottom: vh - r.top + 6 } : { left, top: r.bottom + 6 };
    setPos((old) => (old && old.left === next.left && old.top === next.top && old.bottom === next.bottom ? old : next));
  }, [trigger, pop]);
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    place();
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && pop.current?.contains(e.target)) return;
      place();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !trigger.current?.contains(t)) close();
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, place, close, pop, trigger]);
  return pos;
}

const triggerCls =
  "inline-flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-background pl-3 pr-2.5 text-left text-[15px] text-foreground transition-[border-color,box-shadow] hover:border-primary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-expanded:border-ring aria-expanded:ring-[3px] aria-expanded:ring-ring/20";
const panelCls =
  "fixed z-[80] rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45),0_2px_8px_rgb(0_0_0/0.15)] motion-safe:animate-[pop-in_.12s_ease-out]";
const ghostBtn = "rounded-md px-2 py-1 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Panel({ open, pos, popRef, label, children }: { open: boolean; pos: ReturnType<typeof useFloating>; popRef: RefObject<HTMLDivElement | null>; label: string; children: ReactNode }) {
  if (!open) return null;
  return createPortal(
    <div ref={popRef} role="dialog" aria-label={label} className={panelCls} style={pos ?? { visibility: "hidden", left: 0, top: 0 }}>
      {children}
    </div>,
    document.body,
  );
}

function usePanel<T extends HTMLElement>() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<T>(null);
  const pop = useRef<HTMLDivElement>(null);
  const close = useCallback((focus = false) => {
    setOpen(false);
    if (focus) trigger.current?.focus();
  }, []);
  const pos = useFloating(open, trigger, pop, close);
  return { open, setOpen, trigger, pop, close, pos };
}

/* ---------------------------------------------------------------- Dates */

const noSubscribe = () => () => {};
/** False in the prerendered page and while it hydrates, then true. Dates are written in the visitor's language, which the build can't know. */
const useInBrowser = () => useSyncExternalStore(noSubscribe, () => true, () => false);

export function DatePicker({ value, onChange, label, id, disabled, className }: { value: string; onChange: (v: string) => void; label: string; id?: string; disabled?: boolean; className?: string }) {
  const { open, setOpen, trigger, pop, close, pos } = usePanel<HTMLButtonElement>();
  const shown = useInBrowser() ? longDate(value) : value;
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
          start={value}
          end={value}
          onPick={(v) => {
            onChange(v);
            close(true);
          }}
          onClose={() => close(true)}
          ready={!!pos}
          footer={
            <button type="button" className={ghostBtn} onClick={() => (onChange(toIso(new Date())), close(true))}>
              Today
            </button>
          }
        />
      </Panel>
    </>
  );
}

/** One field for a start and an end day. One click gives a one-day range and leaves the calendar open for an end day. */
export function DateRangePicker({ start, end, onChange, label, id, disabled, className }: { start: string; end: string; onChange: (start: string, end: string) => void; label: string; id?: string; disabled?: boolean; className?: string }) {
  const { open, setOpen, trigger, pop, close, pos } = usePanel<HTMLButtonElement>();
  // The first day of a range being picked, until the second click.
  const [first, setFirst] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [two, setTwo] = useState(false);
  useEffect(() => {
    if (!open) {
      setFirst(null);
      setHover(null);
      return;
    }
    setTwo(window.matchMedia("(min-width: 640px)").matches);
  }, [open]);
  const days = start && end ? daysBetween(start, end) + 1 : 0;
  const inBrowser = useInBrowser();
  const shown = !inBrowser ? (start && end && start !== end ? `${start} – ${end}` : start) : formatRange(start, end);
  const lo = first ? (hover && hover < first ? hover : first) : start;
  const hi = first ? (hover && hover > first ? hover : first) : end;
  const pick = (d: string) => {
    if (!first) {
      setFirst(d);
      setHover(d);
      onChange(d, d);
      return;
    }
    const [a, b] = d < first ? [d, first] : [first, d];
    onChange(a, b);
    close(true);
  };
  return (
    <>
      <button
        ref={trigger}
        id={id}
        type="button"
        aria-label={`${label}: ${shown || "not set"}${days > 1 ? `, ${days} days` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-start={start}
        data-end={end}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(triggerCls, className)}
      >
        <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className={cn("min-w-0 flex-1 truncate", !shown && "text-muted-foreground")}>{shown || "Pick a date"}</span>
        {days > 1 && <span className="shrink-0 text-[13px] text-muted-foreground">{days} days</span>}
      </button>
      <Panel open={open} pos={pos} popRef={pop} label={label}>
        <Calendar
          start={lo}
          end={hi}
          range
          months={two ? 2 : 1}
          onPick={pick}
          onHover={first ? setHover : undefined}
          onClose={() => close(true)}
          ready={!!pos}
          footer={
            <>
              <span className="min-w-0 flex-1 text-[13px] text-muted-foreground" aria-live="polite">
                {first ? "Pick the last day, or Done for one day." : days > 1 ? `${days} days` : "Pick a second day for more than one."}
              </span>
              {first ? (
                <button type="button" className={ghostBtn} onClick={() => close(true)}>
                  Done
                </button>
              ) : (
                <button type="button" className={ghostBtn} onClick={() => pick(toIso(new Date()))}>
                  Today
                </button>
              )}
            </>
          }
        />
      </Panel>
    </>
  );
}

function Calendar({
  start,
  end,
  range,
  months = 1,
  onPick,
  onHover,
  onClose,
  ready,
  footer,
}: {
  start: string;
  end: string;
  range?: boolean;
  months?: 1 | 2;
  onPick: (v: string) => void;
  onHover?: (v: string) => void;
  onClose: () => void;
  ready: boolean;
  footer: ReactNode;
}) {
  const today = useMemo(() => new Date(), []);
  const [focus, setFocus] = useState(() => fromIso(start) ?? today);
  // The first month shown. It follows the focused day when that leaves the months on screen.
  const [view, setView] = useState(() => new Date((fromIso(start) ?? today).getFullYear(), (fromIso(start) ?? today).getMonth(), 1));
  const grid = useRef<HTMLDivElement>(null);
  const uid = useId();
  const first = useMemo(firstDayOfWeek, []);
  const focusIso = toIso(focus);

  useEffect(() => {
    const fm = new Date(focus.getFullYear(), focus.getMonth(), 1);
    const last = new Date(view.getFullYear(), view.getMonth() + months - 1, 1);
    if (fm < view) setView(fm);
    else if (fm > last) setView(new Date(fm.getFullYear(), fm.getMonth() - months + 1, 1));
  }, [focus, view, months]);

  // Focus the focused day when the panel opens and whenever it moves.
  useEffect(() => {
    if (ready) grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focusIso}"]`)?.focus({ preventScroll: true });
  }, [ready, focusIso, view]);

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
      const next = move[e.key]();
      setFocus(next);
      onHover?.(toIso(next));
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  const fmtDay = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const shownMonths = Array.from({ length: months }, (_, i) => new Date(view.getFullYear(), view.getMonth() + i, 1));
  const nav = "grid size-7 place-items-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";
  const step = (n: number) => {
    const next = addMonths(focus, n);
    setView(new Date(view.getFullYear(), view.getMonth() + n, 1));
    setFocus(next);
  };

  const month = (m: Date, i: number) => {
    const startDay = addDays(m, -((m.getDay() - first + 7) % 7));
    const days = Array.from({ length: 42 }, (_, k) => addDays(startDay, k));
    const weeks = Array.from({ length: days[35].getMonth() === m.getMonth() ? 6 : 5 }, (_, w) => days.slice(w * 7, w * 7 + 7));
    const names = days.slice(0, 7);
    return (
      <div key={toIso(m)} className="w-[17.5rem]">
        <div className="relative flex h-8 items-center justify-center">
          {i === 0 && (
            <button type="button" aria-label="Previous month" className={cn(nav, "absolute left-0")} onClick={() => step(-1)}>
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
          )}
          <p id={`${uid}-m${i}`} aria-live="polite" className="text-sm font-medium">
            {m.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </p>
          {i === months - 1 && (
            <button type="button" aria-label="Next month" className={cn(nav, "absolute right-0")} onClick={() => step(1)}>
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <div role="grid" aria-labelledby={`${uid}-m${i}`} className="mt-3">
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
                const out = d.getMonth() !== m.getMonth();
                // With two months, each day shows once: the days of the next or last month are left blank.
                if (out && months > 1) return <span key={iso} role="gridcell" className="size-10" />;
                const isStart = iso === start;
                const isEnd = iso === end;
                const ends = isStart || isEnd;
                const inside = range && start && end && iso > start && iso < end;
                const isToday = iso === toIso(today);
                return (
                  <span
                    role="gridcell"
                    key={iso}
                    aria-selected={ends || !!inside}
                    className={cn(
                      "relative",
                      inside && "bg-accent",
                      range && isStart && !isEnd && "bg-[linear-gradient(90deg,transparent_50%,var(--accent)_50%)]",
                      range && isEnd && !isStart && "bg-[linear-gradient(90deg,var(--accent)_50%,transparent_50%)]",
                    )}
                  >
                    <button
                      type="button"
                      data-day={iso}
                      tabIndex={iso === focusIso ? 0 : -1}
                      aria-label={fmtDay(d)}
                      aria-current={isToday ? "date" : undefined}
                      onClick={() => onPick(iso)}
                      onPointerEnter={onHover ? () => onHover(iso) : undefined}
                      className={cn(
                        "relative grid size-10 place-items-center rounded-md text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        ends ? "bg-primary font-medium text-primary-foreground hover:bg-primary" : isToday ? "font-semibold ring-1 ring-border ring-inset" : "hover:bg-accent",
                        out && !ends && "text-muted-foreground opacity-60",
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
      </div>
    );
  };

  return (
    <div onKeyDown={onKey}>
      <div ref={grid} className="flex gap-5">
        {shownMonths.map(month)}
      </div>
      <div className="mt-2 flex items-center justify-end gap-2 border-t border-border pt-2">{footer}</div>
    </div>
  );
}

/* ---------------------------------------------------------------- Times */

type Part = "h" | "m" | "p";

/** The typing rules for a time's parts, shared by the field and the counters. */
function useTimeParts(value: string, onChange: (v: string) => void, h12: boolean) {
  const [h, m] = (value || "00:00").split(":").map(Number);
  const typed = useRef("");
  const set = useCallback((hh: number, mm: number) => onChange(`${pad(((hh % 24) + 24) % 24)}:${pad(((mm % 60) + 60) % 60)}`), [onChange]);
  const shownH = h12 ? pad(h % 12 || 12) : pad(h);
  /** A digit typed into a part. Returns true when the part is full, so focus can move on. */
  const digit = (part: Part, d: string) => {
    const buf = typed.current + d;
    const n = Number(buf);
    if (part === "h") {
      const max = h12 ? 12 : 23;
      let v = n > max ? Number(d) : n;
      if (h12) {
        if (v === 0) v = 12;
        set((v % 12) + (h >= 12 ? 12 : 0), m);
      } else set(v, m);
      const full = buf.length >= 2 || n * 10 > max || n > max;
      typed.current = full ? "" : n > max ? d : buf;
      return full;
    }
    set(h, n > 59 ? Number(d) : n);
    const full = buf.length >= 2 || n > 5;
    typed.current = full ? "" : buf;
    return full;
  };
  const stepBy = (part: Part, d: number) => {
    typed.current = "";
    if (part === "h") set(h12 ? ((h % 12) + d + 12) % 12 + (h >= 12 ? 12 : 0) : h + d, m);
    else if (part === "m") set(h, m + d);
    else set(h + 12, m);
  };
  const setPm = (pm: boolean) => set((h % 12) + (pm ? 12 : 0), m);
  return { h, m, shownH, digit, stepBy, setPm, set, reset: () => (typed.current = "") };
}

/** One part of a time, typed into: a number box that phones open with the number keyboard. */
function PartInput({
  part,
  label,
  shown,
  min,
  max,
  parts,
  onFull,
  onMove,
  className,
  partRef,
}: {
  part: "h" | "m";
  label: string;
  shown: string;
  min: number;
  max: number;
  parts: ReturnType<typeof useTimeParts>;
  onFull: () => void;
  onMove: (d: number) => void;
  className: string;
  partRef?: (el: HTMLInputElement | null) => void;
}) {
  const take = (d: string) => {
    if (parts.digit(part, d)) onFull();
  };
  return (
    <input
      ref={partRef}
      data-part={part}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      role="spinbutton"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Number(shown)}
      value={shown}
      onFocus={() => parts.reset()}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          parts.stepBy(part, e.key === "ArrowUp" ? 1 : -1);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          onMove(e.key === "ArrowRight" ? 1 : -1);
        } else if (/^\d$/.test(e.key)) {
          e.preventDefault();
          take(e.key);
        } else if (/^[aApP]$/.test(e.key)) {
          e.preventDefault();
          parts.setPm(/p/i.test(e.key));
        } else if (e.key === "Backspace" || e.key === "Delete") {
          e.preventDefault();
          parts.reset();
        }
      }}
      // Phone keyboards often send no key code, only the text: take the last digit typed.
      onChange={(e) => {
        const d = e.target.value.replace(/\D/g, "").slice(-1);
        if (d) take(d);
      }}
      className={className}
    />
  );
}

const QUICK = ["09:00", "12:00", "14:00", "18:00"];

/**
 * A time field: type the hour and minute, or open the counters with the button. With `openOnClick`, a click
 * anywhere on the field opens the counters too. `after` shows a short note at the end, like a length.
 */
export function TimePicker({
  value,
  onChange,
  label,
  id,
  disabled,
  className,
  step = 5,
  openOnClick = false,
  quick = QUICK,
  after,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  /** Minutes the counter buttons move by. The arrow keys always move by 1. */
  step?: number;
  openOnClick?: boolean;
  /** Times offered as one-tap choices in the counters. */
  quick?: string[];
  after?: string;
}) {
  const { open, setOpen, trigger, pop, close, pos } = usePanel<HTMLDivElement>();
  const [h12, setH12] = useState(false);
  useEffect(() => setH12(uses12h()), []);
  const parts = useTimeParts(value, onChange, h12);
  const field = useRef<Partial<Record<Part, HTMLElement | null>>>({});
  const counter = useRef<Partial<Record<Part, HTMLElement | null>>>({});
  const order: Part[] = h12 ? ["h", "m", "p"] : ["h", "m"];
  const move = (refs: typeof field, from: Part, d: number) => {
    const next = order[order.indexOf(from) + d];
    if (next) refs.current[next]?.focus();
  };

  // Focus the hour counter once the panel is placed, once per opening.
  const focused = useRef(false);
  useLayoutEffect(() => {
    if (!open) {
      focused.current = false;
      return;
    }
    if (pos && !focused.current) {
      focused.current = true;
      counter.current.h?.focus({ preventScroll: true });
    }
  }, [open, pos]);

  const seg = "h-7 w-[calc(2ch+8px)] rounded-[5px] bg-transparent p-0 text-center tabular-nums caret-transparent outline-none focus:bg-primary focus:text-primary-foreground disabled:cursor-not-allowed";
  const ampm = (refs: typeof field) => (
    <button
      ref={(el) => {
        refs.current.p = el;
      }}
      type="button"
      role="spinbutton"
      aria-label="AM or PM"
      aria-valuetext={parts.h < 12 ? "AM" : "PM"}
      disabled={disabled}
      onClick={() => parts.setPm(parts.h < 12)}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          parts.setPm(parts.h < 12);
        } else if (/^[aApP]$/.test(e.key)) {
          e.preventDefault();
          parts.setPm(/p/i.test(e.key));
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          move(refs, "p", -1);
        }
      }}
      className="ml-1 h-7 rounded-[5px] px-1 outline-none focus:bg-primary focus:text-primary-foreground"
    >
      {parts.h < 12 ? "AM" : "PM"}
    </button>
  );

  // Hold a counter button to keep going.
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (hold.current) clearTimeout(hold.current);
  };
  useEffect(() => stop, []);
  const stepOnce = (part: "h" | "m", d: number) => {
    if (part === "h") parts.stepBy("h", d);
    else {
      const next = d > 0 ? Math.floor(parts.m / step) * step + step : Math.ceil(parts.m / step) * step - step;
      parts.set(parts.h + Math.floor(next / 60), next);
    }
  };
  // The counters' latest values, for the repeat timer.
  const latest = useRef(stepOnce);
  latest.current = stepOnce;
  const press = (part: "h" | "m", d: number) => {
    latest.current(part, d);
    let delay = 380;
    const go = () => {
      hold.current = setTimeout(() => {
        latest.current(part, d);
        delay = Math.max(50, delay * 0.8);
        go();
      }, delay);
    };
    stop();
    go();
  };

  const col = (part: "h" | "m", name: string) => (
    <div
      className="flex flex-col items-center gap-1"
      onWheel={(e) => {
        if (e.deltaY) stepOnce(part, e.deltaY < 0 ? 1 : -1);
      }}
    >
      <StepButton label={`${name} up`} onPress={() => press(part, 1)} onRelease={stop} onKey={() => stepOnce(part, 1)}>
        <Plus className="size-4" aria-hidden="true" />
      </StepButton>
      <PartInput
        part={part}
        label={name}
        shown={part === "h" ? parts.shownH : pad(parts.m)}
        min={part === "h" ? (h12 ? 1 : 0) : 0}
        max={part === "h" ? (h12 ? 12 : 23) : 59}
        parts={parts}
        onFull={() => move(counter, part, 1)}
        onMove={(d) => move(counter, part, d)}
        partRef={(el) => {
          counter.current[part] = el;
        }}
        className="h-13 w-14 rounded-[10px] border border-border bg-surface text-center text-[26px] font-semibold tabular-nums caret-transparent outline-none focus:border-ring focus:ring-[3px] focus:ring-ring/20"
      />
      <StepButton label={`${name} down`} onPress={() => press(part, -1)} onRelease={stop} onKey={() => stepOnce(part, -1)}>
        <Minus className="size-4" aria-hidden="true" />
      </StepButton>
    </div>
  );

  // The page's wheel stays put while the pointer is over a counter.
  const pane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = pane.current;
    if (!el) return;
    const stopWheel = (e: WheelEvent) => e.preventDefault();
    el.addEventListener("wheel", stopWheel, { passive: false });
    return () => el.removeEventListener("wheel", stopWheel);
  }, [open, pos]);

  return (
    <>
      <div
        ref={trigger}
        id={id}
        role="group"
        aria-label={`${label}: ${formatTime(value, h12)}`}
        data-value={value}
        data-open={open || undefined}
        onClick={(e) => {
          if (disabled) return;
          if (openOnClick) setOpen(true);
          else if (e.target === e.currentTarget) field.current.h?.focus();
        }}
        className={cn(
          "relative flex h-10 w-full min-w-0 cursor-text items-center gap-0.5 rounded-lg border border-input bg-background pl-3 pr-1 text-[15px] text-foreground transition-[border-color,box-shadow] hover:border-primary/45 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20 data-[open]:border-ring data-[open]:ring-[3px] data-[open]:ring-ring/20",
          disabled && "cursor-not-allowed opacity-50",
          className,
        )}
      >
        <Clock className="mr-1.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <PartInput
          part="h"
          label={`${label}, hour`}
          shown={parts.shownH}
          min={h12 ? 1 : 0}
          max={h12 ? 12 : 23}
          parts={parts}
          onFull={() => move(field, "h", 1)}
          onMove={(d) => move(field, "h", d)}
          partRef={(el) => {
            field.current.h = el;
          }}
          className={seg}
        />
        <span className="text-muted-foreground" aria-hidden="true">
          :
        </span>
        <PartInput
          part="m"
          label={`${label}, minute`}
          shown={pad(parts.m)}
          min={0}
          max={59}
          parts={parts}
          onFull={() => (h12 ? move(field, "m", 1) : undefined)}
          onMove={(d) => move(field, "m", d)}
          partRef={(el) => {
            field.current.m = el;
          }}
          className={seg}
        />
        {h12 && ampm(field)}
        {after && <span className="ml-auto truncate pl-2 text-[13px] text-muted-foreground">{after}</span>}
        <button
          type="button"
          aria-label={`Open the counters for ${label.toLowerCase()}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          className={cn("grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", !after && "ml-auto")}
        >
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>
      </div>
      <Panel open={open} pos={pos} popRef={pop} label={label}>
        <div
          ref={pane}
          onKeyDown={(e) => {
            if (e.key === "Escape" || (e.key === "Enter" && !(e.target instanceof HTMLButtonElement))) {
              e.preventDefault();
              e.stopPropagation();
              close(true);
            }
          }}
        >
          <div className="flex items-center gap-1.5">
            {col("h", "Hour")}
            <span className="pb-0.5 text-2xl font-semibold text-muted-foreground" aria-hidden="true">
              :
            </span>
            {col("m", "Minute")}
            {h12 && (
              <div role="radiogroup" aria-label="AM or PM" className="ml-1.5 flex flex-col gap-1 rounded-[10px] bg-muted p-1">
                {(["AM", "PM"] as const).map((p) => {
                  const on = (p === "PM") === parts.h >= 12;
                  return (
                    <button
                      key={p}
                      ref={(el) => {
                        if (on) counter.current.p = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      tabIndex={on ? 0 : -1}
                      onClick={() => parts.setPm(p === "PM")}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                          e.preventDefault();
                          parts.setPm(parts.h < 12);
                        }
                      }}
                      className={cn("h-9 w-12 rounded-[7px] text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", on ? "bg-card text-foreground shadow-[0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground")}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          {quick.length > 0 && (
            <div className="mt-2.5 flex max-w-[16.5rem] flex-wrap gap-1.5">
              {quick.map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-pressed={q === value}
                  onClick={() => onChange(q)}
                  className="h-7 rounded-full border border-border bg-card px-2.5 text-[12.5px] tabular-nums text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
                >
                  {formatTime(q, h12)}
                </button>
              ))}
            </div>
          )}
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2">
            <button
              type="button"
              className={ghostBtn}
              onClick={() => {
                const d = new Date();
                parts.set(d.getHours(), d.getMinutes());
              }}
            >
              Now
            </button>
            <button type="button" className="h-7 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => close(true)}>
              Done
            </button>
          </div>
        </div>
      </Panel>
    </>
  );
}

function StepButton({ label, onPress, onRelease, onKey, children }: { label: string; onPress: () => void; onRelease: () => void; onKey: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        onPress();
      }}
      onPointerUp={onRelease}
      onPointerLeave={onRelease}
      onPointerCancel={onRelease}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onKey();
        }
      }}
      className="grid h-7 w-13 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
    >
      {children}
    </button>
  );
}
