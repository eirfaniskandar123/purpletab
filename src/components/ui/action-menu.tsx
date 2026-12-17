"use client";

/**
 * A menu of actions that pops up next to a button or the caret: headings, an icon, a hint line and a
 * danger colour per item. Keyboard: arrows, Home, End, Enter and Esc work while it's open, even when
 * focus stays in a text box (the "/" menu filters as you type). Portalled to <body>, placed to fit.
 */
import { Check } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export type MenuEntry = { heading: string } | { value: string; label: string; icon?: ReactNode; hint?: string; danger?: boolean; current?: boolean; disabled?: boolean };
type Item = Extract<MenuEntry, { value: string }>;

export function ActionMenu({
  anchor,
  entries,
  onPick,
  onClose,
  label,
  filter,
  width = 280,
  align = "start",
}: {
  /** What the menu sits next to. */
  anchor: Element | DOMRect;
  entries: MenuEntry[];
  onPick: (value: string) => void;
  onClose: () => void;
  label: string;
  /** Filters items by this text. When set, focus stays where it is (the "/" menu). */
  filter?: string;
  width?: number;
  align?: "start" | "end";
}) {
  const typing = filter !== undefined;
  const shown = useMemo(() => {
    const q = (filter ?? "").trim().toLowerCase();
    const out: MenuEntry[] = [];
    let head: MenuEntry | null = null;
    for (const e of entries) {
      if ("heading" in e) head = e;
      else if (!q || `${e.label} ${e.hint ?? ""}`.toLowerCase().includes(q)) {
        if (head && !q) out.push(head);
        head = null;
        out.push(e);
      }
    }
    return out;
  }, [entries, filter]);
  const items = shown.filter((e): e is Item => "value" in e);
  const [active, setActive] = useState(() => Math.max(0, items.findIndex((i) => i.current)));
  const activeRef = useRef(active);
  activeRef.current = active;
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; maxHeight: number } | null>(null);
  const id = useId().replace(/:/g, "");
  const keep = useRef({ onPick, onClose });
  keep.current = { onPick, onClose };

  useEffect(() => setActive(0), [filter]);

  const place = useCallback(() => {
    const r = anchor instanceof Element ? anchor.getBoundingClientRect() : anchor;
    const vh = window.innerHeight;
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    const want = Math.min(420, pop.current?.scrollHeight ?? 420);
    const up = below < want && above > below;
    const w = Math.min(width, window.innerWidth - 16);
    const left = Math.max(8, Math.min(align === "end" ? r.right - w : r.left, window.innerWidth - w - 8));
    const maxHeight = Math.max(140, (up ? above : below) - 6);
    setPos(up ? { left, bottom: vh - r.top + 6, maxHeight } : { left, top: r.bottom + 6, maxHeight });
  }, [anchor, width, align]);

  useLayoutEffect(() => {
    place();
    if (!typing) pop.current?.focus({ preventScroll: true });
  }, [place, typing, shown.length]);

  const pick = useCallback(
    (n: number) => {
      const it = items[n];
      if (!it || it.disabled) return;
      keep.current.onClose();
      keep.current.onPick(it.value);
    },
    [items],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = (d: 1 | -1) => {
        e.preventDefault();
        e.stopPropagation();
        setActive((a) => {
          for (let n = a + d; n >= 0 && n < items.length; n += d) if (!items[n].disabled) return n;
          return a;
        });
      };
      if (e.key === "ArrowDown") step(1);
      else if (e.key === "ArrowUp") step(-1);
      else if (e.key === "Home" && !typing) {
        e.preventDefault();
        setActive(0);
      } else if (e.key === "End" && !typing) {
        e.preventDefault();
        setActive(items.length - 1);
      } else if (e.key === "Enter" || (e.key === " " && !typing)) {
        if (!items.length) return keep.current.onClose();
        e.preventDefault();
        e.stopPropagation();
        pick(activeRef.current);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        keep.current.onClose();
        if (!typing && anchor instanceof HTMLElement) anchor.focus();
      } else if (e.key === "Tab") keep.current.onClose();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || (anchor instanceof Element && anchor.contains(t))) return;
      keep.current.onClose();
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [items, typing, pick, place, anchor]);

  useEffect(() => {
    pop.current?.querySelector(`[data-n="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  let n = -1;
  return createPortal(
    <div
      ref={pop}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      aria-activedescendant={items[active] ? `${id}-${active}` : undefined}
      className="fixed z-[80] flex flex-col overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45),0_2px_8px_rgb(0_0_0/0.15)] outline-none motion-safe:animate-[pop-in_.12s_ease-out]"
      style={pos ? { left: pos.left, top: pos.top, bottom: pos.bottom, width: Math.min(width, window.innerWidth - 16), maxHeight: pos.maxHeight } : { visibility: "hidden", left: 0, top: 0 }}
      onMouseDown={(e) => typing && e.preventDefault()}
    >
      {!items.length && <p className="px-2 py-2 text-[13px] text-muted-foreground">Nothing matches</p>}
      {shown.map((e, i) => {
        if ("heading" in e)
          return (
            <div key={`h${i}`} className="px-2 pb-1 pt-2 text-[11.5px] font-medium text-muted-foreground first:pt-1" aria-hidden="true">
              {e.heading}
            </div>
          );
        n++;
        const k = n;
        return (
          <div
            key={e.value}
            id={`${id}-${k}`}
            data-n={k}
            role="menuitem"
            aria-disabled={e.disabled || undefined}
            aria-current={e.current || undefined}
            onPointerEnter={() => setActive(k)}
            onClick={() => pick(k)}
            className={cn(
              "flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 text-sm",
              k === active && "bg-muted",
              e.danger && "text-destructive",
              e.disabled && "cursor-default opacity-50",
            )}
          >
            {e.icon && <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center [&_svg]:size-4", !e.danger && "text-muted-foreground")}>{e.icon}</span>}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{e.label}</span>
              {e.hint && <span className="truncate text-xs text-muted-foreground">{e.hint}</span>}
            </span>
            {e.current && <Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
