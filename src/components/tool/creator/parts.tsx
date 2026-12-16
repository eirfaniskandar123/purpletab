"use client";

import { Check, Copy, ExternalLink, Info, QrCode } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useCopy } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { setTextFor } from "@/lib/store/handoff";
import { cn } from "@/lib/utils";

/** A tool card, as on every tool page. */
export function Card({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={label} className={cn("motion-enter flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5", className)}>
      {children}
    </section>
  );
}

/** A label with an optional note after it, then the field, then a hint. */
export function Field({ id, label, note, hint, aside, children }: { id?: string; label: string; note?: string; hint?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        {id ? (
          <label htmlFor={id} className="text-sm font-semibold">
            {label}
            {note && <span className="ml-1.5 text-[13px] font-normal text-muted-foreground">{note}</span>}
          </label>
        ) : (
          <span className="text-sm font-semibold">
            {label}
            {note && <span className="ml-1.5 text-[13px] font-normal text-muted-foreground">{note}</span>}
          </span>
        )}
        {aside}
      </div>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** A switch with a label and a line under it. */
export function Toggle({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start gap-3">
      <Switch id={id} checked={checked} onCheckedChange={onChange} className="mt-0.5" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {hint && <span className="text-xs leading-relaxed text-muted-foreground">{hint}</span>}
      </span>
    </div>
  );
}

/** The result: a link in a code font that breaks anywhere. */
export function LinkBox({ id, children, empty }: { id?: string; children: ReactNode; empty?: string }) {
  return (
    <div id={id} aria-live="polite" className="min-h-12 rounded-xl border border-border bg-surface px-3.5 py-3 font-mono text-[13.5px] leading-relaxed wrap-anywhere">
      {children || <span className="font-sans text-muted-foreground">{empty}</span>}
    </div>
  );
}

/** The screen's one orange button: copy the result. */
export function CopyMain({ text, label, done = "Copied" }: { text: string; label: string; done?: string }) {
  const { copied, copy } = useCopy();
  return (
    <Button size="lg" disabled={!text} onClick={() => copy("main", text)}>
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copied ? done : label}
    </Button>
  );
}

/** Open the QR code generator with this link in it. */
export function QrButton({ text }: { text: string }) {
  const router = useRouter();
  return (
    <Button
      variant="outline"
      size="lg"
      disabled={!text}
      onClick={() => {
        setTextFor("qr-code-generator", text);
        router.push("/qr-code-generator");
      }}
    >
      <QrCode aria-hidden="true" />
      Make a QR code
    </Button>
  );
}

/** Open the link in a new tab, to check it works. */
export function TestLink({ href }: { href: string }) {
  if (!href) return null;
  return (
    <Button variant="outline" size="lg" asChild>
      <a href={href} target="_blank" rel="noopener noreferrer">
        <ExternalLink aria-hidden="true" />
        Test it
      </a>
    </Button>
  );
}

/** A grey note with an info icon. */
export function Note({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  return (
    <p
      role={tone === "warn" ? "status" : undefined}
      className={cn("flex items-start gap-2 rounded-xl px-3 py-2.5 text-[13.5px] leading-relaxed", tone === "warn" ? "bg-amber-500/10 text-foreground" : "bg-surface text-muted-foreground")}
    >
      <Info className={cn("mt-0.5 size-4 shrink-0", tone === "warn" && "text-amber-600 dark:text-amber-400")} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** Quick picks under a field: tap one to fill it in. */
export function Chips({ label, options, value, onPick }: { label: string; options: string[]; value: string; onPick: (v: string) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.trim().toLowerCase() === o;
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(o)}
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-[13px] transition-colors",
              on ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-muted-foreground hover:text-foreground",
            )}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

/** Two halves side by side on wide screens: the form, then the result. */
export const SPLIT = "grid items-start gap-4 lg:grid-cols-2";
