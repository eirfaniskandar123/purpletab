import { cn } from "@/lib/utils";

export const tab = (on: boolean) => cn("h-7 rounded-md px-2.5 text-xs font-medium transition", on ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground");

/** One of an example's controls: a label and its choices. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-0.5 rounded-lg border border-border bg-surface p-0.5">
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={tab(value === v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
