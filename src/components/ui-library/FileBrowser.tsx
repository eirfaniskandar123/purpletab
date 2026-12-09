"use client";

import { Download, FileCode, Loader2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { downloadBlob } from "@/lib/image/process";
import type { UiComponent } from "@/lib/ui-theme/components";
import { FILE_SECTIONS, componentFiles } from "@/lib/ui-theme/component-files";
import { cn } from "@/lib/utils";
import { tab } from "./Choice";
import { CopyButton, highlight } from "./Code";
import { LazyFrame } from "./LazyFrame";
import type { Library } from "./useLibrary";

/**
 * Every file a component needs, in one place: a list on the left (grouped: this component, its
 * parts, shared files, icons, the example controller) and the chosen file on the right, with
 * "Download all" for the Blade files as a zip, laid out as they go in a Laravel app. A file that
 * draws something has a Preview and Code switch.
 */
export function FileBrowser({ c, lib }: { c: UiComponent; lib: Library }) {
  const files = useMemo(() => componentFiles(c), [c]);
  const [pick, setPick] = useState(files[0].path);
  const [zipping, setZipping] = useState(false);
  const [view, setView] = useState<"preview" | "code">("preview");
  const zipped = files.filter((f) => f.inZip);
  const icons = files.find((f) => f.section === "Icons")?.icons?.length ?? 0;
  const blade = zipped.length;
  const file = files.find((f) => f.path === pick) ?? files[0];
  const shown = file.preview ? view : "code";

  const downloadAll = async () => {
    setZipping(true);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      for (const f of zipped) zip.file(f.path, f.code);
      downloadBlob(await zip.generateAsync({ type: "blob" }), `${c.id}-files.zip`);
    } finally {
      setZipping(false);
    }
  };

  const panel = (
    <div className="flex min-w-0 flex-col">
      <div className="flex items-center gap-2.5 border-b border-border px-2.5 py-1.5">
        {file.preview && (
          <div role="group" aria-label={`${file.label}: show`} className="flex shrink-0 gap-0.5 rounded-lg border border-border bg-surface p-0.5">
            <button type="button" aria-pressed={shown === "preview"} onClick={() => setView("preview")} className={tab(shown === "preview")}>
              Preview
            </button>
            <button type="button" aria-pressed={shown === "code"} onClick={() => setView("code")} className={tab(shown === "code")}>
              Code
            </button>
          </div>
        )}
        <span className="min-w-0 flex-1 truncate py-1 font-mono text-xs text-muted-foreground">{file.path}</span>
        <CopyButton text={file.code} label={`Copy ${file.label}`} />
      </div>
      {file.section === "Shared" && (
        <p className="border-b border-border bg-accent/40 px-3.5 py-2 text-[13px] text-muted-foreground">
          Also used by {file.others} other {file.others === 1 ? "component" : "components"}. If you saved it before, replace it with this one.
        </p>
      )}
      {file.section === "Icons" && (
        <p className="border-b border-border bg-accent/40 px-3.5 py-2 text-[13px] text-muted-foreground">
          The icons this component draws. Paste these lines above &lt;/svg&gt; in your file, or{" "}
          <Link href={`/icons?add=${file.icons?.join(",")}`} className="text-accent-foreground underline underline-offset-2">
            tick them on the Icons page
          </Link>{" "}
          and download it. They aren&apos;t in the zip.
        </p>
      )}
      {file.section === "Example" && <p className="border-b border-border bg-accent/40 px-3.5 py-2 text-[13px] text-muted-foreground">An example to adapt, not a file to save as it is. It isn&apos;t in the zip.</p>}
      {shown === "preview" ? (
        <div className="max-h-[30rem] overflow-auto">
          <LazyFrame key={file.path} title={`File preview: ${file.label}`} html={file.preview!.html} theme={{ css: lib.css, mode: lib.mode, font: lib.font }} minHeight={file.preview!.minHeight ?? 96} />
        </div>
      ) : (
        <pre className="max-h-[30rem] flex-1 overflow-auto whitespace-pre-wrap wrap-anywhere bg-surface p-4 font-mono text-[12.5px] leading-relaxed text-zinc-300">
          <code dangerouslySetInnerHTML={{ __html: highlight(file.code) }} />
        </pre>
      )}
    </div>
  );

  // One file and nothing else: just the file, with no list beside it.
  if (files.length === 1) return <div className="overflow-hidden rounded-2xl border border-border bg-card">{panel}</div>;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3.5 py-2.5">
        <b className="font-semibold">
          {blade} {blade === 1 ? "file" : "files"}
          {icons > 0 && ` + ${icons} ${icons === 1 ? "icon" : "icons"}`}
        </b>
        <span className="text-sm text-muted-foreground">for &lt;{c.tag}&gt;</span>
        <button
          type="button"
          onClick={downloadAll}
          disabled={zipping}
          className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-[13px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-70"
        >
          {zipping ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Download className="size-3.5" aria-hidden="true" />}
          Download all (.zip)
        </button>
      </div>
      <div className="grid md:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label={`Files for ${c.name}`} className="max-h-56 overflow-y-auto border-b border-border bg-surface p-2 md:max-h-[34rem] md:border-b-0 md:border-r">
          {FILE_SECTIONS.map((s) => {
            const list = files.filter((f) => f.section === s);
            if (!list.length) return null;
            return (
              <div key={s} className="mb-1.5">
                <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{s}</p>
                {list.map((f) => (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => setPick(f.path)}
                    aria-current={f.path === file.path ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-mono text-[12.5px] transition-colors",
                      f.path === file.path ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <FileCode className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 truncate">{f.label}</span>
                    {f.others ? <span className="ml-auto shrink-0 rounded-full border border-border px-1.5 font-sans text-[10.5px] text-muted-foreground">+{f.others} more</span> : null}
                  </button>
                ))}
              </div>
            );
          })}
        </nav>
        {panel}
      </div>
    </div>
  );
}
