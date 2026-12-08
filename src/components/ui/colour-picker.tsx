"use client";

/**
 * The site's colour field, in place of <input type="color">: a swatch button with the hex code
 * next to it (type or paste straight in), and a picker that opens from the swatch. The picker has
 * a shade square, a hue bar, HEX / RGB / HSL values, "pick from screen" where the browser can, and
 * swatches: the theme's colours (when given) and recently used ones (kept in this browser).
 * Portalled to <body> with fixed positioning, like SelectMenu.
 */
import { Pipette } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { hexToRgb, hslToRgb, hsvToRgb, parseColour, rgbToHex, rgbToHsl, rgbToHsv, type Hsv } from "@/lib/colour-convert";
import { cn } from "@/lib/utils";

export interface Swatch {
  name?: string;
  hex: string;
}

const RECENT_KEY = "purpletab:recent-colours";

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((h): h is string => typeof h === "string" && /^#[0-9a-f]{6}$/.test(h)).slice(0, 9) : [];
  } catch {
    return [];
  }
}
function remember(hex: string) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([hex, ...readRecent().filter((h) => h !== hex)].slice(0, 9)));
  } catch {
    // storage blocked: nothing to remember
  }
}

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Format = "hex" | "rgb" | "hsl";

export function ColourField({
  value,
  onChange,
  label,
  swatches,
  swatchesTitle = "This theme",
  hexInput = true,
  size = "md",
  className,
  disabled,
}: {
  value: string;
  onChange: (hex: string) => void;
  /** Names the swatch button; the hex box is "{label} code". */
  label: string;
  swatches?: Swatch[];
  swatchesTitle?: string;
  /** Show the hex code box next to the swatch. */
  hexInput?: boolean;
  size?: "sm" | "md";
  className?: string;
  disabled?: boolean;
}) {
  const hex = HEX.test(value) ? value.toLowerCase() : "#000000";
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const sm = size === "sm";

  const commitDraft = (text: string) => {
    setDraft(text);
    const h = parseColour(text);
    if (h) onChange(h);
  };

  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center rounded-lg border border-border bg-surface transition-[border-color,box-shadow] focus-within:border-ring hover:border-primary/45",
        sm ? "h-8 gap-1 pl-[3px]" : "h-9 gap-1.5 pl-1",
        !hexInput && (sm ? "pr-[3px]" : "pr-1"),
        open && "border-ring ring-[3px] ring-ring/20",
        disabled && "pointer-events-none opacity-50",
        className,
      )}
    >
      <ColourButton
        value={hex}
        onChange={onChange}
        label={label}
        swatches={swatches}
        swatchesTitle={swatchesTitle}
        disabled={disabled}
        onOpenChange={setOpen}
        className={cn("shrink-0 cursor-pointer rounded-md ring-1 ring-inset ring-black/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-surface", sm ? "size-6" : "size-7")}
        style={{ background: hex }}
      />
      {hexInput && (
        <input
          value={draft ?? hex}
          onChange={(e) => commitDraft(e.target.value)}
          onBlur={() => {
            if (draft !== null && parseColour(draft)) remember(parseColour(draft)!);
            setDraft(null);
          }}
          aria-label={`${label} code`}
          spellCheck={false}
          autoComplete="off"
          className={cn("h-full min-w-0 rounded-r-lg bg-transparent pr-2 font-mono text-foreground outline-none", sm ? "w-[4.75rem] text-xs" : "w-[5.5rem] text-[13px]")}
        />
      )}
    </div>
  );
}

/** The look of a "your own colour" button before a colour is picked. */
export const ANY_COLOUR = "conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #6366f1, #d946ef, #ef4444)";

/** Any button that opens the colour picker (the swatch in ColourField, or a tool's own swatch). */
export function ColourButton({
  value,
  onChange,
  label,
  swatches,
  swatchesTitle = "This theme",
  className,
  style,
  disabled,
  children,
  onOpenChange,
}: {
  value: string;
  onChange: (hex: string) => void;
  label: string;
  swatches?: Swatch[];
  swatchesTitle?: string;
  className?: string;
  style?: React.CSSProperties;
  disabled?: boolean;
  children?: React.ReactNode;
  onOpenChange?: (open: boolean) => void;
}) {
  const hex = HEX.test(value) ? value.toLowerCase() : "#000000";
  const [open, setOpenState] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const setOpen = (o: boolean) => {
    setOpenState(o);
    onOpenChange?.(o);
  };
  return (
    <>
      <button ref={buttonRef} type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)} className={className} style={style}>
        {children}
      </button>
      {open && (
        <ColourPopover
          anchor={buttonRef}
          hex={hex}
          label={label}
          swatches={swatches}
          swatchesTitle={swatchesTitle}
          onChange={onChange}
          onClose={(focus) => {
            setOpen(false);
            if (focus) buttonRef.current?.focus();
          }}
        />
      )}
    </>
  );
}

function ColourPopover({
  anchor,
  hex,
  label,
  swatches,
  swatchesTitle,
  onChange,
  onClose,
}: {
  anchor: React.RefObject<HTMLButtonElement | null>;
  hex: string;
  label: string;
  swatches?: Swatch[];
  swatchesTitle: string;
  onChange: (hex: string) => void;
  onClose: (focus: boolean) => void;
}) {
  const popRef = useRef<HTMLDivElement>(null);
  const svRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const [hsv, setHsv] = useState<Hsv>(() => rgbToHsv(...hexToRgb(hex)));
  const [fmt, setFmt] = useState<Format>("hex");
  const [drafts, setDrafts] = useState<string[] | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [canPick, setCanPick] = useState(false);
  const lastSent = useRef(hex);
  const frame = useRef(0);
  const pending = useRef<string | null>(null);

  // Follow changes from outside (typing in the hex box, Undo …) without losing the hue of greys.
  useEffect(() => {
    if (hex !== lastSent.current) {
      lastSent.current = hex;
      setHsv(rgbToHsv(...hexToRgb(hex)));
    }
  }, [hex]);

  useEffect(() => {
    setRecent(readRecent());
    setCanPick(typeof window !== "undefined" && "EyeDropper" in window);
  }, []);

  /** Send a colour, at most once a frame while dragging. */
  const send = useCallback(
    (h: string) => {
      lastSent.current = h;
      pending.current = h;
      if (frame.current) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        if (pending.current) onChange(pending.current);
        pending.current = null;
      });
    },
    [onChange],
  );
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const setFromHsv = (next: Hsv) => {
    setHsv(next);
    send(rgbToHex(...hsvToRgb(...next)));
  };
  const setFromHex = (h: string, keep = true) => {
    setHsv(rgbToHsv(...hexToRgb(h)));
    send(h);
    if (keep) {
      remember(h);
      setRecent(readRecent());
    }
  };

  const place = useCallback(() => {
    const a = anchor.current;
    if (!a) return;
    const r = a.getBoundingClientRect();
    const h = popRef.current?.offsetHeight ?? 380;
    const w = popRef.current?.offsetWidth ?? 272;
    const below = window.innerHeight - r.bottom - 12;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    setPos(below < h && r.top > below ? { left, bottom: window.innerHeight - r.top + 6 } : { left, top: r.bottom + 6 });
  }, [anchor]);

  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  // Focus the shade square once the picker is placed (it's hidden until then, and can't take focus).
  const focused = useRef(false);
  useLayoutEffect(() => {
    if (!pos || focused.current) return;
    focused.current = true;
    svRef.current?.focus({ preventScroll: true });
  }, [pos]);
  useLayoutEffect(() => {
    place();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!popRef.current?.contains(t) && !anchor.current?.contains(t)) closeRef.current(false);
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [place, anchor]);

  const drag = (fn: (x: number, y: number) => void) => (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    el.focus({ preventScroll: true });
    const move = (ev: PointerEvent | React.PointerEvent) => {
      const r = el.getBoundingClientRect();
      fn(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1));
    };
    move(e);
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      remember(lastSent.current);
      setRecent(readRecent());
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  const current = rgbToHex(...hsvToRgb(...hsv));
  const rgb = hexToRgb(current);
  const values = fmt === "hex" ? [current] : fmt === "rgb" ? rgb.map(String) : rgbToHsl(...rgb).map(String);
  const names = fmt === "hex" ? ["Hex code"] : fmt === "rgb" ? ["Red", "Green", "Blue"] : ["Hue", "Saturation", "Lightness"];

  const typeValue = (i: number, text: string) => {
    const next = [...(drafts ?? values)];
    next[i] = text;
    setDrafts(next);
    // A whole colour pasted into any box.
    const whole = /[#(]/.test(text) || fmt === "hex" ? parseColour(text) : null;
    if (whole) return setFromHex(whole, false);
    if (fmt === "hex") return;
    const n = next.map((v) => (v.trim() === "" ? NaN : Number(v)));
    if (n.some((v) => !Number.isFinite(v))) return;
    if (fmt === "rgb" && n.every((v) => v >= 0 && v <= 255)) setFromHex(rgbToHex(n[0], n[1], n[2]), false);
    if (fmt === "hsl" && n[0] >= 0 && n[0] <= 360 && n[1] >= 0 && n[1] <= 100 && n[2] >= 0 && n[2] <= 100) setFromHex(rgbToHex(...hslToRgb(n[0] % 360, n[1], n[2])), false);
  };

  const groups: [string, Swatch[]][] = [
    [swatchesTitle, swatches ?? []],
    ["Recently used", recent.map((h) => ({ hex: h }))],
  ];

  return createPortal(
    <div
      ref={popRef}
      role="dialog"
      aria-label={label}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onClose(true);
        }
      }}
      onBlur={(e) => {
        const to = e.relatedTarget as Node | null;
        if (to && !popRef.current?.contains(to) && !anchor.current?.contains(to)) onClose(false);
      }}
      className="fixed z-[80] grid w-[272px] gap-3 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45),0_2px_8px_rgb(0_0_0/0.15)] motion-safe:animate-[pop-in_.12s_ease-out]"
      style={pos ?? { visibility: "hidden", left: 0, top: 0 }}
    >
      <div
        ref={svRef}
        role="slider"
        tabIndex={0}
        aria-label="Shade"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv[2] * 100)}
        aria-valuetext={`Saturation ${Math.round(hsv[1] * 100)}%, brightness ${Math.round(hsv[2] * 100)}%`}
        onPointerDown={drag((x, y) => setFromHsv([hsv[0], x, 1 - y]))}
        onKeyDown={(e) => {
          const st = e.shiftKey ? 0.1 : 0.01;
          const d = ({ ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] } as Record<string, number[]>)[e.key];
          if (!d) return;
          e.preventDefault();
          setFromHsv([hsv[0], clamp(hsv[1] + d[0], 0, 1), clamp(hsv[2] + d[1], 0, 1)]);
        }}
        className="relative h-[150px] cursor-crosshair touch-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover"
        style={{ backgroundColor: `hsl(${hsv[0]} 100% 50%)`, backgroundImage: "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)" }}
      >
        <span
          className="pointer-events-none absolute -ml-2 -mt-2 size-4 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.35),0_2px_4px_rgb(0_0_0/0.3)]"
          style={{ left: `${hsv[1] * 100}%`, top: `${(1 - hsv[2]) * 100}%`, background: current }}
          aria-hidden="true"
        />
      </div>

      <div className="flex items-center gap-2.5">
        {canPick && (
          <button
            type="button"
            aria-label="Pick a colour from the screen"
            title="Pick a colour from the screen"
            onClick={async () => {
              try {
                const picked = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open();
                const h = parseColour(picked.sRGBHex);
                if (h) setFromHex(h);
              } catch {
                // cancelled
              }
            }}
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-surface text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Pipette className="size-4" aria-hidden="true" />
          </button>
        )}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Hue"
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={Math.round(hsv[0])}
          onPointerDown={drag((x) => setFromHsv([x * 360, hsv[1], hsv[2]]))}
          onKeyDown={(e) => {
            const st = e.shiftKey ? 10 : 1;
            const d = ({ ArrowLeft: -st, ArrowDown: -st, ArrowRight: st, ArrowUp: st } as Record<string, number>)[e.key];
            if (!d) return;
            e.preventDefault();
            setFromHsv([(hsv[0] + d + 360) % 360, hsv[1], hsv[2]]);
          }}
          className="relative h-3 flex-1 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover"
          style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
        >
          <span
            className="pointer-events-none absolute top-1/2 -ml-2 -mt-2 size-4 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.35),0_2px_4px_rgb(0_0_0/0.3)]"
            style={{ left: `${(hsv[0] / 360) * 100}%`, background: `hsl(${hsv[0]} 100% 50%)` }}
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <div role="group" aria-label="Colour format" className="inline-flex shrink-0 rounded-lg border border-border bg-surface p-0.5">
          {(["hex", "rgb", "hsl"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={fmt === f}
              onClick={() => {
                setFmt(f);
                setDrafts(null);
              }}
              className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-medium uppercase", fmt === f ? "bg-muted text-foreground shadow-[0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground")}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 gap-1">
          {values.map((v, i) => (
            <input
              key={`${fmt}-${i}`}
              aria-label={names[i]}
              value={drafts?.[i] ?? v}
              inputMode={fmt === "hex" ? "text" : "numeric"}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => typeValue(i, e.target.value)}
              onBlur={() => {
                setDrafts(null);
                remember(lastSent.current);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  remember(lastSent.current);
                  onClose(true);
                }
              }}
              className="h-[30px] w-full min-w-0 rounded-md border border-border bg-surface px-0.5 text-center font-mono text-xs text-foreground outline-none focus:border-ring"
            />
          ))}
        </div>
      </div>

      {groups.map(([title, list]) =>
        list.length ? (
          <div key={title} className="grid gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground">{title}</span>
            <div className="grid grid-cols-9 gap-[5px]">
              {list.slice(0, 18).map((sw) => (
                <button
                  key={`${title}-${sw.name ?? ""}-${sw.hex}`}
                  type="button"
                  title={sw.name ? `${sw.name} ${sw.hex}` : sw.hex}
                  aria-label={sw.name ? `${sw.name} ${sw.hex}` : sw.hex}
                  onClick={() => setFromHex(sw.hex)}
                  className={cn(
                    "aspect-square w-full rounded-md ring-1 ring-inset ring-black/15 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:scale-100",
                    sw.hex === current && "shadow-[0_0_0_2px_var(--popover),0_0_0_4px_var(--foreground)]",
                  )}
                  style={{ background: sw.hex }}
                />
              ))}
            </div>
          </div>
        ) : null,
      )}
    </div>,
    document.body,
  );
}
