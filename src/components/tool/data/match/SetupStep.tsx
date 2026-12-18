"use client";

/** Step 1: which of the two jobs to do, the file, and which columns belong together. */
import { ArrowRight, Check, ClipboardPaste, FileSpreadsheet, FolderOpen, Replace, TableProperties, X } from "lucide-react";
import { useState } from "react";
import { Note } from "@/components/tool/creator/parts";
import { Dropzone } from "@/components/tool/Dropzone";
import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { type SelectItem, SelectMenu } from "@/components/ui/select-menu";
import { type LinkJob, type MapState, nameOf, type Pair } from "@/lib/match/model";
import { type Book, type SheetTable, shown } from "@/lib/match/table";
import { cn } from "@/lib/utils";
import { Label, many, num, Panel, Tick } from "./parts";

export type Job = "map" | "bring";
export type Want = Record<Job, boolean>;

const JOBS: { id: Job; title: string; text: string; icon: typeof Replace }[] = [
  { id: "map", title: "Map data", text: "Turn what people typed into the names your system uses.", icon: Replace },
  { id: "bring", title: "Match data", text: "Bring columns from another sheet into your data.", icon: TableProperties },
];

export const ACCEPT = [".xlsx", ".xlsm", ".csv", ".tsv"];

const examples = (s: SheetTable, c: number) =>
  s.rows
    .slice(0, 30)
    .map((r) => shown(r.cells[c]))
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");
const columnItems = (s: SheetTable, before = ""): SelectItem[] => s.cols.map((c) => ({ value: `${before}${c.c}`, label: c.name, meta: examples(s, c.c) || undefined }));

/** What to do, first on the page, so nobody has to scroll to turn a job off. */
export function JobPicker({ want, onWant }: { want: Want; onWant: (w: Want) => void }) {
  return (
    <Panel title="What do you want to do?" label="What do you want to do?">
      <div className="grid gap-3 sm:grid-cols-2">
        {JOBS.map(({ id, title, text, icon: Icon }) => {
          const on = want[id];
          return (
            <button
              key={id}
              type="button"
              role="checkbox"
              aria-checked={on}
              aria-label={title}
              aria-describedby={`job-${id}`}
              onClick={() => onWant({ ...want, [id]: !on })}
              className={cn("flex items-start gap-3.5 rounded-xl border p-4 text-left transition-colors", on ? "border-foreground shadow-[inset_0_0_0_1px_var(--foreground)]" : "border-border text-muted-foreground hover:border-input")}
            >
              <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <b className="block text-base font-semibold">{title}</b>
                <span id={`job-${id}`} className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">
                  {text}
                </span>
              </span>
              <Tick on={on} />
            </button>
          );
        })}
      </div>
      <p role="status" className={cn("-mt-1 text-sm", want.map || want.bring ? "text-muted-foreground" : "font-medium text-foreground")}>
        {want.map && want.bring ? "Doing both. Untick one if you don’t need it." : want.map || want.bring ? "Tick the other one to do both." : "Tick at least one to go on."}
      </p>
    </Panel>
  );
}

export function PasteBox({ onUse, onCancel }: { onUse: (data: string, list: string) => void; onCancel: () => void }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  return (
    <Panel title="Paste from Excel" lead="Copy the cells in Excel, with their headings, and paste them here.">
      <label>
        <Label>Your data</Label>
        <Textarea autoFocus value={a} onChange={(e) => setA(e.target.value)} spellCheck={false} className="min-h-40 text-[13px] whitespace-pre" />
      </label>
      <label>
        <Label>Your list, or the sheet to bring columns from</Label>
        <Textarea value={b} onChange={(e) => setB(e.target.value)} spellCheck={false} className="min-h-40 text-[13px] whitespace-pre" />
      </label>
      <div className="flex flex-wrap gap-2.5">
        <Button variant="outline" disabled={!a.trim() || !b.trim()} onClick={() => onUse(a, b)}>
          <Check aria-hidden="true" /> Use these
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </Panel>
  );
}

export function StartCard({ onFiles, onPaste, onSample }: { onFiles: (f: File[]) => void; onPaste: () => void; onSample: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <Dropzone accept={ACCEPT} onFiles={onFiles} title="Drop your Excel file" noun={["a file", "files"]} hint="One file with your data and your list on two sheets, or two separate files. XLSX or CSV, up to 50 MB each." />
      <div className="flex flex-wrap justify-center gap-2.5">
        <Button variant="outline" onClick={onPaste}>
          <ClipboardPaste aria-hidden="true" /> Paste from Excel
        </Button>
        <Button variant="outline" onClick={onSample}>
          Try a sample
        </Button>
      </div>
    </div>
  );
}

export function FileCard({
  books,
  sheets,
  data,
  onOpen,
  onPaste,
  onClose,
  onData,
}: {
  books: Book[];
  sheets: SheetTable[];
  data: SheetTable;
  onOpen: () => void;
  onPaste: () => void;
  onClose: (id: string) => void;
  onData: (id: string) => void;
}) {
  return (
    <Panel
      title="Your file"
      aside={
        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" onClick={onOpen}>
            <FolderOpen aria-hidden="true" /> Add a file
          </Button>
          <Button variant="outline" onClick={onPaste}>
            <ClipboardPaste aria-hidden="true" /> Paste
          </Button>
        </div>
      }
    >
      <ul className="flex flex-wrap gap-2.5">
        {books.map((b) => (
          <li key={b.id} className="flex max-w-full items-center gap-3.5 rounded-xl border border-border bg-surface py-3 pl-4 pr-2 max-sm:w-full">
            <FileSpreadsheet className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <b className="block text-[15px] font-semibold wrap-anywhere">{b.name}</b>
              <span className="block text-[13.5px] text-muted-foreground wrap-anywhere">{b.sheets.map((s) => s.name).join(", ")}</span>
            </span>
            <Button variant="ghost" className="size-9 shrink-0 px-0" aria-label={`Close ${b.name}`} onClick={() => onClose(b.id)}>
              <X aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      {sheets.length > 1 ? (
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 text-[15px]">
          <span>Your data is on the sheet</span>
          <SelectMenu
            label="Sheet with your data"
            value={data.id}
            items={sheets.map((s) => ({ value: s.id, label: s.name, meta: `${many(s.rows.length, "row")}${books.length > 1 ? `, ${s.bookName}` : ""}` }))}
            onChange={onData}
            className="h-11 w-60 text-[15px] max-sm:w-full"
          />
          <span className="text-sm text-muted-foreground">{many(data.rows.length, "row")}</span>
        </div>
      ) : (
        <Note>Now add the sheet with your list. Open the file that has it, or paste both.</Note>
      )}
    </Panel>
  );
}

export function JobCard({
  job,
  data,
  others,
  maps,
  links,
  onColumn,
  onPartner,
  onAdd,
  onRemove,
  onHeadRow,
}: {
  job: Job;
  data: SheetTable;
  others: SheetTable[];
  maps: MapState[];
  links: LinkJob[];
  onColumn: (i: number, dc: number) => void;
  onPartner: (i: number, o: SheetTable, oc: number) => void;
  onAdd: (dc: number) => void;
  onRemove: (i: number) => void;
  onHeadRow: (s: SheetTable, hi: number) => void;
}) {
  const map = job === "map";
  const pairs: Pair[] = map ? maps.map((m) => m.job) : links;
  const [head, setHead] = useState<{ anchor: Element; sheet: SheetTable } | null>(null);
  const a = map ? "Column to map" : "Column to match";
  const b = map ? "The right names are in" : "The same column in another sheet";
  const chooseHead = (id: string, sheet: SheetTable) => () => {
    const anchor = document.getElementById(id);
    if (anchor) setHead({ anchor, sheet });
  };
  const note = (i: number) => {
    if (map) {
      const { answers } = maps[i].job;
      const odd = [...answers.values()].filter((x) => x.found.how !== "same").length;
      return `${many(answers.size, "different answer")}. ${odd ? `${num(odd)} ${odd === 1 ? "isn’t" : "aren’t"} written like your list.` : "All of them are already right."}`;
    }
    const rest = links[i].o.cols.filter((c) => c.c !== links[i].oc).map((c) => c.name);
    if (!rest.length) return "This sheet has no other columns to bring.";
    return `You can bring ${rest.slice(0, 4).join(", ")}${rest.length > 4 ? ` and ${num(rest.length - 4)} more` : ""}.`;
  };
  return (
    <Panel
      label={map ? "Map data" : "Match data"}
      title={map ? "Map data" : "Match data"}
      lead={map ? "Choose the column people typed in, and the list with the right names." : "Choose the column both sheets have. Every row is filled in, with no formula to drag down."}
    >
      {pairs.length > 0 && (
        <ul className="flex flex-col gap-6">
          {pairs.map((p, i) => (
            <li key={i}>
              <div className="grid grid-cols-[minmax(0,1fr)_40px] items-end gap-x-3.5 gap-y-3 md:grid-cols-[minmax(0,1fr)_20px_minmax(0,1.35fr)_40px]">
                <div className="max-md:col-start-1">
                  <Label>{a}</Label>
                  <SelectMenu
                    id={`${job}-${i}-dc`}
                    label={a}
                    value={String(p.dc)}
                    items={columnItems(data)}
                    actions={[{ label: "Choose the heading row", onSelect: chooseHead(`${job}-${i}-dc`, data) }]}
                    onChange={(v) => onColumn(i, Number(v))}
                    className="h-11 w-full text-[15px]"
                  />
                </div>
                <ArrowRight className="mb-3 size-5 text-muted-foreground max-md:hidden" aria-hidden="true" />
                <div className="max-md:col-start-1">
                  <Label>{b}</Label>
                  <SelectMenu
                    id={`${job}-${i}-oc`}
                    label={b}
                    value={`${others.indexOf(p.o)}:${p.oc}`}
                    text={`${p.o.name} › ${nameOf(p.o, p.oc)}`}
                    groups={others.map((o, k) => ({ label: o.name, items: columnItems(o, `${k}:`) }))}
                    actions={[{ label: `Choose the heading row in ${p.o.name}`, onSelect: chooseHead(`${job}-${i}-oc`, p.o) }]}
                    onChange={(v) => {
                      const [k, c] = v.split(":").map(Number);
                      onPartner(i, others[k], c);
                    }}
                    className="h-11 w-full text-[15px]"
                  />
                </div>
                <Button variant="ghost" className="mb-0.5 size-10 px-0 max-md:col-start-2 max-md:row-start-1" aria-label={`Remove ${nameOf(data, p.dc)}`} title="Remove" onClick={() => onRemove(i)}>
                  <X aria-hidden="true" />
                </Button>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{note(i)}</p>
            </li>
          ))}
        </ul>
      )}
      {map && !pairs.length && links.length > 0 && <p className="text-[15px] text-muted-foreground">Nothing needs mapping. Every answer is already written like your list.</p>}
      <SelectMenu
        label={map ? "Add a column to map" : "Add a column to match"}
        value=""
        text={pairs.length ? (map ? "Map another column" : "Match another column") : "Choose a column"}
        items={columnItems(data)}
        onChange={(v) => onAdd(Number(v))}
        className="h-11 self-start"
      />
      {head && (
        <ActionMenu
          anchor={head.anchor}
          label="Which row has the headings?"
          width={320}
          entries={[
            { heading: "Which row has the headings?" },
            ...head.sheet.all.slice(0, 12).map((r, i) => ({
              value: String(i),
              label: `Row ${r.r}`,
              hint: r.cells
                .map((c) => shown(c))
                .filter(Boolean)
                .slice(0, 4)
                .join(", "),
              current: i === head.sheet.hi,
              disabled: i === head.sheet.all.length - 1,
            })),
          ]}
          onPick={(v) => onHeadRow(head.sheet, Number(v))}
          onClose={() => setHead(null)}
        />
      )}
    </Panel>
  );
}
