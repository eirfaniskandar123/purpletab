"use client";

/**
 * Match data: two jobs for a sheet people filled in by hand. Mapping turns what they typed into the
 * names of a list. Matching brings columns over from another sheet, on every row, with no formula to
 * drag down. Four steps, one at a time. Files are read and written in the browser; choices are kept
 * in this browser for the next file.
 */
import { ArrowRight, Check, ChevronDown, Copy, Download, FolderOpen, LoaderCircle, Trash2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { baseName } from "@/lib/data/csv";
import { downloadBlob } from "@/lib/image/process";
import { assign, canUseFormulas, changes, copyColumns, guessData, guessPairs, type LinkJob, makeLink, makeMap, type MapJob, type Memory, nameOf, type Pair, partnerOf, type Place, plan, remember, rowsAt, type SaveOptions, settle } from "@/lib/match/model";
import { type Book, colName, fromTables, readBook, saveBook, type SheetTable, textRows, withHeadRow, XLSX_MIME } from "@/lib/match/table";
import { SheetError } from "@/lib/sheet/xlsx";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { BringStep, SaveStep } from "./LaterSteps";
import { AskCard, MapTabs, NamesCard, RowsPanel } from "./MapStep";
import { many, num } from "./parts";
import { SAMPLE_NAME, sampleTables } from "./sample";
import { ACCEPT, FileCard, type Job, JobCard, JobPicker, PasteBox, StartCard, type Want } from "./SetupStep";

type Step = "setup" | "map" | "bring" | "save";
interface Work {
  books: Book[];
  dataId: string | null;
  maps: MapJob[];
  links: LinkJob[];
}

const EMPTY: Work = { books: [], dataId: null, maps: [], links: [] };
const MEMORY_KEY = "localtab-match-choices";
const NO_MEMORY: Memory = new Map();
const XLSM_MIME = "application/vnd.ms-excel.sheet.macroEnabled.12";

/** Lets the page show a message before a slow piece of work. */
const paint = () => new Promise<void>((ok) => requestAnimationFrame(() => setTimeout(ok)));
const sheetsOf = (books: Book[]) => books.flatMap((b) => b.sheets);
const hasWords = (o: SheetTable, oc: number) => o.rows.some((r) => /\p{L}{3}/u.test(r.cells[oc]?.t ?? ""));

function readMemory(): Memory {
  try {
    const raw = JSON.parse(localStorage.getItem(MEMORY_KEY) || "[]") as [string, string[]][];
    return new Map(raw.filter((x) => Array.isArray(x) && typeof x[0] === "string" && Array.isArray(x[1])));
  } catch {
    return NO_MEMORY;
  }
}

/** The name typed in the most ways starts open, so the totals and rows are easy to find. */
function firstOpen(data: SheetTable | undefined, job: MapJob | undefined, memory: Memory): Set<string> {
  if (!data || !job) return new Set();
  const top = [...settle(data, job, memory).names].sort((a, b) => b[1].size - a[1].size)[0];
  return new Set(top ? [`=${top[0]}`] : []);
}

export function MatchData() {
  const [want, setWant] = useState<Want>({ map: true, bring: true });
  const [work, setWork] = useState<Work>(EMPTY);
  const [memory, setMemoryState] = useState<Memory>(NO_MEMORY);
  const [step, setStep] = useState<Step>("setup");
  const [cur, setCur] = useState(0);
  const [pasting, setPasting] = useState(false);
  const [save, setSave] = useState<SaveOptions>({ put: "new", as: "values", miss: "empty" });
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [panel, setPanel] = useState<{ k: string; place: Place } | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ text: string; undo?: () => void } | null>(null);
  const [memMenu, setMemMenu] = useState<HTMLElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const memRef = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  /** What to focus once the next draw is done. */
  const focus = useRef<(() => void) | null>(null);
  const workRef = useRef(work);
  workRef.current = work;

  useEffect(() => setMemoryState(readMemory()), []);
  useLayoutEffect(() => {
    const f = focus.current;
    focus.current = null;
    f?.();
  });
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.undo ? 8000 : 4500);
    return () => clearTimeout(t);
  }, [msg]);

  const say = useCallback((text: string, undo?: () => void) => setMsg({ text, undo }), []);
  const setMemory = (m: Memory) => {
    setMemoryState(m);
    try {
      localStorage.setItem(MEMORY_KEY, JSON.stringify([...m]));
    } catch {
      // A private window: the choices still count until the tab closes.
    }
  };

  const { books, dataId, maps, links } = work;
  const sheets = useMemo(() => sheetsOf(books), [books]);
  const data = sheets.find((s) => s.id === dataId);
  const others = useMemo(() => sheets.filter((s) => s !== data), [sheets, data]);
  // Choices made on the sample aren't kept, and it doesn't use yours.
  const sample = books.length === 1 && books[0].name === SAMPLE_NAME && !books[0].bytes;
  const mem = sample ? NO_MEMORY : memory;
  const allMaps = useMemo(() => (data ? maps.map((m) => settle(data, m, mem)) : []), [data, maps, mem]);
  const active = useMemo(() => (want.map ? allMaps : []), [want.map, allMaps]);
  const bring = useMemo(() => (want.bring ? links : []), [want.bring, links]);
  const cols = useMemo(() => (data ? plan(data, active, bring, save.put) : []), [data, active, bring, save.put]);
  const formulasOk = !!data && canUseFormulas(data, bring);

  /* ---------- steps ---------- */
  const ready = !!data && !pasting && (active.length > 0 || bring.length > 0);
  const toCheck = active.reduce((a, m) => a + m.look.size, 0);
  const newCount = cols.filter((x) => x.link).length;
  const steps: { id: Step; title: string; note: string }[] = [
    { id: "setup", title: "Set up", note: sheets.length > 1 ? "Choose the columns" : "Open a file" },
    ...(want.map && (active.length || !data) ? [{ id: "map" as const, title: "Map data", note: !data ? "Check the names" : toCheck ? `${num(toCheck)} to check` : "All done" }] : []),
    ...(want.bring && (bring.length || !data) ? [{ id: "bring" as const, title: "Match data", note: !data ? "Bring columns" : many(newCount, "new column") }] : []),
    { id: "save", title: "Download", note: "Excel file" },
  ];
  const now: Step = ready && steps.some((s) => s.id === step) ? step : "setup";
  const at = steps.findIndex((s) => s.id === now);
  const next = steps[at + 1];
  const s = active[Math.min(cur, active.length - 1)];

  const go = (to: Step) => {
    setStep(to);
    focus.current = () => {
      const top = root.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) window.scrollTo({ top: window.scrollY + top - 88 });
      root.current?.querySelector<HTMLElement>("[data-view] h2")?.focus({ preventScroll: true });
      const pv = to === "save" ? root.current?.querySelector<HTMLElement>("[data-preview]") : null;
      const first = pv?.querySelector<HTMLElement>("[data-new]");
      if (pv && first) pv.scrollLeft = first.offsetLeft - pv.clientWidth / 2;
    };
  };
  const goToMap = (i: number, job = maps[i]) => {
    setCur(i);
    setOpen(firstOpen(data, job, mem));
  };

  /* ---------- opening ---------- */
  /** Work out which columns belong together. Each good pair is matched; the ones typed differently are mapped too. */
  const arrange = useCallback(
    async (list: Book[], dataIs?: string) => {
      const all = sheetsOf(list);
      const d = all.find((x) => x.id === dataIs) ?? (all.length ? guessData(all) : undefined);
      let pairs: Pair[] = [];
      const maps: MapJob[] = [];
      if (d && all.length > 1) {
        const rest = all.filter((x) => x !== d);
        pairs = guessPairs(d, rest);
        if (!pairs.length) {
          pairs = [{ dc: d.cols[0].c, o: rest[0], oc: rest[0].cols[0].c }];
          say("Choose the two columns that belong together.");
        }
        for (const p of pairs) {
          if (!hasWords(p.o, p.oc)) continue;
          if (d.rows.length > 3000) {
            setBusy(`Comparing ${nameOf(d, p.dc)}…`);
            await paint();
          }
          const m = makeMap(d, p);
          if ([...m.answers.values()].some((a) => a.found.how !== "same")) maps.push(m);
        }
      }
      setWork({ books: list, dataId: d?.id ?? null, maps, links: pairs.map(makeLink) });
      setCur(0);
      setOpen(firstOpen(d, maps[0], readMemory()));
      setStep("setup");
      setBusy("");
    },
    [say],
  );

  const openFiles = useCallback(
    async (files: File[]) => {
      const { books } = workRef.current;
      // Your own file takes the place of the sample.
      const list = books.filter((b) => b.name !== SAMPLE_NAME || b.bytes);
      const had = list.length;
      for (const f of files) {
        setBusy(`Opening ${f.name}…`);
        await paint();
        try {
          list.push(await readBook(f, navigator.language));
        } catch (e) {
          say(`${f.name} can’t be opened: ${e instanceof SheetError ? e.message : "it doesn’t open as a spreadsheet"}.`);
        }
      }
      setPasting(false);
      if (list.length > had) await arrange(list);
      else setBusy("");
    },
    [arrange, say],
  );
  useHandoff(openFiles);

  const usePasted = (a: string, b: string) => {
    const book = fromTables("pasted-data.xlsx", [
      ["Data", textRows(a)],
      ["List", textRows(b)],
    ]);
    if (book.sheets.length < 2 || book.sheets.some((x) => !x.rows.length)) return say("Each table needs headings and at least one row.");
    setPasting(false);
    void arrange([book]);
  };

  /* ---------- columns ---------- */
  const patch = (w: Partial<Work>) => setWork((was) => ({ ...was, ...w }));
  const mapping = (p: Pair) => maps.some((m) => m.dc === p.dc);
  /** Comparing a long list takes a moment, so say so first. */
  const slow = async <T,>(p: Pair, f: () => T): Promise<T> => {
    if (data && data.rows.length > 3000) {
      setBusy(`Comparing ${nameOf(data, p.dc)}…`);
      await paint();
    }
    const out = f();
    setBusy("");
    return out;
  };
  const change = async (job: Job, i: number, p: Pair) => {
    if (!data) return;
    if (job === "bring") return patch({ links: links.map((l, n) => (n === i ? makeLink(p) : l)) });
    if (p.dc !== maps[i].dc && mapping(p)) return say("That column is already being mapped.");
    const made = await slow(p, () => makeMap(data, p));
    patch({ maps: maps.map((m, n) => (n === i ? made : m)) });
    goToMap(0, i === 0 ? made : maps[0]);
  };
  const add = async (job: Job, dc: number) => {
    if (!data) return;
    if (job === "map" && maps.some((m) => m.dc === dc)) return say("That column is already being mapped.");
    const good = partnerOf(data, others, dc);
    const p = good ?? { dc, o: others[0], oc: others[0].cols[0].c };
    if (!good) say("Now choose the sheet and column it belongs to.");
    if (job === "bring") return patch({ links: [...links, makeLink(p)] });
    const made = await slow(p, () => makeMap(data, p));
    patch({ maps: [...maps, made] });
    if (!maps.length) goToMap(0, made);
  };
  const remove = (job: Job, i: number) => {
    if (job === "bring") patch({ links: links.filter((_, n) => n !== i) });
    else {
      const left = maps.filter((_, n) => n !== i);
      patch({ maps: left });
      goToMap(0, left[0]);
    }
    focus.current = () => root.current?.querySelector<HTMLElement>(`[aria-label="Add a column to ${job === "map" ? "map" : "match"}"]`)?.focus({ preventScroll: true });
  };
  const headRow = (sheet: SheetTable, hi: number) => {
    const made = withHeadRow(sheet, hi);
    if (!made) return say("There are no rows under that one.");
    void arrange(
      books.map((b) => (b.id === sheet.bookId ? { ...b, sheets: b.sheets.map((x) => (x === sheet ? made : x)) } : b)),
      dataId ?? undefined,
    );
  };

  /* ---------- names ---------- */
  const before = () => {
    const was = { maps, memory, sample };
    return () => {
      patch({ maps: was.maps });
      if (!was.sample) setMemory(was.memory);
      say("Undone.");
    };
  };
  /** Each item: an answer, some of its rows, and their name. */
  const give = (list: { k: string; rows: number[]; to: string | null }[]) => {
    const i = maps.indexOf(s.job);
    let job = s.job;
    let kept = memory;
    for (const x of list) {
      const done = assign(job, x.k, x.rows, x.to);
      job = done.job;
      if (done.everywhere && x.to != null) kept = remember(kept, x.k, x.to);
    }
    patch({ maps: maps.map((m, n) => (n === i ? job : m)) });
    if (!sample && kept !== memory) setMemory(kept);
  };
  const choose = (k: string, place: Place, to: string | null, yes = false) => {
    const undo = before();
    if (yes) {
      // On to the next Yes, so a list can be worked through from the keyboard.
      const i = [...(root.current?.querySelectorAll("[data-ask]") ?? [])].findIndex((x) => x.getAttribute("data-ask") === k);
      focus.current = () => {
        const left = root.current?.querySelectorAll("[data-ask]") ?? [];
        const to = left[Math.min(i, left.length - 1)]?.querySelector<HTMLElement>("[data-yes]") ?? root.current?.querySelector<HTMLElement>("[data-view] h2");
        to?.focus({ preventScroll: true });
      };
    }
    give([{ k, rows: rowsAt(s, k, place), to }]);
    if (to != null && place !== "?") setOpen(new Set(open).add(`=${to}`));
    say(to != null ? `${k} is now ${to}.` : `${k} stays as typed.`, undo);
  };
  const accept = (ks: string[]) => {
    const undo = before();
    give(ks.map((k) => ({ k, rows: rowsAt(s, k, "?"), to: s.views.get(k)!.suggest })));
    focus.current = () => root.current?.querySelector<HTMLElement>("[data-view] h2")?.focus({ preventScroll: true });
    say(`${many(ks.length, "answer")} now have a name.`, undo);
  };
  const fix = async (i: number) => {
    const l = links[i];
    let n = maps.findIndex((m) => m.dc === l.dc);
    if (n < 0) {
      const made = await slow(l, () => makeMap(data!, l));
      n = maps.length;
      patch({ maps: [...maps, made] });
      goToMap(n, made);
    } else goToMap(n);
    setWant((w) => ({ ...w, map: true }));
    go("map");
  };

  /* ---------- saved choices ---------- */
  const nSaved = [...memory.values()].reduce((a, l) => a + l.length, 0);
  const memAction = async (v: string) => {
    if (v === "open") return memRef.current?.click();
    if (v === "save") {
      const rows = [...memory].flatMap(([k, l]) => l.map((t) => [k, t])).sort((a, b) => a[0].localeCompare(b[0]));
      const b = fromTables("choices", [["Saved choices", [["What people typed", "Name"], ...rows]]]);
      downloadBlob(new Blob([(await saveBook(b, b.sheets[0], [], [])) as BlobPart], { type: XLSX_MIME }), "match-data-choices.xlsx");
      return;
    }
    const was = { maps, memory };
    setMemory(NO_MEMORY);
    say("Your saved choices are gone from this browser.", () => {
      setMemory(was.memory);
      say("Undone.");
    });
  };
  const openMemory = async (f: File | undefined) => {
    if (!f) return;
    try {
      let m = memory;
      let n = 0;
      // Oldest first, so the newest choice for an answer ends up in front.
      for (const r of [...(await readBook(f)).sheets[0].rows].reverse()) {
        const [k, to] = [r.cells[0]?.t, r.cells[1]?.t];
        if (!k || !to) continue;
        m = remember(m, k, to);
        n++;
      }
      if (!n) throw new Error("empty");
      setMemory(m);
      say(`${many(n, "choice")} added.`);
    } catch {
      say("That file doesn’t have saved choices in it.");
    }
  };

  /* ---------- saving ---------- */
  const ext = data && /\.xlsm$/i.test(data.bookName) ? "xlsm" : "xlsx";
  const fileName = data ? `${baseName(data.bookName)}-matched.${ext}` : "";
  const download = async () => {
    if (!data) return;
    setBusy("Saving your file…");
    await paint();
    try {
      const { puts, widths } = changes(data, cols, save);
      const out = await saveBook(books.find((b) => b.id === data.bookId)!, data, puts, widths, navigator.language);
      downloadBlob(new Blob([out as BlobPart], { type: ext === "xlsm" ? XLSM_MIME : XLSX_MIME }), fileName);
      say(`Saved ${fileName}.`);
    } catch (e) {
      console.error(e);
      say("The file couldn’t be saved. Copy the new columns instead.");
    } finally {
      setBusy("");
    }
  };
  const copy = async () => {
    if (!data) return;
    const { text, html } = copyColumns(data, cols, save.miss);
    const where = `Copied. In Excel, click cell ${colName(data.width)}${data.head.r} and paste.`;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([text], { type: "text/plain" }), "text/html": new Blob([html], { type: "text/html" }) })]);
      say(where);
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        say(where);
      } catch {
        say("Your browser blocked copying. Download the Excel file instead.");
      }
    }
  };

  /* ---------- the screen ---------- */
  const other = active.find((m) => m.look.size);
  const status = now === "map" ? (s.nLook ? `${many(s.nLook, "row")} still to check` : other ? `${nameOf(data!, other.job.dc)} still has ${num(other.look.size)} to check` : "All rows checked") : now === "bring" ? many(newCount, "new column") : now === "save" ? fileName : "";

  return (
    <div
      ref={root}
      className="motion-enter flex min-w-0 flex-col gap-5"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        // The drop zone takes its own files.
        if (e.defaultPrevented) return;
        e.preventDefault();
        const files = [...e.dataTransfer.files];
        if (files.length) void openFiles(files);
      }}
    >
      <ol aria-label="Steps" className="flex gap-1.5 sm:gap-2">
        {steps.map((x, i) => {
          const on = x.id === now;
          const done = i < at && !(x.id === "map" && toCheck > 0);
          return (
            <li key={x.id} className="min-w-0 flex-1">
              <button
                type="button"
                aria-current={on ? "step" : undefined}
                disabled={x.id !== "setup" && !ready}
                onClick={() => go(x.id)}
                className={cn(
                  "group flex h-full w-full gap-2 border-t-[3px] pt-2.5 text-left text-muted-foreground max-md:flex-col md:items-center md:gap-3 md:pt-3.5 disabled:opacity-60",
                  on ? "border-foreground text-foreground" : i < at ? "border-muted-foreground" : "border-border",
                )}
              >
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border-[1.5px] text-sm font-semibold", on ? "border-foreground bg-foreground text-background" : "border-input")}>{done ? <Check className="size-3.5" aria-label="Done" /> : i + 1}</span>
                <span className="min-w-0 max-w-full">
                  <b className="block truncate text-[13.5px] font-semibold underline-offset-4 group-enabled:group-hover:underline md:text-[15px]">{x.title}</b>
                  <span className="block truncate text-[13.5px] text-muted-foreground max-md:hidden">{x.note}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div data-view={now} className="flex min-w-0 flex-col gap-5">
        {now === "setup" && (
          <>
            <JobPicker want={want} onWant={setWant} />
            {pasting ? (
              <PasteBox onUse={usePasted} onCancel={() => setPasting(false)} />
            ) : !data ? (
              <StartCard onFiles={openFiles} onPaste={() => setPasting(true)} onSample={() => void arrange([fromTables(SAMPLE_NAME, sampleTables())])} />
            ) : (
              <>
                <FileCard
                  books={books}
                  sheets={sheets}
                  data={data}
                  onOpen={() => fileRef.current?.click()}
                  onPaste={() => setPasting(true)}
                  onClose={(id) => void arrange(books.filter((b) => b.id !== id))}
                  onData={(id) => void arrange(books, id)}
                />
                {others.length > 0 &&
                  (["map", "bring"] as const).map(
                    (job) =>
                      want[job] && (
                        <JobCard
                          key={job}
                          job={job}
                          data={data}
                          others={others}
                          maps={allMaps}
                          links={links}
                          onColumn={(i, dc) => void change(job, i, { ...(job === "map" ? maps[i] : links[i]), dc })}
                          onPartner={(i, o, oc) => void change(job, i, { dc: (job === "map" ? maps[i] : links[i]).dc, o, oc })}
                          onAdd={(dc) => void add(job, dc)}
                          onRemove={(i) => remove(job, i)}
                          onHeadRow={headRow}
                        />
                      ),
                  )}
              </>
            )}
          </>
        )}

        {now === "map" && data && s && (
          <>
            <MapTabs data={data} maps={active} cur={active.indexOf(s)} onCur={(i) => goToMap(i)} />
            <AskCard key={`a${s.job.dc}`} s={s} onAssign={choose} onAccept={accept} onRows={(k, place) => setPanel({ k, place })} />
            <NamesCard key={`n${s.job.dc}`} data={data} s={s} open={open} onOpen={setOpen} onAssign={choose} onRows={(k, place) => setPanel({ k, place })} />
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-1 text-sm text-muted-foreground">
              <span className="min-w-0 flex-[1_1_280px]">
                {s.fromMemory > 0 && `${many(s.fromMemory, "answer")} filled in from last time. `}
                {sample ? "This is a sample, so your choices here aren’t kept." : "Your choices are remembered in this browser for your next file."}
              </span>
              <Button variant="outline" size="sm" aria-haspopup="menu" aria-expanded={!!memMenu} onClick={(e) => setMemMenu(memMenu ? null : e.currentTarget)}>
                Saved choices{nSaved ? ` (${num(nSaved)})` : ""} <ChevronDown aria-hidden="true" />
              </Button>
            </div>
            <RowsPanel data={data} s={s} at={panel} onAssign={(k, rows, to) => give([{ k, rows, to }])} onClose={() => setPanel(null)} />
          </>
        )}

        {now === "bring" && data && (
          <BringStep
            data={data}
            maps={active}
            links={bring}
            cols={cols}
            onBring={(i, c) => {
              const set = new Set(links[i].bring);
              if (!set.delete(c)) set.add(c);
              patch({ links: links.map((l, n) => (n === i ? { ...l, bring: set } : l)) });
            }}
            onFix={(i) => void fix(i)}
          />
        )}

        {now === "save" && data && <SaveStep data={data} cols={cols} mapping={active.length > 0} matching={bring.length > 0} save={save} onSave={setSave} formulasOk={formulasOk} />}
      </div>

      {ready && (
        <div data-foot="" className="sticky bottom-3 z-20 flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-[0_6px_20px_rgb(0_0_0/0.08)] max-sm:flex-wrap">
          {at > 0 && (
            <Button variant="outline" className="max-sm:flex-1" onClick={() => go(steps[at - 1].id)}>
              Back
            </Button>
          )}
          <span className={cn("min-w-0 flex-1 truncate px-1.5 text-[14.5px] text-muted-foreground max-sm:order-first max-sm:basis-full max-sm:text-center", !status && "max-sm:hidden")}>{status}</span>
          {now === "save" ? (
            <>
              <Button variant="outline" className="max-sm:flex-1" disabled={!cols.some((x) => !x.over)} onClick={copy}>
                <Copy aria-hidden="true" /> <span>Copy<span className="max-sm:hidden"> new columns</span></span>
              </Button>
              <Button className="max-sm:flex-1" disabled={!!busy || !cols.length} onClick={download}>
                <Download aria-hidden="true" /> <span>Download<span className="max-sm:hidden"> Excel</span></span>
              </Button>
            </>
          ) : (
            <Button className="max-sm:flex-1" onClick={() => go(next.id)}>
              Next: {next.title[0].toLowerCase() + next.title.slice(1)} <ArrowRight aria-hidden="true" />
            </Button>
          )}
        </div>
      )}

      <input ref={fileRef} type="file" multiple accept={ACCEPT.join(",")} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (void openFiles([...(e.target.files ?? [])]), (e.target.value = ""))} />
      <input ref={memRef} type="file" data-memory="" accept=".xlsx,.csv" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (void openMemory(e.target.files?.[0]), (e.target.value = ""))} />
      {memMenu && (
        <ActionMenu
          anchor={memMenu}
          label="Saved choices"
          align="end"
          width={290}
          entries={[
            ...(nSaved ? [{ value: "save", label: "Save as an Excel file", hint: "To share with your team or keep safe", icon: <Download /> }] : []),
            { value: "open", label: "Open saved choices", hint: "From a file you saved earlier", icon: <FolderOpen /> },
            ...(nSaved ? [{ value: "forget", label: "Forget them", hint: "Takes them out of this browser", icon: <Trash2 />, danger: true }] : []),
          ]}
          onPick={(v) => void memAction(v)}
          onClose={() => setMemMenu(null)}
        />
      )}
      {(busy || msg) && (
        <div role="status" className="fixed bottom-24 left-1/2 z-[75] flex w-max max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-4 rounded-xl bg-foreground px-4.5 py-3 text-[14.5px] text-background shadow-xl max-sm:bottom-36">
          {busy ? (
            <>
              <LoaderCircle className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" /> {busy}
            </>
          ) : (
            <>
              <span className="min-w-0 wrap-anywhere">{msg!.text}</span>
              {msg!.undo && (
                <button
                  type="button"
                  className="font-semibold underline underline-offset-4"
                  onClick={() => {
                    const f = msg!.undo!;
                    setMsg(null);
                    f();
                  }}
                >
                  Undo
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
