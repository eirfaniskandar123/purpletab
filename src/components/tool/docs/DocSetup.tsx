"use client";

/** Page setup: paper, letters, cover, contents and numbers, in a small panel under its button. */
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Toggle } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import type { DocSettings } from "@/lib/docs/model";

export function DocSetup({ settings: S, onChange }: { settings: DocSettings; onChange: (s: DocSettings) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [open]);
  const set = (p: Partial<DocSettings>) => onChange({ ...S, ...p });
  return (
    <div ref={box} className="relative">
      <Button ref={button} variant="outline" className="w-10 px-0" aria-label="Page setup" title="Page setup" aria-expanded={open} aria-controls="doc-setup" onClick={() => setOpen((o) => !o)}>
        <SlidersHorizontal aria-hidden="true" />
      </Button>
      {open && (
        <div
          id="doc-setup"
          role="group"
          aria-label="Page setup"
          className="z-40 flex flex-col gap-4 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45),0_2px_8px_rgb(0_0_0/0.15)] motion-safe:animate-[pop-in_.12s_ease-out] max-sm:fixed max-sm:inset-x-4 max-sm:bottom-4 max-sm:z-[66] max-sm:max-h-[80dvh] max-sm:overflow-y-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-[310px]"
        >
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium">Paper</span>
            <Segmented
              label="Paper"
              value={S.paper}
              options={[
                { value: "a4", label: "A4" },
                { value: "letter", label: "US Letter" },
              ]}
              onChange={(paper) => set({ paper })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium">Letters</span>
            <Segmented
              label="Letters"
              value={S.font}
              options={[
                { value: "sans", label: "Sans" },
                { value: "serif", label: "Serif" },
              ]}
              onChange={(font) => set({ font })}
            />
          </div>
          <Toggle id="doc-cover" label="Cover page" hint="The document's name and today's date." checked={S.cover} onChange={(cover) => set({ cover })} />
          <Toggle id="doc-contents" label="Contents page" hint="Every page and heading, with page numbers you can click." checked={S.contents} onChange={(contents) => set({ contents })} />
          <Toggle id="doc-numbers" label="Number the headings" hint="1, 1.1, 1.2 and so on." checked={S.numbers} onChange={(numbers) => set({ numbers })} />
          <Toggle id="doc-pagenums" label="Page numbers" hint="At the foot of each sheet, with the document's name." checked={S.pageNums} onChange={(pageNums) => set({ pageNums })} />
        </div>
      )}
    </div>
  );
}
