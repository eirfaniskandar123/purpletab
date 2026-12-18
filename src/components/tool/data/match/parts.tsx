"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { SelectMenu } from "@/components/ui/select-menu";
import type { NewColumn } from "@/lib/match/model";
import { colName, type Row, type SheetTable, shown } from "@/lib/match/table";
import { cn } from "@/lib/utils";

export const num = (n: number) => n.toLocaleString("en-GB");
/** "1 row", "1,200 rows" */
export const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;

/** A roomy card with a heading. */
export function Panel({ title, lead, aside, children, label, className }: { title?: ReactNode; lead?: ReactNode; aside?: ReactNode; children?: ReactNode; label?: string; className?: string }) {
  return (
    <section aria-label={label} className={cn("flex min-w-0 flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:p-7", className)}>
      {(title || aside) && (
        <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3.5">
          <div className="min-w-0">
            <h2 tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
              {title}
            </h2>
            {lead && <p className="mt-1 max-w-[68ch] text-[15px] leading-relaxed text-muted-foreground">{lead}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export const Label = ({ children }: { children: ReactNode }) => <span className="mb-2 block text-sm font-medium text-muted-foreground">{children}</span>;

export function Tick({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={cn("mt-px grid size-5 shrink-0 place-items-center rounded-md border-[1.5px]", on ? "border-foreground bg-foreground text-background" : "border-input text-transparent")}>
      <Check className="size-3.5" strokeWidth={3} />
    </span>
  );
}

/** Text that opens something, like the row numbers. */
export function TextButton({ className, ...props }: React.ComponentProps<"button">) {
  return <button type="button" className={cn("rounded-sm text-left underline decoration-input underline-offset-4 hover:text-foreground hover:decoration-current", className)} {...props} />;
}

/** The names of a list, closest first, with a search box and "Leave as typed". */
export function NamePicker({
  label,
  value,
  names,
  closest,
  onPick,
  text,
  id,
  inDialog,
  small,
  className,
}: {
  label: string;
  value: string | null;
  names: string[];
  closest: string[];
  /** null is "leave as typed". */
  onPick: (to: string | null) => void;
  text?: string;
  id?: string;
  inDialog?: boolean;
  small?: boolean;
  className?: string;
}) {
  const near = closest.map((n) => ({ value: n, label: n }));
  const groups = near.length ? [{ label: "Closest", items: near }, { label: "All names", items: names.filter((n) => !closest.includes(n)).map((n) => ({ value: n, label: n })) }] : [{ items: names.map((n) => ({ value: n, label: n })) }];
  return (
    <SelectMenu
      id={id}
      label={label}
      value={value ?? ""}
      groups={groups}
      search="Search your list"
      emptyText="Nothing in your list has that."
      limit={200}
      placeholder="Choose a name"
      text={text}
      inDialog={inDialog}
      actions={[{ label: "Leave as typed", onSelect: () => onPick(null) }]}
      onChange={onPick}
      className={cn(small ? "h-9" : "h-11 w-full text-[15px]", className)}
    />
  );
}

/** The sheet with its new columns in green and the gaps in amber. */
export function Preview({ data, rows, cols, only, noText }: { data: SheetTable; rows: Row[]; cols: NewColumn[]; only?: number; noText: string }) {
  const over = new Map(cols.filter((x) => x.over).map((x) => [x.c, x]));
  const add = cols.filter((x) => !x.over);
  const own = only == null ? data.cols : data.cols.filter((c) => c.c === only);
  const th = "whitespace-nowrap border-b border-border px-4 py-2.5 text-left font-semibold max-w-72 truncate";
  const td = "whitespace-nowrap border-b border-border px-4 py-2.5 max-w-72 truncate group-last:border-b-0";
  const side = "sticky left-0 z-[1] w-px border-b border-border bg-surface px-3.5 text-center text-[13px] font-normal text-muted-foreground group-last:border-b-0";
  const filled = (x: NewColumn, r: Row) => {
    const c = x.cell(r);
    const gap = x.missing(r);
    return (
      <td key={x.c} className={cn(td, gap ? "bg-amber-500/15" : "bg-success-background/55", c?.n != null && "text-right tabular-nums")}>
        {gap ? (x.over ? shown(r.cells[x.c]) : noText) : shown(c)}
      </td>
    );
  };
  return (
    <div tabIndex={0} role="region" aria-label={`Preview of ${data.name}`} data-preview="" className="overflow-auto rounded-xl border border-border bg-card">
      <table className="min-w-full border-separate border-spacing-0 text-[14.5px]">
        <thead>
          {only == null && (
            <tr aria-hidden="true" className="bg-surface text-[13px] text-muted-foreground">
              <td className={side} />
              {own.map((c) => (
                <td key={c.c} className="border-b border-border px-4 py-1.5">
                  {colName(c.c)}
                </td>
              ))}
              {add.map((x) => (
                <td key={x.c} className="border-b border-border bg-success-background px-4 py-1.5 text-success">
                  {colName(x.c)}
                </td>
              ))}
            </tr>
          )}
          <tr className="bg-surface">
            <th className={side} aria-label="Row" />
            {own.map((c) => (
              <th key={c.c} className={cn(th, over.has(c.c) && "bg-success-background text-success")}>
                {c.name}
              </th>
            ))}
            {add.map((x, i) => (
              <th key={x.c} data-new={i === 0 ? "" : undefined} className={cn(th, "bg-success-background text-success")}>
                {x.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.r} className="group">
              <td className={side}>{r.r}</td>
              {own.map((c) =>
                over.has(c.c) ? (
                  filled(over.get(c.c)!, r)
                ) : (
                  <td key={c.c} className={cn(td, r.cells[c.c]?.n != null && "text-right tabular-nums")}>
                    {shown(r.cells[c.c])}
                  </td>
                ),
              )}
              {add.map((x) => filled(x, r))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
