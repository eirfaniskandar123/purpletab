"use client";

import { Check, Download, FileUp, ListPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card, Field, Toggle } from "@/components/tool/creator/parts";
import { CopyOutline } from "@/components/tool/file/parts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { baseName, decodeText } from "@/lib/data/csv";
import { downloadBlob } from "@/lib/image/process";
import { loadList, mergeInto, plainRef, saveList } from "@/lib/research/ref-list";
import { dash, type KeyMode, readRefs, type RefFormat, type SortMode, tidy, writeRefs } from "@/lib/research/refs";
import { takeTextFor } from "@/lib/store/handoff";
import { useHandoffText } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";

const SAMPLE = String.raw`% Exported from a reference manager, then edited by hand
@article{tan2023,
  author  = {Tan, Wei Ling and Lim, Siti Aishah and Kumar, Raj},
  title   = {Shade Trees and Surface Temperature in Tropical {Car} Parks},
  journal = {Urban Climate Letters},
  year    = {2023},
  volume  = {12},
  number  = {3},
  pages   = {45-67},
  doi     = {10.5555/ucl.2023.0451}
}

@article{tan2023shade,
  author  = {W. L. Tan and S. A. Lim and R. Kumar},
  title   = "Shade trees and surface temperature in tropical car parks",
  journal = {Urban Climate Letters},
  year    = 2023, volume = 12,
  pages   = {45--67},
  doi     = {https://doi.org/10.5555/UCL.2023.0451}
}

@book{hassan2021,
  author    = {Hassan, Nurul},
  title     = {Field Methods for Small Ecology Projects},
  edition   = {2},
  publisher = {Northgate Academic},
  year      = {2021}
}

@inproceedings{muller2019,
  author    = {M{\"u}ller, Jonas and Garc{\'\i}a, Elena},
  title     = {Counting Insects with {DNA} Barcodes},
  booktitle = {Proceedings of the Field Biology Meeting},
  pages     = {210-215},
  year      = {2019},
  note      = {}
}

@phdthesis{ong2020,
  author = {Ong, Mei},
  title  = {Leaf Area from Phone Photos},
  school = {Universiti Contoh},
  year   = {2020}
}

@misc{greenstreets,
  author  = {{Green Streets Network}},
  title   = {How to Measure Shade on a Street},
  url     = {https://example.org/shade-guide},
  urldate = {2026-12-01}
}

@article{lee2020,
  author  = {Lee, Jun Hao and Rahman, Aminah},
  title   = {Soil Moisture and Seedling Growth Under Plastic Mulch},
  journal = {Tropical Field Studies},
  year    = {2020}, month = jan,
  volume  = {8}, number = {1},
  pages   = {12--20}
}`;

const FORMAT_NAMES: Record<string, string> = { bib: "BibTeX", ris: "RIS", csl: "CSL JSON", "?": "Not BibTeX, RIS or CSL JSON", "": "Nothing yet" };
const EXT: Record<RefFormat, string> = { bib: "bib", ris: "ris", csl: "json" };
const MIME: Record<RefFormat, string> = { bib: "application/x-bibtex", ris: "application/x-research-info-systems", csl: "application/json" };
const MAX = 20 * 1024 * 1024;

export function BibConverter() {
  const router = useRouter();
  const [text, setText] = useState(SAMPLE);
  const [name, setName] = useState("references");
  const [to, setTo] = useState<RefFormat>("ris");
  const [dedupe, setDedupe] = useState(true);
  const [keys, setKeys] = useState<KeyMode>("ay");
  const [tex, setTex] = useState(false);
  const [pages, setPages] = useState(true);
  const [prot, setProt] = useState(true);
  const [sort, setSort] = useState<SortMode>("file");
  const [msg, setMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  useHandoffText(setText);
  useEffect(() => {
    const t = takeTextFor("bibtex-ris-converter");
    if (t) {
      setText(t);
      setTo("ris");
    }
  }, []);

  const read = useMemo(() => readRefs(text), [text]);
  // A file in one format usually wants to become another, so the default target follows the input.
  useEffect(() => {
    if (read.format === to) setTo(read.format === "ris" ? "bib" : "ris");
  }, [read.format]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = useMemo(() => tidy(read.refs, { dedupe, keys, sort }), [read.refs, dedupe, keys, sort]);
  const out = useMemo(() => (done.refs.length ? writeRefs(done.refs, to, { tex, pages, protect: prot }) : ""), [done, to, tex, pages, prot]);

  const checks: { warn?: boolean; text: string }[] = [];
  if (read.error) checks.push({ warn: true, text: `This looks like JSON, but it can't be read: ${read.error}` });
  if (read.format === "?") checks.push({ warn: true, text: "This doesn't look like BibTeX, RIS or CSL JSON. BibTeX entries start with @, and RIS lines start with two letters and a dash, like TY  - JOUR." });
  for (const [gone, kept, why] of done.repeats) checks.push({ text: `${gone} is the same as ${kept} (${why === "doi" ? "same DOI" : "same title and year"}), so it was taken out.` });
  for (const r of read.refs) if (!r.known) checks.push({ text: `${r.key || r.title || "An entry"} is a ${read.format === "bib" ? "@" : ""}${r.srcType} entry, so it was read as a general item.` });
  const warns: string[] = [];
  for (const r of done.refs) {
    const missing = [!r.title && "title", !r.year && "year", !r.authors.length && "author"].filter(Boolean);
    if (missing.length) warns.push(`${r.key} has no ${missing.join(" or ")}.`);
  }
  for (const w of warns) checks.push({ warn: true, text: w });
  const empty = read.refs.reduce((a, r) => a + r.empty, 0);
  if (empty) checks.push({ text: `${empty} empty ${empty === 1 ? "field was" : "fields were"} left out.` });
  const fixedPages = pages ? done.refs.filter((r) => r.pages && dash(r.pages) !== r.pages && !r.pages.includes("–")).length : 0;
  if (fixedPages) checks.push({ text: `${fixedPages} page ${fixedPages === 1 ? "range was" : "ranges were"} tidied.` });

  const open = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX) return setMsg("That file is over 20 MB. Reference lists are usually far smaller; check it's the right file.");
    setText(decodeText(await f.arrayBuffer()).text);
    setName(baseName(f.name));
    setMsg("");
  };
  const toList = () => {
    const { list, added } = mergeInto(loadList(), done.refs.map(plainRef));
    saveList(list);
    setMsg(added ? `Added ${added} to your list in the Citation generator.` : "They're all in your list already.");
    router.push("/citation-generator");
  };
  const file = `${name}.${EXT[to]}`;
  const summary: [number, string][] = [
    [read.refs.length, "read"],
    [done.refs.length, "in the new file"],
    [done.repeats.length, done.repeats.length === 1 ? "repeat taken out" : "repeats taken out"],
    [warns.length, "to check"],
  ];

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
      <Card label="Your references">
        <Field
          id="bb-in"
          label="Your references"
          note={`${FORMAT_NAMES[read.format]}${read.refs.length ? ` · ${read.refs.length} ${read.refs.length === 1 ? "entry" : "entries"}` : ""}`}
          aside={
            <>
              <input ref={fileRef} type="file" accept=".bib,.ris,.json,.txt,.nbib,.bibtex" className="sr-only" tabIndex={-1} onChange={(e) => (void open(e.target.files?.[0]), (e.target.value = ""))} />
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => fileRef.current?.click()}>
                <FileUp aria-hidden="true" /> Open a file
              </Button>
            </>
          }
          hint="Paste BibTeX, RIS or CSL JSON, or open a .bib, .ris or .json file. Exports from Zotero, Mendeley, EndNote and Google Scholar all work."
        >
          <Textarea id="bb-in" value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} className="max-h-[28rem] min-h-56 font-mono text-[13px]" />
        </Field>
        <Field label="Change to">
          <Segmented<RefFormat>
            label="Change to"
            className="sm:w-fit [&>button]:px-4 [&>button]:whitespace-nowrap"
            value={to}
            options={[
              { value: "ris", label: "RIS" },
              { value: "bib", label: "BibTeX" },
              { value: "csl", label: "CSL JSON" },
            ]}
            onChange={setTo}
          />
        </Field>
        <dl className="flex flex-wrap gap-x-6 gap-y-2">
          {summary.map(([v, l]) => (
            <div key={l} className="flex flex-col-reverse">
              <dt className="text-[13px] text-muted-foreground">{l}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {checks.length > 0 && (
          <ul aria-label="What changed" className="grid gap-1.5">
            {checks.map((c, i) => (
              <li key={i} className={cn("rounded-lg px-3 py-2 text-[13.5px] wrap-anywhere", c.warn ? "bg-amber-500/10 text-foreground" : "bg-surface text-muted-foreground")}>
                {c.text}
              </li>
            ))}
          </ul>
        )}
        <pre aria-label={`The references as ${FORMAT_NAMES[to]}`} className="max-h-[28rem] min-h-24 overflow-auto rounded-xl border border-border bg-surface p-3 font-mono text-[12.5px] leading-relaxed whitespace-pre">
          {out || <span className="font-sans text-muted-foreground">The converted references show here.</span>}
        </pre>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" disabled={!out} onClick={() => downloadBlob(new Blob([out], { type: `${MIME[to]};charset=utf-8` }), file)}>
            <Download aria-hidden="true" /> Download {file}
          </Button>
          <CopyOutline text={out} label="Copy" disabled={!out} />
          <Button variant="outline" size="lg" disabled={!done.refs.length} onClick={toList}>
            <ListPlus aria-hidden="true" /> Format as references
          </Button>
        </div>
        {msg && (
          <p role="status" className="text-sm text-muted-foreground">
            <Check className="mr-1 inline size-4" aria-hidden="true" />
            {msg}
          </p>
        )}
      </Card>
      <Card label="Tidy up" className="xl:sticky xl:top-20">
        <h2 className="text-base font-semibold">Tidy up</h2>
        <Toggle id="bb-dup" label="Take out repeats" hint="The same DOI, or the same title and year." checked={dedupe} onChange={setDedupe} />
        <Field label="Keys" hint={`For example ${done.refs[0]?.key ?? "tan2023"}. Keys are what you type in \\cite{…}.`}>
          <Segmented<KeyMode>
            label="Keys"
            className="[&>button]:whitespace-nowrap"
            value={keys}
            options={[
              { value: "keep", label: "Keep" },
              { value: "ay", label: "Author + year" },
              { value: "ayw", label: "+ title word" },
            ]}
            onChange={setKeys}
          />
        </Field>
        <Field label="Accents" hint="For BibTeX. Pick LaTeX if your document is built with BibTeX, letters for Biber. RIS and CSL JSON always use letters.">
          <Segmented
            label="Accents"
            className="[&>button]:whitespace-nowrap"
            value={tex ? "tex" : "u"}
            options={[
              { value: "u", label: "Letters (é)" },
              { value: "tex", label: "LaTeX ({\\'e})" },
            ]}
            onChange={(v) => setTex(v === "tex")}
          />
        </Field>
        <Toggle id="bb-pages" label="Tidy page ranges" hint="45-67 becomes 45–67 (written 45--67 in BibTeX)." checked={pages} onChange={setPages} />
        <Toggle id="bb-prot" label="Keep capitals like DNA in titles" hint="Wraps them in braces in BibTeX, so styles that change capitals leave them alone." checked={prot} onChange={setProt} />
        <Field label="Order">
          <Segmented<SortMode>
            label="Order"
            className="[&>button]:whitespace-nowrap"
            value={sort}
            options={[
              { value: "file", label: "As in the file" },
              { value: "author", label: "Author" },
              { value: "year", label: "Year" },
            ]}
            onChange={setSort}
          />
        </Field>
      </Card>
    </div>
  );
}
