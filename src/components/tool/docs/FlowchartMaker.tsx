"use client";

import { Check, Copy, Download, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Card } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { SAMPLE_FLOW } from "@/lib/flow/flow";
import { downloadBlob } from "@/lib/image/process";
import { copyPicture, svgToPng } from "@/lib/image/svg-png";
import { cn } from "@/lib/utils";
import { FlowEditor, type FlowState } from "./FlowEditor";

const KEY = "localtab:flowchart";
const START: FlowState = { src: SAMPLE_FLOW, look: "colour", font: "sans" };

export function FlowchartMaker() {
  const [st, setSt] = useState<FlowState>(START);
  const [msg, setMsg] = useState<{ fail?: boolean; text: string } | null>(null);

  // The last chart comes back when you return.
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (v && typeof v.src === "string") setSt({ src: v.src.slice(0, 100_000), look: v.look === "plain" ? "plain" : "colour", font: v.font === "serif" ? "serif" : "sans" });
    } catch {
      /* a fresh start */
    }
  }, []);
  const change = (v: FlowState) => {
    setSt(v);
    setMsg(null);
    try {
      localStorage.setItem(KEY, JSON.stringify(v));
    } catch {
      /* storage full or blocked: the chart still works */
    }
  };

  return (
    <Card label="Flowchart maker">
      <FlowEditor
        wide
        value={st}
        onChange={change}
        figureTools={(d) => (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="lg"
                disabled={!d.svg}
                onClick={async () => {
                  try {
                    downloadBlob(await svgToPng(d.svg, d.w * 2, d.h * 2), "flowchart.png");
                    setMsg({ text: `Saved flowchart.png, ${d.w * 2} × ${d.h * 2} pixels: twice the size, so it stays sharp in documents.` });
                  } catch {
                    setMsg({ fail: true, text: "Your browser couldn't make the picture. Save the SVG instead." });
                  }
                }}
              >
                <Download aria-hidden="true" /> Download PNG
              </Button>
              <Button variant="outline" size="lg" disabled={!d.svg} onClick={() => (downloadBlob(new Blob([d.svg], { type: "image/svg+xml;charset=utf-8" }), "flowchart.svg"), setMsg({ text: "Saved flowchart.svg. It stays sharp at any size." }))}>
                <Download aria-hidden="true" /> Download SVG
              </Button>
              <Button
                variant="outline"
                size="lg"
                disabled={!d.svg}
                onClick={async () => {
                  const ok = await copyPicture(svgToPng(d.svg, d.w * 2, d.h * 2));
                  setMsg(ok ? { text: "Picture copied. Paste it into Word, Google Docs or your slides." } : { fail: true, text: "Your browser blocked copying pictures. Download the PNG instead." });
                }}
              >
                {msg?.text.startsWith("Picture") ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Copy picture
              </Button>
              <Button variant="ghost" size="lg" onClick={() => change(START)}>
                <RotateCcw aria-hidden="true" /> Start again
              </Button>
            </div>
            {msg && (
              <p role="status" className={cn("text-sm", msg.fail ? "text-destructive" : "text-muted-foreground")}>
                {msg.text}
              </p>
            )}
          </>
        )}
      />
    </Card>
  );
}
