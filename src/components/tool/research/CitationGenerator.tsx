"use client";

import { Building2, Check, Copy, Download, FileUp, Loader2, Pencil, Plus, Search, Undo2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Card, Field, Note, Toggle } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { copyRich } from "@/lib/clipboard";
import { decodeText } from "@/lib/data/csv";
import { downloadBlob } from "@/lib/image/process";
import { cite, htmlText, initials, isStyle, NUMBERED, ordered, SENTENCE, type Style, STYLE_GROUPS } from "@/lib/research/cite";
import { lookupDoi } from "@/lib/research/crossref";
import { LIST_KEY, loadList, mergeInto, plainRef, saveList, STYLE_KEY } from "@/lib/research/ref-list";
import { blankRef, findDoi, makeKey, type Name, parseNames, readRefs, type Ref, type RefType, toBibtex, toRis } from "@/lib/research/refs";
import { setTextFor } from "@/lib/store/handoff";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";

const TYPES: { value: RefType; label: string }[] = [
  { value: "article", label: "Journal article" },
  { value: "book", label: "Book" },
  { value: "chapter", label: "Book chapter" },
  { value: "conference", label: "Conference paper" },
  { value: "web", label: "Web page" },
  { value: "report", label: "Report" },
  { value: "thesis", label: "Thesis" },
];
type FieldKey = "title" | "container" | "editors" | "year" | "date" | "volume" | "issue" | "pages" | "doi" | "url" | "publisher" | "edition" | "number" | "degree" | "accessed";
const FIELDS: Record<RefType, FieldKey[]> = {
  article: ["title", "container", "year", "volume", "issue", "pages", "doi"],
  book: ["title", "year", "edition", "publisher", "doi"],
  chapter: ["title", "container", "editors", "year", "pages", "publisher", "doi"],
  conference: ["title", "container", "year", "pages", "publisher", "doi"],
  web: ["title", "container", "year", "date", "url", "accessed"],
  report: ["title", "publisher", "year", "number", "url"],
  thesis: ["title", "degree", "publisher", "year", "url"],
  misc: ["title", "container", "year", "publisher", "url"],
};
const LABELS: Record<FieldKey, string> = {
  title: "Title",
  container: "Published in",
  editors: "Editors",
  year: "Year",
  date: "Month and day",
  volume: "Volume",
  issue: "Issue",
  pages: "Pages",
  doi: "DOI",
  url: "Link",
  publisher: "Publisher",
  edition: "Edition",
  number: "Report number",
  degree: "Degree",
  accessed: "Date you read it",
};
const CONTAINER: Partial<Record<RefType, string>> = { article: "Journal", chapter: "Book title", conference: "Conference or proceedings", web: "Website name" };
const PUBLISHER: Partial<Record<RefType, string>> = { report: "Organisation", thesis: "University" };
const OPTIONAL = new Set<FieldKey>(["date", "doi", "accessed", "url", "edition", "number", "issue"]);
const WIDE = new Set<FieldKey>(["title", "container", "editors", "url"]);
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const today = () => {
  const d = new Date();
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
};
const PLACEHOLDER: Partial<Record<FieldKey, string>> = { year: "2024", date: "5 March", volume: "12", issue: "3", pages: "45–67", doi: "10.1234/abcd", url: "https://…", edition: "2", editors: "A. Rahman and J. Lee", number: "TR-04" };

/** A form row: the reference, plus the editors as typed. */
type Form = Ref & { editorsText: string };
const editorsText = (eds: Name[]) => eds.map((x) => x.org ?? `${initials(x.given)} ${x.family}`.trim()).join(" and ");
const toForm = (r: Ref): Form => ({ ...r, authors: r.authors.length ? r.authors.map((a) => ({ ...a })) : [{ family: "", given: "" }], editorsText: editorsText(r.editors) });
const SAMPLE: Ref = { ...blankRef("article"), authors: [{ family: "Yusof", given: "Farah" }, { family: "Chen", given: "Li Wei" }], title: "Roof Gardens and Indoor Temperature in Terrace Houses", container: "Building Notes Quarterly", year: "2024", volume: "6", issue: "2", pages: "88-101" };
const fromForm = (f: Form): Ref => {
  const { editorsText: eds, ...r } = f;
  return { ...r, authors: r.authors.filter((a) => (a.org ?? `${a.family ?? ""}${a.given ?? ""}`).trim()), editors: parseNames(eds), key: r.key || makeKey(r) };
};
const LOOKUP_TEXT = {
  notfound: "Crossref doesn't know this DOI. Check it, or fill in the details yourself. DOIs for datasets (from DataCite) aren't in Crossref.",
  offline: "You're offline. Fill in the details yourself, or try again when you're back online.",
  busy: "Crossref didn't answer. Try again in a moment, or fill in the details yourself.",
  error: "That didn't work. Try again, or fill in the details yourself.",
};

export function CitationGenerator() {
  const router = useRouter();
  const [form, setForm] = useState<Form>(() => toForm(SAMPLE));
  const [list, setList] = useState<Ref[]>([]);
  const [style, setStyle] = useState<Style>("apa");
  const [caps, setCaps] = useState(true);
  const [editing, setEditing] = useState(-1);
  const [doi, setDoi] = useState("");
  const [look, setLook] = useState<{ state: "idle" | "busy" | "ok" | "fail"; text: string }>({ state: "idle", text: "" });
  const [msg, setMsg] = useState("");
  const [undo, setUndo] = useState<Ref[] | null>(null);
  const [copied, setCopied] = useState<string>("");
  const [ready, setReady] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const timer = useRef<number>(undefined);

  // The list and style are kept in this browser.
  useEffect(() => {
    setList(loadList());
    try {
      const s = localStorage.getItem(STYLE_KEY) ?? "";
      if (isStyle(s)) setStyle(s);
    } catch {
      /* no storage */
    }
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === LIST_KEY && setList(loadList());
    addEventListener("storage", onStorage);
    return () => removeEventListener("storage", onStorage);
  }, []);
  const changeList = (next: Ref[]) => {
    setUndo(null);
    setList(next);
    saveList(next);
  };
  const flash = (text: string) => {
    setMsg(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(""), 4000);
  };

  const importText = useCallback(
    (text: string, name: string) => {
      const { refs, format } = readRefs(text);
      if (!refs.length) {
        flash(format === "?" || format === "" ? `${name} isn't a BibTeX, RIS or CSL JSON file.` : `There are no references in ${name}.`);
        return;
      }
      setUndo(null);
      setList((cur) => {
        const { list: next, added } = mergeInto(cur, refs.map(plainRef));
        saveList(next);
        flash(added ? `Added ${added} ${added === 1 ? "reference" : "references"} from ${name}.` : `Everything in ${name} is in your list already.`);
        return next;
      });
    },
    [],
  );
  const openFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) return flash("That file is over 20 MB, too big for a reference list.");
    importText(decodeText(await f.arrayBuffer()).text, f.name);
  };
  useHandoff(useCallback((files: File[]) => void openFile(files[0]), [])); // eslint-disable-line react-hooks/exhaustive-deps

  const lookUp = async () => {
    const d = findDoi(doi) || doi.trim();
    if (!/^10\.\d{4,9}\//.test(d)) {
      setLook({ state: "fail", text: "That doesn't look like a DOI. A DOI starts with 10. and has a slash, like 10.1038/nature12373." });
      return;
    }
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setLook({ state: "busy", text: "Asking Crossref…" });
    const res = await lookupDoi(d, ctl.signal);
    if (ctl.signal.aborted) return;
    if (res.ok) {
      setForm(toForm(res.ref));
      setEditing(-1);
      setLook({ state: "ok", text: "Found it. Check the details, then add it to your list." });
    } else setLook({ state: "fail", text: LOOKUP_TEXT[res.reason] });
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setAuthor = (i: number, a: Name) => setForm((f) => ({ ...f, authors: f.authors.map((x, j) => (j === i ? a : x)) }));
  const current = fromForm(form);
  const sortedList = ordered(list, style);
  const numberOf = (index: number) => sortedList.findIndex((x) => x.index === index) + 1;
  const n = editing >= 0 ? numberOf(editing) : list.length + 1;
  const one = current.title.trim() ? cite(style, current, n, caps) : null;

  const blank = (type: RefType) => ({ ...toForm(blankRef(type)), accessed: type === "web" ? today() : "" });
  const save = () => {
    if (!current.title.trim()) return flash("Add a title first.");
    if (editing >= 0) {
      changeList(list.map((r, i) => (i === editing ? current : r)));
      flash("Changes saved.");
    } else {
      changeList([...list, current]);
      flash("Added to your list.");
    }
    setEditing(-1);
    setForm(blank(form.type));
  };
  const edit = (i: number) => {
    setEditing(i);
    setForm(toForm(list[i]));
    document.getElementById("cg-title")?.focus();
    document.getElementById("cg-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const remove = (i: number) => {
    const gone = list[i];
    changeList(list.filter((_, j) => j !== i));
    if (editing === i) {
      setEditing(-1);
      setForm(blank(form.type));
    } else if (editing > i) setEditing(editing - 1);
    flash(`Removed “${gone.title.slice(0, 50)}${gone.title.length > 50 ? "…" : ""}”.`);
  };
  const copyRefs = async (refs: string[], id: string, what: string) => {
    const html = refs.map((r) => `<p style="margin:0 0 0 0.5in;text-indent:-0.5in">${r}</p>`).join("");
    const ok = await copyRich(html, refs.map(htmlText).join("\n"));
    setCopied(ok ? id : "");
    flash(ok ? `${what} copied. Paste into Word or Google Docs and the italics come along.` : "Your browser blocked copying. Try again.");
    window.setTimeout(() => setCopied(""), 2200);
  };
  const all = () => sortedList.map(({ ref }, k) => cite(style, ref, k + 1, caps).ref);
  const fileRefs = () => {
    const used = new Set<string>();
    return list.map((r) => {
      let k = r.key || makeKey(r);
      while (used.has(k)) k += "a";
      used.add(k);
      return { ...r, key: k };
    });
  };
  const capsHint = SENTENCE.has(style) ? "Titles written In Title Case become sentence case. Check names of people and places afterwards." : "Titles get capitals on the main words.";
  const types = form.type === "misc" ? [...TYPES, { value: "misc" as RefType, label: "Other" }] : TYPES;

  return (
    <div className="grid gap-4">
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <Card label="Add a source">
          <div id="cg-form" className="scroll-mt-24" />
          <Field id="cg-doi" label="Find a paper by its DOI" hint="Only the DOI is sent, to Crossref, which keeps the details of most journal papers, books and conference papers.">
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void lookUp();
              }}
            >
              <Input id="cg-doi" value={doi} onChange={(e) => setDoi(e.target.value)} placeholder="10.1234/abcd or https://doi.org/…" spellCheck={false} autoComplete="off" className="min-w-0 flex-[1_1_220px]" />
              <Button type="submit" variant="outline" disabled={look.state === "busy"}>
                {look.state === "busy" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Search aria-hidden="true" />}
                Look up
              </Button>
            </form>
          </Field>
          {look.text && (
            <p role="status" className={cn("-mt-2 text-sm", look.state === "fail" ? "text-destructive" : "text-muted-foreground")}>
              {look.text}
            </p>
          )}
          <div className="flex items-center gap-3 text-[13px] text-muted-foreground before:flex-1 before:border-t before:border-border after:flex-1 after:border-t after:border-border">or fill it in</div>
          <Field label="Type of source">
            <SelectMenu<RefType> label="Type of source" value={form.type} items={types} onChange={(v) => setForm((f) => ({ ...f, type: v, accessed: v === "web" && !f.accessed ? today() : f.accessed }))} />
          </Field>
          <Field label="Authors" note="family name, then given names">
            <div className="grid gap-2">
              {form.authors.map((a, i) =>
                a.org != null ? (
                  <div key={i} className="flex items-center gap-2">
                    <Input aria-label={`Author ${i + 1}: organisation`} placeholder="Organisation name" value={a.org} onChange={(e) => setAuthor(i, { org: e.target.value })} className="min-w-0 flex-1" autoComplete="off" />
                    <Button variant="ghost" size="icon" aria-label={`Remove author ${i + 1}`} onClick={() => set("authors", form.authors.filter((_, j) => j !== i))}>
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <Input aria-label={`Author ${i + 1}: family name`} placeholder="Family name" value={a.family ?? ""} onChange={(e) => setAuthor(i, { ...a, family: e.target.value })} autoComplete="off" />
                    <Input aria-label={`Author ${i + 1}: given names`} placeholder="Given names" value={a.given ?? ""} onChange={(e) => setAuthor(i, { ...a, given: e.target.value })} autoComplete="off" className="max-sm:col-start-1 max-sm:row-start-2" />
                    <Button variant="ghost" size="icon" aria-label={`Remove author ${i + 1}`} onClick={() => set("authors", form.authors.filter((_, j) => j !== i))} className="max-sm:col-start-2 max-sm:row-start-1">
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                ),
              )}
              {!form.authors.length && <p className="text-sm text-muted-foreground">No authors. A source with no author starts with its title.</p>}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => set("authors", [...form.authors, { family: "", given: "" }])}>
                  <Plus aria-hidden="true" /> Add a person
                </Button>
                <Button variant="outline" size="sm" onClick={() => set("authors", [...form.authors, { org: "" }])}>
                  <Building2 aria-hidden="true" /> Add an organisation
                </Button>
              </div>
            </div>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS[form.type].map((k) => {
              const label = k === "container" ? (CONTAINER[form.type] ?? LABELS.container) : k === "publisher" ? (PUBLISHER[form.type] ?? LABELS.publisher) : LABELS[k];
              if (k === "degree")
                return (
                  <Field key={k} label="Degree">
                    <Segmented
                      label="Degree"
                      value={/master/i.test(form.degree) ? "Master's" : "PhD"}
                      options={[
                        { value: "PhD", label: "PhD" },
                        { value: "Master's", label: "Master’s" },
                      ]}
                      onChange={(v) => set("degree", v)}
                    />
                  </Field>
                );
              const id = `cg-${k}`;
              const value = k === "editors" ? form.editorsText : String(form[k] ?? "");
              return (
                <div key={k} className={cn(WIDE.has(k) && "sm:col-span-2")}>
                  <Field id={id} label={label} note={OPTIONAL.has(k) ? "if it has one" : undefined}>
                    <Input
                      id={id}
                      value={value}
                      placeholder={k === "accessed" ? today() : PLACEHOLDER[k]}
                      spellCheck={k === "title" || k === "container"}
                      autoComplete="off"
                      inputMode={k === "year" ? "numeric" : undefined}
                      onChange={(e) => (k === "editors" ? set("editorsText", e.target.value) : set(k, e.target.value))}
                    />
                  </Field>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="lg" onClick={save}>
              {editing >= 0 ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
              {editing >= 0 ? "Save changes" : "Add to my list"}
            </Button>
            {editing >= 0 && (
              <Button variant="ghost" size="lg" onClick={() => (setEditing(-1), setForm(blank(form.type)))}>
                Cancel
              </Button>
            )}
            <Button variant="ghost" size="lg" onClick={() => (setEditing(-1), setForm(blank(form.type)), setLook({ state: "idle", text: "" }))}>
              Clear the form
            </Button>
          </div>
        </Card>

        <Card label="How it looks" className="lg:sticky lg:top-20">
          <Field label="Style">
            <SelectMenu<Style> label="Style" value={style} groups={STYLE_GROUPS} onChange={(v) => (setStyle(v), localStorage.setItem(STYLE_KEY, v))} />
          </Field>
          <Field label="This source">
            <div aria-live="polite" className="rounded-xl border border-border bg-surface px-3.5 py-3 text-[14.5px] leading-relaxed wrap-anywhere">
              {one ? <p className="pl-[2em] -indent-[2em]" dangerouslySetInnerHTML={{ __html: one.ref }} /> : <p className="text-muted-foreground">Fill in the form, and the reference shows here.</p>}
            </div>
          </Field>
          {one && (
            <Field label="In your text">
              <dl className="grid text-sm">
                {(["In brackets", "In a sentence"] as const).map((k, i) => (
                  <div key={k} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 border-t border-border py-2">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="wrap-anywhere" dangerouslySetInnerHTML={{ __html: one.cites[i] }} />
                  </div>
                ))}
              </dl>
            </Field>
          )}
          <Toggle id="cg-caps" label="Fix title capitals to suit the style" hint={capsHint} checked={caps} onChange={setCaps} />
        </Card>
      </div>

      <Card label="My list">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold">My list{ready ? ` (${list.length})` : ""}</h2>
          <span className="text-[13px] text-muted-foreground">{NUMBERED.has(style) ? "Numbered in the order you add them" : "A to Z by author"}</span>
        </div>
        {list.length ? (
          <ol className="grid">
            {sortedList.map(({ ref, index }, k) => {
              const c = cite(style, ref, k + 1, caps).ref;
              return (
                <li key={index} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 border-t border-border py-2.5 first:border-t-0", index === editing && "-mx-2 rounded-lg bg-muted px-2")}>
                  <p className="pl-[2em] text-[14.5px] leading-relaxed -indent-[2em] wrap-anywhere" dangerouslySetInnerHTML={{ __html: c }} />
                  <div className="flex">
                    <Button variant="ghost" size="icon" className="size-9" aria-label={`Edit reference ${k + 1}`} onClick={() => edit(index)}>
                      <Pencil aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-9" aria-label={`Copy reference ${k + 1}`} onClick={() => copyRefs([c], `r${index}`, "Reference")}>
                      {copied === `r${index}` ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="size-9" aria-label={`Remove reference ${k + 1}`} onClick={() => remove(index)}>
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">{ready ? "Your list is empty. Add the source above, or open a .bib or .ris file from Zotero, Mendeley or EndNote." : "Loading your list…"}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="lg" disabled={!list.length} onClick={() => copyRefs(all(), "all", list.length === 1 ? "1 reference" : `${list.length} references`)}>
            {copied === "all" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied === "all" ? "Copied" : "Copy all references"}
          </Button>
          <Button variant="outline" size="lg" disabled={!list.length} onClick={() => downloadBlob(new Blob([toBibtex(fileRefs(), { pages: true, protect: true })], { type: "application/x-bibtex;charset=utf-8" }), "references.bib")}>
            <Download aria-hidden="true" /> Save as BibTeX
          </Button>
          <Button variant="outline" size="lg" disabled={!list.length} onClick={() => downloadBlob(new Blob([toRis(fileRefs(), { pages: true })], { type: "application/x-research-info-systems;charset=utf-8" }), "references.ris")}>
            <Download aria-hidden="true" /> Save as RIS
          </Button>
          <Button
            variant="outline"
            size="lg"
            disabled={!list.length}
            onClick={() => {
              setTextFor("bibtex-ris-converter", toBibtex(fileRefs(), { pages: true, protect: true }));
              router.push("/bibtex-ris-converter");
            }}
          >
            Open in BibTeX &amp; RIS converter
          </Button>
          <input ref={fileRef} type="file" accept=".bib,.ris,.json,.txt,.nbib" className="sr-only" tabIndex={-1} onChange={(e) => (void openFile(e.target.files?.[0]), (e.target.value = ""))} />
          <Button variant="outline" size="lg" onClick={() => fileRef.current?.click()}>
            <FileUp aria-hidden="true" /> Open a .bib or .ris file
          </Button>
          <Button
            variant="ghost"
            size="lg"
            disabled={!list.length}
            onClick={() => {
              changeList([]);
              setUndo(list);
              setEditing(-1);
            }}
          >
            Clear the list
          </Button>
        </div>
        <div role="status" className="min-h-5 text-sm text-muted-foreground">
          {undo ? (
            <span className="flex flex-wrap items-center gap-2">
              List cleared.
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  changeList(undo);
                  setUndo(null);
                }}
              >
                <Undo2 aria-hidden="true" /> Undo
              </Button>
            </span>
          ) : (
            msg
          )}
        </div>
        {list.length > 0 && style === "mla" && <Note>MLA cites the page you quote. The in-text example uses the first page of the source; change it to the page you mean.</Note>}
      </Card>
    </div>
  );
}
