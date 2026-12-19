import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ToolTile } from "@/components/site/ToolTile";
import { Badge } from "@/components/ui/badge";
import { AI_HREF, AI_ICON, AI_PLANNED } from "@/tools/ai-tools";
import { getTool } from "@/tools/registry";

export const metadata: Metadata = {
  title: "AI tools, coming soon",
  description: "AI tools for pictures, sound and video that run in your browser. Coming soon to LocalTab.",
  alternates: { canonical: AI_HREF },
  // Nothing to use here yet, so it stays out of search results until the first tool is live.
  robots: { index: false, follow: true },
};

export default function Page() {
  const ready = getTool("remove-background")!;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 pb-16 pt-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="text-foreground">
          AI tools
        </span>
      </nav>
      <div className="motion-enter flex flex-wrap items-center gap-4">
        <ToolTile icon={AI_ICON} size="lg" />
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-1">
          <h1 className="flex flex-wrap items-center gap-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            AI tools <Badge variant="new">Coming soon</Badge>
          </h1>
          <p className="max-w-prose text-muted-foreground">Tools that understand your pictures, sound and video are on the way. They&apos;ll run in your browser like everything else here, so your files stay on your device.</p>
        </div>
      </div>
      <ul className="grid gap-4 md:grid-cols-2">
        {AI_PLANNED.map((t) => (
          <li key={t.name} className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5">
            <ToolTile icon={t.icon} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-baseline justify-between gap-3">
                <h2 className="font-semibold">{t.name}</h2>
                <span className="text-[13px] text-muted-foreground">Soon</span>
              </span>
              <span className="text-sm leading-relaxed text-muted-foreground">{t.line}</span>
            </span>
          </li>
        ))}
      </ul>
      <section aria-labelledby="ready" className="flex flex-col gap-4">
        <h2 id="ready" className="text-xl font-semibold">
          Ready to use now
        </h2>
        <Link href={`/${ready.slug}`} className="motion-lift flex max-w-xl items-center gap-4 rounded-2xl border border-border bg-card p-5">
          <ToolTile icon={ready.icon} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <b className="font-semibold">{ready.name}</b>
            <span className="text-sm text-muted-foreground">Cuts out the subject of a photo with AI, on your device.</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
