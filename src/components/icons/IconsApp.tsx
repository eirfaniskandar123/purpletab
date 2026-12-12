"use client";

import { Download, Grid3x3, WandSparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLibrary } from "@/components/ui-library/useLibrary";
import { COLORS, DEFAULT_STYLE, type IconColor, type IconFormat } from "@/lib/icons/library";
import { DEFAULT_MAKER, EXPORT_SIZES, type MakerSettings } from "@/lib/icons/maker";
import { parsePhosphorName, phosphorName } from "@/lib/icons/phosphor";
import { PHOSPHOR_LIBRARY, PHOSPHOR_WEIGHTS, type PhosphorWeight } from "@/lib/icons/phosphor-meta";
import { add, cleanPicks, startPicks, findIcon, type Picks } from "@/lib/icons/picks";
import { cn } from "@/lib/utils";
import { IconLibrary, type LibraryPrefs } from "./IconLibrary";
import { IconMaker } from "./IconMaker";
import { ExportDialog, GetFile, Steps, UseIt, plainButton, primaryButton, type Step } from "./IconSet";
import { usePhosphorIcons, useStored } from "./shared";

type Tab = "library" | "maker";
const HEX = /^#[0-9a-f]{6}$/i;
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const oneOf = <T,>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);

const positive = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : d);
const cleanPrefs = (p: Partial<LibraryPrefs>): LibraryPrefs => ({
  size: positive(p.size, DEFAULT_STYLE.size),
  color: typeof p.color === "string" && HEX.test(p.color) ? (p.color as IconColor) : oneOf<IconColor>(p.color, COLORS, DEFAULT_STYLE.color),
  format: oneOf<IconFormat>(p.format, ["html", "blade", "svg"], "blade"),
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
  weight: oneOf<PhosphorWeight>(p.weight, PHOSPHOR_WEIGHTS, DEFAULT_MAKER.weight),
  size: oneOf(p.size, EXPORT_SIZES, 512),
});

/**
 * The Icons page: the Phosphor library and the icon maker. #maker opens the maker; #<icon-name> picks
 * an icon; #search=… searches; ?add=a,b ticks icons (the component pages link to it).
 */
export function IconsApp({ builtIn }: { builtIn: string[] }) {
  const lib = useLibrary();
  const [tab, setTabState] = useState<Tab>("library");
  const [selected, setSelected] = useState("shopping-cart");
  /** A search from elsewhere (#search=…, from the site search). */
  const [seed, setSeed] = useState<{ q: string } | null>(null);
  const [prefs, setPrefs] = useStored<LibraryPrefs>("purpletab:icons", { ...DEFAULT_STYLE, format: "blade", weight: "regular" }, cleanPrefs);
  const [maker, setMaker] = useStored<MakerPrefs>("purpletab:icon-maker", { ...DEFAULT_MAKER, size: 512 }, cleanMaker);
  const [picks, savePicks] = useStored<Picks>("purpletab:icon-picks", startPicks([]), cleanPicks);
  /** Null is the plain library. A step means you are exporting. */
  const [step, setStep] = useState<Step | null>(null);
  const [asking, setAsking] = useState(false);
  /** The weights "download all" writes. */
  const [exportWeights, setExportWeights] = useState<PhosphorWeight[]>(["regular"]);

  // The weight you look at, the regular one (older names point at it), the export weights while that dialog is open, and any weight a ticked icon is in.
  const weights = useMemo(() => {
    const w = new Set<PhosphorWeight>(["regular", prefs.weight]);
    if (tab === "maker") w.add(maker.weight);
    if (asking) for (const x of exportWeights) w.add(x);
    for (const n of picks.names) w.add(parsePhosphorName(n)?.weight ?? "regular");
    return PHOSPHOR_WEIGHTS.filter((x) => w.has(x));
  }, [prefs.weight, picks.names, tab, maker.weight, asking, exportWeights]);
  const phosphor = usePhosphorIcons(weights);
  /** Everything loaded: what the ticked icons are looked up in. */
  const all = phosphor.icons;
  /** What the grid shows: the one weight. */
  const grid = useMemo(() => all.filter((i) => i.name === phosphorName(i.base!, prefs.weight)), [all, prefs.weight]);
  /** The regular weight: what older names point at. */
  const regular = useMemo(() => all.filter((i) => i.name === i.base), [all]);
  /** What the icon maker offers: the weight it draws in. */
  const makerIcons = useMemo(() => all.filter((i) => i.name === phosphorName(i.base!, maker.weight)), [all, maker.weight]);

  // Icons named in the address (the component pages link to it, by the names they use). This waits for the icons, so the saved ticks are already in place.
  const ready = regular.length > 0;
  useEffect(() => {
    if (!ready) return;
    const query = new URLSearchParams(location.search);
    const names = (query.get("add") ?? "").split(",").filter((n) => findIcon(regular, n));
    if (!query.has("add")) return;
    savePicks(add(picks, names));
    setStep("pick");
    query.delete("add");
    history.replaceState(null, "", `${location.pathname}${query.size ? `?${query}` : ""}${location.hash}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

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
      if (ph) setPrefs({ weight: ph.weight });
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

  // The icon picked, in the weight now shown (heart-bold becomes heart-fill when you choose Fill). An older Lucide name finds its icon too.
  const base = parsePhosphorName(selected)?.base ?? "shopping-cart";
  const current = grid.find((i) => i.base === base) ?? grid.find((i) => i.legacy?.includes(base)) ?? grid.find((i) => i.base === "shopping-cart");
  // An address that names an icon follows the weight you choose. Otherwise a reload would go back to the old one.
  // The address takes the new weight at once, without waiting for that weight's icons to load. A reload in between would read the old weight from it.
  useEffect(() => {
    const h = decodeURIComponent(location.hash.slice(1));
    const named = tab === "library" && h !== "library" && h !== "maker" && NAME.test(h) ? parsePhosphorName(h) : null;
    if (named && named.weight !== prefs.weight) history.replaceState(null, "", `#${phosphorName(named.base, prefs.weight)}`);
  }, [prefs.weight, tab]);
  useEffect(() => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (tab === "library" && current && NAME.test(h) && h !== "library" && h !== "maker" && h !== current.name && !current.aliases.includes(h)) history.replaceState(null, "", `#${current.name}`);
  }, [current, tab]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
          {[
            [PHOSPHOR_LIBRARY.count.toLocaleString(), " icons, 6 weights"],
            ["Phosphor", ` ${PHOSPHOR_LIBRARY.version}, MIT licence, free for any project`],
            ["ui.css", " buttons and Blade components"],
          ].map(([b, t]) => (
            <span key={b} className="rounded-full border border-border bg-card px-2.5 py-0.5">
              <b className="font-semibold text-foreground tabular-nums">{b}</b>
              {t}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
        {tab === "library" && step === null && ready && (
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
      {asking && ready && (
        <ExportDialog
          icons={all}
          weights={exportWeights}
          setWeights={setExportWeights}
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

      {phosphor.error ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          {phosphor.error}
        </p>
      ) : tab === "maker" ? (
        makerIcons.length === 0 ? (
          <div aria-busy="true" aria-label="Loading icons" className="h-64 animate-pulse rounded-xl bg-card pt-24 motion-reduce:animate-none" />
        ) : (
          <IconMaker icons={makerIcons} m={maker} setM={setMaker} size={maker.size} setSize={(size) => setMaker({ size })} lib={lib} />
        )
      ) : !current ? (
        <div aria-busy="true" aria-label="Loading icons" className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1.5 pt-24">
          {Array.from({ length: 24 }, (_, i) => (
            <div key={i} className="aspect-[1/0.92] animate-pulse rounded-xl bg-card motion-reduce:animate-none" />
          ))}
        </div>
      ) : step === "get" ? (
        <GetFile picks={picks} icons={all} builtIn={builtIn} add={(names) => savePicks(add(picks, names))} remove={(name) => savePicks({ names: picks.names.filter((n) => n !== name) })} next={() => goTo("use")} />
      ) : step === "use" ? (
        <UseIt />
      ) : (
        <IconLibrary
          picks={picks}
          setPicks={savePicks}
          builtIn={builtIn}
          picking={step === "pick"}
          getFile={() => goTo("get")}
          seed={seed}
          icons={grid}
          all={all}
          prefs={prefs}
          setPrefs={setPrefs}
          selected={current}
          select={select}
          lib={lib}
          openInMaker={(icon) => {
            setMaker({ icon: icon.base!, weight: parsePhosphorName(icon.name)?.weight ?? "regular" });
            setTab("maker");
            window.scrollTo({ top: 0 });
          }}
        />
      )}
    </div>
  );
}
