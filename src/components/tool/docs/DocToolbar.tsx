"use client";

/**
 * The two rows over the page. The first adds things; the second changes with what you're on, so a
 * screenshot brings its drawing tools and a chart its rows and columns. Both scroll sideways on a phone.
 */
import {
  ArrowDown,
  ArrowRight,
  ChartColumn,
  ChartLine,
  CodeXml,
  Diamond,
  Ellipsis,
  EyeOff,
  Grid3x3,
  Hash,
  Highlighter,
  MousePointer2,
  MoveUpRight,
  Plus,
  RectangleHorizontal,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { ActionMenu, type MenuEntry } from "@/components/ui/action-menu";
import { COLOUR_NAMES, COLOURS, type Mark, removeMark, type Tool, type Width } from "@/lib/annot/annot";
import { changeGrid, csvOf, type GridAct, gridOf, PICKED_NOTHING } from "@/lib/docs/editing";
import { type Block, type BlockType, isText, type NoteKind } from "@/lib/docs/model";
import { caretOffset } from "@/lib/docs/rich";
import { insertBox, parseFlow, setDir, type Shape } from "@/lib/flow/flow";
import { cn } from "@/lib/utils";
import { addBlock, blockIcon, type WriteApi } from "./DocWrite";
import { PillIcon } from "./FlowInline";

const TOOLS: [Tool, string, ReactNode, string][] = [
  ["select", "Select", <MousePointer2 key="s" />, "V"],
  ["arrow", "Arrow", <MoveUpRight key="a" />, "A"],
  ["box", "Box", <Square key="b" />, "B"],
  ["num", "Number", <Hash key="n" />, "N"],
  ["text", "Text", <Type key="t" />, "T"],
  ["hl", "Highlight", <Highlighter key="h" />, "H"],
  ["hide", "Hide", <EyeOff key="d" />, "D"],
  ["blur", "Blur", <Grid3x3 key="u" />, "U"],
];
const WIDTHS: [Width, string, number][] = [
  ["thin", "Thin", 2],
  ["mid", "Medium", 4],
  ["thick", "Thick", 7],
];
const Line = ({ h }: { h: number }) => <span className="block w-4 rounded-full bg-current" style={{ height: h }} />;
const Dot = ({ c }: { c: string }) => <span className="block size-[18px] rounded-full border border-black/20" style={{ background: c }} />;

function Btn({ on, label, icon, children, className, ...rest }: { on?: boolean; label?: string; icon?: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      // The caret stays where it is in the text.
      onMouseDown={(e) => e.preventDefault()}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[13.5px] font-medium transition-colors disabled:opacity-40 [&_svg]:size-[17px]",
        on ? "bg-foreground text-background" : "hover:bg-muted disabled:hover:bg-transparent",
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
const Sep = () => <i className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden="true" />;
const Row = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <div role="group" aria-label={label} className={cn("flex h-12 items-center gap-0.5 overflow-x-auto px-2.5 [scrollbar-width:none]", className)}>
    {children}
  </div>
);

export function DocToolbar({ api, undo, redo }: { api: WriteApi; undo: (() => void) | null; redo: (() => void) | null }) {
  const [menu, setMenu] = useState<{ kind: "more" | "colour" | "width"; anchor: Element } | null>(null);
  const b = api.doc.pages[api.pi].blocks.find((x) => x.id === api.cur) ?? null;
  const { fig, setFig } = api;
  const add = (t: BlockType) => addBlock(api, t);
  const mark = b?.t === "shot" && b.marks ? b.marks.shapes[fig.mark] : undefined;

  /** Changes the picked mark, if there is one. */
  const setMark = (fn: (s: Mark) => Mark) => {
    if (b?.t !== "shot" || !b.marks || !mark) return;
    api.seal();
    api.setFigure({ ...b, marks: { ...b.marks, shapes: b.marks.shapes.map((s, i) => (i === fig.mark ? fn(s) : s)) } });
    api.seal();
  };
  const entries: MenuEntry[] =
    menu?.kind === "colour"
      ? COLOURS.map((c) => ({ value: c, label: COLOUR_NAMES[c], icon: <Dot c={c} />, current: c === fig.colour }))
      : menu?.kind === "width"
        ? WIDTHS.map(([v, label, h]) => ({ value: v, label, icon: <Line h={h} />, current: v === fig.width }))
        : [
            { value: "p", label: "Text", icon: blockIcon("p") },
            { value: "h3", label: "Subheading", icon: blockIcon("h3") },
            { value: "ol", label: "Numbered list", icon: blockIcon("ol") },
            { value: "code", label: "Code", icon: blockIcon("code") },
            { value: "hr", label: "Divider", icon: blockIcon("hr") },
          ];

  return (
    <div className="sticky top-0 z-20 border-b border-border bg-card">
      <div className="flex items-center border-b border-border">
        <Row label="Add" className="min-w-0 flex-1">
          <span className="px-1.5 text-[13px] text-muted-foreground" aria-hidden="true">
            Add
          </span>
          {(
            [
              ["shot", "Screenshot"],
              ["flow", "Flowchart"],
              ["chart", "Chart"],
              ["table", "Table"],
              null,
              ["h2", "Heading"],
              ["ul", "List"],
              ["note", "Note"],
            ] as ([BlockType, string] | null)[]
          ).map((x, i) =>
            x ? (
              <Btn key={x[0]} icon={blockIcon(x[0])} onClick={() => add(x[0])}>
                {x[1]}
              </Btn>
            ) : (
              <Sep key={i} />
            ),
          )}
          <Btn label="More to add" icon={<Ellipsis />} aria-haspopup="menu" aria-expanded={menu?.kind === "more"} onClick={(e) => setMenu({ kind: "more", anchor: e.currentTarget })} />
        </Row>
        <div className="flex shrink-0 items-center gap-0.5 pr-2.5">
          <Btn label="Undo (Ctrl+Z)" icon={<Undo2 />} disabled={!undo} onClick={() => undo?.()} />
          <Btn label="Redo (Ctrl+Y)" icon={<Redo2 />} disabled={!redo} onClick={() => redo?.()} />
        </div>
      </div>
      <Row label="Change" className="bg-muted/30">
        {b && (b.t !== "shot" || b.pic) ? (
          <Change b={b} api={api} openMenu={(kind, anchor) => setMenu({ kind, anchor })} menu={menu?.kind} hasMark={!!mark} />
        ) : b ? (
          <p className="whitespace-nowrap px-1.5 text-[13px] text-muted-foreground">Paste your screenshot with Ctrl+V, drop it on the box, or choose a file.</p>
        ) : (
          <p className="whitespace-nowrap px-1.5 text-[13px] text-muted-foreground">Click anything in the page to change it. Paste a screenshot anywhere with Ctrl+V.</p>
        )}
      </Row>
      {menu && (
        <ActionMenu
          label={menu.kind === "more" ? "More to add" : menu.kind === "colour" ? "Colour" : "Line"}
          anchor={menu.anchor}
          entries={entries}
          width={menu.kind === "more" ? 210 : 170}
          onClose={() => setMenu(null)}
          onPick={(v) => {
            if (menu.kind === "more") return add(v as BlockType);
            if (menu.kind === "colour") {
              setFig({ colour: v });
              return setMark((s) => ("c" in s && s.t !== "hide" ? { ...s, c: v } : s));
            }
            setFig({ width: v as Width });
            setMark((s) => ("s" in s ? { ...s, s: v as Width } : s));
          }}
        />
      )}
    </div>
  );
}

/** The cell the caret is in, for a table or a chart's numbers. */
function cellIn(id: string): [number, number] | null {
  const el = document.activeElement as HTMLElement | null;
  const at = (el?.dataset.edit ?? el?.dataset.cell ?? "").split(":");
  return at.length === 3 && at[0] === id ? [Number(at[1]), Number(at[2])] : null;
}

function Change({ b, api, openMenu, menu, hasMark }: { b: Block; api: WriteApi; openMenu: (k: "colour" | "width", a: Element) => void; menu?: string; hasMark: boolean }) {
  const { fig, setFig } = api;
  /** Turns the block into another kind, keeping the caret. */
  const turn = (nb: Block) => {
    const el = document.querySelector<HTMLElement>(`[data-edit="${b.id}"]`);
    api.restructure((bl) => bl.map((x) => (x.id === b.id ? nb : x)), isText(nb) ? { id: b.id, at: (el && el.contains(document.activeElement) ? caretOffset(el) : null) ?? "end" } : { id: b.id, at: "end" });
  };
  const rows = (act: GridAct) => {
    const at = cellIn(b.id);
    if (b.t === "chart") {
      api.seal();
      return api.setFigure({ ...b, csv: csvOf(changeGrid(gridOf(b.csv), act, at, () => "", { rows: 2, cols: 2 })) });
    }
    if (b.t !== "table") return;
    const next = changeGrid(b.rows, act, at, () => []);
    if (next === b.rows) return;
    // The caret goes to the new row or column, or stays near where it was.
    const r = Math.min(next.length - 1, act === "row" ? (at ? at[0] + 1 : next.length - 1) : (at?.[0] ?? 0));
    const c = Math.min(next[0].length - 1, act === "col" ? (at ? at[1] + 1 : next[0].length - 1) : act === "row" ? 0 : (at?.[1] ?? 0));
    api.restructure((bl) => bl.map((x) => (x.id === b.id ? { ...b, rows: next } : x)), { id: `${b.id}:${r}:${c}`, at: "end" });
  };
  const grid = (
    <>
      <Btn icon={<Plus />} onClick={() => rows("row")}>
        Row
      </Btn>
      <Btn icon={<Plus />} onClick={() => rows("col")}>
        Column
      </Btn>
      <Btn icon={<X />} onClick={() => rows("unrow")}>
        Remove row
      </Btn>
      <Btn icon={<X />} onClick={() => rows("uncol")}>
        Remove column
      </Btn>
    </>
  );
  const hint = (t: string) => <p className="whitespace-nowrap px-2 text-[13px] text-muted-foreground">{t}</p>;

  switch (b.t) {
    case "p":
    case "h2":
    case "h3":
      return (
        <>
          {(
            [
              ["p", "Text"],
              ["h2", "Heading"],
              ["h3", "Subheading"],
            ] as const
          ).map(([t, l]) => (
            <Btn key={t} on={b.t === t} icon={blockIcon(t)} onClick={() => b.t !== t && turn({ ...b, t })}>
              {l}
            </Btn>
          ))}
          <Sep />
          {hint("Select words to make them bold, italic or a link.")}
        </>
      );
    case "note":
      return (
        <>
          {(
            [
              ["note", "Note"],
              ["tip", "Tip"],
              ["warn", "Warning"],
            ] as [NoteKind, string][]
          ).map(([kind, l]) => (
            <Btn key={kind} on={b.kind === kind} onClick={() => b.kind !== kind && turn({ ...b, kind })}>
              {l}
            </Btn>
          ))}
        </>
      );
    case "ul":
    case "ol":
      return (
        <>
          <Btn on={b.t === "ul"} icon={blockIcon("ul")} onClick={() => b.t !== "ul" && turn({ ...b, t: "ul" })}>
            Bullets
          </Btn>
          <Btn on={b.t === "ol"} icon={blockIcon("ol")} onClick={() => b.t !== "ol" && turn({ ...b, t: "ol" })}>
            Numbers
          </Btn>
          <Sep />
          {hint("Press Enter on an empty item to end the list.")}
        </>
      );
    case "code":
      return hint("Kept exactly as typed. Press Enter twice at the end to leave it.");
    case "hr":
      return hint("A line across the page.");
    case "table":
      return (
        <>
          {grid}
          <Sep />
          <Btn on={b.head} onClick={() => turn({ ...b, head: !b.head })}>
            Header row
          </Btn>
          {hint("Paste cells from Excel to fill it.")}
        </>
      );
    case "chart":
      return (
        <>
          <Btn on={b.kind === "bar"} icon={<ChartColumn />} onClick={() => api.setFigure({ ...b, kind: "bar" })}>
            Bars
          </Btn>
          <Btn on={b.kind === "line"} icon={<ChartLine />} onClick={() => api.setFigure({ ...b, kind: "line" })}>
            Lines
          </Btn>
          <Sep />
          {grid}
          {hint("Type or paste your numbers under the chart.")}
        </>
      );
    case "shot":
      return (
        <>
          {TOOLS.map(([t, l, icon, key]) => (
            <Btn key={t} on={fig.tool === t} icon={icon} title={`${l} (${key})`} onClick={() => setFig({ tool: t, typing: false, ...(t !== "select" && { mark: -1 }) })}>
              {l}
            </Btn>
          ))}
          <Sep />
          <Btn label={`Colour: ${COLOUR_NAMES[fig.colour] ?? fig.colour}`} icon={<Dot c={fig.colour} />} aria-haspopup="menu" aria-expanded={menu === "colour"} onClick={(e) => openMenu("colour", e.currentTarget)} />
          <Btn label={`Line: ${WIDTHS.find((w) => w[0] === fig.width)![1]}`} icon={<Line h={WIDTHS.find((w) => w[0] === fig.width)![2]} />} aria-haspopup="menu" aria-expanded={menu === "width"} onClick={(e) => openMenu("width", e.currentTarget)} />
          {hasMark && (
            <Btn
              label="Delete this mark (Delete)"
              icon={<Trash2 />}
              onClick={() => {
                const i = fig.mark;
                api.seal();
                setFig(PICKED_NOTHING);
                api.setFigure({ ...b, marks: removeMark(b.marks!, i) });
                api.seal();
              }}
            />
          )}
        </>
      );
    case "flow": {
      const dir = parseFlow(b.flow.src).dir;
      const set = (p: Partial<typeof b.flow>) => {
        api.seal();
        api.setFigure({ ...b, flow: { ...b.flow, ...p } });
        api.seal();
      };
      const box = (s: Shape) => {
        const r = insertBox(b.flow.src, s, fig.box);
        set({ src: r.src });
        setFig({ ...PICKED_NOTHING, box: r.id });
      };
      return (
        <>
          <Btn icon={<RectangleHorizontal />} onClick={() => box("box")}>
            Step
          </Btn>
          <Btn icon={<Diamond />} onClick={() => box("diamond")}>
            Question
          </Btn>
          <Btn icon={<PillIcon />} onClick={() => box("pill")}>
            End
          </Btn>
          <Sep />
          <Btn on={dir === "TD"} icon={<ArrowDown />} onClick={() => set({ src: setDir(b.flow.src, "TD") })}>
            Down
          </Btn>
          <Btn on={dir === "LR"} icon={<ArrowRight />} onClick={() => set({ src: setDir(b.flow.src, "LR") })}>
            Across
          </Btn>
          <Sep />
          <Btn on={b.flow.look === "colour"} onClick={() => set({ look: "colour" })}>
            Colour
          </Btn>
          <Btn on={b.flow.look === "plain"} onClick={() => set({ look: "plain" })}>
            Plain
          </Btn>
          <Sep />
          <Btn on={fig.text} icon={<CodeXml />} onClick={() => setFig({ ...PICKED_NOTHING, text: !fig.text })}>
            As text
          </Btn>
        </>
      );
    }
  }
}
