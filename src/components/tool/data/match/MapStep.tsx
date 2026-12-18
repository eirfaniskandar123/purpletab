"use client";

/** Step 2: answers to check, every name with its total, and the rows behind each way of typing it. */
import * as Dialog from "@radix-ui/react-dialog";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Note } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type MapState, nameOf, type Place, rowsAt, rowsText, type Spellings, total } from "@/lib/match/model";
import { type SheetTable, shown } from "@/lib/match/table";
import { cn } from "@/lib/utils";
import { Label, many, NamePicker, num, Panel, TextButton } from "./parts";

const SUB = "flex flex-wrap gap-x-2 gap-y-0.5 text-sm leading-relaxed text-muted-foreground";

function RowsButton({ k, rows, onOpen }: { k: string; rows: number[]; onOpen: () => void }) {
  const t = rowsText(rows);
  return (
    <TextButton aria-label={`${t}. Open the rows where people typed ${k}`} onClick={onOpen}>
      {t}
    </TextButton>
  );
}

const Total = ({ n, className }: { n: number; className?: string }) => (
  <span className={cn("whitespace-nowrap text-right text-[17px] font-semibold tabular-nums text-foreground", className)}>
    {num(n)}
    <small className="ml-1.5 text-sm font-normal text-muted-foreground">{n === 1 ? "row" : "rows"}</small>
  </span>
);

export function MapTabs({ data, maps, cur, onCur }: { data: SheetTable; maps: MapState[]; cur: number; onCur: (i: number) => void }) {
  if (maps.length < 2) return null;
  return (
    <div role="group" aria-label="Columns to map" className="flex flex-wrap gap-2.5">
      {maps.map((m, i) => (
        <button
          key={m.job.dc}
          type="button"
          aria-pressed={i === cur}
          onClick={() => onCur(i)}
          className={cn("inline-flex min-h-12 items-center gap-3 rounded-xl border bg-card px-4.5 text-[15px] font-semibold", i === cur ? "border-foreground shadow-[inset_0_0_0_1px_var(--foreground)]" : "border-border hover:bg-accent")}
        >
          {nameOf(data, m.job.dc)}
          <span className="text-sm font-normal text-muted-foreground">{m.look.size ? `${num(m.look.size)} to check` : "All done"}</span>
        </button>
      ))}
    </div>
  );
}

export function AskCard({ s, onAssign, onAccept, onRows }: { s: MapState; onAssign: (k: string, at: Place, to: string | null, yes?: boolean) => void; onAccept: (ks: string[]) => void; onRows: (k: string, at: Place) => void }) {
  const [room, setRoom] = useState(5);
  const look = useMemo(() => [...s.look].map(([k, rows]) => ({ v: s.views.get(k)!, rows })).sort((a, b) => b.rows.length - a.rows.length), [s]);
  const names = useMemo(() => [...s.job.options.keys()], [s.job.options]);
  const sure = look.filter((x) => x.v.sure);

  if (!look.length)
    return (
      <section className="flex items-center gap-4.5 rounded-2xl border border-border bg-card p-5 sm:p-7">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-success-background text-success">
          <Check className="size-5.5" aria-hidden="true" />
        </span>
        <div>
          <h2 tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
            {s.nLeft ? "Nothing left to check" : "Every row has a name"}
          </h2>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {s.nLeft ? `${many(s.nLeft, "row")} ${s.nLeft === 1 ? "is" : "are"} left as typed. ` : ""}You can still change any of them below.
          </p>
        </div>
      </section>
    );

  return (
    <Panel
      title={look.length === 1 ? "1 answer to check" : `${num(look.length)} answers to check`}
      lead="Say yes, or choose another name. One answer covers all its rows."
      aside={
        sure.length > 1 && (
          <Button variant="outline" onClick={() => onAccept(sure.map((x) => x.v.k))}>
            <Check aria-hidden="true" /> Yes to the {num(sure.length)} clear ones
          </Button>
        )
      }
    >
      <ul aria-label="Answers to check">
        {look.slice(0, room).map(({ v, rows }) => (
          <li key={v.k} data-ask={v.k} className="grid items-start gap-x-7 gap-y-3 border-t border-border py-5 last:pb-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <div>
              <b className="block text-[17px] font-semibold wrap-anywhere whitespace-pre-wrap md:leading-11">{v.k}</b>
              <span className={cn(SUB, "mt-1 md:mt-2")}>
                {many(rows.length, "row")}
                <span aria-hidden="true">·</span>
                <RowsButton k={v.k} rows={rows} onOpen={() => onRows(v.k, "?")} />
              </span>
            </div>
            <div>
              <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2.5">
                <NamePicker label={`Name for ${v.k}`} value={null} text={v.suggest ?? undefined} names={names} closest={v.picks} onPick={(to) => onAssign(v.k, "?", to)} />
                {v.suggest ? (
                  <Button variant="outline" data-yes="" className="border-input hover:bg-foreground hover:text-background" aria-label={`Yes, ${v.k} is ${v.suggest}`} onClick={() => onAssign(v.k, "?", v.suggest, true)}>
                    <Check aria-hidden="true" /> Yes
                  </Button>
                ) : (
                  <Button variant="outline" data-yes="" className="border-input" aria-label={`See the rows where people typed ${v.k}`} onClick={() => onRows(v.k, "?")}>
                    See rows
                  </Button>
                )}
              </div>
              <span className={cn(SUB, "mt-2")}>{v.why}</span>
            </div>
          </li>
        ))}
      </ul>
      {look.length > room && (
        <Button variant="outline" className="self-start" onClick={() => setRoom(room + 20)}>
          Show {num(Math.min(20, look.length - room))} more
        </Button>
      )}
    </Panel>
  );
}

const COLS = "md:grid-cols-[minmax(0,1.1fr)_52px_minmax(0,1.3fr)_112px]";

export function NamesCard({
  data,
  s,
  open,
  onOpen,
  onAssign,
  onRows,
}: {
  data: SheetTable;
  s: MapState;
  open: Set<string>;
  onOpen: (o: Set<string>) => void;
  onAssign: (k: string, at: Place, to: string | null) => void;
  onRows: (k: string, at: Place) => void;
}) {
  const [find, setFind] = useState("");
  const [room, setRoom] = useState(40);
  const all = useMemo(() => [...s.job.options.keys()], [s.job.options]);
  const q = find.trim().toLowerCase();
  const names = useMemo(
    () =>
      [...s.names]
        .map(([t, v]) => ({ at: `=${t}` as Place, title: t, v, n: total(v) }))
        .filter((x) => !q || x.title.toLowerCase().includes(q) || [...x.v.keys()].some((k) => k.toLowerCase().includes(q)))
        .sort((a, b) => b.n - a.n || a.title.localeCompare(b.title)),
    [s.names, q],
  );
  const unused = useMemo(() => all.filter((t) => !s.names.has(t)), [all, s.names]);
  const groups: { at: Place; title: string; v: Spellings; n: number }[] = names.slice(0, room);
  if (s.left.size && !q) groups.push({ at: "-", title: "Left as typed", v: s.left, n: s.nLeft });
  const fold = (k: string) => {
    const next = new Set(open);
    if (!next.delete(k)) next.add(k);
    onOpen(next);
  };

  return (
    <Panel
      label="All names"
      title="All names"
      lead="Open a name to see how people typed it, and on which rows."
      aside={
        <span className="relative block w-56 max-sm:w-full">
          <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            aria-label="Find a name"
            placeholder="Find a name"
            value={find}
            onChange={(e) => {
              setFind(e.target.value);
              setRoom(40);
            }}
            className="h-11 pl-9 text-[15px]"
          />
        </span>
      }
    >
      {s.job.twice.length > 0 && (
        <Note tone="warn">
          {s.job.twice
            .slice(0, 3)
            .map((x) => `“${x}”`)
            .join(", ")}
          {s.job.twice.length > 3 ? ` and ${num(s.job.twice.length - 3)} more` : ""} {s.job.twice.length === 1 ? "is" : "are"} in your list more than once. The first one is used.
        </Note>
      )}
      {groups.length ? (
        <ul aria-label="Names and totals">
          {groups.map(({ at, title, v, n }) => {
            const on = open.has(at) || !!q;
            const odd = [...v.keys()].filter((k) => k !== title).length;
            return (
              <li key={at} data-name={title} className="border-t border-border">
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => fold(at)}
                  className="group grid min-h-15 w-full grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 py-2.5 pr-1.5 text-left text-[14.5px] text-muted-foreground sm:grid-cols-[18px_minmax(0,1fr)_auto_92px]"
                >
                  <ChevronDown className={cn("size-4.5 transition-transform", !on && "-rotate-90")} aria-hidden="true" />
                  <b className="text-base font-semibold text-foreground decoration-input underline-offset-4 wrap-anywhere group-hover:underline">{title}</b>
                  <span className="max-sm:col-start-2 max-sm:row-start-2">{at === "-" ? many(v.size, "answer") : odd ? many(odd, "other spelling") : "All typed the same"}</span>
                  <Total n={n} className="max-sm:col-start-3 max-sm:row-span-2 max-sm:row-start-1" />
                </button>
                {on && (
                  <>
                    <div aria-hidden="true" className={cn("ml-8 grid gap-4 px-4 pb-1.5 pt-1 text-[13.5px] text-muted-foreground max-md:hidden", COLS)}>
                      <span>What people typed</span>
                      <span className="text-right">Total</span>
                      <span>Where</span>
                    </div>
                    <ul className="mb-5 rounded-xl bg-surface px-4 py-1 md:ml-8">
                      {[...v]
                        .sort((a, b) => b[1].length - a[1].length)
                        .map(([k, rows]) => (
                          <li key={k} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-t border-border py-3 first:border-t-0", COLS)}>
                            <div>
                              <b className="block text-[15px] font-medium wrap-anywhere whitespace-pre-wrap">{k}</b>
                              <span className={SUB}>{rows.some((r) => s.job.rowOwn.has(r)) ? "Chosen row by row" : at === "-" ? "Left as typed" : k === title ? "Same as your list" : s.views.get(k)!.why}</span>
                            </div>
                            <span className="text-right text-[15px] font-semibold tabular-nums">{num(rows.length)}</span>
                            <span className="text-sm leading-relaxed text-muted-foreground">
                              <RowsButton k={k} rows={rows} onOpen={() => onRows(k, at)} />
                            </span>
                            <NamePicker small label={`Change the name for ${k}`} text="Change" value={at === "-" ? null : title} names={all} closest={s.views.get(k)!.picks} onPick={(to) => onAssign(k, at, to)} className="bg-card" />
                          </li>
                        ))}
                    </ul>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border-t border-border py-6 text-center text-muted-foreground">{q ? "No names match your search." : "No rows have a name yet."}</p>
      )}
      {names.length > room && (
        <Button variant="outline" className="self-start" onClick={() => setRoom(room + 60)}>
          Show more names
        </Button>
      )}
      {!q && (
        <div data-total="" className="-mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t-2 border-foreground pr-1.5 pt-4 text-[15px]">
          <b className="font-semibold">Total</b>
          <span className="flex-1 text-[14.5px] text-muted-foreground">
            {num(s.nDone)} with a name{s.nLook ? `, ${num(s.nLook)} to check` : ""}
            {s.nLeft ? `, ${num(s.nLeft)} left as typed` : ""}
            {s.empty ? `, ${num(s.empty)} empty` : ""}
          </span>
          <Total n={data.rows.length} />
        </div>
      )}
      {unused.length > 0 && !q && (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Not used yet: {unused.slice(0, 8).join(", ")}
          {unused.length > 8 ? ` and ${num(unused.length - 8)} more` : ""}.
        </p>
      )}
    </Panel>
  );
}

/** The rows behind one way of typing it, each with its own name. */
export function RowsPanel({ data, s, at, onAssign, onClose }: { data: SheetTable; s: MapState; at: { k: string; place: Place } | null; onAssign: (k: string, rows: number[], to: string | null) => void; onClose: () => void }) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open={!!at} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-[70] bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          // Back to where it was opened, or to the heading when that answer is settled and gone.
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            const back = opener.current?.isConnected ? opener.current : document.querySelector<HTMLElement>("[data-view] h2");
            back?.focus({ preventScroll: true });
          }}
          onOpenAutoFocus={() => {
            opener.current = document.activeElement as HTMLElement | null;
          }}
          // An open list takes the first Esc.
          onEscapeKeyDown={(e) => document.querySelector("[data-select-open]") && e.preventDefault()}
          className="sheet-panel fixed inset-y-0 right-0 z-[71] flex w-full max-w-[640px] flex-col border-l border-border bg-card shadow-2xl outline-none"
        >
          {at && <Rows key={at.place + at.k} data={data} s={s} k={at.k} place={at.place} onAssign={onAssign} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Rows({ data, s, k, place, onAssign }: { data: SheetTable; s: MapState; k: string; place: Place; onAssign: (k: string, rows: number[], to: string | null) => void }) {
  // The list stays as it was when the panel opened, so a row doesn't jump away once it has a name.
  const [rows] = useState(() => rowsAt(s, k, place));
  const [room, setRoom] = useState(60);
  const names = useMemo(() => [...s.job.options.keys()], [s.job.options]);
  const by = useMemo(() => new Map(data.rows.map((r) => [r.r, r])), [data]);
  const show = data.cols.filter((c) => c.c !== s.job.dc).slice(0, 2);
  const { picks } = s.views.get(k)!;
  const now = new Set(rows.map((r) => s.byRow.get(r) ?? null));
  const one = now.size === 1 ? [...now][0] : null;
  const isLeft = (r: number) => s.byRow.get(r) == null && (s.job.rowOwn.has(r) || s.job.own.has(k));
  const td = "border-t border-border py-2.5 pr-3 wrap-anywhere max-sm:border-0 max-sm:py-0 max-sm:pr-2";
  return (
    <>
      <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
        <div>
          <Dialog.Title className="text-xl font-semibold wrap-anywhere">“{k}”</Dialog.Title>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {many(rows.length, "row")} in {data.name}
          </p>
        </div>
        <Dialog.Close asChild>
          <Button variant="ghost" className="size-10 shrink-0 px-0" aria-label="Close">
            <X className="size-5" aria-hidden="true" />
          </Button>
        </Dialog.Close>
      </div>
      {rows.length > 1 && (
        <div className="mx-5 mt-4 grid items-center gap-3.5 rounded-xl bg-surface px-4 py-3.5 text-[15px] sm:mx-6 sm:grid-cols-[minmax(0,1fr)_240px] [&>span]:mb-0">
          <Label>Same name for all of them</Label>
          <NamePicker inDialog label="Name for all of these rows" value={one} names={names} closest={picks} onPick={(to) => onAssign(k, rows, to)} className="bg-card" />
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-auto px-5 py-3.5 sm:px-6">
        <table className="w-full text-[15px]">
          <thead className="max-sm:hidden">
            <tr className="text-left text-sm text-muted-foreground [&_th]:py-2 [&_th]:pr-3 [&_th]:font-normal">
              <th>Row</th>
              {show.map((c) => (
                <th key={c.c}>{c.name}</th>
              ))}
              <th>Mapped to</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, room).map((r) => (
              <tr key={r} className="max-sm:grid max-sm:grid-cols-[48px_auto_minmax(0,1fr)] max-sm:border-t max-sm:border-border max-sm:py-3">
                <td className={cn(td, "font-semibold tabular-nums")}>{r}</td>
                {show.map((c) => (
                  <td key={c.c} className={td}>
                    {shown(by.get(r)?.cells[c.c])}
                  </td>
                ))}
                <td className={cn(td, "w-60 pr-0 max-sm:col-span-full max-sm:w-auto max-sm:pt-2.5")}>
                  <NamePicker inDialog label={`Name for row ${r}`} value={s.byRow.get(r) ?? null} text={isLeft(r) ? "Left as typed" : undefined} names={names} closest={picks} onPick={(to) => onAssign(k, [r], to)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length > room && (
          <Button variant="outline" className="mt-3.5" onClick={() => setRoom(room + 100)}>
            Show more rows
          </Button>
        )}
      </div>
      <div className="flex justify-end border-t border-border px-5 py-3.5 sm:px-6">
        <Dialog.Close asChild>
          <Button variant="outline" className="max-sm:w-full">
            Done
          </Button>
        </Dialog.Close>
      </div>
    </>
  );
}
