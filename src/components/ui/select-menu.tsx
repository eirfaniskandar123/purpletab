"use client";

/**
 * The site's dropdown, in place of the browser's <select>: a button that opens a list, shadcn style.
 * Optional search box, groups, a colour dot, a note and a tag per item, and actions at the bottom
 * (like "Open my ui.css…"). Keyboard: arrows, Home, End, Enter, Esc, and typing a letter (or
 * searching). The list is portalled to <body> with fixed positioning, so scrolling panels and
 * transformed parents never cut it off.
 */
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export interface SelectItem<T extends string = string> {
  value: T;
  label: string;
  /** A second line in the list, e.g. "Changed 2 days ago". */
  meta?: string;
  /** A small pill on the right, e.g. "Theme Studio". */
  tag?: string;
  /** A colour dot before the label. */
  dot?: string;
  /** Show the label in this font (font-family value). */
  font?: string;
  disabled?: boolean;
}
export interface SelectGroup<T extends string = string> {
  label?: string;
  items: SelectItem<T>[];
}
export interface SelectAction {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
}

type Row<T extends string> = { kind: "item"; item: SelectItem<T> } | { kind: "action"; action: SelectAction };

export function SelectMenu<T extends string>({
  value,
  onChange,
  items,
  groups,
  label,
  search,
  emptyText = "Nothing found",
  actions,
  size = "md",
  className,
  id,
  disabled,
  placeholder,
  text,
  limit,
  inDialog,
}: {
  value: T;
  onChange: (value: T) => void;
  /** A flat list, or use `groups`. */
  items?: SelectItem<T>[];
  groups?: SelectGroup<T>[];
  /** The accessible name, like a <label>. */
  label: string;
  /** Show a search box, with this placeholder. */
  search?: string;
  emptyText?: string;
  actions?: SelectAction[];
  size?: "sm" | "md";
  className?: string;
  id?: string;
  disabled?: boolean;
  /** Shown when no item matches `value`. */
  placeholder?: string;
  /** What the button says, instead of the chosen item's label. */
  text?: string;
  /** Show at most this many items; searching finds the rest. For lists with thousands. */
  limit?: number;
  /** Open inside the dialog the button is in, so the dialog keeps the keyboard and doesn't close. */
  inDialog?: boolean;
}) {
  const all = useMemo<SelectGroup<T>[]>(() => groups ?? [{ items: items ?? [] }], [groups, items]);
  const selected = all.flatMap((g) => g.items).find((i) => i.value === value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; minWidth: number; maxHeight: number } | null>(null);
  const uid = useId().replace(/:/g, "");
  const listId = `${uid}-list`;

  const shown = useMemo(() => {
    if (!open) return [];
    const q = query.trim().toLowerCase();
    let room = limit ?? Infinity;
    return all
      .map((g) => {
        const found = g.items.filter((i) => !q || `${i.label} ${i.tag ?? ""} ${i.meta ?? ""}`.toLowerCase().includes(q)).slice(0, room);
        room -= found.length;
        return { ...g, items: found };
      })
      .filter((g) => g.items.length);
  }, [all, query, open, limit]);
  const rows = useMemo<Row<T>[]>(() => [...shown.flatMap((g) => g.items.map((item) => ({ kind: "item" as const, item }))), ...(actions ?? []).map((action) => ({ kind: "action" as const, action }))], [shown, actions]);
  const enabled = (n: number) => rows[n] && !(rows[n].kind === "item" && (rows[n] as { item: SelectItem<T> }).item.disabled);

  const place = useCallback(() => {
    const t = triggerRef.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    const vh = window.innerHeight;
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    const want = Math.min(360, popRef.current?.scrollHeight ?? 360);
    const up = below < want && above > below;
    const room = Math.max(140, (up ? above : below) - 6);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, popRef.current?.offsetWidth ?? 0) - 8));
    setPos(up ? { left, bottom: vh - r.top + 6, minWidth: r.width, maxHeight: room } : { left, top: r.bottom + 6, minWidth: r.width, maxHeight: room });
  }, []);

  const close = useCallback((focus = true) => {
    setOpen(false);
    setQuery("");
    setPos(null);
    if (focus) triggerRef.current?.focus();
  }, []);

  const openMenu = () => {
    if (disabled) return;
    setQuery("");
    setActive(-1);
    setOpen(true);
  };

  // Start on the chosen item.
  useEffect(() => {
    if (!open || active !== -1) return;
    const n = rows.findIndex((r) => r.kind === "item" && r.item.value === value);
    setActive(n >= 0 ? n : 0);
  }, [open, active, rows, value]);

  // Focus the search box (or the list) once the menu is placed: it's hidden until then and can't take focus.
  const focused = useRef(false);
  useLayoutEffect(() => {
    if (!open) {
      focused.current = false;
      return;
    }
    if (!pos || focused.current) return;
    focused.current = true;
    (search ? searchRef.current : listRef.current)?.focus({ preventScroll: true });
  }, [open, pos, search]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onMove = () => place();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!popRef.current?.contains(t) && !triggerRef.current?.contains(t)) close(false);
    };
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, place, close, search]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector(`[data-n="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const choose = (n: number) => {
    const row = rows[n];
    if (!row || !enabled(n)) return;
    close();
    if (row.kind === "action") row.action.onSelect();
    else if (row.item.value !== value) onChange(row.item.value);
  };

  const step = (from: number, dir: 1 | -1) => {
    for (let n = from + dir; n >= 0 && n < rows.length; n += dir) if (enabled(n)) return n;
    return from;
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => step(a, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => step(a, -1));
    } else if (e.key === "Home" && !search) {
      e.preventDefault();
      setActive(step(-1, 1));
    } else if (e.key === "End" && !search) {
      e.preventDefault();
      setActive(step(rows.length, -1));
    } else if (e.key === "Enter" || (e.key === " " && !search)) {
      e.preventDefault();
      choose(active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      close(false);
    } else if (!search && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      const k = e.key.toLowerCase();
      const starts = (n: number) => rows[n]?.kind === "item" && enabled(n) && (rows[n] as { item: SelectItem<T> }).item.label.toLowerCase().startsWith(k);
      const next = rows.findIndex((_, n) => n > active && starts(n));
      const first = rows.findIndex((_, n) => starts(n));
      if (next >= 0 || first >= 0) setActive(next >= 0 ? next : first);
    }
  };

  let n = -1;
  const optId = (k: number) => `${uid}-o${k}`;
  const sm = size === "sm";

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        data-value={value}
        disabled={disabled}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            openMenu();
          }
        }}
        className={cn(
          "inline-flex min-w-0 items-center gap-2 rounded-lg border border-border bg-surface text-left font-medium text-foreground transition-[border-color,box-shadow] hover:border-primary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-expanded:border-ring aria-expanded:ring-[3px] aria-expanded:ring-ring/20",
          sm ? "h-8 pl-2.5 pr-2 text-[13px]" : "h-9 pl-3 pr-2.5 text-sm",
          className,
        )}
      >
        {selected?.dot && <span className="size-3.5 shrink-0 rounded-full ring-1 ring-inset ring-black/15" style={{ background: selected.dot }} aria-hidden="true" />}
        <span className="min-w-0 flex-1 truncate" style={selected?.font ? { fontFamily: selected.font } : undefined}>
          {text ?? selected?.label ?? <span className="font-normal text-muted-foreground">{placeholder}</span>}
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            data-select-open=""
            className="fixed z-[80] flex max-w-[min(22rem,calc(100vw-16px))] flex-col overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45),0_2px_8px_rgb(0_0_0/0.15)] motion-safe:animate-[pop-in_.12s_ease-out]"
            style={pos ? { left: pos.left, top: pos.top, bottom: pos.bottom, minWidth: pos.minWidth, maxHeight: pos.maxHeight } : { visibility: "hidden", left: 0, top: 0 }}
          >
            {search && (
              <div className="-mx-1 -mt-1 mb-1 flex h-9 shrink-0 items-center gap-2 border-b border-border px-3 text-muted-foreground">
                <Search className="size-4 shrink-0" aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="text"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={rows[active] ? optId(active) : undefined}
                  aria-label={search}
                  placeholder={search}
                  value={query}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={onKey}
                  className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
              </div>
            )}
            <div
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={label}
              tabIndex={search ? undefined : -1}
              aria-activedescendant={!search && rows[active] ? optId(active) : undefined}
              onKeyDown={search ? undefined : onKey}
              className="min-h-0 flex-1 overflow-y-auto outline-none"
            >
              {shown.map((g, gi) => (
                <div key={gi} role="group" aria-label={g.label}>
                  {g.label && (
                    <div className="px-2 pb-1 pt-2 text-[11.5px] font-medium text-muted-foreground" aria-hidden="true">
                      {g.label}
                    </div>
                  )}
                  {g.items.map((it) => {
                    n++;
                    const k = n;
                    const on = it.value === value;
                    return (
                      <div
                        key={it.value}
                        id={optId(k)}
                        data-n={k}
                        role="option"
                        aria-selected={on}
                        aria-disabled={it.disabled || undefined}
                        onPointerMove={() => !it.disabled && active !== k && setActive(k)}
                        onClick={() => choose(k)}
                        className={cn(
                          "flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2 py-1.5 text-sm",
                          active === k && "bg-accent text-accent-foreground",
                          it.disabled && "cursor-not-allowed opacity-50",
                        )}
                      >
                        {it.dot && <span className="size-3.5 shrink-0 rounded-full ring-1 ring-inset ring-black/15" style={{ background: it.dot }} aria-hidden="true" />}
                        <span className="grid min-w-0 flex-1">
                          <span className="truncate" style={it.font ? { fontFamily: it.font } : undefined}>
                            {it.label}
                          </span>
                          {it.meta && <span className={cn("truncate text-[11.5px]", active === k ? "opacity-80" : "text-muted-foreground")}>{it.meta}</span>}
                        </span>
                        {it.tag && <span className="shrink-0 whitespace-nowrap rounded-full bg-muted px-1.5 py-px text-[10.5px] text-muted-foreground">{it.tag}</span>}
                        <Check className={cn("size-4 shrink-0 text-primary", !on && "invisible")} aria-hidden="true" />
                      </div>
                    );
                  })}
                </div>
              ))}
              {!shown.length && <div className="px-2 py-5 text-center text-[13px] text-muted-foreground">{emptyText}</div>}
              {actions && actions.length > 0 && (
                <>
                  <div className="-mx-1 my-1 h-px bg-border" role="separator" />
                  {actions.map((a) => {
                    n++;
                    const k = n;
                    return (
                      <div
                        key={a.label}
                        id={optId(k)}
                        data-n={k}
                        role="option"
                        aria-selected={false}
                        onPointerMove={() => active !== k && setActive(k)}
                        onClick={() => choose(k)}
                        className={cn("flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2 py-1.5 text-sm [&_svg]:size-4 [&_svg]:shrink-0", active === k && "bg-accent text-accent-foreground")}
                      >
                        {a.icon}
                        <span className="min-w-0 flex-1 truncate">{a.label}</span>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>,
          (inDialog && triggerRef.current?.closest('[role="dialog"]')) || document.body,
        )}
    </>
  );
}
