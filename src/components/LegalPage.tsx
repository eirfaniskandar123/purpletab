import type { ReactNode } from "react";

export const LEGAL_UPDATED = "12 December 2026";

/** `updated`: show the "Last updated" line; a date string shows that date instead of the shared one. */
export function LegalPage({ title, children, updated = true }: { title: string; children: ReactNode; updated?: boolean | string }) {
  return (
    <div className="motion-enter mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {updated && <p className="mt-2 text-sm text-muted-foreground">Last updated: {typeof updated === "string" ? updated : LEGAL_UPDATED}</p>}
      <div className="legal mt-8 space-y-6 text-[15px] leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}
