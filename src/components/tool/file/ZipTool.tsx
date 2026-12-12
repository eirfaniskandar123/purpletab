"use client";

import { ArrowLeft, Download, FileArchive, X } from "lucide-react";
import { useState } from "react";
import { Dropzone } from "@/components/tool/Dropzone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/image/process";
import { makeZip, openZip, ZIP_MAX, type ZipEntry, ZipError } from "@/lib/file/zip";
import { useHandoff } from "@/lib/store/use-handoff";
import { formatBytes } from "@/lib/utils";

const SHOW = 500;
const isZip = (f: File) => /\.zip$/i.test(f.name) || f.type === "application/zip" || f.type === "application/x-zip-compressed";
const total = (files: File[]) => files.reduce((a, f) => a + f.size, 0);
const fileKey = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;

function ErrorNote({ text }: { text: string }) {
  return text ? (
    <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      {text}
    </p>
  ) : null;
}

export function ZipTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [opened, setOpened] = useState<{ name: string; size: number; entries: ZipEntry[] } | null>(null);
  const [name, setName] = useState("files");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  const add = async (dropped: File[]) => {
    setError("");
    // One ZIP on its own is opened. Anything else is added to a new ZIP.
    if (!files.length && dropped.length === 1 && isZip(dropped[0])) {
      const z = dropped[0];
      if (z.size > ZIP_MAX) return setError(`${z.name} is larger than 1 GB, which is too big to open in a browser tab.`);
      try {
        setOpened({ name: z.name, size: z.size, entries: await openZip(z) });
      } catch (e) {
        setError(e instanceof ZipError ? e.message : `${z.name} couldn't be read.`);
      }
      return;
    }
    const known = new Set(files.map(fileKey));
    const next = [...files, ...dropped.filter((f) => !known.has(fileKey(f)))];
    if (total(next) > ZIP_MAX) return setError("Together these files are larger than 1 GB, which is too much to zip in a browser tab.");
    setFiles(next);
  };

  useHandoff(add);

  const make = async () => {
    setError("");
    setProgress(0);
    try {
      const blob = await makeZip(
        files.map((f) => ({ name: f.name, data: f })),
        (p) => setProgress(p),
      );
      downloadBlob(blob, `${name.trim().replace(/\.zip$/i, "") || "files"}.zip`);
    } catch {
      setError("The ZIP couldn't be made. Your device may be low on memory.");
    } finally {
      setProgress(null);
    }
  };

  if (opened)
    return (
      <section aria-label="ZIP contents" className="motion-enter flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted">
              <FileArchive className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{opened.name}</p>
              <p className="text-sm text-muted-foreground">
                {opened.entries.length} {opened.entries.length === 1 ? "file" : "files"} · {formatBytes(opened.entries.reduce((a, e) => a + e.size, 0))} unpacked · {formatBytes(opened.size)} zipped
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setOpened(null)}>
            <ArrowLeft /> Different file
          </Button>
        </div>
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {opened.entries.slice(0, SHOW).map((e) => (
            <li key={e.path} className="flex items-center justify-between gap-3 px-4 py-2">
              <span className="min-w-0">
                <span className="block truncate text-sm">{e.path.split("/").pop()}</span>
                {e.path.includes("/") && <span className="block truncate text-xs text-muted-foreground">{e.path.slice(0, e.path.lastIndexOf("/"))}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-xs tabular-nums text-muted-foreground">{formatBytes(e.size)}</span>
                <Button variant="outline" size="sm" aria-label={`Download ${e.path}`} onClick={async () => downloadBlob(await e.file.async("blob"), e.path.split("/").pop()!)}>
                  <Download /> Save
                </Button>
              </span>
            </li>
          ))}
          {!opened.entries.length && <li className="px-4 py-6 text-center text-sm text-muted-foreground">This ZIP is empty.</li>}
        </ul>
        {opened.entries.length > SHOW && <p className="text-xs text-muted-foreground">Showing the first {SHOW} of {opened.entries.length.toLocaleString("en")} files.</p>}
        <p className="text-xs text-muted-foreground">Files are unpacked one at a time, when you save them. Browsers block a page from saving many files at once.</p>
      </section>
    );

  if (!files.length)
    return (
      <div className="motion-enter flex flex-col gap-4">
        <Dropzone accept={[]} onFiles={add} title="Drop files to zip, or a ZIP to open" noun={["a file", "files"]} hint="Any kind of file, up to 1 GB in all. You can also paste." />
        <ErrorNote text={error} />
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Files to zip" className="motion-enter flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-semibold">
            {files.length} {files.length === 1 ? "file" : "files"} · {formatBytes(total(files))}
          </p>
          <Button variant="ghost" size="sm" onClick={() => setFiles([])}>
            Remove all
          </Button>
        </div>
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {files.map((f) => (
            <li key={fileKey(f)} className="flex items-center justify-between gap-3 px-4 py-2">
              <span className="min-w-0 truncate text-sm">{f.name}</span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-xs tabular-nums text-muted-foreground">{formatBytes(f.size)}</span>
                <Button variant="ghost" size="icon" className="size-8" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((x) => x !== f))}>
                  <X />
                </Button>
              </span>
            </li>
          ))}
        </ul>
        <Dropzone compact accept={[]} onFiles={add} />
      </section>
      <ErrorNote text={error} />
      <section aria-label="Make the ZIP" className="motion-enter flex flex-wrap items-end gap-4 rounded-2xl border border-border bg-card px-5 py-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="zip-name">ZIP name</Label>
          <div className="flex items-center gap-1">
            <Input id="zip-name" value={name} onChange={(e) => setName(e.target.value)} className="w-56" />
            <span className="text-sm text-muted-foreground">.zip</span>
          </div>
        </div>
        <Button onClick={make} disabled={progress !== null}>
          <FileArchive /> {progress === null ? "Make ZIP" : `Zipping… ${Math.round(progress)}%`}
        </Button>
        <p className="w-full text-xs text-muted-foreground">Photos, videos and other files that are already compressed are stored as they are, which is much faster and makes no difference to the size.</p>
      </section>
    </div>
  );
}
