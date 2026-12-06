"use client";

import { BootstrapFrame, type PreviewFont } from "@/components/ui-library/BootstrapFrame";
import { cn } from "@/lib/utils";

/** The left of the card: your theme in a small screen, with a Light and Dark switch. */
export function PreviewPane({
  name,
  css,
  body,
  mode,
  onMode,
  darkOff,
  font,
}: {
  name: string;
  css: string;
  body: string;
  mode: "light" | "dark";
  onMode: (m: "light" | "dark") => void;
  /** Dark mode is off in the theme, so the preview stays light. */
  darkOff: boolean;
  font?: PreviewFont | null;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold">Your theme</p>
          <p className="truncate text-xs text-muted-foreground">{name || "Untitled theme"}</p>
        </div>
        <div role="group" aria-label="Preview mode" className="inline-flex shrink-0 gap-0.5 rounded-lg border border-border bg-surface p-0.5">
          {(["light", "dark"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              disabled={m === "dark" && darkOff}
              title={m === "dark" && darkOff ? "Dark mode is off in this theme" : undefined}
              onClick={() => onMode(m)}
              className={cn("h-7 rounded-md px-2.5 text-xs font-medium capitalize disabled:cursor-not-allowed disabled:opacity-40", mode === m ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-border">
        <BootstrapFrame title="Theme preview" body={body} themeCss={css} mode={darkOff ? "light" : mode} font={font} fit minHeight={260} />
      </div>
    </div>
  );
}
