"use client";

import { ArrowLeftRight, ChevronsUpDown, FileUp } from "lucide-react";
import { Fragment, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { decodeText } from "@/lib/data/csv";
import { useHandoff } from "@/lib/store/use-handoff";
import { countRows, diffLines, diffWords, type Part, type Row, unifiedDiff } from "@/lib/text/diff";
import { cn } from "@/lib/utils";
import { CopyMain, Note, Toggle } from "../creator/parts";

type View = "side" | "one" | "inline";

const SAMPLE_A = "Refunds\nYou can return any item within 14 days.\nWe refund the price of the item.\nShipping costs are not refunded.\n\nContact us at help@example.com.";
const SAMPLE_B =
  "Refunds and returns\nYou can return any item within 30 days.\nWe refund the price of the item.\nWe also refund shipping if the item was faulty.\n\nContact us at help@example.com.\nWe reply within 2 working days.";

/** Text files only, up to 20 MB. */
const MAX = 20 * 1024 * 1024;
/** Same lines kept round each change when the rest fold away. */
const CONTEXT = 3;

const ADD = "bg-success/10";
const DEL = "bg-destructive/10";
const WORD_ADD = "rounded-sm bg-success/25 px-px text-foreground no-underline";
const WORD_DEL = "rounded-sm bg-destructive/20 px-px text-foreground line-through decoration-destructive/60";

function Words({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.t === "=" ? (
          <Fragment key={i}>{p.s}</Fragment>
        ) : p.t === "+" ? (
          <ins key={i} className={WORD_ADD}>
            {p.s}
          </ins>
        ) : (
          <del key={i} className={WORD_DEL}>
            {p.s}
          </del>
        ),
      )}
    </>
  );
}

/** One side: a label, the open-file button, and a box you can drop a file on. */
function Side({ id, label, name, value, onText, onClear }: { id: string; label: string; name: string; value: string; onText: (text: string, name: string) => void; onClear: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");
  const read = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX) return setError(`${f.name} is over 20 MB. Text compare is for text files.`);
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (bytes.subarray(0, 4096).includes(0)) return setError(`${f.name} doesn't look like a text file.`);
    setError("");
    onText(decodeText(bytes).text, f.name);
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void read(e.dataTransfer.files[0]);
  };
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="min-w-0 truncate text-sm font-semibold">
          {label}
          {name && <span className="ml-1.5 text-[13px] font-normal text-muted-foreground">{name}</span>}
        </label>
        <span className="flex shrink-0 gap-1">
          <Button variant="ghost" size="sm" onClick={() => input.current?.click()}>
            <FileUp aria-hidden="true" />
            Open a file
          </Button>
          {value && (
            <Button variant="ghost" size="sm" onClick={onClear}>
              Clear
            </Button>
          )}
        </span>
        <input
          ref={input}
          type="file"
          className="hidden"
          aria-label={`Open a file for ${label}`}
          accept="text/*,.txt,.md,.csv,.json,.xml,.html,.css,.js,.ts,.tsx,.jsx,.py,.java,.c,.cpp,.cs,.go,.rs,.rb,.php,.sql,.yml,.yaml,.toml,.ini,.env,.log,.srt,.vtt"
          onChange={(e) => {
            void read(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      <Textarea
        id={id}
        spellCheck={false}
        value={value}
        onChange={(e) => onText(e.target.value, name)}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        placeholder="Paste text, or drop a file here."
        className={cn("min-h-48 text-[13px]", over && "border-foreground ring-2 ring-foreground/20")}
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

type Item = { kind: "row"; row: Row; i: number } | { kind: "fold"; from: number; count: number };

/** Long runs of the same lines fold away, keeping a few round each change. */
function fold(rows: Row[], open: Set<number>): Item[] {
  const items: Item[] = [];
  let i = 0;
  while (i < rows.length) {
    if (rows[i].t !== "=") {
      items.push({ kind: "row", row: rows[i], i });
      i++;
      continue;
    }
    let j = i;
    while (j < rows.length && rows[j].t === "=") j++;
    const keepStart = i === 0 ? 0 : CONTEXT;
    const keepEnd = j === rows.length ? 0 : CONTEXT;
    if (j - i > keepStart + keepEnd + 2 && !open.has(i)) {
      for (let k = i; k < i + keepStart; k++) items.push({ kind: "row", row: rows[k], i: k });
      items.push({ kind: "fold", from: i, count: j - i - keepStart - keepEnd });
      for (let k = j - keepEnd; k < j; k++) items.push({ kind: "row", row: rows[k], i: k });
    } else for (let k = i; k < j; k++) items.push({ kind: "row", row: rows[k], i: k });
    i = j;
  }
  return items;
}

const num = "w-10 select-none px-2 text-right align-top font-mono text-[12px] tabular-nums text-muted-foreground";
const cell = "whitespace-pre-wrap px-2.5 align-top font-mono text-[13px] leading-relaxed wrap-anywhere";

export function TextCompare() {
  const [a, setA] = useState(SAMPLE_A);
  const [b, setB] = useState(SAMPLE_B);
  const [names, setNames] = useState<[string, string]>(["", ""]);
  const [view, setView] = useState<View>("side");
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreSpace, setIgnoreSpace] = useState(true);
  // Folds you opened, for these rows only: new rows start folded again.
  // Side by side needs room: phones start with one column.
  useEffect(() => {
    if (window.matchMedia("(max-width: 640px)").matches) setView("one");
  }, []);
  const [opened, setOpened] = useState<{ rows: Row[]; set: Set<number> } | null>(null);

  useHandoff(
    useCallback(async (files: File[]) => {
      const texts = await Promise.all(files.slice(0, 2).map(async (f) => decodeText(await f.arrayBuffer()).text));
      setA(texts[0] ?? "");
      setB(texts[1] ?? "");
      setNames([files[0]?.name ?? "", files[1]?.name ?? ""]);
    }, []),
  );

  const da = useDeferredValue(a);
  const db = useDeferredValue(b);
  const rows = useMemo(() => diffLines(da, db, { ignoreCase, ignoreSpace }), [da, db, ignoreCase, ignoreSpace]);
  const open = useMemo(() => (opened?.rows === rows ? opened.set : new Set<number>()), [opened, rows]);
  const c = countRows(rows);
  const changes = c.added + c.removed + c.changed;
  const unified = useMemo(() => unifiedDiff(rows, [names[0] || "Original", names[1] || "Changed"]), [rows, names]);
  const items = useMemo(() => fold(rows, open), [rows, open]);
  const words = (r: Row) => diffWords(r.a!, r.b!, { ignoreCase, ignoreSpace });

  const foldRow = (from: number, count: number, span: number) => (
    <tr key={`f${from}`}>
      <td colSpan={span} className="border-y border-border bg-surface p-0">
        <button type="button" onClick={() => setOpened({ rows, set: new Set(open).add(from) })} className="flex w-full items-center justify-center gap-1.5 py-1.5 text-[13px] text-muted-foreground hover:text-foreground">
          <ChevronsUpDown className="size-3.5" aria-hidden="true" />
          Show {count.toLocaleString()} more {count === 1 ? "line" : "lines"} that are the same
        </button>
      </td>
    </tr>
  );

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Your texts" className="motion-enter flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Side id="cmp-a" label="Original" name={names[0]} value={a} onText={(t, n) => (setA(t), setNames(([, y]) => [n, y]))} onClear={() => (setA(""), setNames(([, y]) => ["", y]))} />
          <Side id="cmp-b" label="Changed" name={names[1]} value={b} onText={(t, n) => (setB(t), setNames(([x]) => [x, n]))} onClear={() => (setB(""), setNames(([x]) => [x, ""]))} />
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Segmented
            label="Show"
            className="w-full sm:w-auto sm:min-w-[22rem]"
            value={view}
            onChange={setView}
            options={[
              { value: "side", label: "Side by side" },
              { value: "one", label: "One column" },
              { value: "inline", label: "As text" },
            ]}
          />
          <Toggle id="cmp-case" label="Ignore capitals" checked={ignoreCase} onChange={setIgnoreCase} />
          <Toggle id="cmp-space" label="Ignore extra spaces" checked={ignoreSpace} onChange={setIgnoreSpace} />
          <span className="flex gap-1 sm:ml-auto">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setA(b);
                setB(a);
                setNames(([x, y]) => [y, x]);
              }}
            >
              <ArrowLeftRight aria-hidden="true" />
              Swap
            </Button>
            {!a && !b && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setA(SAMPLE_A);
                  setB(SAMPLE_B);
                  setNames(["", ""]);
                }}
              >
                Try a sample
              </Button>
            )}
          </span>
        </div>
      </section>

      <section aria-label="Differences" className="motion-enter flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="flex flex-wrap gap-1.5 text-[13px]">
            {!a && !b ? (
              <span className="text-muted-foreground">Paste or open two texts to compare them.</span>
            ) : changes ? (
              <>
                <span className="rounded-full bg-success/10 px-2.5 py-0.5 font-medium text-success">{c.added.toLocaleString()} added</span>
                <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 font-medium text-destructive">{c.removed.toLocaleString()} removed</span>
                <span className="rounded-full bg-surface px-2.5 py-0.5 font-medium">{c.changed.toLocaleString()} changed</span>
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-muted-foreground">{c.same.toLocaleString()} the same</span>
              </>
            ) : (
              <span className="rounded-full bg-surface px-2.5 py-0.5 font-medium">
                The two texts are the same{ignoreCase || ignoreSpace ? ", apart from what you ignore" : ""}.
              </span>
            )}
          </p>
          <CopyMain text={unified} label="Copy differences" done="Copied the diff" />
        </div>
        {rows.rough && <Note tone="warn">These texts are too different to match line by line, so the middle shows as one removed block and one added block.</Note>}

        {rows.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-border">
            {view === "inline" ? (
              <div className="whitespace-pre-wrap p-4 text-[15px] leading-relaxed wrap-anywhere">
                {rows.map((r, i) => (
                  <Fragment key={i}>
                    {i > 0 && "\n"}
                    {r.t === "=" ? (
                      r.b
                    ) : r.t === "~" ? (
                      <Words parts={words(r).merged} />
                    ) : r.t === "-" ? (
                      <del className={WORD_DEL}>{r.a}</del>
                    ) : (
                      <ins className={WORD_ADD}>{r.b}</ins>
                    )}
                  </Fragment>
                ))}
              </div>
            ) : view === "side" ? (
              <table className="w-full min-w-[40rem] table-fixed border-collapse">
                <caption className="sr-only">The original on the left, the changed text on the right</caption>
                <colgroup>
                  <col className="w-10" />
                  <col />
                  <col className="w-10" />
                  <col />
                </colgroup>
                <tbody>
                  {items.map((it) => {
                    if (it.kind === "fold") return foldRow(it.from, it.count, 4);
                    const r = it.row;
                    const w = r.t === "~" ? words(r) : null;
                    return (
                      <tr key={it.i}>
                        <td className={cn(num, r.an && r.t !== "=" && r.t !== "+" && DEL)}>{r.an}</td>
                        <td className={cn(cell, "border-r border-border", (r.t === "-" || r.t === "~") && DEL, r.t === "+" && "bg-surface/60")}>{w ? <Words parts={w.left} /> : r.a}</td>
                        <td className={cn(num, r.bn && r.t !== "=" && r.t !== "-" && ADD)}>{r.bn}</td>
                        <td className={cn(cell, (r.t === "+" || r.t === "~") && ADD, r.t === "-" && "bg-surface/60")}>{w ? <Words parts={w.right} /> : r.b}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[28rem] border-collapse">
                <caption className="sr-only">Removed lines start with a minus, added lines with a plus</caption>
                <tbody>
                  {items.map((it) => {
                    if (it.kind === "fold") return foldRow(it.from, it.count, 4);
                    const r = it.row;
                    if (r.t === "=")
                      return (
                        <tr key={it.i}>
                          <td className={num}>{r.an}</td>
                          <td className={num}>{r.bn}</td>
                          <td className="w-5" />
                          <td className={cell}>{r.a}</td>
                        </tr>
                      );
                    const w = r.t === "~" ? words(r) : null;
                    return (
                      <Fragment key={it.i}>
                        {r.a !== undefined && (
                          <tr className={DEL}>
                            <td className={num}>{r.an}</td>
                            <td className={num} />
                            <td className="w-5 text-center font-mono text-[13px] text-destructive" aria-label="Removed">
                              −
                            </td>
                            <td className={cell}>{w ? <Words parts={w.left} /> : r.a}</td>
                          </tr>
                        )}
                        {r.b !== undefined && (
                          <tr className={ADD}>
                            <td className={num} />
                            <td className={num}>{r.bn}</td>
                            <td className="w-5 text-center font-mono text-[13px] text-success" aria-label="Added">
                              +
                            </td>
                            <td className={cell}>{w ? <Words parts={w.right} /> : r.b}</td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">Copy differences gives a standard diff, with + and − lines, for a chat, an email or a code review.</p>
      </section>
    </div>
  );
}
