"use client";

/**
 * The Pages view: the real PDF, drawn page by page. What you see here is what downloads.
 * It's made again a moment after each change, and the old pages stay up until the new ones are ready.
 */
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { docPdf, todayText } from "@/lib/docs/figures";
import type { Layout } from "@/lib/docs/layout";
import type { Doc } from "@/lib/docs/model";
import { openForRender, renderPage } from "@/lib/pdf/render";

export function DocPages({ doc, jump, onReady }: { doc: Doc; jump: { page: number; n: number } | null; onReady?: (bytes: Uint8Array, layout: Layout) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ busy: boolean; sheets: number; fail?: boolean }>({ busy: true, sheets: 0 });
  const [layout, setLayout] = useState<Layout | null>(null);
  const keep = useRef(onReady);
  keep.current = onReady;

  useEffect(() => {
    let gone = false;
    setState((s) => ({ ...s, busy: true }));
    const t = setTimeout(async () => {
      try {
        const { bytes, layout: l } = await docPdf(doc, todayText());
        if (gone) return;
        keep.current?.(bytes, l);
        const pdf = await openForRender(new File([bytes as BlobPart], "doc.pdf", { type: "application/pdf" }));
        const host = box.current;
        if (!host || gone) return;
        const width = Math.min(host.clientWidth, 820);
        const canvases: HTMLCanvasElement[] = [];
        for (let n = 1; n <= pdf.numPages; n++) {
          const c = await renderPage(pdf, n, (width / l.w) * Math.min(2, window.devicePixelRatio || 1));
          if (gone) return;
          c.style.width = "100%";
          c.style.height = "auto";
          c.className = "block rounded-sm bg-white shadow-[0_1px_3px_rgb(0_0_0/0.12),0_8px_24px_-12px_rgb(0_0_0/0.25)]";
          c.setAttribute("role", "img");
          c.setAttribute("aria-label", `Page ${n} of ${pdf.numPages}`);
          canvases.push(c);
        }
        void pdf.loadingTask.destroy();
        host.replaceChildren(
          ...canvases.map((c, i) => {
            const w = document.createElement("div");
            w.dataset.sheet = String(i);
            if (l.sheets[i].page !== undefined) w.dataset.page = String(l.sheets[i].page);
            w.style.maxWidth = `${width}px`;
            w.className = "mx-auto w-full scroll-mt-4";
            w.appendChild(c);
            return w;
          }),
        );
        setLayout(l);
        setState({ busy: false, sheets: canvases.length });
      } catch {
        if (!gone) setState({ busy: false, sheets: 0, fail: true });
      }
    }, 450);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [doc]);

  useEffect(() => {
    if (!jump || !layout) return;
    box.current?.querySelector(`[data-page="${jump.page}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [jump, layout]);

  const paper = doc.settings.paper === "a4" ? "A4" : "US Letter";
  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="flex min-h-5 items-center gap-2 text-[13px] text-muted-foreground">
        {state.busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
        {state.fail
          ? "The pages couldn't be drawn. Try again, or download the PDF."
          : state.busy && !state.sheets
            ? "Laying out the pages…"
            : `${state.sheets} ${state.sheets === 1 ? "sheet" : "sheets"} of ${paper}${doc.settings.contents ? ", with a contents page" : ""}. This is the PDF you'll download.`}
      </p>
      <div ref={box} className="flex flex-col gap-5" />
    </div>
  );
}
