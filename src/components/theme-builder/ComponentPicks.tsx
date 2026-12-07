"use client";

import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { COMPONENT_GROUPS, COMPONENT_NAME, includedComponents, type ComponentId } from "@/lib/ui-theme/parts";
import { cn } from "@/lib/utils";
import { ChipGroup } from "./card/ChipGroup";

const without = (list: readonly string[], remove: readonly string[]) => list.filter((x) => !remove.includes(x));
const withAlso = (list: readonly string[], add: readonly string[]) => [...new Set([...list, ...add])];

/**
 * The components to put in the file. A group is one tick; open it to choose one by one. A component that
 * another one you kept is built from stays in, and shows as ticked.
 * `measure` gives the size of the file for a list of left-out components, so each tick can show its cost.
 */
export function ComponentPicks({
  leaveOut,
  onChange,
  measure,
  kb,
}: {
  leaveOut: string[];
  onChange: (leaveOut: string[]) => void;
  measure: (leaveOut: string[]) => number;
  kb: (bytes: number) => string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const included = useMemo(() => includedComponents(leaveOut), [leaveOut]);
  const openGroup = COMPONENT_GROUPS.find((g) => g.id === open) ?? null;

  // What each tick adds: the file with it minus the file without it.
  const sizes = useMemo(() => {
    const cache = new Map<string, number>();
    const size = (list: string[]) => {
      const key = list.join(",");
      let v = cache.get(key);
      if (v === undefined) cache.set(key, (v = measure(list)));
      return v;
    };
    const add = (ids: readonly string[]) => size(without(leaveOut, ids)) - size(withAlso(leaveOut, ids));
    return {
      group: Object.fromEntries(COMPONENT_GROUPS.map((g) => [g.id, add(g.ids)])) as Record<string, number>,
      each: Object.fromEntries((openGroup?.ids ?? []).map((id) => [id, add([id])])) as Record<string, number>,
    };
  }, [leaveOut, measure, openGroup]);

  return (
    <div className="flex flex-col gap-2.5">
      <ChipGroup title="Components" note="Untick what you don't use. Parts that others need stay in.">
        {COMPONENT_GROUPS.map((g) => {
          const none = g.ids.every((id) => leaveOut.includes(id));
          const all = g.ids.every((id) => !leaveOut.includes(id));
          return (
            <span key={g.id} className={cn("inline-flex min-h-9 items-center rounded-full border text-sm", none ? "border-border bg-surface" : "border-primary/60 bg-primary/10")}>
              <label className="inline-flex cursor-pointer items-center gap-2 py-1.5 pl-3 pr-2 hover:text-foreground">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={all}
                  ref={(el) => {
                    if (el) el.indeterminate = !all && !none;
                  }}
                  onChange={() => onChange(all ? withAlso(leaveOut, g.ids) : without(leaveOut, g.ids))}
                />
                <span className="font-medium">{g.label}</span>
                <small className="font-mono text-xs text-muted-foreground">+{kb(Math.abs(sizes.group[g.id]))}</small>
              </label>
              <button
                type="button"
                aria-expanded={open === g.id}
                aria-controls={`pick-${g.id}`}
                aria-label={`Choose ${g.label.toLowerCase()} one by one`}
                onClick={() => setOpen(open === g.id ? null : g.id)}
                className="mr-1 grid size-7 place-items-center rounded-full text-muted-foreground hover:text-foreground"
              >
                <ChevronDown className={cn("size-4 transition-transform", open === g.id && "rotate-180")} aria-hidden="true" />
              </button>
            </span>
          );
        })}
      </ChipGroup>
      {openGroup && (
        <div id={`pick-${openGroup.id}`} role="group" aria-label={openGroup.label} className="flex flex-wrap gap-2 rounded-xl border border-border bg-surface p-3">
          {openGroup.ids.map((id) => {
            const on = included.has(id);
            // Ticked in the file only because another component uses it.
            const needed = on && leaveOut.includes(id);
            return (
              <label key={id} title={needed ? "Another component you kept is built from it" : undefined} className={cn("inline-flex min-h-8 items-center gap-2 rounded-full border px-3 text-[13px]", needed ? "cursor-default opacity-70" : "cursor-pointer hover:border-primary/45", on ? "border-primary/60 bg-primary/10" : "border-border bg-card")}>
                <input type="checkbox" className="size-4 accent-primary" checked={on} disabled={needed} onChange={() => onChange(leaveOut.includes(id) ? without(leaveOut, [id]) : withAlso(leaveOut, [id]))} />
                <span className="font-medium">{COMPONENT_NAME[id as ComponentId]}</span>
                <small className="font-mono text-xs text-muted-foreground">{needed ? "needed" : `+${kb(Math.abs(sizes.each[id] ?? 0))}`}</small>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
