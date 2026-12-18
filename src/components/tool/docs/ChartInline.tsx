"use client";

/** A chart in the page, with its numbers in a small table under it while you're on it. */
import { type ReactNode, useMemo } from "react";
import { csvOf, gridOf, pasteGrid } from "@/lib/docs/editing";
import { drawDocChart } from "@/lib/docs/figures";
import type { Block } from "@/lib/docs/model";
import { cn } from "@/lib/utils";
import type { WriteApi } from "./DocWrite";

export function ChartInline({ b, active, api, caption }: { b: Extract<Block, { t: "chart" }>; active: boolean; api: WriteApi; caption: ReactNode }) {
  const serif = api.doc.settings.font === "serif";
  const c = useMemo(() => drawDocChart(b.csv, b.kind, serif), [b.csv, b.kind, serif]);
  const grid = useMemo(() => gridOf(b.csv), [b.csv]);
  const go = (from: HTMLElement, r: number, col: number) => from.closest("table")?.querySelector<HTMLInputElement>(`[data-cell="${b.id}:${r}:${col}"]`)?.focus();
  return (
    <figure>
      <button type="button" onClick={() => api.setCur(b.id)} aria-label={active ? "This chart's numbers are under it" : "Change this chart's numbers"} className="block w-full rounded-lg bg-white p-2 ring-1 ring-border">
        {c.svg ? (
          <div className="mx-auto [&>svg]:h-auto [&>svg]:max-w-full" style={{ maxWidth: c.w }} dangerouslySetInnerHTML={{ __html: c.svg }} />
        ) : (
          <span className="block py-8 text-center text-sm text-[#5b626d]">{c.problem}</span>
        )}
      </button>
      {active && (
        <div className="mt-2.5 overflow-x-auto rounded-lg border border-border">
          <table aria-label="Numbers in this chart" className="w-full border-collapse text-[13.5px]">
            <tbody>
              {grid.map((row, ri) => (
                <tr key={ri} className={cn(ri === 0 && "bg-muted")}>
                  {row.map((v, ci) => (
                    <td key={ci} className="border-b border-r border-border p-0 last:border-r-0 [tr:last-child>&]:border-b-0">
                      <input
                        data-cell={`${b.id}:${ri}:${ci}`}
                        aria-label={ri === 0 ? (ci === 0 ? "What goes across" : `Name of set ${ci}`) : ci === 0 ? `Group ${ri}` : `${row[0] || `Group ${ri}`}, ${grid[0][ci] || `set ${ci}`}`}
                        value={v}
                        autoComplete="off"
                        spellCheck={false}
                        inputMode={ri && ci ? "decimal" : undefined}
                        onChange={(e) => api.setFigure({ ...b, csv: csvOf(grid.map((r, i) => (i === ri ? r.map((x, j) => (j === ci ? e.target.value : x)) : r))) })}
                        onKeyDown={(e) => {
                          const to = e.key === "Enter" || e.key === "ArrowDown" ? ri + 1 : e.key === "ArrowUp" ? ri - 1 : null;
                          if (to === null) return;
                          e.preventDefault();
                          go(e.currentTarget, to, ci);
                        }}
                        onPaste={(e) => {
                          const t = e.clipboardData.getData("text/plain");
                          if (!/[\t\n]/.test(t.replace(/\r?\n$/, ""))) return;
                          e.preventDefault();
                          e.stopPropagation();
                          api.seal();
                          api.setFigure({ ...b, csv: csvOf(pasteGrid(grid, t, [ri, ci], (s) => s, () => "")) });
                        }}
                        className={cn("h-9 w-full min-w-20 bg-transparent px-2.5 outline-none focus-visible:bg-card focus-visible:shadow-[inset_0_0_0_2px_var(--ring)]", ci > 0 && "text-right tabular-nums", ri === 0 && "font-semibold")}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {caption}
    </figure>
  );
}
