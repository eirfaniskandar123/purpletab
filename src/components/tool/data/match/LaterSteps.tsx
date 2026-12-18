"use client";

/** Step 3, the columns to bring, and step 4, how to save the file. */
import { useState } from "react";
import { Note } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { hit, type LinkJob, mapFor, type MapState, nameOf, type NewColumn, NO_MATCH, raw, rowsText, type SaveOptions } from "@/lib/match/model";
import { type SheetTable, shown } from "@/lib/match/table";
import { cn } from "@/lib/utils";
import { Label, many, num, Panel, Preview, Tick } from "./parts";

export function BringStep({ data, maps, links, cols, onBring, onFix }: { data: SheetTable; maps: MapState[]; links: LinkJob[]; cols: NewColumn[]; onBring: (i: number, c: number) => void; onFix: (i: number) => void }) {
  return links.map((l, i) => {
    const m = mapFor(l, maps);
    const has = data.rows.filter((r) => raw(r, l.dc));
    const bad = has.filter((r) => !hit(l, r, m));
    const some = [...new Set(bad.map((r) => raw(r, l.dc)))];
    const key = nameOf(data, l.dc);
    const others = l.o.cols.filter((c) => c.c !== l.oc);
    const found = data.rows.filter((r) => hit(l, r, m)).slice(0, 3);
    const eg = (c: number) => [...new Set(l.o.rows.slice(0, 12).map((r) => shown(r.cells[c])).filter(Boolean))].slice(0, 3).join(", ");
    return (
      <Panel key={i} label={l.o.name} title={l.o.name} lead={`Matched by ${key}${m ? ", using the mapped names" : ""}. ${bad.length ? `Found for ${num(has.length - bad.length)} of ${many(has.length, "row")}.` : `Found for all ${many(has.length, "row")}.`}`}>
        {bad.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3.5 rounded-xl border border-border bg-surface px-4.5 py-4">
            <div className="min-w-0 flex-[1_1_300px]">
              <b className="block text-[15px] font-semibold">
                {many(bad.length, "row")} {bad.length === 1 ? "has" : "have"} no match yet
              </b>
              <span className="text-sm leading-relaxed text-muted-foreground wrap-anywhere">
                {some
                  .slice(0, 3)
                  .map((t) => `“${t}”`)
                  .join(", ")}
                {some.length > 3 ? ` and ${many(some.length - 3, "other answer")}` : ""}. {rowsText(bad.map((r) => r.r))}.
              </span>
            </div>
            <Button variant="outline" className="border-input max-sm:w-full" onClick={() => onFix(i)}>
              {m ? "Check in Map data" : `Map ${key} first`}
            </Button>
          </div>
        )}
        {l.twice > 0 && (
          <Note tone="warn">
            {many(l.twice, "row")} in {l.o.name} {l.twice === 1 ? "repeats" : "repeat"} an earlier {nameOf(l.o, l.oc)}. The first one is used.
          </Note>
        )}
        <div role="group" aria-label={`Columns to bring from ${l.o.name}`}>
          <Label>Columns to bring</Label>
          {others.length ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-3">
              {others.map((c) => {
                const on = l.bring.has(c.c);
                return (
                  <button
                    key={c.c}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={c.name}
                    onClick={() => onBring(i, c.c)}
                    className={cn("flex items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-[15px] font-medium transition-colors", on ? "border-foreground" : "border-border hover:border-input")}
                  >
                    <Tick on={on} />
                    <span className="min-w-0">
                      {c.name}
                      <span className="mt-0.5 block text-[13.5px] font-normal text-muted-foreground wrap-anywhere">{eg(c.c)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">This sheet has no other columns.</p>
          )}
        </div>
        {l.bring.size > 0 && found.length > 0 && (
          <div>
            <Label>How it will look</Label>
            <Preview data={data} rows={found} cols={cols.filter((x) => x.link === l || (!x.link && !!m && x.map === m))} only={l.dc} noText="" />
          </div>
        )}
      </Panel>
    );
  });
}

export function SaveStep({ data, cols, mapping, matching, save, onSave, formulasOk }: { data: SheetTable; cols: NewColumn[]; mapping: boolean; matching: boolean; save: SaveOptions; onSave: (s: SaveOptions) => void; formulasOk: boolean }) {
  const [only, setOnly] = useState<"all" | "bad">("all");
  const [room, setRoom] = useState(10);
  const bad = data.rows.filter((r) => cols.some((x) => x.missing(r)));
  const rows = only === "bad" && bad.length ? bad : data.rows;
  const add = cols.filter((x) => !x.over).length;
  const hint = "mt-2 text-sm leading-relaxed text-muted-foreground";
  return (
    <>
      <Panel title="How to save it" lead="The usual choices are already set.">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-6">
          {mapping && (
            <div>
              <Label>Mapped names go</Label>
              <Segmented
                label="Mapped names go"
                value={save.put}
                options={[
                  { value: "new", label: "In a new column" },
                  { value: "over", label: "Over the original" },
                ]}
                onChange={(put) => onSave({ ...save, put })}
              />
              <p className={hint}>{save.put === "new" ? "What people typed stays as it is." : "This replaces what people typed."}</p>
            </div>
          )}
          {matching && (
            <div>
              <Label>Fill matched columns with</Label>
              <Segmented
                label="Fill matched columns with"
                value={formulasOk ? save.as : "values"}
                options={formulasOk ? [{ value: "values", label: "Plain values" }, { value: "formulas", label: "Excel formulas" }] : [{ value: "values", label: "Plain values" }]}
                onChange={(as) => onSave({ ...save, as })}
              />
              <p className={hint}>{!formulasOk ? "Excel formulas need both sheets in one file." : save.as === "formulas" ? "Already on every row. They update when your list changes." : "Every row is filled in. Nothing to drag down."}</p>
            </div>
          )}
          <div>
            <Label>Rows with no match</Label>
            <Segmented
              label="Rows with no match"
              value={save.miss}
              options={[
                { value: "empty", label: "Leave empty" },
                { value: "text", label: `Say “${NO_MATCH}”` },
              ]}
              onChange={(miss) => onSave({ ...save, miss })}
            />
            <p className={hint}>{bad.length ? `${many(bad.length, "row")} right now.` : "There are none."}</p>
          </div>
        </div>
      </Panel>
      <Panel
        label={data.name}
        title={data.name}
        lead={`${many(data.rows.length, "row")}. ${add ? `${many(add, "new column")}, shown in green.` : "No new columns."}`}
        aside={
          bad.length > 0 && (
            <Segmented
              label="Rows to show"
              className="w-fit max-sm:w-full [&>button]:whitespace-nowrap [&>button]:px-3.5"
              value={only}
              options={[
                { value: "all", label: "All rows" },
                { value: "bad", label: `No match ${num(bad.length)}` },
              ]}
              onChange={(v) => {
                setOnly(v);
                setRoom(10);
              }}
            />
          )
        }
      >
        <Preview data={data} rows={rows.slice(0, room)} cols={cols} noText={save.miss === "text" ? NO_MATCH : ""} />
        {rows.length > room && (
          <Button variant="outline" className="self-start" onClick={() => setRoom(room + 25)}>
            Show more rows
          </Button>
        )}
        <p className="text-sm leading-relaxed text-muted-foreground">Your colours, column widths and other sheets stay as they are. Your file never leaves your device.</p>
      </Panel>
    </>
  );
}
