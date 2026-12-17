"use client";

import { ArrowLeft, Download, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Dropzone } from "@/components/tool/Dropzone";
import { CopyOutline } from "@/components/tool/file/parts";
import { Button } from "@/components/ui/button";
import { checkName, fixedName, kindOf, SNIFF_BYTES, type Sniffed, sniff, withArticle } from "@/lib/file/sniff";
import { downloadBlob } from "@/lib/image/process";
import { setHandoff } from "@/lib/store/handoff";
import { useHandoff } from "@/lib/store/use-handoff";
import { getTool, type ToolDef } from "@/tools/registry";
import { cn, formatBytes } from "@/lib/utils";

const ROW = 8;
const hex = (n: number) => n.toString(16).padStart(2, "0");

export function FileType() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [head, setHead] = useState<Uint8Array | null>(null);
  const [error, setError] = useState("");

  const open = useCallback(async ([f]: File[]) => {
    setError("");
    try {
      const b = new Uint8Array(await f.slice(0, SNIFF_BYTES).arrayBuffer());
      setFile(f);
      setHead(b);
    } catch {
      setError(`${f.name} couldn’t be read. If it’s in a cloud folder, download it to your device first.`);
    }
  }, []);
  useHandoff(open);

  if (!file || !head)
    return (
      <div className="motion-enter flex flex-col gap-4">
        <Dropzone accept={[]} onFiles={open} multiple={false} title="Drop any file" noun={["a file", "files"]} hint="Any kind and any size. Only the first few kilobytes are read, and nothing is uploaded." />
        {error && (
          <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    );

  const found: Sniffed = sniff(head);
  const kind = kindOf(found.kind);
  const { check, ext, fakeExt } = checkName(file.name, kind);
  const tools = (kind?.tools ?? []).map(getTool).filter((t): t is ToolDef => !!t && t.status === "live");
  const canFix = !!kind && !kind.danger && (check === "wrong" || check === "none") && !!kind.ext.find(Boolean);
  const facts: [string, string][] = [
    ["File name", file.name],
    ["Size", formatBytes(file.size)],
    ...(kind ? ([["Type", `${kind.name} · ${kind.mime}`]] as [string, string][]) : []),
    ...(found.width && found.height ? ([["Picture size", `${found.width.toLocaleString("en")} × ${found.height.toLocaleString("en")} pixels`]] as [string, string][]) : []),
    ...(found.pdfVersion ? ([["PDF version", found.pdfVersion]] as [string, string][]) : []),
    ...(found.encoding ? ([["Text", found.encoding]] as [string, string][]) : []),
    ...(found.lineEnds && found.lineEnds !== "none" ? ([["Line endings", found.lineEnds === "crlf" ? "Windows (CRLF)" : "Mac and Linux (LF)"]] as [string, string][]) : []),
    ...(found.note ? ([["Inside", found.note]] as [string, string][]) : []),
  ];
  const warning =
    check === "disguised"
      ? `Careful: the name ends in .${fakeExt === ext ? ext : `${fakeExt}.${ext}`} to look like a document, but this is a program. Don’t open it unless you trust whoever sent it.`
      : kind?.danger
        ? "This is a program, not a document. Only open it if you trust where it came from."
        : check === "wrong"
          ? `The name says .${ext}, but inside it’s ${withArticle(kind!.name)}. Apps that go by the name may refuse to open it. Save a copy with the right name below.`
          : "";
  const shown = head.subarray(0, 64);

  return (
    <div className="flex flex-wrap items-start gap-6">
      <section aria-label="What it is" className="motion-enter flex min-w-0 flex-[999_1_520px] flex-col gap-5 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start gap-4">
          <span aria-hidden="true" className="hidden h-16 w-13 shrink-0 place-items-center sm:grid rounded-lg border border-border bg-muted text-xs font-bold uppercase">
            {kind ? (kind.ext.find(Boolean) ?? "bin").slice(0, 4) : "?"}
          </span>
          <div className="flex min-w-[16rem] flex-1 flex-col gap-1.5">
            <h2 className="text-2xl font-semibold leading-tight tracking-tight" aria-live="polite">
              {kind ? `This is ${withArticle(kind.name)}` : "We couldn’t tell what this is"}
            </h2>
            <p className="text-muted-foreground">{kind ? kind.line : "It isn’t text, and its first bytes don’t match any kind of file we know. The program that made it is the best place to open it."}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {check === "fits" && <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-[13px] whitespace-nowrap font-semibold text-success">The name fits</span>}
              {check === "wrong" && <span className="rounded-full bg-destructive/12 px-2.5 py-0.5 text-[13px] whitespace-nowrap font-semibold text-destructive">The name says .{ext}</span>}
              {check === "disguised" && <span className="rounded-full bg-destructive/12 px-2.5 py-0.5 text-[13px] whitespace-nowrap font-semibold text-destructive">A program named like a document</span>}
              {check === "none" && <span className="rounded-full bg-muted px-2.5 py-0.5 text-[13px] whitespace-nowrap font-semibold text-muted-foreground">The name has no file type</span>}
              {kind && kind.ext.find(Boolean) && <span className="rounded-full bg-muted px-2.5 py-0.5 text-[13px] whitespace-nowrap font-semibold text-muted-foreground">Usually .{kind.ext.find(Boolean)}</span>}
            </div>
          </div>
          <Button variant="ghost" size="sm" className="shrink-0 max-sm:order-first max-sm:-ml-2" onClick={() => setFile(null)}>
            <ArrowLeft /> Other file
          </Button>
        </div>
        {warning && (
          <p role="status" className={cn("flex items-start gap-2 rounded-xl px-4 py-3 text-sm", kind?.danger ? "bg-destructive/10 text-foreground" : "bg-amber-500/10 text-foreground")}>
            <ShieldAlert className={cn("mt-0.5 size-4 shrink-0", kind?.danger ? "text-destructive" : "text-amber-600 dark:text-amber-400")} aria-hidden="true" />
            {warning}
          </p>
        )}
        <dl className="flex flex-col">
          {facts.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[minmax(110px,auto)_1fr] gap-3 border-t border-border py-2 text-sm">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="min-w-0 break-words">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Open it with</h3>
          {tools.length ? (
            <div className="flex flex-wrap gap-2">
              {tools.map((t) => (
                <Button
                  key={t.slug}
                  variant="outline"
                  onClick={() => {
                    setHandoff([file]);
                    router.push(`/${t.slug}`);
                  }}
                >
                  <t.icon aria-hidden="true" />
                  {t.name}
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{kind ? "No LocalTab tool opens this kind of file yet." : "Try File hash to check it against a copy you trust."}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canFix && (
            <Button size="lg" onClick={() => downloadBlob(file, fixedName(file.name, kind!))}>
              <Download /> Save as {fixedName(file.name, kind!)}
            </Button>
          )}
          <CopyOutline text={[kind ? kind.name : "Unknown file", file.name, formatBytes(file.size), kind?.mime ?? ""].filter(Boolean).join(" · ")} label="Copy the details" />
        </div>
      </section>

      <aside aria-label="The first bytes" className="motion-enter flex min-w-0 flex-[1_1_370px] flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold">The first bytes</h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">Most kinds of file start with their own marker, like a label on a jar. The marker is highlighted.</p>
        <div className="overflow-x-auto rounded-xl border border-border bg-surface p-3">
          <table className="font-mono text-[12.5px] leading-relaxed" aria-label="The first 64 bytes, in hexadecimal">
            <tbody>
              {Array.from({ length: Math.ceil(shown.length / ROW) }, (_, r) => {
                const row = Array.from(shown.subarray(r * ROW, r * ROW + ROW));
                const on = (j: number) => r * ROW + j < found.marker;
                return (
                  <tr key={r}>
                    <td className="pr-3 text-muted-foreground">{hex(r * ROW).padStart(4, "0")}</td>
                    <td className="pr-3 whitespace-nowrap">
                      {row.map((b, j) => (
                        <span key={j} className={cn("mr-1.5", on(j) && "rounded-sm bg-amber-300/60 dark:bg-amber-500/40")}>
                          {hex(b)}
                        </span>
                      ))}
                    </td>
                    <td className="whitespace-pre text-muted-foreground">
                      {row.map((b, j) => (
                        <span key={j} className={cn(on(j) && "rounded-sm bg-amber-300/60 text-foreground dark:bg-amber-500/40")}>
                          {b >= 32 && b < 127 ? String.fromCharCode(b) : "."}
                        </span>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[13px] text-muted-foreground">
          {kind && found.marker ? `The highlighted ${found.marker} bytes mark ${withArticle(kind.name)}.` : kind ? "Text files have no marker, so the text itself was read." : "No marker we know is here."}
        </p>
      </aside>
    </div>
  );
}
