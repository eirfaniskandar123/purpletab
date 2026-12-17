"use client";

/** The panel on the right: settings for the picked block, or for the whole document. */
import { ImagePlus, Minus, Pencil, Plus } from "lucide-react";
import { useRef } from "react";
import { Toggle } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { parseFlow } from "@/lib/flow/flow";
import { BLOCK_NAMES, type Block, type DocSettings } from "@/lib/docs/model";
import { blockIcon } from "./DocWrite";

const Lab = ({ children }: { children: React.ReactNode }) => <span className="text-[13px] font-medium">{children}</span>;
const Hint = ({ children }: { children: React.ReactNode }) => <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>;

export function DocSide({
  block,
  settings,
  view,
  onSettings,
  onBlock,
  onRebuild,
  onDocSettings,
  openFigure,
  replacePicture,
}: {
  block: Block | null;
  settings: DocSettings;
  view: "write" | "pages";
  onSettings: (s: DocSettings) => void;
  /** A change the editor already shows (typing in the chart numbers). */
  onBlock: (b: Block) => void;
  /** A change the editor must draw again. */
  onRebuild: (b: Block) => void;
  onDocSettings: () => void;
  openFigure: (id: string) => void;
  replacePicture: (files: File[], id: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  if (block && block.t !== "p") {
    const b = block;
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold [&_svg]:size-4 [&_svg]:text-muted-foreground">
            {blockIcon(b.t)} {BLOCK_NAMES[b.t]}
          </h3>
          <button type="button" onClick={onDocSettings} className="text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Document settings
          </button>
        </div>
        {(b.t === "h2" || b.t === "h3") && (
          <>
            <Segmented
              label="Kind"
              value={b.t}
              options={[
                { value: "h2", label: "Heading" },
                { value: "h3", label: "Subheading" },
              ]}
              onChange={(t) => onRebuild({ ...b, t })}
            />
            <Hint>Headings show in the contents list{settings.numbers ? ", numbered" : ""}.</Hint>
          </>
        )}
        {b.t === "note" && (
          <Segmented
            label="Kind"
            value={b.kind}
            options={[
              { value: "note", label: "Note" },
              { value: "tip", label: "Tip" },
              { value: "warn", label: "Warning" },
            ]}
            onChange={(kind) => onRebuild({ ...b, kind })}
          />
        )}
        {(b.t === "ul" || b.t === "ol") && (
          <>
            <Segmented
              label="List"
              value={b.t}
              options={[
                { value: "ul", label: "Bullets" },
                { value: "ol", label: "Numbers" },
              ]}
              onChange={(t) => onRebuild({ ...b, t })}
            />
            <Hint>Press Enter on an empty item to end the list.</Hint>
          </>
        )}
        {b.t === "code" && <Hint>Kept exactly as typed, in a fixed-width font. Press Enter twice at the end to leave it.</Hint>}
        {b.t === "hr" && <Hint>A line across the page.</Hint>}
        {b.t === "table" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={() => onRebuild({ ...b, rows: [...b.rows, b.rows[0].map(() => [])] })}>
                <Plus aria-hidden="true" /> Row
              </Button>
              <Button variant="outline" size="sm" disabled={b.rows[0].length >= 30} onClick={() => onRebuild({ ...b, rows: b.rows.map((r) => [...r, []]) })}>
                <Plus aria-hidden="true" /> Column
              </Button>
              <Button variant="outline" size="sm" disabled={b.rows.length <= 1} onClick={() => onRebuild({ ...b, rows: b.rows.slice(0, -1) })}>
                <Minus aria-hidden="true" /> Last row
              </Button>
              <Button variant="outline" size="sm" disabled={b.rows[0].length <= 1} onClick={() => onRebuild({ ...b, rows: b.rows.map((r) => r.slice(0, -1)) })}>
                <Minus aria-hidden="true" /> Last column
              </Button>
            </div>
            <Toggle id="doc-table-head" label="First row is a header" hint="It repeats at the top of each sheet in the PDF." checked={b.head} onChange={(head) => onRebuild({ ...b, head })} />
            <Hint>Paste cells from Excel or Google Sheets into a cell to fill the table from there.</Hint>
          </>
        )}
        {b.t === "shot" &&
          (b.pic && b.marks ? (
            <>
              <Hint>
                {b.marks.W.toLocaleString("en")} × {b.marks.H.toLocaleString("en")} pixels, kept at full size in the downloads.
              </Hint>
              <Button variant="outline" onClick={() => openFigure(b.id)}>
                <Pencil aria-hidden="true" /> Edit marks and notes
              </Button>
              <Toggle id="doc-shot-notes" label="Show the notes under the picture" hint="Your numbered notes, as text you can copy." checked={b.showNotes} onChange={(showNotes) => onRebuild({ ...b, showNotes })} />
              <Button variant="ghost" onClick={() => file.current?.click()}>
                <ImagePlus aria-hidden="true" /> Use another screenshot
              </Button>
              <input ref={file} type="file" accept="image/*,.heic,.heif" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (replacePicture(Array.from(e.target.files ?? []), b.id), (e.target.value = ""))} />
            </>
          ) : (
            <Hint>Paste a screenshot with Ctrl+V, drop one on the box, or choose a file. It’s kept at full size.</Hint>
          ))}
        {b.t === "flow" && (
          <>
            <Hint>{parseFlow(b.flow.src).nodes.size} boxes. Drawn from text, so it stays sharp in the PDF.</Hint>
            <Button variant="outline" onClick={() => openFigure(b.id)}>
              <Pencil aria-hidden="true" /> Edit flowchart
            </Button>
          </>
        )}
        {b.t === "chart" && (
          <>
            <Segmented
              label="Chart"
              value={b.kind}
              options={[
                { value: "bar", label: "Bar" },
                { value: "line", label: "Line" },
              ]}
              onChange={(kind) => onRebuild({ ...b, kind })}
            />
            <label className="flex flex-col gap-1.5" htmlFor="doc-chart-csv">
              <Lab>Numbers</Lab>
              <Textarea
                id="doc-chart-csv"
                rows={7}
                spellCheck={false}
                value={b.csv}
                onChange={(e) => onBlock({ ...b, csv: e.target.value })}
                className="font-mono text-[13px] [font-variant-ligatures:none]"
              />
            </label>
            <Hint>Names across the first row, then a row for each group. Paste from Excel or Google Sheets. For error bars and journal sizes, use Charts from CSV.</Hint>
          </>
        )}
      </div>
    );
  }

  const S = settings;
  const set = (p: Partial<DocSettings>) => onSettings({ ...S, ...p });
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-[15px] font-semibold">Document</h3>
      <div className="flex flex-col gap-1.5">
        <Lab>Paper</Lab>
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
        <Lab>Letters</Lab>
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
      <Hint>{view === "write" ? "Press / on an empty line for headings, lists, screenshots, flowcharts and more. Paste a screenshot anywhere." : "This is the PDF, laid out. Click a page or heading on the left to jump to it."}</Hint>
    </div>
  );
}
