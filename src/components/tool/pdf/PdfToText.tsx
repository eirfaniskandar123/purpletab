"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob } from "@/lib/image/process";
import { baseName } from "@/lib/pdf/open";
import { openForRender, renderError } from "@/lib/pdf/render";
import { assemble, countText, type PageText, readPage, type TextOptions } from "@/lib/pdf/text";
import { setHandoff } from "@/lib/store/handoff";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { CopyMain, Note, Toggle } from "../creator/parts";
import { Dropzone } from "../Dropzone";
import { LocalNote, Notes, PdfThumb, Progress, usePdfFile } from "./parts";

const MAX_THUMBS = 300;

export function PdfToText() {
  const accept = getTool("pdf-to-text")!.accept!;
  const router = useRouter();
  const { file, pages, skipped, add, reset: clear } = usePdfFile();
  const [read, setRead] = useState<PageText[] | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [left, setLeft] = useState<Set<number>>(new Set());
  const [mode, setMode] = useState<TextOptions["mode"]>("flow");
  const [joinHyphens, setJoinHyphens] = useState(true);
  const [dropEdges, setDropEdges] = useState(true);
  const [markPages, setMarkPages] = useState(false);

  useEffect(() => {
    if (!file) return;
    let live = true;
    setRead(null);
    setProgress(0);
    setError("");
    setLeft(new Set());
    (async () => {
      try {
        const doc = await openForRender(file);
        const out: PageText[] = [];
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          out.push(await readPage(page));
          page.cleanup();
          if (!live) return;
          setProgress(n);
        }
        if (live) setRead(out);
      } catch (e) {
        if (live) setError(`Couldn't read the text: ${renderError(e)}.`);
      }
    })();
    return () => {
      live = false;
    };
  }, [file]);

  const keep = useMemo(() => Array.from({ length: pages }, (_, i) => i + 1).filter((n) => !left.has(n)), [pages, left]);
  const text = useMemo(() => (read ? assemble(read, keep, { mode, joinHyphens, dropEdges, markPages }) : ""), [read, keep, mode, joinHyphens, dropEdges, markPages]);
  const { words, chars } = countText(text);
  const empty = read ? read.map((p, i) => (p.lines.length ? 0 : i + 1)).filter(Boolean) : [];

  const reset = () => {
    clear();
    setRead(null);
    setError("");
  };

  const toggle = (n: number) =>
    setLeft((s) => {
      const t = new Set(s);
      if (t.has(n)) t.delete(n);
      else t.add(n);
      return t;
    });

  return (
    <div className="flex flex-col gap-4">
      <Notes skipped={skipped} error={error} />
      {!file ? (
        <Dropzone accept={accept} onFiles={add} multiple={false} title="Drop a PDF to get its text" noun={["a PDF", "PDFs"]} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Text" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold" title={file.name}>
                  {file.name}
                </p>
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {read ? (
                    <>
                      <b className="text-foreground">{words.toLocaleString()}</b> words · {chars.toLocaleString()} characters · {keep.length} of {pages} {pages === 1 ? "page" : "pages"}
                    </>
                  ) : (
                    `${pages} ${pages === 1 ? "page" : "pages"}`
                  )}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={reset}>
                Other PDF
              </Button>
            </div>
            {!read && !error && <Progress label="Reading the text…" done={progress} total={pages} />}
            {read && (
              <>
                <textarea
                  aria-label="Text from the PDF"
                  readOnly
                  value={text}
                  placeholder={keep.length ? "No text found on these pages." : "Every page is left out."}
                  spellCheck={false}
                  className={cn(
                    "min-h-[420px] w-full resize-y rounded-xl border border-border bg-surface p-3.5 text-[14px] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    mode === "layout" && "whitespace-pre font-mono text-[12.5px]",
                  )}
                />
                <div className="flex flex-wrap gap-2">
                  <CopyMain text={text} label="Copy text" />
                  <Button size="lg" variant="outline" disabled={!text} onClick={() => downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), `${baseName(file.name)}.txt`)}>
                    <Download aria-hidden="true" /> Download .txt
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    disabled={!text}
                    onClick={() => {
                      setHandoff([new File([text], `${baseName(file.name)}.txt`, { type: "text/plain" })]);
                      router.push("/word-counter");
                    }}
                  >
                    Open in Word counter
                  </Button>
                </div>
              </>
            )}
          </section>

          <aside aria-label="Text settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <Section title="Text">
              <Segmented
                label="Text"
                value={mode}
                options={[
                  { value: "flow", label: "Flowing text" },
                  { value: "layout", label: "Keep the layout" },
                ]}
                onChange={setMode}
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                {mode === "flow" ? "Lines are joined into paragraphs, for pasting into an email or a document." : "Spaces keep columns and tables lined up, as on the page."}
              </p>
            </Section>
            <Section title="Tidy up">
              <div className="flex flex-col gap-3">
                <Toggle id="ptt-hyphen" label="Join words split at the end of a line" hint="“invest- ment” becomes “investment”." checked={joinHyphens} onChange={setJoinHyphens} />
                <Toggle id="ptt-edges" label="Leave out page headers and numbers" hint="Lines that repeat at the top or bottom of most pages." checked={dropEdges} onChange={setDropEdges} />
                <Toggle id="ptt-mark" label="Mark where each page starts" checked={markPages} onChange={setMarkPages} />
              </div>
            </Section>
            <Section title="Pages" hint="Tap a page to leave it out.">
              <ol className="grid max-h-[360px] grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2 overflow-y-auto pr-1">
                {Array.from({ length: Math.min(pages, MAX_THUMBS) }, (_, i) => i + 1).map((n) => {
                  const out = left.has(n);
                  return (
                    <li key={n}>
                      <button
                        type="button"
                        aria-pressed={!out}
                        aria-label={`Page ${n}${out ? ", left out" : ""}`}
                        onClick={() => toggle(n)}
                        className={cn("relative block w-full overflow-hidden rounded-lg border-2 bg-background transition-opacity", out ? "border-border opacity-40" : "border-foreground")}
                      >
                        <PdfThumb file={file} page={n} className="p-1" />
                        <span className="absolute bottom-1 right-1 rounded bg-foreground px-1 font-mono text-[10px] text-background">{n}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {pages > MAX_THUMBS && <p className="text-xs text-muted-foreground">Showing the first {MAX_THUMBS} pages. All pages are in the text.</p>}
            </Section>
            {empty.length > 0 && (
              <div className="border-t border-border px-5 py-4">
                <Note tone="warn">
                  {empty.length === pages
                    ? "This PDF has no text you can copy: it looks like scanned pictures. "
                    : `${empty.length === 1 ? "Page" : "Pages"} ${empty.join(", ")} ${empty.length === 1 ? "has" : "have"} no text: ${empty.length === 1 ? "it looks" : "they look"} like scanned pictures. `}
                  <Link href="/text-from-picture" className="font-medium text-foreground underline underline-offset-4">
                    Text from a picture
                  </Link>{" "}
                  can read {empty.length === 1 ? "it" : "them"}.
                </Note>
              </div>
            )}
            <div className="border-t border-border p-5">
              <LocalNote />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
