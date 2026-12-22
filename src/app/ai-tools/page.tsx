import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ToolTile } from "@/components/site/ToolTile";
import { Badge } from "@/components/ui/badge";
import { AI_HREF, AI_ICON, AI_PLANNED, AI_TOOLS } from "@/tools/ai-tools";

export const metadata: Metadata = {
  title: "AI tools: free, in your browser, no upload",
  description: "Read text from pictures, enlarge photos, clean up voice recordings and remove backgrounds with AI that runs in your browser. Free, and nothing is uploaded.",
  alternates: { canonical: AI_HREF },
};

const EXPECT = [
  ["The first visit takes longer", "Each tool loads its AI once, between 7 and 16 MB. After that it’s kept in your browser."],
  ["Your device does the work", "A newer computer is quicker than an older phone. You can cancel at any time."],
  ["AI makes mistakes", "Look over the result before you use it, above all names, numbers and faces."],
];

export default function Page() {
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
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">AI tools</h1>
          <p className="max-w-prose text-muted-foreground">Tools that understand your pictures and sound. The AI runs in your browser, so your files stay on your device.</p>
        </div>
      </div>
      <ul className="grid gap-4 md:grid-cols-2">
        {AI_TOOLS.map((t) => (
          <li key={t.slug}>
            <Link href={`/${t.slug}`} className="motion-lift flex h-full items-start gap-4 rounded-2xl border border-border bg-card p-5">
              <ToolTile icon={t.icon} />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{t.name}</h2>
                  {t.slug !== "remove-background" && <Badge variant="outline">New</Badge>}
                </span>
                <span className="text-sm leading-relaxed text-muted-foreground">{t.slug === "remove-background" ? "Cut out the subject of a photo." : t.short}</span>
              </span>
              <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
        {AI_PLANNED.map((t) => (
          <li key={t.name} className="flex items-start gap-4 rounded-2xl border border-dashed border-border p-5">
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
      <section aria-labelledby="expect" className="flex flex-col gap-4">
        <h2 id="expect" className="text-xl font-semibold">
          What to expect
        </h2>
        <dl className="grid gap-x-8 gap-y-5 md:grid-cols-3">
          {EXPECT.map(([t, d]) => (
            <div key={t} className="flex flex-col gap-1">
              <dt className="font-semibold">{t}</dt>
              <dd className="text-sm leading-relaxed text-muted-foreground">{d}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
