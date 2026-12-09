"use client";

import { Download, Grid3x3, WandSparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLibrary } from "@/components/ui-library/useLibrary";
import { COLORS, DEFAULT_STYLE, type IconColor, type IconFormat } from "@/lib/icons/library";
import { DEFAULT_MAKER, EXPORT_SIZES, type MakerSettings } from "@/lib/icons/maker";
import { ICON_LIBRARY } from "@/lib/icons/meta";
import { parsePhosphorName, phosphorName } from "@/lib/icons/phosphor";
import { PHOSPHOR_LIBRARY, PHOSPHOR_WEIGHTS, type PhosphorWeight } from "@/lib/icons/phosphor-meta";
import { add, cleanPicks, startPicks, findIcon, type Picks } from "@/lib/icons/picks";
import { cn } from "@/lib/utils";
import { IconLibrary, type IconSet, type LibraryPrefs } from "./IconLibrary";
import { IconMaker } from "./IconMaker";
import { ExportDialog, GetFile, Steps, UseIt, plainButton, primaryButton, type Step } from "./IconSet";
import { useIcons, usePhosphorIcons, useStored } from "./shared";

type Tab = "library" | "maker";
const HEX = /^#[0-9a-f]{6}$/i;
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const oneOf = <T,>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);

const positive = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : d);
const cleanPrefs = (p: Partial<LibraryPrefs>): LibraryPrefs => ({
  size: positive(p.size, DEFAULT_STYLE.size),
  stroke: positive(p.stroke, DEFAULT_STYLE.stroke),
  color: typeof p.color === "string" && HEX.test(p.color) ? (p.color as IconColor) : oneOf<IconColor>(p.color, COLORS, DEFAULT_STYLE.color),
  format: oneOf<IconFormat>(p.format, ["html", "blade", "svg"], "blade"),
  iconSet: oneOf<IconSet>(p.iconSet, ["lucide", "phosphor"], "lucide"),
  weight: oneOf<PhosphorWeight>(p.weight, PHOSPHOR_WEIGHTS, "regular"),
});
interface MakerPrefs extends MakerSettings {
  size: number;
}
const cleanMaker = (p: Partial<MakerPrefs>): MakerPrefs => ({
  icon: typeof p.icon === "string" && NAME.test(p.icon) ? p.icon : DEFAULT_MAKER.icon,
  shape: oneOf(p.shape, ["none", "circle", "rounded", "squircle", "square"] as const, DEFAULT_MAKER.shape),
  fill: oneOf(p.fill, ["solid", "soft", "gradient"] as const, DEFAULT_MAKER.fill),
  bg1: typeof p.bg1 === "string" && HEX.test(p.bg1) ? p.bg1 : DEFAULT_MAKER.bg1,
  bg2: typeof p.bg2 === "string" && HEX.test(p.bg2) ? p.bg2 : DEFAULT_MAKER.bg2,
  fg: p.fg === null ? null : typeof p.fg === "string" && HEX.test(p.fg) ? p.fg : DEFAULT_MAKER.fg,
  scale: typeof p.scale === "number" && p.scale >= 30 && p.scale <= 100 ? p.scale : DEFAULT_MAKER.scale,
  stroke: typeof p.stroke === "number" && p.stroke >= 1 && p.stroke <= 3 ? p.stroke : DEFAULT_MAKER.stroke,
  size: oneOf(p.size, EXPORT_SIZES, 512),
});

/**
 * The Icons page: the Lucide library and the icon maker. #maker opens the maker; #<icon-name> picks
 * an icon; #search=… searches; ?add=a,b ticks icons (the component pages link to it).
 */
export function IconsApp({ builtIn }: { builtIn: string[] }) {
  const { icons, error } = useIcons();
  const lib = useLibrary();
  const [tab, setTabState] = useState<Tab>("library");
  const [selected, setSelected] = useState("shopping-cart");
  /** A search from elsewhere (#search=…, from the site search). */
  const [seed, setSeed] = useState<{ q: string } | null>(null);
  const [prefs, setPrefs] = useStored<LibraryPrefs>("purpletab:icons", { ...DEFAULT_STYLE, format: "blade", iconSet: "lucide", weight: "regular" }, cleanPrefs);
  const [maker, setMaker] = useStored<MakerPrefs>("purpletab:icon-maker", { ...DEFAULT_MAKER, size: 512 }, cleanMaker);
  const [picks, savePicks] = useStored<Picks>("purpletab:icon-picks", startPicks([]), cleanPicks);
  /** Null is the plain library. A step means you are exporting. */
  const [step, setStep] = useState<Step | null>(null);
  const [asking, setAsking] = useState(false);

  // Phosphor loads only when it is chosen, or when ticked icons or the address need a weight of it.
  const phosphorOn = prefs.iconSet === "phosphor";
  const weights = useMemo(() => {
    const w = new Set<PhosphorWeight>();
    if (phosphorOn) w.add(prefs.weight);
    for (const n of picks.names) {
      const p = parsePhosphorName(n);
      if (p) w.add(p.weight);
    }
    return PHOSPHOR_WEIGHTS.filter((x) => w.has(x));
  }, [phosphorOn, prefs.weight, picks.names]);
  const phosphor = usePhosphorIcons(weights);
  /** Everything loaded: what the ticked icons are looked up in. */
  const all = useMemo(() => (icons ? [...icons, ...phosphor.icons] : null), [icons, phosphor.icons]);
  /** What the grid shows: Lucide, or the one weight of Phosphor. */
  const grid = useMemo(() => (phosphorOn ? phosphor.icons.filter((i) => parsePhosphorName(i.name)?.weight === prefs.weight) : icons), [phosphorOn, phosphor.icons, prefs.weight, icons]);

  // Icons named in the address. This waits for the icons, so the saved ticks are already in place.
  useEffect(() => {
    if (!icons) return;
    const query = new URLSearchParams(location.search);
    const names = (query.get("add") ?? "").split(",").filter((n) => findIcon(icons, n));
    if (!query.has("add")) return;
    savePicks(add(picks, names));
    setStep("pick");
    query.delete("add");
    history.replaceState(null, "", `${location.pathname}${query.size ? `?${query}` : ""}${location.hash}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [icons]);

  const fromHash = useCallback(() => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith("search=") || NAME.test(h)) setStep((s) => (s === null ? null : "pick"));
    if (h === "maker") setTabState("maker");
    else if (h === "library") setTabState("library");
    else if (h.startsWith("search=")) {
      setSeed({ q: h.slice(7).slice(0, 60) });
      setTabState("library");
    } else if (NAME.test(h)) {
      const ph = parsePhosphorName(h);
      setPrefs(ph ? { iconSet: "phosphor", weight: ph.weight } : { iconSet: "lucide" });
      setSelected(h);
      setTabState("library");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [fromHash]);

  const setTab = (t: Tab) => {
    setTabState(t);
    history.replaceState(null, "", `#${t}`);
  };
  const select = (name: string) => {
    setSelected(name);
    history.replaceState(null, "", `#${name}`);
  };

  const goTo = (s: Step | null) => {
    setStep(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // The icon picked, as it is in the set and weight now shown (ph-heart-bold becomes ph-heart-fill when you choose Fill).
  const parsed = parsePhosphorName(selected);
  const wanted = phosphorOn ? phosphorName(parsed?.base ?? "shopping-cart", prefs.weight) : parsed ? "shopping-cart" : selected;
  const fallback = phosphorOn ? phosphorName("shopping-cart", prefs.weight) : "shopping-cart";
  const current = grid?.find((i) => i.name === wanted) ?? grid?.find((i) => i.aliases.includes(wanted)) ?? grid?.find((i) => i.name === fallback);
  // An address that names an icon follows the weight and set you choose. Otherwise a reload would go back to the old one.
  useEffect(() => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (tab === "library" && current && NAME.test(h) && h !== "library" && h !== "maker" && h !== current.name && !current.aliases.includes(h)) history.replaceState(null, "", `#${current.name}`);
  }, [current, tab]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
          {(phosphorOn
            ? [
                [PHOSPHOR_LIBRARY.count.toLocaleString(), " icons, 6 weights"],
                ["Phosphor", ` ${PHOSPHOR_LIBRARY.version}, MIT licence, free for any project`],
                ["ui.css", " buttons and Blade components"],
              ]
            : [
                [ICON_LIBRARY.count.toLocaleString(), " icons"],
                ["Lucide", ` ${ICON_LIBRARY.version}, ISC licence, free for any project`],
                ["ui.css", " buttons and Blade components"],
              ]
          ).map(([b, t]) => (
            <span key={b} className="rounded-full border border-border bg-card px-2.5 py-0.5">
              <b className="font-semibold text-foreground tabular-nums">{b}</b>
              {t}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
        {tab === "library" && step === null && icons && (
          <button type="button" aria-haspopup="dialog" onClick={() => setAsking(true)} className={primaryButton}>
            <Download className="size-4" aria-hidden="true" /> Export icons
          </button>
        )}
        <div role="group" aria-label="Icons or icon maker" className="inline-flex gap-0.5 rounded-xl border border-border bg-surface p-1">
          {(
            [
              ["library", "Library", Grid3x3],
              ["maker", "Icon maker", WandSparkles],
            ] as const
          ).map(([id, label, Ico]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium",
                tab === id ? "bg-muted text-foreground shadow-[0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Ico className="size-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        </div>
      </div>

      {tab === "library" && step !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Steps step={step} onChange={goTo} />
          <button type="button" onClick={() => goTo(null)} className={plainButton}>
            Back to the library
          </button>
        </div>
      )}
      {asking && icons && (
        <ExportDialog
          icons={icons}
          builtIn={builtIn}
          close={() => setAsking(false)}
          choose={() => {
            setAsking(false);
            setStep("pick");
          }}
          howTo={() => {
            setAsking(false);
            goTo("use");
          }}
        />
      )}

      {error || (phosphorOn && phosphor.error) ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          {error ?? phosphor.error}
        </p>
      ) : !icons || !current ? (
        <div aria-busy="true" aria-label="Loading icons" className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1.5 pt-24">
          {Array.from({ length: 24 }, (_, i) => (
            <div key={i} className="aspect-[1/0.92] animate-pulse rounded-xl bg-card motion-reduce:animate-none" />
          ))}
        </div>
      ) : tab === "library" && step === "get" ? (
        <GetFile picks={picks} icons={all ?? icons} builtIn={builtIn} add={(names) => savePicks(add(picks, names))} remove={(name) => savePicks({ names: picks.names.filter((n) => n !== name) })} next={() => goTo("use")} />
      ) : tab === "library" && step === "use" ? (
        <UseIt />
      ) : tab === "library" ? (
        <IconLibrary
          picks={picks}
          setPicks={savePicks}
          builtIn={builtIn}
          picking={step === "pick"}
          getFile={() => goTo("get")}
          seed={seed}
          icons={grid ?? icons}
          all={all ?? icons}
          prefs={prefs}
          setPrefs={setPrefs}
          selected={current}
          select={select}
          lib={lib}
          openInMaker={(name) => {
            setMaker({ icon: name });
            setTab("maker");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      ) : (
        <IconMaker icons={icons} m={maker} setM={setMaker} size={maker.size} setSize={(size) => setMaker({ size })} lib={lib} />
      )}
    </div>
  );
}
