"use client";

import { Check, Download, ListChecks, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CopyButton, highlight } from "@/components/ui-library/Code";
import { downloadBlob } from "@/lib/image/process";
import type { Icon } from "@/lib/icons/library";
import { LEGACY_NAMES } from "@/lib/icons/legacy-names";
import { findIcon, iconsByName, libraryIcons, newLines, pickedFile, pickedIcons, type Picks } from "@/lib/icons/picks";
import { PHOSPHOR_WEIGHTS, type PhosphorWeight } from "@/lib/icons/phosphor-meta";
import { WEIGHT_LABELS, phosphorName } from "@/lib/icons/phosphor";
import { SPRITE_FILE, spriteFile } from "@/lib/icons/sprite";
import { ICON_COMPONENT_SOURCE } from "@/lib/ui-theme/components/icon-source";
import { cn } from "@/lib/utils";
import { IconSvg } from "./shared";

export type Step = "pick" | "get" | "use";
const STEPS: [Step, string][] = [
  ["pick", "1. Pick icons"],
  ["get", "2. Get the file"],
  ["use", "3. Use it"],
];

export const primaryButton = "inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";
export const plainButton = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[13px] font-medium hover:border-primary/60 disabled:opacity-50";

export function Steps({ step, onChange }: { step: Step; onChange: (s: Step) => void }) {
  return (
    <div role="group" aria-label="Steps" className="flex flex-wrap gap-1.5">
      {STEPS.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={step === id}
          onClick={() => onChange(id)}
          className={cn("h-9 rounded-full border px-4 text-[13px] font-semibold", step === id ? "border-primary bg-accent text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export const countText = (n: number) => (n === 1 ? "1 icon ticked" : `${n.toLocaleString()} icons ticked`);

/** The size of the file as it would download. */
function fileSize(file: string) {
  const kb = new Blob([file]).size / 1024;
  return kb < 1024 ? `${kb.toFixed(1)} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

export function useFile(picks: Picks, icons: Icon[]) {
  return useMemo(() => {
    const file = pickedFile(picks, icons);
    return { file, size: fileSize(file), count: pickedIcons(picks, icons).length };
  }, [picks, icons]);
}

function Card({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn("flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border bg-card p-4.5", className)}>
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Block({ code, label }: { code: string; label?: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      {label && (
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-3 py-1">
          <span className="min-w-0 truncate font-mono text-[11.5px] text-muted-foreground">{label}</span>
          <CopyButton text={code} label={`Copy ${label}`} />
        </div>
      )}
      <pre className="max-h-52 overflow-auto whitespace-pre-wrap wrap-anywhere bg-surface px-3 py-2.5 font-mono text-[12px] leading-relaxed text-zinc-300">
        <code dangerouslySetInnerHTML={{ __html: highlight(code) }} />
      </pre>
    </div>
  );
}

const choiceButton = "flex w-full items-start gap-3 rounded-xl border border-border bg-surface p-3.5 text-left hover:border-primary/60";

/** The icon shown beside each name in the export dialog. */
const SAMPLE = "floppy-disk";

/**
 * Export icons: pick your own, or take the whole library in one weight or several. `icons` is
 * everything loaded, in any weights. Each icon is in the file under its own name: heart is regular,
 * and the other weights say which they are (heart-fill).
 */
export function ExportDialog({ icons, weights, setWeights, builtIn, choose, howTo, close }: { icons: Icon[]; weights: PhosphorWeight[]; setWeights: (w: PhosphorWeight[]) => void; builtIn: string[]; choose: () => void; howTo: () => void; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState(false);
  const lists = useMemo(() => weights.map((w) => icons.filter((i) => i.name === phosphorName(i.base!, w))), [icons, weights]);
  /** A chosen weight is still loading. */
  const loading = lists.some((l) => l.length === 0);
  const all = useMemo(() => {
    const regular = icons.filter((i) => i.name === i.base);
    const file = spriteFile(libraryIcons(lists.flat(), regular, [...builtIn, ...Object.keys(LEGACY_NAMES)]));
    return { file, size: fileSize(file), count: regular.length };
  }, [icons, lists, builtIn]);
  const toggleWeight = (w: PhosphorWeight) => {
    const next = PHOSPHOR_WEIGHTS.filter((x) => (x === w ? !weights.includes(w) : weights.includes(x)));
    // A file needs at least one weight.
    if (!next.length) return;
    setWeights(next);
    setDone(false);
  };
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Export icons"
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-border bg-card p-0 text-foreground backdrop:bg-black/60"
    >
      <div className="flex flex-col gap-3 p-4.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold">Export icons</h2>
          <button type="button" aria-label="Close" onClick={close} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:text-foreground">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <button type="button" onClick={choose} className={choiceButton}>
          <ListChecks className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <b className="block font-semibold">Choose icons</b>
            <span className="text-[13px] text-muted-foreground">Tick the ones you need, for a small file.</span>
          </span>
        </button>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-muted-foreground">Or take the whole library. Choose one weight or more.</span>
          <div role="group" aria-label="Weights for the whole library" className="grid grid-cols-3 gap-1.5">
            {PHOSPHOR_WEIGHTS.map((w) => {
              const on = weights.includes(w);
              return (
                <button
                  key={w}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleWeight(w)}
                  className={cn("flex h-9 min-w-0 items-center gap-1.5 rounded-lg border px-2 text-[13px] font-medium", on ? "border-primary bg-accent text-foreground" : "border-border bg-surface text-muted-foreground hover:border-primary/60 hover:text-foreground")}
                >
                  <span className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-primary bg-primary text-primary-foreground" : "border-zinc-600 text-transparent")}>
                    <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                  {WEIGHT_LABELS[w]}
                </button>
              );
            })}
          </div>
          <div className="rounded-lg border border-border bg-surface px-3 py-2">
            <p className="text-xs text-muted-foreground">Names you&apos;ll write</p>
            <ul aria-label="Names you'll write" className="mt-1.5 flex flex-col gap-1.5">
              {weights.map((w) => {
                const name = phosphorName(SAMPLE, w);
                const icon = findIcon(icons, name);
                return (
                  <li key={w} className="flex items-center gap-2 text-[12px]">
                    <span className="grid size-4.5 place-items-center">{icon && <IconSvg icon={icon} size={18} />}</span>
                    <code className="font-mono">{name}</code>
                    <span className="ml-auto text-muted-foreground">{WEIGHT_LABELS[w]}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              downloadBlob(new Blob([all.file], { type: "image/svg+xml" }), SPRITE_FILE);
              setDone(true);
            }}
            className={choiceButton}
          >
            <Download className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <b className="block font-semibold">
                Download all {all.count.toLocaleString()} icons{weights.length > 1 && ` in ${weights.length} weights`}
              </b>
              <span className="text-[13px] text-muted-foreground">
                {loading ? "Loading the icons…" : `One file, ${all.size}.${weights.includes("regular") ? "" : " It also has the regular icons the components use."}`}
              </span>
            </span>
          </button>
        </div>
        {done && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="status" className="text-[13px] text-emerald-400">
              Downloaded {SPRITE_FILE}.
            </p>
            <button type="button" onClick={howTo} className={plainButton}>
              How to use it
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}

export function GetFile({ picks, icons, builtIn, add, remove, next }: { picks: Picks; icons: Icon[]; builtIn: string[]; add: (names: string[]) => void; remove: (name: string) => void; next: () => void }) {
  const ticked = useMemo(() => new Set(picks.names), [picks.names]);
  const byName = useMemo(() => iconsByName(icons), [icons]);
  const missing = builtIn.filter((n) => !ticked.has(n));
  const { file, size, count } = useFile(picks, icons);
  const lines = useMemo(() => newLines(picks, icons), [picks, icons]);
  const [done, setDone] = useState(false);
  const opened = Object.keys(picks.kept).length + picks.others.length > 0;
  const removed = Object.keys(picks.kept).some((n) => !ticked.has(n));
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card title={countText(count)}>
        <ul className="flex max-h-96 flex-wrap gap-1.5 overflow-y-auto">
          {picks.names.map((name) => {
            const icon = byName.get(name);
            return (
              <li key={name}>
                <button type="button" aria-label={`Remove ${name}`} onClick={() => remove(name)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 font-mono text-[11.5px] hover:border-primary/60">
                  {icon && <IconSvg icon={icon} size={15} />}
                  {name}
                  <X className="size-3 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
        {picks.others.length > 0 && (
          <p className="text-[13px] text-muted-foreground">
            Your file has {picks.others.length} {picks.others.length === 1 ? "symbol" : "symbols"} of your own. {picks.others.length === 1 ? "It stays" : "They stay"} in the download.
          </p>
        )}
        <p className="text-[13px]">
          File size <b className="font-semibold tabular-nums">{size}</b>
        </p>
        {missing.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2">
            <p className="text-[13px] text-muted-foreground">
              Using the Laravel components? They draw {missing.length} {missing.length === 1 ? "icon" : "icons"} not in your list.
            </p>
            <button type="button" onClick={() => add(missing)} className={plainButton}>
              Add them
            </button>
          </div>
        )}
      </Card>

      <div className="flex min-w-0 flex-col gap-4">
        <Card title="Download a new file">
          <p className="text-[13.5px] text-muted-foreground">For your first time, or to replace the file you have.</p>
          <button
            type="button"
            disabled={!count && !picks.others.length}
            onClick={() => {
              downloadBlob(new Blob([file], { type: "image/svg+xml" }), SPRITE_FILE);
              setDone(true);
            }}
            className={cn(primaryButton, "self-start")}
          >
            <Download className="size-4" aria-hidden="true" /> Download {SPRITE_FILE}
          </button>
          {done && (
            <p role="status" className="text-[13px] text-emerald-400">
              Downloaded. Next, use it.
            </p>
          )}
        </Card>
        <Card title="Or add to your file">
          {lines ? (
            <>
              <p className="text-[13.5px] text-muted-foreground">
                Copy these lines and paste them just above <code className="font-mono text-foreground">&lt;/svg&gt;</code> at the end of your file.
                {opened && " Icons your file already has are left out."}
              </p>
              <Block code={lines} label="Lines to paste" />
            </>
          ) : (
            <p className="text-[13.5px] text-muted-foreground">{opened ? "Your file already has every ticked icon." : "Tick an icon first."}</p>
          )}
          {removed && <p className="text-[13px] text-amber-300">You unticked an icon your file has. Download the file to take it out.</p>}
        </Card>
        <button type="button" onClick={next} className={cn(plainButton, "self-end")}>
          Next: use it
        </button>
      </div>
    </div>
  );
}

const PROPS: [string, string][] = [
  ["name", "Any icon in your file. Change floppy-disk to trash and it swaps. For another weight, use its name, like floppy-disk-bold."],
  ["size", "Any number of pixels. Without it, the icon follows the text."],
  ["color", "A theme colour such as primary, or your own such as #6d28d9."],
  ["label", "Read out by screen readers. Give one when the icon stands alone."],
];

export function UseIt() {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card title="1. Save the files" className="lg:col-span-2">
        <p className="text-[13.5px] text-muted-foreground">
          Put the icon file in your public folder. There is no line to add to your page head. It has to be on the same site as your pages.
        </p>
        <Block code={`public/${SPRITE_FILE}`} />
        <p className="text-[13.5px] text-muted-foreground">In Laravel, save the icon component once. If you have an older one, replace it. Icons you saved one file each still work.</p>
        <details className="rounded-lg border border-border bg-surface text-[13px]">
          <summary className="cursor-pointer px-3 py-2">The icon component</summary>
          <div className="border-t border-border p-2">
            <Block code={ICON_COMPONENT_SOURCE} label="resources/views/components/pt/icon.blade.php" />
          </div>
        </details>
      </Card>
      <Card title="2. Call an icon by name">
        <p className="text-xs text-muted-foreground">In a button</p>
        <Block code={'<x-pt.button icon="floppy-disk">Save</x-pt.button>'} />
        <p className="text-xs text-muted-foreground">On its own</p>
        <Block code={'<x-pt.icon name="floppy-disk" size="24" color="primary" />'} />
        <p className="text-xs text-muted-foreground">Without Blade</p>
        <Block code={`<svg class="ui-icon" aria-hidden="true">\n  <use href="/${SPRITE_FILE}#ui-i-floppy-disk"></use>\n</svg>`} />
      </Card>
      <Card title="3. Change it any time">
        <dl className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-[13.5px]">
          {PROPS.map(([name, text]) => (
            <div key={name} className="contents">
              <dt className="font-mono text-accent-foreground">{name}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[13.5px] text-muted-foreground">Need another icon later? Choose icons again, open your file, tick the icon and download.</p>
      </Card>
    </div>
  );
}
