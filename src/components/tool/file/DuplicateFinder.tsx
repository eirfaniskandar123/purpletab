"use client";

import { FileArchive, FileText, FolderOpen, LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Note } from "@/components/tool/creator/parts";
import { Dropzone } from "@/components/tool/Dropzone";
import { CopyOutline } from "@/components/tool/file/parts";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { contentHash, type DupFile, type DupGroup, extrasCsv, groupDuplicates, keeperOf, type KeepRule, printOf, sameSize } from "@/lib/file/duplicates";
import { makeZip, ZIP_MAX } from "@/lib/file/zip";
import { downloadBlob } from "@/lib/image/process";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn, formatBytes } from "@/lib/utils";

const SHOW_GROUPS = 200;
const PICTURE = /\.(jpe?g|png|webp|avif|bmp|gif|heic|heif|tiff?)$/i;
const keyOf = (f: File) => `${f.webkitRelativePath || f.name}:${f.size}:${f.lastModified}`;
const groupKey = (g: DupGroup) => g.files.map((f) => f.id).join("-");
const where = (f: DupFile) => (f.path ? `${f.path}/${f.name}` : f.name);

/** The picture's fingerprint and size, or nothing if the browser can't open it. */
async function pictureOf(file: File): Promise<Pick<DupFile, "print" | "width" | "height">> {
  try {
    const bm = await createImageBitmap(file);
    const { width, height } = bm;
    // Shrink in two steps, so the tiny version is an average of the picture, not a few stray pixels.
    const mid = new OffscreenCanvas(Math.min(width, 128), Math.min(height, 128));
    const m = mid.getContext("2d")!;
    m.imageSmoothingQuality = "high";
    m.drawImage(bm, 0, 0, mid.width, mid.height);
    bm.close();
    const tiny = new OffscreenCanvas(9, 8);
    const t = tiny.getContext("2d")!;
    t.imageSmoothingQuality = "high";
    t.drawImage(mid, 0, 0, 9, 8);
    return { print: printOf(t.getImageData(0, 0, 9, 8).data), width, height };
  } catch {
    return {};
  }
}

export function DuplicateFinder() {
  const [files, setFiles] = useState<File[]>([]);
  const [info, setInfo] = useState<DupFile[]>([]);
  const [busy, setBusy] = useState<{ done: number; total: number; label: string } | null>(null);
  const [look, setLook] = useState(true);
  const [rule, setRule] = useState<KeepRule>("oldest");
  const [keep, setKeep] = useState<Record<string, number>>({});
  const [zipping, setZipping] = useState<number | null>(null);
  const [error, setError] = useState("");
  const folder = useRef<HTMLInputElement>(null);
  const urls = useRef(new Map<number, string>());

  useEffect(() => {
    const map = urls.current;
    return () => map.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  /** Read what's needed: whole files only when they share a size, pictures only for look-alikes. */
  const check = useCallback(async (all: File[], known: DupFile[], withLook: boolean) => {
    const list: DupFile[] = all.map((f, i) => known[i] ?? { id: i, name: f.name, path: f.webkitRelativePath.split("/").slice(0, -1).join("/"), size: f.size, changed: new Date(f.lastModified) });
    const need = sameSize(list);
    const toHash = list.filter((d) => need.has(d.id) && !d.hash);
    const toLook = withLook ? list.filter((d) => !d.print && d.width == null && PICTURE.test(d.name)) : [];
    const bytes = toHash.reduce((a, d) => a + d.size, 0);
    let done = 0;
    try {
      if (toHash.length) {
        setBusy({ done: 0, total: bytes, label: `Comparing ${toHash.length} files that share a size` });
        for (const d of toHash) {
          d.hash = await contentHash(all[d.id], (n) => {
            done += n;
            setBusy({ done, total: bytes, label: `Comparing ${toHash.length} files that share a size` });
          });
        }
      }
      for (const [k, d] of toLook.entries()) {
        setBusy({ done: k, total: toLook.length, label: `Looking at ${toLook.length} pictures` });
        Object.assign(d, await pictureOf(all[d.id]));
        // A picture the browser can't open gets width 0, so it isn't tried again.
        if (d.width == null) d.width = 0;
      }
    } catch {
      setError("Some files couldn’t be read. If they’re in a cloud folder, download them to your device first.");
    }
    setInfo([...list]);
    setBusy(null);
  }, []);

  const add = useCallback(
    async (dropped: File[]) => {
      setError("");
      const knownKeys = new Set(files.map(keyOf));
      const fresh = dropped.filter((f) => !knownKeys.has(keyOf(f)) && !(f.size === 0 && f.type === "" && !f.name.includes(".")));
      if (!fresh.length) return;
      const all = [...files, ...fresh];
      setFiles(all);
      await check(all, info, look);
    },
    [files, info, look, check],
  );
  useHandoff(add);

  const groups = useMemo(() => (busy ? [] : groupDuplicates(info, look)), [info, look, busy]);
  const keeper = useCallback((g: DupGroup) => g.files.find((f) => f.id === keep[groupKey(g)]) ?? keeperOf(g, rule), [keep, rule]);
  const extras = groups.flatMap((g) => {
    const k = keeper(g);
    return g.files.filter((f) => f !== k);
  });
  const extraIds = new Set(extras.map((f) => f.id));
  const freed = extras.reduce((a, f) => a + f.size, 0);
  const keptSize = info.reduce((a, f) => a + (extraIds.has(f.id) ? 0 : f.size), 0);
  const urlOf = (f: DupFile) => {
    if (!f.width) return "";
    if (!urls.current.has(f.id)) urls.current.set(f.id, URL.createObjectURL(files[f.id]));
    return urls.current.get(f.id)!;
  };

  const reset = () => {
    urls.current.forEach((u) => URL.revokeObjectURL(u));
    urls.current.clear();
    setFiles([]);
    setInfo([]);
    setKeep({});
    setError("");
  };

  const zip = async () => {
    setError("");
    setZipping(0);
    try {
      const kept = info.filter((f) => !extraIds.has(f.id));
      downloadBlob(await makeZip(kept.map((f) => ({ name: where(f), data: files[f.id] })), setZipping), "without duplicates.zip");
    } catch {
      setError("The ZIP couldn’t be made. Your device may be low on memory. Use the list to delete the extra copies instead.");
    } finally {
      setZipping(null);
    }
  };

  const picker = (
    <input
      ref={folder}
      type="file"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      webkitdirectory=""
      onChange={(e) => {
        const picked = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (picked.length) add(picked);
      }}
    />
  );

  if (!files.length)
    return (
      <div className="motion-enter flex flex-col gap-4">
        <Dropzone accept={[]} onFiles={add} title="Drop the files to check" noun={["files", "files"]} hint="Any kind of file, as many as you like. They stay on your device." />
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={() => folder.current?.click()}>
            <FolderOpen /> Choose a whole folder
          </Button>
          <span className="text-sm text-muted-foreground">Checks every file in it, and in the folders inside.</span>
          {picker}
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Files to check" className="motion-enter flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-semibold">
            {files.length.toLocaleString("en")} {files.length === 1 ? "file" : "files"} checked · {formatBytes(info.reduce((a, f) => a + f.size, 0))}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => folder.current?.click()} disabled={!!busy}>
              <FolderOpen /> Add a folder
            </Button>
            <Button variant="ghost" size="sm" onClick={reset} disabled={!!busy}>
              Start over
            </Button>
          </div>
          {picker}
        </div>
        <Dropzone compact accept={[]} onFiles={add} />
        <div className="flex flex-wrap items-end gap-5">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Find</span>
            <Segmented
              label="Find"
              className="w-auto [&>button]:whitespace-nowrap"
              value={look ? "look" : "exact"}
              options={[
                { value: "exact", label: "Exact copies" },
                { value: "look", label: "Also look-alike photos" },
              ]}
              onChange={(v) => {
                setLook(v === "look");
                if (v === "look") check(files, info, true);
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Keep</span>
            <Segmented<KeepRule>
              label="Keep"
              className="w-auto [&>button]:whitespace-nowrap"
              value={rule}
              options={[
                { value: "oldest", label: "Oldest" },
                { value: "newest", label: "Newest" },
                { value: "shortest", label: "Shortest name" },
              ]}
              onChange={(v) => {
                setRule(v);
                setKeep({});
              }}
            />
          </div>
        </div>
        {busy && (
          <div className="flex flex-col gap-1.5" aria-live="polite">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> {busy.label}… {busy.total ? Math.round((busy.done / busy.total) * 100) : 0}%
            </p>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-foreground transition-[width]" style={{ width: `${busy.total ? (busy.done / busy.total) * 100 : 0}%` }} />
            </div>
          </div>
        )}
      </section>

      {!busy && (
        <section aria-label="Duplicates" className="motion-enter flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          {groups.length ? (
            <>
              <div className="flex flex-wrap gap-6" aria-live="polite">
                {(
                  [
                    [groups.length.toLocaleString("en"), groups.length === 1 ? "group" : "groups"],
                    [extras.length.toLocaleString("en"), extras.length === 1 ? "extra copy" : "extra copies"],
                    [formatBytes(freed), "you can free"],
                  ] as const
                ).map(([n, l]) => (
                  <div key={l} className="flex flex-col">
                    <span className="text-2xl font-semibold tabular-nums">{n}</span>
                    <span className="text-[13px] text-muted-foreground">{l}</span>
                  </div>
                ))}
              </div>
              {groups.slice(0, SHOW_GROUPS).map((g) => {
                const k = keeper(g);
                return (
                  <div key={groupKey(g)} className="flex flex-col gap-3 rounded-xl border border-border p-3">
                    <h3 className="flex flex-wrap items-baseline gap-2 text-sm font-semibold">
                      {g.kind === "exact" ? "Exact copies" : "Look alike"}
                      <span className="text-[13px] font-normal text-muted-foreground">
                        {g.files.length} files{g.kind === "exact" ? ` · ${formatBytes(g.files[0].size)} each` : " · the biggest picture is kept unless you choose"}
                      </span>
                    </h3>
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5">
                      {g.files.map((f) => {
                        const url = urlOf(f);
                        const kept = f === k;
                        return (
                          <li key={f.id} className={cn("flex flex-col overflow-hidden rounded-xl border bg-surface", kept ? "border-foreground" : "border-border opacity-70")}>
                            {url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={url} alt="" loading="lazy" className="aspect-[4/3] w-full bg-muted object-cover" />
                            ) : (
                              <span aria-hidden="true" className="grid aspect-[4/3] place-items-center bg-muted text-xs font-bold uppercase text-muted-foreground">
                                {f.name.includes(".") ? f.name.split(".").pop()!.slice(0, 5) : <FileText className="size-5" />}
                              </span>
                            )}
                            <div className="flex flex-col gap-0.5 px-2.5 py-2 text-xs">
                              <span className="font-semibold wrap-anywhere">{f.name}</span>
                              {f.path && <span className="text-muted-foreground wrap-anywhere">{f.path}</span>}
                              <span className="text-muted-foreground">
                                {formatBytes(f.size)}
                                {f.width ? ` · ${f.width} × ${f.height}` : ""} · {f.changed.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                              </span>
                            </div>
                            <button
                              type="button"
                              aria-pressed={kept}
                              onClick={() => setKeep((x) => ({ ...x, [groupKey(g)]: f.id }))}
                              className={cn("mx-2.5 mb-2.5 h-8 rounded-lg border text-[13px] font-medium", kept ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:bg-accent")}
                            >
                              {kept ? "Keeping this one" : "Keep this one"}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
              {groups.length > SHOW_GROUPS && <p className="text-xs text-muted-foreground">Showing the first {SHOW_GROUPS} groups, biggest first. The list and the ZIP include them all.</p>}
              {error && (
                <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button size="lg" onClick={zip} disabled={zipping !== null || keptSize > ZIP_MAX}>
                  {zipping !== null ? <LoaderCircle className="animate-spin" /> : <FileArchive />}
                  {zipping !== null ? `Zipping… ${Math.round(zipping)}%` : "Download without the extra copies"}
                </Button>
                <CopyOutline text={() => extras.map(where).join("\n")} label="Copy the list of extras" />
                <Button variant="outline" size="lg" onClick={() => downloadBlob(new Blob([extrasCsv(groups, keeper)], { type: "text/csv" }), "duplicates.csv")}>
                  <FileText /> Save the list as CSV
                </Button>
              </div>
              {keptSize > ZIP_MAX && <Note tone="warn">The files you keep are larger than 1 GB, too much for a ZIP in a browser tab. Use the list to delete the extra copies yourself.</Note>}
              <p className="text-xs text-muted-foreground">Your browser can’t delete files on your computer. Delete the extra copies yourself using the list, or keep the ZIP and delete the old folder.</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{info.length < 2 ? "Add at least two files." : `No duplicates. All ${info.length.toLocaleString("en")} files are different${look ? ", and no photos look alike" : ""}.`}</p>
          )}
        </section>
      )}
    </div>
  );
}
