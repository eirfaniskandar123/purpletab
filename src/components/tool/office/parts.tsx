"use client";

/** What the Excel tools share: opening files, the file bar, a sheet to look at, notes and short messages. */
import { ChevronDown, FileSpreadsheet, LoaderCircle, RefreshCw, TriangleAlert } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { many, TextButton } from "@/components/tool/data/match/parts";
import { Dropzone } from "@/components/tool/Dropzone";
import { ErrorNote } from "@/components/tool/media/MediaParts";
import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { SelectMenu } from "@/components/ui/select-menu";
import { type Book, readBook, type SheetTable, shown, withHeadRow } from "@/lib/match/table";
import { typeTable, unmerge } from "@/lib/office/values";
import { SheetError } from "@/lib/sheet/xlsx";
import { cn } from "@/lib/utils";

export const ACCEPT = [".xlsx", ".xlsm", ".csv", ".tsv"];
export const listOf = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
/** Lets the page draw before a slow job starts. */
export const paint = () => new Promise<void>((ok) => requestAnimationFrame(() => setTimeout(ok)));

/** Opens a file. In a CSV, columns that are clearly numbers or dates become numbers and dates. */
export async function openBook(file: File, typed = true): Promise<Book> {
  const b = await readBook(file, navigator.language);
  b.sheets = b.sheets.filter((s) => s.rows.length);
  if (!b.sheets.length) throw new SheetError("it has headings but no rows");
  if (typed && !b.bytes) b.sheets = b.sheets.map((s) => typeTable(s).sheet);
  return b;
}
export const cantOpen = (name: string, e: unknown) => {
  if (!(e instanceof SheetError)) console.error(e);
  return `${name} can’t be opened: ${e instanceof SheetError ? e.message : "it doesn’t open as a spreadsheet"}.`;
};
/** The first sheet people can see in Excel. */
export const firstSheet = (b: Book) => b.sheets.find((s) => !s.hidden) ?? b.sheets[0];
/** A sheet as the tools use it, with cells merged downwards split up. */
export const ready = (s: SheetTable) => unmerge(s);

export const sheetItems = (sheets: SheetTable[]) => sheets.map((s) => ({ value: s.id, label: s.name, meta: `${many(s.rows.length, "row")}${s.hidden ? ", hidden in Excel" : ""}` }));

/** The start of a tool: a drop zone and a sample. */
export function Start({ title, hint, multiple = false, busy, error, more, onFiles, onSample }: { title: string; hint: string; multiple?: boolean; busy?: string; error?: string; more?: ReactNode; onFiles: (f: File[]) => void; onSample: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <ErrorNote text={error ?? ""} />
      <Dropzone accept={ACCEPT} multiple={multiple} onFiles={onFiles} title={title} noun={multiple ? ["files", "files"] : ["a file", "files"]} hint={hint} />
      <div className="flex flex-col items-center gap-3 text-center">
        <Button variant="outline" onClick={onSample} disabled={!!busy}>
          Try the sample
        </Button>
        {more && <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{more}</p>}
        <p role="status" className="text-sm text-muted-foreground">
          {busy}
        </p>
      </div>
    </div>
  );
}

/** "headings on row 3", which opens a list of rows to choose from. */
export function HeadRow({ sheet, onSheet }: { sheet: SheetTable; onSheet: (s: SheetTable) => void }) {
  const [anchor, setAnchor] = useState<Element | null>(null);
  return (
    <>
      <TextButton aria-haspopup="menu" aria-label={`Headings on row ${sheet.head.r} in ${sheet.bookName}. Choose another row`} onClick={(e) => setAnchor(e.currentTarget)}>
        headings on row {sheet.head.r}
      </TextButton>
      {anchor && (
        <ActionMenu
          anchor={anchor}
          label="Which row has the headings?"
          width={320}
          entries={[
            { heading: "Which row has the headings?" },
            ...sheet.all.slice(0, 12).map((r, i) => ({
              value: String(i),
              label: `Row ${r.r}`,
              hint: r.cells.map(shown).filter(Boolean).slice(0, 4).join(", "),
              current: i === sheet.hi,
              disabled: i === sheet.all.length - 1,
            })),
          ]}
          onPick={(v) => {
            const next = withHeadRow(sheet, Number(v));
            if (next) onSheet(next);
          }}
          onClose={() => setAnchor(null)}
        />
      )}
    </>
  );
}

const icon = (
  <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent">
    <FileSpreadsheet className="size-5" aria-hidden="true" />
  </span>
);

/** The open file: its name, which sheet is used, and a way to change it. */
export function FileBar({ book, sheet, sample, onSheet, onFiles, onClose }: { book: Book; sheet: SheetTable; sample?: boolean; onSheet: (s: SheetTable) => void; onFiles: (f: File[]) => void; onClose: () => void }) {
  return (
    <div
      className="motion-enter flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3 pr-4"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
      }}
    >
      {icon}
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate text-[15px] font-semibold">{book.name}</p>
        <p className="text-[13px] text-muted-foreground">
          {many(sheet.rows.length, "row")} · {many(sheet.cols.length, "column")} · <HeadRow sheet={sheet} onSheet={onSheet} />
          {sample && " · made-up sample"}
        </p>
      </div>
      {book.sheets.length > 1 && <SelectMenu label="Sheet" value={sheet.id} items={sheetItems(book.sheets)} onChange={(id) => onSheet(book.sheets.find((s) => s.id === id)!)} className="w-44" />}
      <Button variant="outline" onClick={onClose}>
        <RefreshCw aria-hidden="true" /> Change file
      </Button>
    </div>
  );
}

export interface Head {
  name: ReactNode;
  num?: boolean;
  tag?: string;
}
export type GridCell = ReactNode | { v: ReactNode; className?: string; num?: boolean; span?: number; title?: string };
export interface GridRow {
  key: string | number;
  /** The row number in Excel. */
  n?: number | string;
  className?: string;
  cells: GridCell[];
}
const isCell = (c: GridCell): c is { v: ReactNode; className?: string; num?: boolean; span?: number; title?: string } => !!c && typeof c === "object" && "v" in c;

/** Rows as a sheet, with Excel's row numbers. Long ones show a part, with a button for more. */
export function Grid({ label, heads, rows, first = 50, numbered = true, className }: { label: string; heads: Head[]; rows: GridRow[]; first?: number; numbered?: boolean; className?: string }) {
  const [show, setShow] = useState(first);
  const td = "border-t border-border px-3 py-2 align-top";
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div tabIndex={0} role="region" aria-label={label} className={cn("max-h-[34rem] overflow-auto rounded-xl border border-border", className)}>
        <table className="w-full min-w-max border-separate border-spacing-0 text-[13.5px]">
          <thead>
            <tr>
              {numbered && <th className="sticky top-0 z-[1] w-px bg-card px-3 py-2.5 text-left text-xs font-normal text-muted-foreground">Row</th>}
              {heads.map((h, i) => (
                <th key={i} className={cn("sticky top-0 z-[1] max-w-64 truncate bg-card px-3 py-2.5 text-left text-xs font-semibold text-muted-foreground", h.num && "text-right")}>
                  {h.name}
                  {h.tag && <Tag>{h.tag}</Tag>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, show).map((r) => (
              <tr key={r.key} className={r.className}>
                {numbered && <td className={cn(td, "text-xs leading-5 tabular-nums text-muted-foreground")}>{r.n}</td>}
                {r.cells.map((c, i) => {
                  const x = isCell(c) ? c : { v: c };
                  return (
                    <td key={i} colSpan={x.span} title={x.title} className={cn(td, "max-w-72 truncate whitespace-pre", x.num && "text-right tabular-nums", x.className)}>
                      {x.v}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > show && (
        <Button variant="outline" size="sm" className="self-start" onClick={() => setShow(show + 200)}>
          <ChevronDown aria-hidden="true" /> Show more, {many(rows.length - show, "row")} left
        </Button>
      )}
    </div>
  );
}

export const Tag = ({ children }: { children: ReactNode }) => <span className="ml-1.5 inline-block rounded bg-accent px-1.5 py-px text-[11px] font-medium text-muted-foreground">{children}</span>;

/** Something to look at before saving. */
export function Warn({ children, role }: { children: ReactNode; role?: "alert" }) {
  return (
    <div role={role} className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 px-3.5 py-3 text-[13.5px] leading-relaxed">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Formulas saved without their results, which other programs do. */
export const BareNote = ({ n }: { n: number }) =>
  n > 0 ? (
    <Warn>
      <b>{many(n, "formula")} in this sheet {n === 1 ? "has" : "have"} no result saved.</b> {n === 1 ? "It" : "They"} would be empty in the new file. Open the sheet in Excel, save it, then open it here again.
    </Warn>
  ) : null;

/** The count above the download button. */
export function Sum({ title, line }: { title: ReactNode; line?: ReactNode }) {
  return (
    <div role="status" className="rounded-xl bg-surface px-3.5 py-3">
      <p className="text-base font-semibold">{title}</p>
      {line && <p className="text-[13px] text-muted-foreground">{line}</p>}
    </div>
  );
}

export const Working = ({ on, children }: { on: boolean; children: ReactNode }) => (on ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : children);
export const Hint = ({ children, className }: { children: ReactNode; className?: string }) => <p className={cn("text-[13px] leading-relaxed text-muted-foreground", className)}>{children}</p>;

/** Short messages at the bottom of the screen. */
export function useSay(): [(text: string) => void, ReactNode] {
  const [msg, setMsg] = useState<{ text: string; id: number } | null>(null);
  const n = useRef(0);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(t);
  }, [msg]);
  const say = useCallback((text: string) => setMsg({ text, id: ++n.current }), []);
  return [
    say,
    <div key="say" role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
      {msg && <div className="motion-enter pointer-events-auto rounded-xl bg-foreground px-4 py-3 text-sm text-background shadow-lg">{msg.text}</div>}
    </div>,
  ];
}

/** One spreadsheet at a time: opening it, choosing its sheet and heading row, and closing it. */
export function useSheetFile(typed = true) {
  const [open, setOpen] = useState<{ book: Book; sheet: SheetTable; sample: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const add = useCallback(
    async ([file, more]: File[]) => {
      if (!file) return;
      setError("");
      setBusy(`Opening ${file.name}…`);
      await paint();
      try {
        const book = await openBook(file, typed);
        setOpen({ book, sheet: firstSheet(book), sample: false });
        if (more) setError("This tool takes one file at a time, so only the first one is open.");
      } catch (e) {
        setError(cantOpen(file.name, e));
      } finally {
        setBusy("");
      }
    },
    [typed],
  );
  const sample = (book: Book) => {
    setError("");
    setOpen({ book, sheet: book.sheets[0], sample: true });
  };
  const setSheet = (sheet: SheetTable) => setOpen((o) => o && { ...o, sheet, book: { ...o.book, sheets: o.book.sheets.map((s) => (s.id === sheet.id ? sheet : s)) } });
  const close = () => {
    setOpen(null);
    setError("");
  };
  return { open, busy, error, add, sample, setSheet, close };
}
