"use client";

import { Download, FileArchive, LoaderCircle, Terminal } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { Counter } from "@/components/tool/text/Counter";
import { Field, Note, Toggle } from "@/components/tool/creator/parts";
import { Dropzone } from "@/components/tool/Dropzone";
import { CopyOutline } from "@/components/tool/file/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { makeZip, ZIP_MAX } from "@/lib/file/zip";
import { type Capitals, DEFAULT_RENAME, type DateStyle, type Order, planRenames, type RenameFile, type RenameOptions, type Renamed, renameScript, type Spaces, TAGS, takenDate } from "@/lib/file/rename";
import { downloadBlob } from "@/lib/image/process";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn, formatBytes } from "@/lib/utils";

const SHOW = 300;
const TAG_LABEL: Record<(typeof TAGS)[number], string> = { "[Name]": "Old name", "[Number]": "Number", "[Date]": "Date", "[Time]": "Time" };
const keyOf = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;
const BOM = String.fromCharCode(0xfeff);

function noteText(p: Renamed) {
  return p.notes.map((n) => (n === "cleaned" ? "Removed characters Windows can’t use in names." : n === "no-date" ? "No date taken inside, so the date it was changed is used." : `Another file had this name, so (${p.copy}) was added.`));
}

export function BatchRename() {
  const [files, setFiles] = useState<{ file: File; info: RenameFile }[]>([]);
  const [reading, setReading] = useState(0);
  const [o, setO] = useState<RenameOptions>(DEFAULT_RENAME);
  const [script, setScript] = useState(false);
  const [os, setOs] = useState<"windows" | "mac">("windows");
  const [zipping, setZipping] = useState<number | null>(null);
  const [error, setError] = useState("");
  const pattern = useRef<HTMLInputElement>(null);
  const set = <K extends keyof RenameOptions>(k: K, v: RenameOptions[K]) => setO((x) => ({ ...x, [k]: v }));

  const add = useCallback(async (dropped: File[]) => {
    setError("");
    setReading((n) => n + dropped.length);
    const infos = await Promise.all(
      dropped.map(async (file) => ({ file, taken: await file.slice(0, 131072).arrayBuffer().then((b) => takenDate(new Uint8Array(b))).catch(() => null) })),
    );
    setFiles((old) => {
      const known = new Set(old.map((x) => keyOf(x.file)));
      const fresh = infos.filter((x) => !known.has(keyOf(x.file)));
      return [...old, ...fresh.map(({ file, taken }, k) => ({ file, info: { name: file.name, size: file.size, changed: new Date(file.lastModified), taken, index: old.length + k } }))];
    });
    setReading((n) => n - dropped.length);
  }, []);
  useHandoff(add);

  const plan = useMemo(() => planRenames(files.map((x) => x.info), o), [files, o]);
  const byInfo = useMemo(() => new Map(files.map((x) => [x.info, x.file])), [files]);
  const changed = plan.filter((p) => p.name !== p.file.name).length;
  const total = files.reduce((a, x) => a + x.file.size, 0);
  const tooBig = total > ZIP_MAX;
  const code = script ? renameScript(plan, os) : "";

  const insert = (tag: string) => {
    const el = pattern.current;
    const a = el?.selectionStart ?? o.pattern.length;
    const z = el?.selectionEnd ?? a;
    const before = o.pattern.slice(0, a);
    const t = (before && !/\s$/.test(before) ? " " : "") + tag;
    set("pattern", before + t + o.pattern.slice(z));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(a + t.length, a + t.length);
    });
  };

  const zip = async () => {
    setError("");
    setZipping(0);
    try {
      const blob = await makeZip(
        plan.map((p) => ({ name: p.name, data: byInfo.get(p.file)! })),
        setZipping,
      );
      downloadBlob(blob, "renamed files.zip");
    } catch {
      setError("The ZIP couldn’t be made. Your device may be low on memory. Try the script instead.");
    } finally {
      setZipping(null);
    }
  };

  const saveScript = () => {
    const blob = os === "windows" ? new Blob([BOM + code], { type: "text/plain;charset=utf-8" }) : new Blob([code], { type: "text/x-sh" });
    downloadBlob(blob, os === "windows" ? "rename-files.ps1" : "rename-files.sh");
  };

  if (!files.length)
    return (
      <div className="motion-enter flex flex-col gap-4">
        <Dropzone accept={[]} onFiles={add} title="Drop the files to rename" noun={["a file", "files"]} hint="Any kind of file, as many as you like. They stay on your device." />
        {reading > 0 && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Reading {reading} files…
          </p>
        )}
      </div>
    );

  return (
    <div className="flex flex-wrap items-start gap-6">
      <section aria-label="New names" className="motion-enter flex min-w-0 flex-[999_1_520px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-semibold">
            {files.length} {files.length === 1 ? "file" : "files"} · {formatBytes(total)}
            {reading > 0 && <span className="ml-2 text-sm font-normal text-muted-foreground">Reading {reading} more…</span>}
          </p>
          <Button variant="ghost" size="sm" onClick={() => setFiles([])}>
            Start over
          </Button>
        </div>
        <Dropzone compact accept={[]} onFiles={add} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Field label="Order">
            <Segmented<Order>
              label="Order"
              className="w-auto [&>button]:whitespace-nowrap"
              value={o.order}
              options={[
                { value: "added", label: "As added" },
                { value: "name", label: "Name" },
                { value: "date", label: "Date" },
                { value: "size", label: "Size" },
              ]}
              onChange={(v) => set("order", v)}
            />
          </Field>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {changed} of {plan.length} names change
          </p>
        </div>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="w-px px-3 py-2 font-medium">#</th>
                <th className="px-3 py-2 font-medium">Now</th>
                <th className="px-3 py-2 font-medium">New name</th>
              </tr>
            </thead>
            <tbody>
              {plan.slice(0, SHOW).map((p, i) => (
                <tr key={`${p.file.index}`} className="border-b border-border last:border-0 align-top">
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">{i + 1}</td>
                  <td className="px-3 py-2 font-mono text-[13px] [overflow-wrap:anywhere] text-muted-foreground">{p.file.name}</td>
                  <td className="px-3 py-2">
                    <span className={cn("font-mono text-[13px] [overflow-wrap:anywhere]", p.name !== p.file.name && "font-semibold")}>{p.name}</span>
                    {noteText(p).map((t) => (
                      <span key={t} className="mt-0.5 block text-xs text-amber-700 dark:text-amber-400">
                        {t}
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {plan.length > SHOW && <p className="text-xs text-muted-foreground">Showing the first {SHOW} of {plan.length.toLocaleString("en")}. All of them are renamed.</p>}
        {error && (
          <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="lg" onClick={zip} disabled={!changed || tooBig || zipping !== null}>
            {zipping !== null ? <LoaderCircle className="animate-spin" /> : <FileArchive />}
            {zipping !== null ? `Zipping… ${Math.round(zipping)}%` : "Download renamed files"}
          </Button>
          <CopyOutline text={() => plan.map((p) => p.name).join("\n")} label="Copy new names" />
          <Button variant="outline" size="lg" aria-expanded={script} onClick={() => setScript(!script)}>
            <Terminal /> Rename on my computer instead
          </Button>
        </div>
        {tooBig && <Note tone="warn">Together these files are larger than 1 GB, which is too much for a ZIP in a browser tab. Use Rename on my computer instead.</Note>}
        {script && (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
            <p className="text-sm text-muted-foreground">For big files such as videos, a ZIP means copying every file. This small script renames them where they are. Save it in the same folder as the files, then run it.</p>
            <Segmented
              label="Computer"
              className="w-auto self-start [&>button]:whitespace-nowrap"
              value={os}
              options={[
                { value: "windows", label: "Windows" },
                { value: "mac", label: "Mac and Linux" },
              ]}
              onChange={setOs}
            />
            <p className="text-sm">{os === "windows" ? "Right-click rename-files.ps1 and choose Run with PowerShell." : "In Terminal, type sh and a space, drag rename-files.sh into the window, and press Return."}</p>
            <pre aria-label="The script" className="max-h-72 overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-[12.5px] leading-relaxed whitespace-pre">
              {code}
            </pre>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={saveScript} disabled={!changed}>
                <Download /> Download the script
              </Button>
              <CopyOutline text={code} label="Copy the script" />
            </div>
            <p className="text-xs text-muted-foreground">The script only renames the files listed here, in its own folder. Read it first if you like: every line is one rename.</p>
          </div>
        )}
      </section>

      <aside aria-label="How to name them" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col gap-5 rounded-2xl border border-border bg-card p-5">
        <Field id="rn-pattern" label="Name pattern" hint="The file type, such as .jpg, is kept and added for you.">
          <Input id="rn-pattern" ref={pattern} value={o.pattern} spellCheck={false} autoComplete="off" onChange={(e) => set("pattern", e.target.value)} />
          <div role="group" aria-label="Add to the pattern" className="flex flex-wrap gap-1.5">
            {TAGS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => insert(t)}
                className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[13px] text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground"
              >
                + {TAG_LABEL[t]}
              </button>
            ))}
          </div>
        </Field>
        <div className="flex flex-wrap items-end gap-4">
          <Field id="rn-start" label="Start at">
            <Counter id="rn-start" label="Start at" value={o.start} min={0} max={99999} onChange={(v) => set("start", v)} />
          </Field>
          <Field label="Digits">
            <Segmented
              label="Digits"
              className="w-auto [&>button]:whitespace-nowrap"
              value={String(o.digits)}
              options={[
                { value: "1", label: "1" },
                { value: "2", label: "01" },
                { value: "3", label: "001" },
              ]}
              onChange={(v) => set("digits", Number(v))}
            />
          </Field>
        </div>
        <Field label="Date" hint="Photos keep the date they were taken. Other files use the date they were last changed.">
          <Segmented<DateStyle>
            className="[&>button]:whitespace-nowrap"
            label="Date style"
            value={o.dateStyle}
            options={[
              { value: "ymd", label: "2026-12-03" },
              { value: "dmy", label: "03-12-2026" },
              { value: "compact", label: "20261203" },
            ]}
            onChange={(v) => set("dateStyle", v)}
          />
          <Segmented
            className="[&>button]:whitespace-nowrap"
            label="Date to use"
            value={o.useTaken ? "taken" : "changed"}
            options={[
              { value: "taken", label: "Date taken" },
              { value: "changed", label: "Date changed" },
            ]}
            onChange={(v) => set("useTaken", v === "taken")}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="rn-find" label="Find">
            <Input id="rn-find" value={o.find} spellCheck={false} autoComplete="off" onChange={(e) => set("find", e.target.value)} />
          </Field>
          <Field id="rn-replace" label="Replace with">
            <Input id="rn-replace" value={o.replace} spellCheck={false} autoComplete="off" onChange={(e) => set("replace", e.target.value)} />
          </Field>
        </div>
        <Field label="Capitals">
          <Segmented<Capitals>
            className="[&>button]:whitespace-nowrap"
            label="Capitals"
            value={o.capitals}
            options={[
              { value: "keep", label: "Keep" },
              { value: "lower", label: "lower" },
              { value: "upper", label: "UPPER" },
              { value: "title", label: "Title Case" },
            ]}
            onChange={(v) => set("capitals", v)}
          />
        </Field>
        <Field label="Spaces">
          <Segmented<Spaces>
            className="[&>button]:whitespace-nowrap"
            label="Spaces"
            value={o.spaces}
            options={[
              { value: "keep", label: "Keep" },
              { value: "-", label: "Dashes" },
              { value: "_", label: "Underscores" },
            ]}
            onChange={(v) => set("spaces", v)}
          />
        </Field>
        <Toggle id="rn-ext" label="Lower-case file types" hint=".JPG becomes .jpg" checked={o.lowerExt} onChange={(v) => set("lowerExt", v)} />
      </aside>
    </div>
  );
}
